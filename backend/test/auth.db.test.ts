import { randomUUID } from "node:crypto";
import { existsSync } from "node:fs";
import { PrismaPg } from "@prisma/adapter-pg";
import bcrypt from "bcrypt";
import request from "supertest";
import { afterAll, beforeEach, expect, it } from "vitest";
import { PrismaClient } from "../prisma/generated/client.ts";
import { localDatabaseUrl } from "../prisma/local-target.ts";
import { createApp } from "../src/app.ts";

if (existsSync(".env")) process.loadEnvFile(".env");
const connectionString = localDatabaseUrl(
  "test",
  process.env.TEST_DATABASE_URL,
);
const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString }),
});
const jwtKey = Buffer.alloc(32, 7);
const prefix = `auth-${randomUUID()}`;
const password = "Green tickets only";
let app: ReturnType<typeof createApp>;

beforeEach(() => {
  app = createApp({ prisma, jwtKey });
});

afterAll(async () => {
  try {
    await prisma.user.deleteMany({ where: { email: { startsWith: prefix } } });
  } finally {
    await prisma.$disconnect();
  }
});

const emailFor = (label: string) => `${prefix}-${label}@example.test`;
const register = (email: string) =>
  request(app).post("/api/auth/register").send({ email, password });

it("registers a normalized account, persists a bcrypt hash and returns only public fields", async () => {
  const email = emailFor("register");
  const response = await register(`  ${email.toUpperCase()}  `);

  expect(response.status).toBe(201);
  expect(response.body).toEqual({
    user: { id: expect.any(String), email, role: "USER" },
  });
  const user = await prisma.user.findUniqueOrThrow({ where: { email } });
  expect(user.passwordHash).not.toBe(password);
  expect(await bcrypt.compare(password, user.passwordHash)).toBe(true);
});

it("gives concurrent registrations of the same normalized email one winner", async () => {
  const email = emailFor("concurrent");
  const replies = await Promise.all([
    register(email),
    register(` ${email.toUpperCase()} `),
  ]);

  expect(replies.map(({ status }) => status).sort()).toEqual([201, 409]);
  expect(await prisma.user.count({ where: { email } })).toBe(1);
});

it("rejects an attempted public admin assignment", async () => {
  const email = emailFor("role");
  const response = await request(app)
    .post("/api/auth/register")
    .send({ email, password, role: "ADMIN" });

  expect(response.status).toBe(400);
  expect(await prisma.user.count({ where: { email } })).toBe(0);
});

it.each([
  ["malformed email", { email: "invalid-email", password }],
  ["short password", { email: emailFor("short"), password: "short" }],
  [
    "over 72 UTF-8 bytes",
    { email: emailFor("bytes"), password: "🍀".repeat(19) },
  ],
])("rejects %s", async (_case, payload) => {
  const response = await request(app).post("/api/auth/register").send(payload);
  expect(response.status).toBe(400);
});
