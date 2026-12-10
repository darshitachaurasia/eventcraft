import { randomUUID } from "node:crypto";
import { existsSync } from "node:fs";
import { PrismaPg } from "@prisma/adapter-pg";
import request from "supertest";
import { afterAll, beforeAll, expect, it } from "vitest";
import { PrismaClient, type Prisma } from "../prisma/generated/client.ts";
import { localDatabaseUrl } from "../prisma/local-target.ts";
import { createApp } from "../src/app.ts";
import { issueAccessToken } from "../src/utils/access-token.ts";

if (existsSync(".env")) process.loadEnvFile(".env");
const connectionString = localDatabaseUrl(
  "test",
  process.env.TEST_DATABASE_URL,
);
const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString }),
});
const jwtKey = Buffer.alloc(32, 13);
const prefix = `EVT${randomUUID().slice(0, 8).toUpperCase()}`;
const now = () => new Date("2035-04-05T12:00:00.000Z");
const app = createApp({ prisma, jwtKey, now });
const api = request(app);

let adminToken: string;
let userToken: string;

beforeAll(async () => {
  const [admin, user] = await Promise.all([
    prisma.user.create({
      data: {
        email: `${prefix.toLowerCase()}-admin@example.test`,
        passwordHash: "fixture",
        role: "ADMIN",
      },
    }),
    prisma.user.create({
      data: {
        email: `${prefix.toLowerCase()}-user@example.test`,
        passwordHash: "fixture",
      },
    }),
  ]);
  adminToken = issueAccessToken(admin.id, jwtKey);
  userToken = issueAccessToken(user.id, jwtKey);
});

afterAll(async () => {
  try {
    await prisma.booking.deleteMany({
      where: { event: { code: { startsWith: prefix } } },
    });
    await prisma.event.deleteMany({ where: { code: { startsWith: prefix } } });
    await prisma.user.deleteMany({
      where: { email: { startsWith: prefix.toLowerCase() } },
    });
  } finally {
    await prisma.$disconnect();
  }
});

function eventData(label: string) {
  return {
    code: `${prefix}-${label}`,
    name: `${prefix} ${label}`,
    venue: "River Hall",
    category: "Concert",
    startsAt: "2035-04-06T19:30:00+05:30",
    ticketPrice: "1250.5",
    availableSeats: 20,
  };
}

function fixture(
  label: string,
  overrides: Partial<Prisma.EventCreateInput> = {},
) {
  const data = eventData(label);
  return prisma.event.create({
    data: { ...data, startsAt: new Date(data.startsAt), ...overrides },
  });
}

const create = (body: object, token = adminToken) =>
  api.post("/api/events").set("Authorization", `Bearer ${token}`).send(body);
const list = () =>
  api.get("/api/events").set("Authorization", `Bearer ${userToken}`);

it("requires authentication for both event creation and listing", async () => {
  await api.post("/api/events").send(eventData("GUEST")).expect(401);
  await api.get("/api/events").expect(401);
});

it("refuses event creation by a regular user", async () => {
  const body = eventData("USER");
  await create(body, userToken).expect(403);
  expect(await prisma.event.count({ where: { code: body.code } })).toBe(0);
});

it("creates and persists an event using only approved writable fields", async () => {
  const body = eventData("NEW");
  const response = await create({
    ...body,
    code: ` ${body.code.toLowerCase()} `,
    name: ` ${body.name} `,
  }).expect(201);

  expect(response.body).toEqual({
    event: {
      ...body,
      id: expect.any(String),
      startsAt: "2035-04-06T14:00:00.000Z",
      ticketPrice: "1250.50",
    },
  });
  const stored = await prisma.event.findUniqueOrThrow({
    where: { code: body.code },
  });
  expect(stored.id).toBe(response.body.event.id);
  expect(stored.availableSeats).toBe(20);
  expect(stored.ticketPrice.toFixed(2)).toBe("1250.50");
});

it("resolves concurrent normalized duplicate codes via PostgreSQL uniqueness", async () => {
  const body = eventData("DUP");
  const replies = await Promise.all([
    create(body),
    create({ ...body, code: body.code.toLowerCase() }),
  ]);
  expect(replies.map((reply) => reply.status).sort()).toEqual([201, 409]);
  expect(replies.find((reply) => reply.status === 409)?.body.error.code).toBe(
    "DUPLICATE_EVENT_CODE",
  );
  expect(await prisma.event.count({ where: { code: body.code } })).toBe(1);
});

it.each([
  ["empty name", { name: "  " }],
  ["empty venue", { venue: "" }],
  ["empty category", { category: "" }],
  ["noncanonical format", { code: "A__B" }],
  ["fractional inventory", { availableSeats: 1.5 }],
  ["negative inventory", { availableSeats: -1 }],
  ["oversized inventory", { availableSeats: 2147483648 }],
  ["numeric price", { ticketPrice: 5 }],
  ["excess price precision", { ticketPrice: "12.001" }],
  ["negative price", { ticketPrice: "-1.00" }],
  ["date without offset", { startsAt: "2035-04-06T12:00:00" }],
  ["invalid calendar date", { startsAt: "2035-02-29T12:00:00Z" }],
  ["sub-millisecond precision", { startsAt: "2035-04-06T12:00:00.0001Z" }],
  ["event starting now", { startsAt: now().toISOString() }],
  ["unexpected fields", { id: randomUUID() }],
] as const)("rejects %s on creation", async (_label, change) => {
  const response = await create({ ...eventData("INVALID"), ...change }).expect(
    400,
  );
  expect(response.body.error.code).toBe("INVALID_INPUT");
});

it("lists only strictly upcoming events, including sold-out events, in start and ID order", async () => {
  const [first, tieA, tieB, started, past] = await Promise.all([
    fixture("FIRST", {
      startsAt: new Date(now().getTime() + 1),
      availableSeats: 0,
    }),
    fixture("TIE-A"),
    fixture("TIE-B"),
    fixture("STARTED", { startsAt: now() }),
    fixture("PAST", { startsAt: new Date(now().getTime() - 1) }),
  ]);

  const response = await list().expect(200);
  const ids = (response.body.events as Array<{ id: string }>).map(
    ({ id }) => id,
  );
  const fixtureIds = [first.id, tieA.id, tieB.id, started.id, past.id];
  expect(ids.filter((id) => fixtureIds.includes(id))).toEqual([
    first.id,
    ...[tieA.id, tieB.id].sort(),
  ]);
});
