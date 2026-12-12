import { randomUUID } from "node:crypto";
import { existsSync } from "node:fs";
import { PrismaPg } from "@prisma/adapter-pg";
import bcrypt from "bcrypt";
import express from "express";
import jwt from "jsonwebtoken";
import request from "supertest";
import { afterAll, beforeEach, expect, it, vi } from "vitest";
import { PrismaClient } from "../prisma/generated/client.ts";
import { localDatabaseUrl } from "../prisma/local-target.ts";
import { createApp } from "../src/app.ts";
import {
  createAuthentication,
  requireAdmin,
} from "../src/middleware/authentication.ts";
import { errorHandler } from "../src/middleware/error-handler.ts";
import { createUserRepository } from "../src/repositories/users.ts";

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

it.each([
  ["malformed JSON", "application/json", 400, "INVALID_INPUT"],
  [
    "unsupported charset",
    "application/json; charset=iso-8859-1",
    415,
    "UNSUPPORTED_MEDIA_TYPE",
  ],
])(
  "rejects %s without exposing credentials in responses or logs",
  async (_case, contentType, status, code) => {
    const secret = "stage-nine-password-canary";
    const bearer = "stage-nine-token-canary";
    const streams = [
      vi.spyOn(process.stdout, "write"),
      vi.spyOn(process.stderr, "write"),
    ];
    try {
      const result = await request(app)
        .post("/api/auth/login")
        .set("Content-Type", contentType)
        .set("Authorization", `Bearer ${bearer}`)
        .send(`{"password":"${secret}",`);
      expect(result.status).toBe(status);
      expect(result.body).toEqual({
        error: { code, message: expect.any(String) },
      });
      expect(result.headers["cache-control"]).toBe("no-store");
      const output = [
        result.text,
        ...streams.flatMap((stream) =>
          stream.mock.calls.map(([chunk]) => String(chunk)),
        ),
      ].join("\n");
      expect(output).not.toContain(secret);
      expect(output).not.toContain(bearer);
    } finally {
      for (const stream of streams) stream.mockRestore();
    }
  },
);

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

function protectedApp() {
  const testApp = express();
  const authenticate = createAuthentication(
    createUserRepository(prisma),
    jwtKey,
  );
  testApp.get("/protected", authenticate, (req, res) => {
    res.json({ user: req.authUser });
  });
  testApp.get("/admin", authenticate, requireAdmin, (_req, res) => {
    res.sendStatus(204);
  });
  testApp.use(errorHandler);
  return testApp;
}

it("challenges a protected request without a bearer token", async () => {
  const response = await request(protectedApp()).get("/protected");
  expect(response.status).toBe(401);
  expect(response.headers["www-authenticate"]).toBe("Bearer");
});

it("rejects a malformed bearer token", async () => {
  await request(protectedApp())
    .get("/protected")
    .set("Authorization", "Bearer broken")
    .expect(401);
});

it("loads only the public user for a valid access token", async () => {
  const email = emailFor("protected");
  const registration = await register(email).expect(201);
  const { body } = await login(email).expect(200);

  const response = await request(protectedApp())
    .get("/protected")
    .set("Authorization", `Bearer ${body.accessToken}`)
    .expect(200);
  expect(response.body).toEqual({ user: registration.body.user });
});

it.each<[string, Buffer, jwt.SignOptions]>([
  ["expired", jwtKey, { expiresIn: -1 }],
  ["missing expiration", jwtKey, {}],
  ["wrong signature", Buffer.alloc(32, 8), { expiresIn: 900 }],
  ["unapproved algorithm", jwtKey, { algorithm: "HS384", expiresIn: 900 }],
  ["wrong audience", jwtKey, { audience: "outside-api", expiresIn: 900 }],
])(
  "rejects a %s token even for a real user",
  async (label, signingKey, options) => {
    const response = await register(
      emailFor(label.replaceAll(" ", "-")),
    ).expect(201);
    const token = jwt.sign({}, signingKey, {
      subject: response.body.user.id,
      issuer: "eventcraft",
      audience: "eventcraft-api",
      ...options,
    });
    await request(protectedApp())
      .get("/protected")
      .set("Authorization", `Bearer ${token}`)
      .expect(401);
  },
);

it("rejects a valid token after its account has been removed", async () => {
  const email = emailFor("deleted");
  await register(email).expect(201);
  const { body } = await login(email).expect(200);
  await prisma.user.delete({ where: { email } });

  await request(protectedApp())
    .get("/protected")
    .set("Authorization", `Bearer ${body.accessToken}`)
    .expect(401);
});

it("enforces the current database role on the same valid token", async () => {
  const email = emailFor("admin");
  await register(email).expect(201);
  const { body } = await login(email).expect(200);
  const testApp = protectedApp();
  const adminRequest = () =>
    request(testApp)
      .get("/admin")
      .set("Authorization", `Bearer ${body.accessToken}`);

  await adminRequest().expect(403);
  await prisma.user.update({ where: { email }, data: { role: "ADMIN" } });
  await adminRequest().expect(204);
  await prisma.user.update({ where: { email }, data: { role: "USER" } });
  await adminRequest().expect(403);
});

it.each([
  ["register", 10],
  ["login", 30],
] as const)(
  "limits requests to /api/auth/%s before processing their credentials",
  async (route, limit) => {
    const attempt = () => request(app).post(`/api/auth/${route}`).send({});
    for (let index = 0; index < limit; index++) await attempt().expect(400);

    const response = await attempt();
    expect(response.status).toBe(429);
    expect(Number(response.headers["retry-after"])).toBeGreaterThan(0);
    expect(response.body).toEqual({
      error: {
        code: "RATE_LIMITED",
        message: "Too many requests. Try again later.",
      },
    });
  },
);
