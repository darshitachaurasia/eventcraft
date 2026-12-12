import { randomUUID } from "node:crypto";
import { existsSync } from "node:fs";
import { setTimeout as delay } from "node:timers/promises";
import { PrismaPg } from "@prisma/adapter-pg";
import { Client } from "pg";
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
const prefix = `BK${randomUUID().slice(0, 8).toUpperCase()}`;
const names = [`${prefix}-left`, `${prefix}-right`];
const openPrisma = (application_name: string) =>
  new PrismaClient({
    adapter: new PrismaPg({ connectionString, application_name }),
  });
const prisma = openPrisma(prefix);
const peers = names.map(openPrisma);
const jwtKey = Buffer.alloc(32, 15);
const now = () => new Date("2035-04-05T12:00:00.000Z");
const [left, right] = peers.map((client) =>
  request(createApp({ prisma: client, jwtKey, now })),
);
const api = request(createApp({ prisma, jwtKey, now }));

let owner: { id: string; token: string };
let other: { id: string; token: string };
let admin: { id: string; token: string };

async function actor(label: string, role: "USER" | "ADMIN" = "USER") {
  const { id } = await prisma.user.create({
    data: {
      email: `${prefix.toLowerCase()}-${label}@example.test`,
      passwordHash: "fixture",
      role,
    },
  });
  return { id, token: issueAccessToken(id, jwtKey) };
}

beforeAll(async () => {
  [owner, other, admin] = await Promise.all([
    actor("owner"),
    actor("other"),
    actor("admin", "ADMIN"),
  ]);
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
    await Promise.all([prisma, ...peers].map((client) => client.$disconnect()));
  }
});

function event(
  label: string,
  overrides: Partial<Prisma.EventCreateInput> = {},
) {
  return prisma.event.create({
    data: {
      code: `${prefix}-${label}`,
      name: "Evening Jazz",
      venue: "River Hall",
      category: "Concert",
      startsAt: new Date("2035-04-06T12:00:00.000Z"),
      ticketPrice: "500.00",
      availableSeats: 2,
      ...overrides,
    },
  });
}

const book = (
  id: string,
  tickets: unknown,
  token = owner.token,
  client = api,
) =>
  client
    .post(`/api/events/${id}/book`)
    .set("Authorization", `Bearer ${token}`)
    .send({ tickets });

const readEvent = (id: string) =>
  prisma.event.findUniqueOrThrow({ where: { id } });
const readBookings = (eventId: string) =>
  prisma.booking.findMany({ where: { eventId } });
const invalidQuantities = [0, -1, 1.5, "2", 2_147_483_648] as const;
const cancel = (id: string, token = owner.token, client = api) =>
  client
    .post(`/api/bookings/${id}/cancel`)
    .set("Authorization", `Bearer ${token}`);

