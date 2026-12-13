import { randomUUID } from "node:crypto";
import { existsSync } from "node:fs";
import { PrismaPg } from "@prisma/adapter-pg";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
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
let userId: string;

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
  userId = user.id;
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

describe("event search", () => {
  const name = `${prefix} jazz`;
  const venue = `${prefix} River Hall`;
  const category = `${prefix} Live 100% Music`;
  let candidateIds: string[];

  const search = (query: Record<string, string | string[]> = {}) =>
    api
      .get("/api/events/search")
      .set("Authorization", `Bearer ${userToken}`)
      .query(query);

  beforeAll(async () => {
    const fixtures = await Promise.all([
      fixture("SEARCH-A", {
        name: `${name} 100% Live`,
        venue,
        category,
        startsAt: new Date("2050-05-01T00:00:00.000Z"),
        ticketPrice: "0.00",
        availableSeats: 0,
      }),
      fixture("SEARCH-B", {
        name: `${name} 100X Live`,
        venue: `${prefix} Courtyard`,
        category,
        startsAt: new Date("2050-05-01T23:59:59.999Z"),
        ticketPrice: "5.25",
      }),
      fixture("SEARCH-C", {
        name: `${prefix} Sketch Night`,
        venue,
        category: `${prefix} Live 100X Music`,
        startsAt: new Date("2050-05-02T00:00:00.000Z"),
        ticketPrice: "10.00",
      }),
      fixture("SEARCH-STARTED", {
        name,
        venue,
        category,
        startsAt: now(),
        ticketPrice: "0",
      }),
    ]);
    candidateIds = fixtures.map((event) => event.id);
  });

  function matches(responseBody: { events: { id: string }[] }) {
    return suiteEvents(responseBody).map(({ id }) => id);
  }

  function suiteEvents(responseBody: { events: { id: string }[] }) {
    return responseBody.events.filter(({ id }) => candidateIds.includes(id));
  }

  it("requires authentication for search", async () => {
    await api.get("/api/events/search").expect(401);
  });

  it("lists the same upcoming events in the same order without search filters", async () => {
    expect(suiteEvents((await search().expect(200)).body)).toEqual(
      suiteEvents((await list().expect(200)).body),
    );
  });

  it.each<[string, Record<string, string>, number[]]>([
    ["name", { name: name.toLowerCase() }, [0, 1]],
    ["literal percent", { name: `${name} 100%` }, [0]],
    ["venue", { venue: venue.toLowerCase() }, [0, 2]],
    ["category", { category: category.toLowerCase() }, [0, 1]],
    ["one UTC day", { startDate: "2050-05-01", endDate: "2050-05-01" }, [0, 1]],
    ["start date alone", { startDate: "2050-05-02" }, [2]],
    ["end date alone", { endDate: "2050-05-01" }, [0, 1]],
    ["minimum price alone", { minPrice: "5.25" }, [1, 2]],
    ["zero maximum price alone", { maxPrice: "0" }, [0]],
  ])("filters by %s", async (_label, query, expected) => {
    const response = await search(query).expect(200);
    expect(matches(response.body)).toEqual(
      expected.map((index) => candidateIds[index]),
    );
  });

  it("combines all filters and keeps zero-price and sold-out matches", async () => {
    const response = await search({
      name,
      venue,
      category,
      startDate: "2050-05-01",
      endDate: "2050-05-01",
      minPrice: "0",
      maxPrice: "0.00",
    }).expect(200);
    expect(response.body.events).toEqual([
      expect.objectContaining({
        id: candidateIds[0],
        ticketPrice: "0.00",
        availableSeats: 0,
      }),
    ]);
  });

  it("returns an empty collection when nothing matches", async () => {
    const response = await search({ name: `${prefix} no such event` }).expect(
      200,
    );
    expect(response.body).toEqual({ events: [] });
  });

  it.each<[string, Record<string, string | string[]>]>([
    ["reversed dates", { startDate: "2050-05-02", endDate: "2050-05-01" }],
    ["impossible date", { startDate: "2050-02-30" }],
    ["timestamp in a date filter", { endDate: "2050-05-01T08:00:00Z" }],
    ["reversed prices", { minPrice: "5.26", maxPrice: "5.25" }],
    ["malformed price", { minPrice: "abc" }],
    ["blank value", { minPrice: "" }],
    ["repeated parameter", { name: ["jazz", "sketch"] }],
    ["unknown parameter", { query: "jazz" }],
  ])("rejects %s", async (_label, query) => {
    expect((await search(query).expect(400)).body.error.code).toBe(
      "INVALID_INPUT",
    );
  });
});

