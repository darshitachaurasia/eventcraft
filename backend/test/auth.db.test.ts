import { randomUUID } from "node:crypto";
import { existsSync } from "node:fs";
import { PrismaPg } from "@prisma/adapter-pg";
import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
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
const login = (email: string, suppliedPassword = password) =>
  request(app)
    .post("/api/auth/login")
    .send({ email, password: suppliedPassword });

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

it("logs in using a normalized email and issues a 15-minute bearer token", async () => {
  const email = emailFor("login");
  const registration = await register(email).expect(201);
  const response = await login(` ${email.toUpperCase()} `);

  expect(response.status).toBe(200);
  expect(response.headers["cache-control"]).toBe("no-store");
  expect(response.body).toEqual({
    user: registration.body.user,
    accessToken: expect.any(String),
    tokenType: "Bearer",
    expiresIn: 900,
  });
  const claims = jwt.verify(response.body.accessToken, jwtKey, {
    algorithms: ["HS256"],
    issuer: "eventcraft",
    audience: "eventcraft-api",
  });
  expect(claims).toMatchObject({ sub: registration.body.user.id });
  if (typeof claims === "string") throw new Error("Expected object claims");
  expect(claims.exp).toBe((claims.iat ?? 0) + 900);
});

it("uses the same invalid-login response for an unknown email and an incorrect password", async () => {
  const email = emailFor("known");
  await register(email).expect(201);
  const incorrect = await login(email, "Incorrect password");
  const unknown = await login(emailFor("unknown"));

  expect(incorrect.status).toBe(401);
  expect(unknown.status).toBe(401);
  expect(unknown.body).toEqual(incorrect.body);
  expect(unknown.body).toEqual({
    error: {
      code: "INVALID_CREDENTIALS",
      message: "Invalid email or password.",
    },
  });
});