describe("cancellation", () => {
  it("challenges guests and distinguishes malformed and missing booking IDs", async () => {
    await api.post(`/api/bookings/${randomUUID()}/cancel`).expect(401);
    expect((await cancel("invalid").expect(400)).body.error.code).toBe(
      "INVALID_INPUT",
    );
    expect((await cancel(randomUUID()).expect(404)).body.error.code).toBe(
      "BOOKING_NOT_FOUND",
    );
  });

  it("restores the original quantity once and preserves the cancelled record and purchase total", async () => {
    const target = await event("CANCEL", { availableSeats: 5 });
    const { body } = await book(target.id, 2).expect(201);
    const result = await cancel(body.booking.id).expect(200);
    expect(result.body.booking).toEqual({
      ...body.booking,
      status: "CANCELLED",
    });
    expect((await cancel(body.booking.id).expect(409)).body.error.code).toBe(
      "BOOKING_ALREADY_CANCELLED",
    );
    expect((await readEvent(target.id)).availableSeats).toBe(5);
    expect(await readBookings(target.id)).toEqual([
      expect.objectContaining({
        id: body.booking.id,
        quantity: 2,
        status: "CANCELLED",
      }),
    ]);
  });

  it("refuses both another user and an admin attempting to cancel the owner's booking", async () => {
    const target = await event("CANCEL-OWNER");
    const { body } = await book(target.id, 2).expect(201);
    await cancel(body.booking.id, other.token).expect(403);
    await cancel(body.booking.id, admin.token).expect(403);
    expect((await readEvent(target.id)).availableSeats).toBe(0);
    expect((await readBookings(target.id))[0].status).toBe("CONFIRMED");
  });

  it("refuses cancellation at the exact start instant and leaves both rows unchanged", async () => {
    const target = await event("CANCEL-START");
    const { body } = await book(target.id, 2).expect(201);
    const atStart = request(
      createApp({ prisma, jwtKey, now: () => target.startsAt }),
    );
    expect(
      (await cancel(body.booking.id, owner.token, atStart).expect(409)).body
        .error.code,
    ).toBe("EVENT_STARTED");
    expect((await readEvent(target.id)).availableSeats).toBe(0);
    expect((await readBookings(target.id))[0].status).toBe("CONFIRMED");
  });

  it("restores to the exact inventory limit after an admin addition", async () => {
    const target = await event("CANCEL-MAX", { availableSeats: 2_147_483_646 });
    const { body } = await book(target.id, 1).expect(201);
    await addSeats(target.id, 1).expect(200);
    await cancel(body.booking.id).expect(200);
    expect((await readEvent(target.id)).availableSeats).toBe(2_147_483_647);
  });

  it("keeps the booking confirmed when an out-of-band inventory value prevents restoration", async () => {
    const target = await event("CANCEL-OVERFLOW");
    const { body } = await book(target.id, 2).expect(201);
    await prisma.event.update({
      where: { id: target.id },
      data: { availableSeats: 2_147_483_647 },
    });
    expect((await cancel(body.booking.id).expect(409)).body.error.code).toBe(
      "INVENTORY_LIMIT",
    );
    expect((await readEvent(target.id)).availableSeats).toBe(2_147_483_647);
    expect((await readBookings(target.id))[0].status).toBe("CONFIRMED");
  });

  it("allows just one of two cancellations queued for the same booking", async () => {
    const target = await event("CANCEL-RACE", { availableSeats: 5 });
    const { body } = await book(target.id, 2).expect(201);
    expect((await readEvent(target.id)).availableSeats).toBe(3);
    const replies = await overlapOnEvent(target.id, () => [
      cancel(body.booking.id, owner.token, left),
      cancel(body.booking.id, owner.token, right),
    ]);
    expect(replies.map(({ status }) => status).sort()).toEqual([200, 409]);
    expect(replies.find(({ status }) => status === 409)?.body.error.code).toBe(
      "BOOKING_ALREADY_CANCELLED",
    );
    expect((await readEvent(target.id)).availableSeats).toBe(5);
    expect(await readBookings(target.id)).toEqual([
      expect.objectContaining({
        id: body.booking.id,
        quantity: 2,
        status: "CANCELLED",
      }),
    ]);
  });
});
const addSeats = (
  id: string,
  seats: unknown,
  token = admin.token,
  client = api,
) =>
  client
    .post(`/api/events/${id}/add-seats`)
    .set("Authorization", `Bearer ${token}`)
    .send({ seats });

async function overlapOnEvent(
  id: string,
  start: () => [request.Test, request.Test],
  prepare?: (blocker: Client) => Promise<unknown>,
) {
  const blocker = new Client({ connectionString });
  await blocker.connect();
  try {
    await blocker.query("BEGIN");
    await blocker.query("SELECT id FROM events WHERE id = $1 FOR UPDATE", [id]);
    await prepare?.(blocker);
    let release = "ROLLBACK";
    let earlyStatus: number | undefined;
    const inFlight = Promise.all(
      start().map((pending) =>
        pending.then((response) => {
          earlyStatus = response.status;
          return response;
        }),
      ),
    );

    try {
      let waiting = 0;
      for (
        let attempt = 0;
        attempt < 120 && waiting < 2 && earlyStatus === undefined;
        attempt++
      ) {
        await blocker.query("SELECT pg_stat_clear_snapshot()");
        const { rows } = await blocker.query<{ count: number }>(
          "SELECT count(*)::int AS count FROM pg_stat_activity WHERE application_name = ANY($1::text[]) AND wait_event_type = 'Lock'",
          [names],
        );
        waiting = rows[0].count;
        if (waiting < 2) await delay(20);
      }
      expect(
        waiting,
        `Expected two independent lock waiters; early HTTP status: ${earlyStatus}`,
      ).toBe(2);
      if (prepare) release = "COMMIT";
    } finally {
      await blocker.query(release);
      await inFlight;
    }
    return await inFlight;
  } finally {
    await blocker.end();
  }
}

