import { randomUUID } from "node:crypto";
import { join } from "node:path";
import { expect, test, type Page } from "@playwright/test";
import { Client } from "pg";

async function fillCredentials(page: Page, email: string, password: string) {
  await page.getByLabel("Email", { exact: true }).fill(email);
  await page.getByLabel("Password", { exact: true }).fill(password);
}

async function capture(page: Page, name: string, width: number) {
  await page.setViewportSize({ width, height: 900 });
  await page.evaluate(() => document.fonts.ready);
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(width);
  const directory = process.env.E2E_SCREENSHOTS_DIR;
  if (directory)
    await page.screenshot({
      path: join(directory, `stage-7-${name}.png`),
      fullPage: true,
    });
}

function data(label: string) {
  const id = randomUUID().slice(0, 8);
  return {
    code: `E2E-${label}-${id.toUpperCase()}`,
    email: `e2e-${label.toLowerCase()}-${id}@example.test`,
    password: `test-${randomUUID()}`,
    start: new Date(Date.now() + 7 * 86_400_000),
  };
}

async function removeFixture(db: Client, code: string, email: string) {
  try {
    await db.query(
      "DELETE FROM bookings WHERE event_id IN (SELECT id FROM events WHERE code = $1)",
      [code],
    );
    await db.query("DELETE FROM events WHERE code = $1", [code]);
    await db.query("DELETE FROM users WHERE email = $1", [email]);
  } finally {
    await db.end();
  }
}

test("register, sign in, discover, book multiple tickets and cancel", async ({
  page,
}) => {
  const fixture = data("GUEST");
  const db = new Client({ connectionString: process.env.TEST_DATABASE_URL });
  await db.connect();
  try {
    await db.query(
      "INSERT INTO events (code,name,venue,category,starts_at,ticket_price,available_seats) VALUES ($1,'Evening Jazz','River Hall','Concert',$2,500,12)",
      [fixture.code, fixture.start],
    );
    await page.goto("/events");
    await expect(page).toHaveURL(/\/login$/);
    await page.getByRole("link", { name: /Create an account/ }).click();
    await fillCredentials(page, fixture.email, fixture.password);
    await page.getByRole("button", { name: "Create an account" }).click();
    await expect(
      page.getByText("Account created. Sign in to continue."),
    ).toBeVisible();
    await fillCredentials(page, fixture.email, fixture.password);
    await page.getByRole("button", { name: "Sign in" }).click();
    await expect(page).toHaveURL(/\/events$/);
    await expect(page.getByRole("link", { name: "Manage events" })).toHaveCount(
      0,
    );
    await page.getByLabel("Name", { exact: true }).fill("Jazz");
    await page.getByLabel("Venue", { exact: true }).fill("River");
    await page.getByLabel("Maximum price (₹)").fill("500");
    await page.getByRole("button", { name: "Apply filters" }).click();
    const card = page
      .getByRole("article")
      .filter({ has: page.getByRole("heading", { name: "Evening Jazz" }) });
    await expect(card).toBeVisible();
    await capture(page, "discovery-mobile", 375);
    await capture(page, "discovery-desktop", 1440);
    await card.getByRole("button", { name: "Book tickets" }).click();
    const modal = page.getByRole("dialog", { name: "Book Evening Jazz" });
    await modal.getByLabel("Ticket quantity").fill("2");
    await expect(modal.getByText("₹1,000.00", { exact: true })).toBeVisible();
    await modal.getByRole("button", { name: "Confirm booking" }).click();
    await expect(page.getByText("2 tickets booked.")).toBeVisible();
    await expect(card.getByText("10 seats left")).toBeVisible();
    await page.getByRole("link", { name: "My bookings", exact: true }).click();
    await expect(page.getByText("Confirmed", { exact: true })).toBeVisible();
    await expect(page.getByText("₹1,000.00", { exact: true })).toBeVisible();
    await capture(page, "bookings-tablet", 768);
    await page.getByRole("button", { name: "Cancel booking" }).click();
    await page
      .getByRole("dialog")
      .getByRole("button", { name: "Confirm cancellation" })
      .click();
    await expect(page.getByText("Cancelled", { exact: true })).toBeVisible();
    await expect(
      page.getByRole("button", { name: "Cancel booking" }),
    ).toHaveCount(0);
    const result = await db.query(
      "SELECT e.available_seats,b.quantity,b.total_price,b.status FROM events e JOIN bookings b ON b.event_id=e.id WHERE e.code=$1",
      [fixture.code],
    );
    expect(result.rows).toEqual([
      {
        available_seats: 12,
        quantity: 2,
        total_price: "1000.00",
        status: "CANCELLED",
      },
    ]);
    await page.reload();
    await expect(page).toHaveURL(/\/login$/);
  } finally {
    await removeFixture(db, fixture.code, fixture.email);
  }
});