describe("event updates and deletion", () => {
  const metadata = (label: string) => {
    const { code, name, venue, category, startsAt, ticketPrice } =
      eventData(label);
    return { code, name, venue, category, startsAt, ticketPrice };
  };
  const update = (id: string, data: object, token = adminToken) =>
    api
      .put(`/api/events/${id}`)
      .set("Authorization", `Bearer ${token}`)
      .send(data);
  const remove = (id: string, token = adminToken) =>
    api.delete(`/api/events/${id}`).set("Authorization", `Bearer ${token}`);

  it("refuses guest and regular-user write attempts on an existing event", async () => {
    const event = await fixture("RESTRICTED");
    await api
      .put(`/api/events/${event.id}`)
      .send(metadata("RESTRICTED"))
      .expect(401);
    await api.delete(`/api/events/${event.id}`).expect(401);
    await update(event.id, metadata("RESTRICTED"), userToken).expect(403);
    await remove(event.id, userToken).expect(403);
    expect(
      await prisma.event.findUnique({ where: { id: event.id } }),
    ).not.toBeNull();
  });

  it("validates UUIDs and reports valid IDs without an event", async () => {
    const unknown = randomUUID();
    expect(
      (await update("not-an-id", metadata("BAD-ID")).expect(400)).body.error
        .code,
    ).toBe("INVALID_INPUT");
    expect((await remove("not-an-id").expect(400)).body.error.code).toBe(
      "INVALID_INPUT",
    );
    expect(
      (await update(unknown, metadata("UNKNOWN")).expect(404)).body.error.code,
    ).toBe("EVENT_NOT_FOUND");
    expect((await remove(unknown).expect(404)).body.error.code).toBe(
      "EVENT_NOT_FOUND",
    );
  });

  it("updates the event without changing its own normalized code or inventory", async () => {
    const event = await fixture("SELF", { availableSeats: 2 });
    const response = await update(event.id, {
      ...metadata("SELF"),
      code: ` ${event.code.toLowerCase()} `,
      name: "Updated event",
      ticketPrice: "0",
      startsAt: "2035-04-07T13:30:00+01:00",
    }).expect(200);

    expect(response.body.event).toMatchObject({
      id: event.id,
      code: event.code,
      name: "Updated event",
      startsAt: "2035-04-07T12:30:00.000Z",
      ticketPrice: "0.00",
      availableSeats: 2,
    });
    const stored = await prisma.event.findUniqueOrThrow({
      where: { id: event.id },
    });
    expect(stored.name).toBe("Updated event");
    expect(stored.availableSeats).toBe(2);
  });

  it("rejects stale inventory values in the update body", async () => {
    const event = await fixture("INVENTORY", { availableSeats: 2 });
    const response = await update(event.id, {
      ...metadata("INVENTORY"),
      availableSeats: 20,
    }).expect(400);
    expect(response.body.error.code).toBe("INVALID_INPUT");
    expect(
      (await prisma.event.findUniqueOrThrow({ where: { id: event.id } }))
        .availableSeats,
    ).toBe(2);
  });

  it("reports uniqueness conflicts on update and preserves the existing event", async () => {
    const existing = await fixture("TAKEN");
    const event = await fixture("EDIT-DUP");
    const response = await update(event.id, {
      ...metadata("EDIT-DUP"),
      name: "Should not persist",
      code: existing.code.toLowerCase(),
    }).expect(409);

    expect(response.body.error.code).toBe("DUPLICATE_EVENT_CODE");
    const stored = await prisma.event.findUniqueOrThrow({
      where: { id: event.id },
    });
    expect(stored.code).toBe(event.code);
    expect(stored.name).toBe(event.name);
  });

  it("refuses a reschedule to the exact start boundary", async () => {
    const event = await fixture("TO-STARTED");
    const result = await update(event.id, {
      ...metadata("TO-STARTED"),
      startsAt: now().toISOString(),
    }).expect(400);
    expect(result.body.error.code).toBe("INVALID_INPUT");
    expect(
      (await prisma.event.findUniqueOrThrow({ where: { id: event.id } }))
        .startsAt,
    ).toEqual(event.startsAt);
  });

  it("prevents rescheduling a started event while allowing metadata-only edits", async () => {
    const event = await fixture("EDIT-STARTED", { startsAt: now() });
    const result = await update(event.id, metadata("EDIT-STARTED")).expect(409);
    expect(result.body.error.code).toBe("EVENT_STARTED");

    const reply = await update(event.id, {
      ...metadata("EDIT-STARTED"),
      startsAt: "2035-04-05T17:30:00+05:30",
      name: "Corrected name",
    }).expect(200);
    expect(reply.body.event).toMatchObject({
      startsAt: now().toISOString(),
      name: "Corrected name",
    });
  });

  it("deletes events with no booking history", async () => {
    const event = await fixture("DELETE");
    const response = await remove(event.id).expect(204);
    expect(response.text).toBe("");
    expect(
      await prisma.event.findUnique({ where: { id: event.id } }),
    ).toBeNull();
    await remove(event.id).expect(404);
  });

  it.each(["CONFIRMED", "CANCELLED"] as const)(
    "blocks deletion when a %s booking exists",
    async (status) => {
      const event = await fixture(`KEEP-${status}`);
      const booking = await prisma.booking.create({
        data: {
          eventId: event.id,
          ownerId: userId,
          quantity: 1,
          unitPrice: event.ticketPrice,
          totalPrice: event.ticketPrice,
          bookedAt: now(),
          status,
        },
      });
      const response = await remove(event.id).expect(409);
      expect(response.body.error.code).toBe("EVENT_HAS_BOOKINGS");
      expect(
        await prisma.event.findUnique({ where: { id: event.id } }),
      ).not.toBeNull();
      expect(
        await prisma.booking.findUnique({ where: { id: booking.id } }),
      ).not.toBeNull();
    },
  );
});

it("accepts an offset timestamp with minute precision", async () => {
  const response = await create({
    ...eventData("MINUTES"),
    startsAt: "2035-04-06T19:30+05:30",
  }).expect(201);
  expect(response.body.event.startsAt).toBe("2035-04-06T14:00:00.000Z");
});

it("can include the last millisecond of the latest supported calendar day", async () => {
  const day = "9999-12-31";
  const event = await fixture("LAST-DAY", {
    startsAt: new Date(`${day}T23:59:59.999Z`),
  });
  const response = await api
    .get("/api/events/search")
    .set("Authorization", `Bearer ${userToken}`)
    .query({ startDate: day, endDate: day, name: event.name })
    .expect(200);
  expect(response.body.events).toEqual([
    expect.objectContaining({ id: event.id }),
  ]);
});

it("returns a validation error for an event ID with malformed URI encoding", async () => {
  const response = await api
    .delete("/api/events/%E0%A4%A")
    .set("Authorization", `Bearer ${adminToken}`)
    .expect(400);
  expect(response.body.error.code).toBe("INVALID_INPUT");
});