describe("booking tickets", () => {
  it("requires authentication and validates event UUIDs", async () => {
    const target = await event("AUTH");
    await api
      .post(`/api/events/${target.id}/book`)
      .send({ tickets: 1 })
      .expect(401);
    expect((await book("invalid", 1).expect(400)).body.error.code).toBe(
      "INVALID_INPUT",
    );
    expect((await book(randomUUID(), 1).expect(404)).body.error.code).toBe(
      "EVENT_NOT_FOUND",
    );
  });

  it.each(invalidQuantities)(
    "rejects invalid ticket quantity %j without a write",
    async (quantity) => {
      const target = await event(
        `INVALID-${randomUUID().slice(0, 6).toUpperCase()}`,
      );
      expect(
        (await book(target.id, quantity).expect(400)).body.error.code,
      ).toBe("INVALID_INPUT");
      expect((await readEvent(target.id)).availableSeats).toBe(2);
      expect(await readBookings(target.id)).toEqual([]);
    },
  );

  it("rejects client-supplied owner or pricing fields", async () => {
    const target = await event("TRUST");
    await api
      .post(`/api/events/${target.id}/book`)
      .set("Authorization", `Bearer ${owner.token}`)
      .send({ tickets: 1, ownerId: other.id, totalPrice: "0.00" })
      .expect(400);
    expect((await readEvent(target.id)).availableSeats).toBe(2);
    expect(await readBookings(target.id)).toEqual([]);
  });

  it("rejects a started event at exact equality and rejects insufficient seats", async () => {
    const started = await event("STARTED", { startsAt: now() });
    const limited = await event("LIMITED", { availableSeats: 1 });
    expect((await book(started.id, 1).expect(409)).body.error.code).toBe(
      "EVENT_STARTED",
    );
    expect((await book(limited.id, 2).expect(409)).body.error.code).toBe(
      "INSUFFICIENT_SEATS",
    );
    expect((await readEvent(started.id)).availableSeats).toBe(2);
    expect((await readEvent(limited.id)).availableSeats).toBe(1);
    expect(await readBookings(started.id)).toEqual([]);
    expect(await readBookings(limited.id)).toEqual([]);
  });

  it("claims exact capacity and retains the purchase price after an admin edit", async () => {
    const target = await event("EXACT");
    const reply = await book(target.id, 2).expect(201);
    expect(reply.body.booking).toMatchObject({
      event: { id: target.id },
      quantity: 2,
      unitPrice: "500.00",
      totalPrice: "1000.00",
      bookedAt: now().toISOString(),
      status: "CONFIRMED",
    });
    expect((await readEvent(target.id)).availableSeats).toBe(0);
    const { code, name, venue, category, startsAt } = target;
    await api
      .put(`/api/events/${target.id}`)
      .set("Authorization", `Bearer ${admin.token}`)
      .send({
        code,
        name,
        venue,
        category,
        startsAt: startsAt.toISOString(),
        ticketPrice: "650",
      })
      .expect(200);

    const [stored] = await readBookings(target.id);
    expect(stored).toMatchObject({
      id: reply.body.booking.id,
      ownerId: owner.id,
      quantity: 2,
      status: "CONFIRMED",
    });
    expect(stored.bookedAt.toISOString()).toBe(now().toISOString());
    expect(stored.unitPrice.toFixed(2)).toBe("500.00");
    expect(stored.totalPrice.toFixed(2)).toBe("1000.00");
    expect((await readEvent(target.id)).ticketPrice.toFixed(2)).toBe("650.00");
  });

  it("keeps all cents when the price and ticket quantity are at their limits", async () => {
    const tickets = 2_147_483_647;
    const target = await event("MAX-PRICE", {
      availableSeats: tickets,
      ticketPrice: "9999999999.99",
    });
    const reply = await book(target.id, tickets).expect(201);
    expect(reply.body.booking.totalPrice).toBe("21474836469978525163.53");
    expect((await readEvent(target.id)).availableSeats).toBe(0);
    expect((await readBookings(target.id))[0].totalPrice.toFixed(2)).toBe(
      "21474836469978525163.53",
    );
  });

  it("treats two intentional purchases as distinct bookings", async () => {
    const target = await event("TWICE");
    const first = await book(target.id, 1).expect(201);
    const second = await book(target.id, 1).expect(201);
    expect(first.body.booking.id).not.toBe(second.body.booking.id);
    expect((await readEvent(target.id)).availableSeats).toBe(0);
    expect(await readBookings(target.id)).toHaveLength(2);
  });

  it("allows exactly one of two users waiting for the final seat", async () => {
    const target = await event("LAST", { availableSeats: 1 });
    const replies = await overlapOnEvent(target.id, () => [
      book(target.id, 1, owner.token, left),
      book(target.id, 1, other.token, right),
    ]);
    expect(replies.map(({ status }) => status).sort()).toEqual([201, 409]);
    expect(replies.find(({ status }) => status === 409)?.body.error.code).toBe(
      "INSUFFICIENT_SEATS",
    );
    expect((await readEvent(target.id)).availableSeats).toBe(0);
    const stored = await readBookings(target.id);
    expect(stored).toHaveLength(1);
    expect(stored[0]).toMatchObject({
      ownerId: replies[0].status === 201 ? owner.id : other.id,
      quantity: 1,
      status: "CONFIRMED",
    });
  });

  it("reads the committed price after waiting for an overlapping event edit", async () => {
    const target = await event("EDIT-RACE");
    const [purchase, addition] = await overlapOnEvent(
      target.id,
      () => [
        book(target.id, 2, owner.token, left),
        addSeats(target.id, 1, admin.token, right),
      ],
      (editor) =>
        editor.query("UPDATE events SET ticket_price = $1 WHERE id = $2", [
          "650.00",
          target.id,
        ]),
    );
    expect(purchase.status).toBe(201);
    expect(addition.status).toBe(200);
    expect(purchase.body.booking).toMatchObject({
      unitPrice: "650.00",
      totalPrice: "1300.00",
    });
    expect(await readBookings(target.id)).toEqual([
      expect.objectContaining({
        ownerId: owner.id,
        quantity: 2,
        status: "CONFIRMED",
      }),
    ]);
    expect((await readEvent(target.id)).availableSeats).toBe(1);
  });

  it("rolls back the seat decrement if the booking insert fails after it", async () => {
    const target = await event("ROLLBACK");
    const probe = new Client({ connectionString });
    await probe.connect();
    const marker = `${prefix.toLowerCase()}_insert_probe`;
    try {
      await probe.query(`
        CREATE SEQUENCE ${marker};
        CREATE FUNCTION ${marker}() RETURNS trigger LANGUAGE plpgsql AS $$
        BEGIN
          IF NEW.event_id = TG_ARGV[0]::uuid THEN
            IF (SELECT available_seats FROM events WHERE id = NEW.event_id) = 1 THEN
              PERFORM nextval(TG_ARGV[1]::regclass);
            END IF;
            RAISE EXCEPTION 'controlled booking insert failure';
          END IF;
          RETURN NEW;
        END;
        $$;
        CREATE TRIGGER ${marker} BEFORE INSERT ON bookings
        FOR EACH ROW EXECUTE FUNCTION ${marker}('${target.id}', '${marker}');
      `);

      const reply = await book(target.id, 1).expect(500);
      expect(reply.body.error.code).toBe("INTERNAL_ERROR");
      const { rows } = await probe.query<{ is_called: boolean }>(
        `SELECT is_called FROM ${marker}`,
      );
      // The sequence survives rollback and proves the trigger observed the first write.
      expect(rows[0].is_called).toBe(true);
      expect((await readEvent(target.id)).availableSeats).toBe(2);
      expect(await readBookings(target.id)).toEqual([]);
    } finally {
      try {
        await probe.query(
          `DROP TRIGGER IF EXISTS ${marker} ON bookings; DROP FUNCTION IF EXISTS ${marker}(); DROP SEQUENCE IF EXISTS ${marker};`,
        );
      } finally {
        await probe.end();
      }
    }
  });
});