test("admin creates, edits, adds seats and deletes an eligible event", async ({
  page,
  request,
}) => {
  const fixture = data("ADMIN");
  const db = new Client({ connectionString: process.env.TEST_DATABASE_URL });
  await db.connect();
  try {
    const registration = await request.post("/api/auth/register", {
      data: { email: fixture.email, password: fixture.password },
    });
    expect(registration.status()).toBe(201);
    await db.query("UPDATE users SET role='ADMIN' WHERE email=$1", [
      fixture.email,
    ]);
    await page.goto("/admin");
    await fillCredentials(page, fixture.email, fixture.password);
    await page.getByRole("button", { name: "Sign in" }).click();
    await expect(
      page.getByRole("heading", { name: "Manage events" }),
    ).toBeVisible();
    await page.getByLabel("Event code").fill(fixture.code);
    await page.getByLabel("Event name").fill("City Jazz");
    await page.getByLabel("Venue", { exact: true }).fill("Riverside Theatre");
    await page.getByLabel("Category", { exact: true }).fill("Concert");
    await page
      .getByLabel("Start time (IST)")
      .fill(
        new Date(fixture.start.getTime() + 330 * 60_000)
          .toISOString()
          .slice(0, 16),
      );
    await page.getByLabel("Ticket price (₹)").fill("500.00");
    await page.getByLabel("Initial seats").fill("8");
    await page.getByRole("button", { name: "Create event" }).click();
    const card = page.getByRole("article").filter({ hasText: fixture.code });
    await expect(
      card.getByText("8 seats available", { exact: false }),
    ).toBeVisible();
    await card.getByRole("button", { name: "Edit" }).click();
    await expect(page.getByLabel("Initial seats")).toHaveCount(0);
    await page.getByLabel("Event name").fill("City Jazz Encore");
    await page.getByLabel("Ticket price (₹)").fill("650");
    await page.getByRole("button", { name: "Save changes" }).click();
    await expect(
      card.getByRole("heading", { name: "City Jazz Encore" }),
    ).toBeVisible();
    await card.getByRole("button", { name: "Add seats" }).click();
    const dialog = page.getByRole("dialog");
    await dialog.getByLabel("Seats to add").fill("5");
    await dialog.getByRole("button", { name: "Save seats" }).click();
    await expect(
      card.getByText("13 seats available", { exact: false }),
    ).toBeVisible();
    await capture(page, "admin-desktop", 1440);
    await card.getByRole("button", { name: "Delete", exact: true }).click();
    await dialog.getByRole("button", { name: "Delete event" }).click();
    await expect(page.getByText("Event deleted.")).toBeVisible();
    await expect(card).toHaveCount(0);
    expect(
      (await db.query("SELECT id FROM events WHERE code=$1", [fixture.code]))
        .rowCount,
    ).toBe(0);
  } finally {
    await removeFixture(db, fixture.code, fixture.email);
  }
});
