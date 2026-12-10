import { existsSync } from "node:fs";
import { Client } from "pg";
import { afterAll, afterEach, beforeAll, beforeEach, expect, it } from "vitest";
import { localDatabaseUrl } from "../prisma/local-target.ts";

if (existsSync(".env")) {
  process.loadEnvFile(".env");
}

const client = new Client({
  connectionString: localDatabaseUrl("test", process.env.TEST_DATABASE_URL),
});

beforeAll(() => client.connect());
afterAll(() => client.end());
beforeEach(async () => {
  await client.query("BEGIN");
});
afterEach(async () => {
  await client.query("ROLLBACK");
});

async function createEvent(code = "TEST-EVENT", seats = 10, price = "12.50") {
  const { rows } = await client.query<{ id: string }>(
    `INSERT INTO events (code, name, venue, category, starts_at, ticket_price, available_seats)
     VALUES ($1, 'Test event', 'Test hall', 'Concert', '2035-01-01T18:00:00+05:30', $2, $3)
     RETURNING id`,
    [code, price, seats],
  );
  return rows[0].id;
}

async function createOwner(email = "owner@example.test") {
  const { rows } = await client.query<{ id: string }>(
    "INSERT INTO users (email, password_hash) VALUES ($1, 'unusable-test-value') RETURNING id",
    [email],
  );
  return rows[0].id;
}

function book(ownerId: string, eventId: string, quantity = 2, total = "25.00") {
  return client.query(
    `INSERT INTO bookings (owner_id, event_id, quantity, unit_price, total_price, booked_at)
     VALUES ($1, $2, $3, 12.50, $4, '2034-12-01T00:00:00Z')`,
    [ownerId, eventId, quantity, total],
  );
}

it("rejects duplicate event codes", async () => {
  await createEvent();
  await expect(createEvent()).rejects.toMatchObject({
    code: "23505",
    constraint: "events_code_key",
  });
});

it("rejects unnormalized event codes", async () => {
  await expect(createEvent("test-event")).rejects.toMatchObject({
    code: "23514",
    constraint: "events_code_normalized",
  });
});

it("rejects negative inventory", async () => {
  await expect(createEvent("TEST-EVENT", -1)).rejects.toMatchObject({
    code: "23514",
    constraint: "events_available_seats_nonnegative",
  });
});

it.each(["-0.01", "NaN"])("rejects invalid ticket price %s", async (price) => {
  await expect(createEvent("TEST-EVENT", 10, price)).rejects.toMatchObject({
    code: "23514",
    constraint: "events_ticket_price_valid",
  });
});

it("rejects duplicate login emails", async () => {
  await createOwner();
  await expect(createOwner()).rejects.toMatchObject({
    code: "23505",
    constraint: "users_email_key",
  });
});

it("rejects unnormalized login emails", async () => {
  await expect(createOwner("OWNER@example.test")).rejects.toMatchObject({
    code: "23514",
    constraint: "users_email_normalized",
  });
});

it.each(["event", "owner"] as const)(
  "rejects bookings with a missing %s",
  async (missing) => {
    const missingId = "00000000-0000-4000-8000-000000000001";
    const ownerId = missing === "owner" ? missingId : await createOwner();
    const eventId = missing === "event" ? missingId : await createEvent();
    await expect(book(ownerId, eventId)).rejects.toMatchObject({
      code: "23503",
      constraint: `bookings_${missing}_id_fkey`,
    });
  },
);

it("rejects a zero-quantity booking", async () => {
  await expect(
    book(await createOwner(), await createEvent(), 0, "0.00"),
  ).rejects.toMatchObject({
    code: "23514",
    constraint: "bookings_quantity_positive",
  });
});

it("rejects a total that differs from the unit price times the quantity", async () => {
  await expect(
    book(await createOwner(), await createEvent(), 2, "24.99"),
  ).rejects.toMatchObject({
    code: "23514",
    constraint: "bookings_total_matches",
  });
});

it("blocks event deletion even after its booking is cancelled", async () => {
  const eventId = await createEvent();
  await book(await createOwner(), eventId);
  await client.query(
    "UPDATE bookings SET status = 'CANCELLED' WHERE event_id = $1",
    [eventId],
  );

  await expect(
    client.query("DELETE FROM events WHERE id = $1", [eventId]),
  ).rejects.toMatchObject({
    code: "23503",
    constraint: "bookings_event_id_fkey",
  });
});

it("retains exact purchase amounts after a price edit and stores the start instant", async () => {
  const eventId = await createEvent();
  await book(await createOwner(), eventId);
  await client.query("UPDATE events SET ticket_price = 19.99 WHERE id = $1", [
    eventId,
  ]);

  const purchase = await client.query(
    "SELECT unit_price, total_price, status FROM bookings WHERE event_id = $1",
    [eventId],
  );
  expect(purchase.rows).toEqual([
    { unit_price: "12.50", total_price: "25.00", status: "CONFIRMED" },
  ]);
  const event = await client.query<{ starts_at: Date }>(
    "SELECT starts_at FROM events WHERE id = $1",
    [eventId],
  );
  expect(event.rows[0].starts_at.toISOString()).toBe(
    "2035-01-01T12:30:00.000Z",
  );
});