describe("adding event seats", () => {
  it("requires an admin and validates event UUIDs", async () => {
    const target = await event("ADD-AUTH");
    await api
      .post(`/api/events/${target.id}/add-seats`)
      .send({ seats: 50 })
      .expect(401);
    await addSeats(target.id, 50, owner.token).expect(403);
    expect((await addSeats("invalid", 50).expect(400)).body.error.code).toBe(
      "INVALID_INPUT",
    );
    expect((await addSeats(randomUUID(), 50).expect(404)).body.error.code).toBe(
      "EVENT_NOT_FOUND",
    );
    expect((await readEvent(target.id)).availableSeats).toBe(2);
  });

  it.each(invalidQuantities)(
    "rejects invalid seat quantity %j without changing inventory",
    async (seats) => {
      const target = await event(
        `ADD-INVALID-${randomUUID().slice(0, 6).toUpperCase()}`,
      );
      expect(
        (await addSeats(target.id, seats).expect(400)).body.error.code,
      ).toBe("INVALID_INPUT");
      expect((await readEvent(target.id)).availableSeats).toBe(2);
    },
  );

  it("increments availability and returns the persisted event", async () => {
    const target = await event("ADD");
    const reply = await addSeats(target.id, 50).expect(200);
    expect(reply.body.event).toMatchObject({
      id: target.id,
      availableSeats: 52,
    });
    expect((await readEvent(target.id)).availableSeats).toBe(52);
  });

  it("allows adding up to the integer limit and rejects a further increase", async () => {
    const target = await event("ADD-MAX", { availableSeats: 0 });
    await addSeats(target.id, 2_147_483_647).expect(200);
    expect((await addSeats(target.id, 1).expect(409)).body.error.code).toBe(
      "INVENTORY_LIMIT",
    );
    expect((await readEvent(target.id)).availableSeats).toBe(2_147_483_647);
  });

  it("reserves room to restore outstanding confirmed tickets", async () => {
    const target = await event("ADD-RESERVE", {
      availableSeats: 2_147_483_647,
    });
    await book(target.id, 1).expect(201);
    expect((await addSeats(target.id, 1).expect(409)).body.error.code).toBe(
      "INVENTORY_LIMIT",
    );
    expect((await readEvent(target.id)).availableSeats).toBe(2_147_483_646);
    expect(await readBookings(target.id)).toHaveLength(1);
  });

  it("serializes a purchase and a seat increase queued on the same event", async () => {
    const target = await event("ADD-RACE");
    const [bought, added] = await overlapOnEvent(target.id, () => [
      book(target.id, 2, owner.token, left),
      addSeats(target.id, 5, admin.token, right),
    ]);
    expect([bought.status, added.status]).toEqual([201, 200]);
    expect((await readEvent(target.id)).availableSeats).toBe(5);
    expect(await readBookings(target.id)).toEqual([
      expect.objectContaining({
        ownerId: owner.id,
        quantity: 2,
        status: "CONFIRMED",
      }),
    ]);
  });
});

describe("my bookings", () => {
  const history = (token: string) =>
    api.get("/api/bookings/me").set("Authorization", `Bearer ${token}`);

  it("requires authentication and returns an empty history for a user with no bookings", async () => {
    await api.get("/api/bookings/me").expect(401);
    expect((await history(admin.token).expect(200)).body).toEqual({
      bookings: [],
    });
  });

  it("shows only the caller's bookings, including cancelled records, newest first with an ID tie-break", async () => {
    const target = await event("HISTORY", { availableSeats: 5 });
    const [historyOwner, historyOther] = await Promise.all([
      actor("history-owner"),
      actor("history-other"),
    ]);
    const [mine, theirs] = [
      (await book(target.id, 2, historyOwner.token).expect(201)).body.booking,
      (await book(target.id, 1, historyOther.token).expect(201)).body.booking,
    ];
    const fixture = {
      eventId: target.id,
      ownerId: historyOwner.id,
      quantity: 1,
      unitPrice: "300.00",
      totalPrice: "300.00",
    };
    const [cancelled, older] = await Promise.all([
      prisma.booking.create({
        data: { ...fixture, bookedAt: now(), status: "CANCELLED" },
      }),
      prisma.booking.create({
        data: { ...fixture, bookedAt: new Date(now().getTime() - 1) },
      }),
    ]);
    await prisma.event.update({
      where: { id: target.id },
      data: { ticketPrice: "650.00", name: "Evening Jazz Encore" },
    });

    const response = await history(historyOwner.token).expect(200);
    const orderedIds = [mine.id as string, cancelled.id]
      .sort()
      .reverse()
      .concat(older.id);
    const items = response.body.bookings as { id: string }[];
    expect(items.map(({ id }) => id)).toEqual(orderedIds);
    expect(items.find(({ id }) => id === mine.id)).toEqual({
      id: mine.id,
      event: {
        id: target.id,
        code: target.code,
        name: "Evening Jazz Encore",
        venue: target.venue,
        category: target.category,
        startsAt: target.startsAt.toISOString(),
      },
      quantity: 2,
      unitPrice: "500.00",
      totalPrice: "1000.00",
      status: "CONFIRMED",
      bookedAt: now().toISOString(),
    });
    expect(items.find(({ id }) => id === cancelled.id)).toMatchObject({
      status: "CANCELLED",
      totalPrice: "300.00",
    });
    expect(
      (await history(historyOther.token).expect(200)).body.bookings,
    ).toEqual([expect.objectContaining({ id: theirs.id })]);
  });
});
