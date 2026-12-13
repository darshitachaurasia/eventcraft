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
      path: join(
        directory,
        `${process.env.E2E_SCREENSHOT_PREFIX ?? "stage-7"}-${name}.png`,
      ),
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

async function removeFixture(db: Client, code: string, ...emails: string[]) {
  try {
    await db.query(
      "DELETE FROM bookings WHERE event_id IN (SELECT id FROM events WHERE code = $1)",
      [code],
    );
    await db.query("DELETE FROM events WHERE code = $1", [code]);
    await db.query("DELETE FROM users WHERE email = ANY($1)", [emails]);
  } finally {
    await db.end();
  }
}

test("register, sign in, discover, book multiple tickets and cancel", async ({
  page,
  request,
}) => {
  const fixture = data("GUEST");
  const second = data("SECOND");
  const db = new Client({ connectionString: process.env.TEST_DATABASE_URL });
  await db.connect();
  try {
    await db.query(
      "INSERT INTO events (code,name,venue,category,starts_at,ticket_price,available_seats) VALUES ($1,'Evening Jazz','River Hall','Concert',$2,500,12)",
      [fixture.code, fixture.start],
    );
    await page.goto("/events");
    await expect(page).toHaveURL(/\/login$/);
    await page.keyboard.press("Tab");
    await expect(
      page.getByRole("link", { name: "Skip to content" }),
    ).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(page.getByRole("main")).toBeFocused();
    await page.keyboard.press("Tab");
    await expect(page.getByLabel("Email", { exact: true })).toBeFocused();
    await page.getByRole("link", { name: /Create an account/ }).click();
    await expect(page).toHaveURL(/\/register$/);
    await expect(
      page.getByRole("heading", { name: "Create an account" }),
    ).toBeVisible();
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
    const book = card.getByRole("button", { name: "Book tickets" });
    await book.focus();
    await page.keyboard.press("Shift+Tab");
    await page.keyboard.press("Tab");
    await expect(book).toHaveCSS("outline-style", "solid");
    await page.keyboard.press("Enter");
    await expect(
      page.getByRole("dialog").getByLabel("Ticket quantity"),
    ).toBeFocused();
    await page
      .getByRole("link", { name: "My bookings", includeHidden: true })
      .focus();
    await expect(
      page.getByRole("dialog").getByLabel("Ticket quantity"),
    ).toBeFocused();
    await page.keyboard.press("Tab");
    await expect(
      page.getByRole("dialog").getByRole("button", { name: "Close" }),
    ).toBeFocused();
    await page.keyboard.press("Escape");
    await expect(book).toBeFocused();
    await page.keyboard.press("Enter");
    const modal = page.getByRole("dialog", { name: "Book Evening Jazz" });
    await modal.getByLabel("Ticket quantity").fill("2");
    await expect(modal.getByText("₹1,000.00", { exact: true })).toBeVisible();
    let release!: () => void;
    const pending = new Promise<void>((resolve) => {
      release = resolve;
    });
    await page.route(
      "**/api/events/*/book",
      async (route) => {
        await pending;
        await route.continue();
      },
      { times: 1 },
    );
    const confirm = modal.getByRole("button", { name: "Confirm booking" });
    await confirm.click();
    try {
      await expect(confirm).toBeDisabled();
      await expect(confirm).toHaveAttribute("aria-busy", "true");
      await expect(confirm.locator(".ec-spinner")).toHaveCSS(
        "animation-name",
        "none",
      );
    } finally {
      release();
    }
    await expect(page.getByText("2 tickets booked.")).toBeVisible();
    await expect(card.getByText("10 seats left")).toBeVisible();
    await page.getByRole("link", { name: "My bookings", exact: true }).click();
    await expect(page.getByText("Confirmed", { exact: true })).toBeVisible();
    await expect(page.getByText("₹1,000.00", { exact: true })).toBeVisible();
    await capture(page, "bookings-tablet", 768);
    await page.getByRole("button", { name: "Cancel booking" }).click();
    await expect(
      page.getByRole("dialog", { name: "Cancel booking for Evening Jazz?" }),
    ).toBeVisible();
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
    await page.getByRole("link", { name: "Events", exact: true }).click();
    await expect(page.getByLabel("Name", { exact: true })).toHaveValue("Jazz");
    const registration = await request.post("/api/auth/register", {
      data: { email: second.email, password: second.password },
    });
    expect(registration.status()).toBe(201);
    await page.getByRole("link", { name: "My bookings", exact: true }).click();
    await expect(page.getByText("Cancelled", { exact: true })).toBeVisible();
    await page.getByRole("button", { name: "Sign out" }).click();
    let releaseHistory!: () => void;
    const pendingHistory = new Promise<void>((resolve) => {
      releaseHistory = resolve;
    });
    await page.route(
      "**/api/bookings/me",
      async (route) => {
        await pendingHistory;
        await route.continue();
      },
      { times: 1 },
    );
    await fillCredentials(page, second.email, second.password);
    await page.getByRole("button", { name: "Sign in" }).click();
    try {
      await expect(page.getByRole("status")).toHaveText(/loading bookings/i);
      await expect(page.getByText("Cancelled", { exact: true })).toHaveCount(0);
      await expect(
        page.getByRole("heading", { name: "Evening Jazz" }),
      ).toHaveCount(0);
    } finally {
      releaseHistory();
    }
    await expect(
      page.getByRole("heading", { name: "No bookings yet" }),
    ).toBeVisible();
    await page.reload();
    await expect(page).toHaveURL(/\/login$/);
  } finally {
    await removeFixture(db, fixture.code, fixture.email, second.email);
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
    const price = page.getByLabel(/Ticket price/);
    await price.fill("-1");
    await page.getByRole("button", { name: "Create event" }).click();
    await expect(page.getByText(/enter a non-negative price/i)).toBeVisible();
    await capture(page, "admin-validation", 375);
    await expect(price).toHaveAccessibleDescription(
      /enter a non-negative price/i,
    );
    await expect(price).toBeFocused();
    await expect(page.getByLabel("Event code")).toHaveValue(fixture.code);
    await price.fill("500");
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
    await expect(
      dialog.getByText("City Jazz Encore has 8 seats available."),
    ).toBeVisible();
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

test("recovers from an empty catalogue, lost inventory, lost connectivity and expiry", async ({
  page,
  context,
  request,
}) => {
  const customer = data("RECOVERY");
  const rival = data("RIVAL");
  const db = new Client({ connectionString: process.env.TEST_DATABASE_URL });
  await db.connect();
  try {
    for (const fixture of [customer, rival]) {
      const created = await request.post("/api/auth/register", {
        data: { email: fixture.email, password: fixture.password },
      });
      expect(created.status()).toBe(201);
    }
    await db.query("UPDATE users SET role='ADMIN' WHERE email=$1", [
      rival.email,
    ]);
    const login = await request.post("/api/auth/login", {
      data: { email: rival.email, password: rival.password },
    });
    expect(login.ok()).toBe(true);
    const authorization = {
      Authorization: `Bearer ${(await login.json()).accessToken}`,
    };
    await page.clock.install();
    await page.goto("/events");
    await fillCredentials(page, customer.email, customer.password);
    await page.getByRole("button", { name: "Sign in" }).click();
    await expect(
      page.getByRole("heading", { name: "No upcoming events" }),
    ).toBeVisible();

    const event = (
      await db.query<{ id: string }>(
        "INSERT INTO events (code,name,venue,category,starts_at,ticket_price,available_seats) VALUES ($1,'Final Seat Jazz','River Hall','Concert',$2,500,1) RETURNING id",
        [customer.code, customer.start],
      )
    ).rows[0]!;
    await page.getByLabel("Name", { exact: true }).fill("No result");
    await page.getByRole("button", { name: "Apply filters" }).click();
    await expect(
      page.getByRole("heading", { name: "No matching events" }),
    ).toBeVisible();
    await capture(page, "no-matches", 375);
    await page.getByRole("button", { name: "Reset search" }).click();
    await expect(page.getByLabel("Name", { exact: true })).toBeFocused();
    const book = page.getByRole("button", { name: "Book tickets" });
    await book.click();
    const dialog = page.getByRole("dialog");
    expect(
      (
        await request.post(`/api/events/${event.id}/book`, {
          headers: authorization,
          data: { tickets: 1 },
        })
      ).status(),
    ).toBe(201);
    const lostSeat = page.waitForResponse(
      (response) =>
        response.url().endsWith(`/api/events/${event.id}/book`) &&
        response.request().method() === "POST",
    );
    await dialog.getByRole("button", { name: "Confirm booking" }).click();
    expect((await lostSeat).status()).toBe(409);
    await expect(dialog.getByRole("alert")).toHaveText(/seats|availability/i);
    await expect(
      dialog.getByRole("button", { name: "Confirm booking" }),
    ).toBeDisabled();
    await dialog.getByRole("button", { name: "Close" }).click();
    await expect(page.getByRole("button", { name: "Sold out" })).toBeDisabled();
    const admin = await context.newPage();
    await admin.goto("/admin");
    await fillCredentials(admin, rival.email, rival.password);
    await admin.getByRole("button", { name: "Sign in" }).click();
    const managed = admin
      .getByRole("article")
      .filter({ hasText: customer.code });
    await managed.getByRole("button", { name: "Delete", exact: true }).click();
    const deletion = admin.getByRole("dialog", {
      name: "Delete Final Seat Jazz?",
    });
    await deletion.getByRole("button", { name: "Delete event" }).click();
    await expect(deletion.getByRole("alert")).toHaveText(/booking history/i);
    await deletion.getByRole("button", { name: "Close" }).click();
    await expect(managed).toBeVisible();
    await admin.close();
    expect(
      (
        await request.post(`/api/events/${event.id}/add-seats`, {
          headers: authorization,
          data: { seats: 1 },
        })
      ).ok(),
    ).toBe(true);

    let respond!: () => void;
    const delayed = new Promise<void>((resolve) => {
      respond = resolve;
    });
    await page.route(
      "**/api/events/search?*",
      async (route) => {
        await delayed;
        await route.fulfill({
          status: 503,
          json: {
            error: {
              code: "UNAVAILABLE",
              message: "Events are temporarily unavailable.",
            },
          },
        });
      },
      { times: 1 },
    );
    await page.getByLabel("Name", { exact: true }).fill("Final Seat");
    await page.getByRole("button", { name: "Apply filters" }).click();
    try {
      await expect(page.getByRole("status")).toHaveText(/loading events/i);
    } finally {
      respond();
    }
    await expect(page.getByRole("alert")).toHaveText(
      /events are temporarily unavailable/i,
    );
    await expect(page.getByLabel("Name", { exact: true })).toHaveValue(
      "Final Seat",
    );
    await page.getByRole("button", { name: "Retry loading" }).click();
    await book.click();
    await context.setOffline(true);
    await dialog.getByRole("button", { name: "Confirm booking" }).click();
    await expect(dialog.getByRole("alert")).toHaveText(
      /could not confirm the outcome/i,
    );
    await context.setOffline(false);
    await dialog.getByRole("link", { name: "Check My bookings" }).click();
    await expect(
      page.getByRole("heading", { name: "No bookings yet" }),
    ).toBeVisible();
    expect(
      (
        await db.query("SELECT available_seats FROM events WHERE id=$1", [
          event.id,
        ])
      ).rows,
    ).toEqual([{ available_seats: 1 }]);

    await page.getByRole("link", { name: "Events", exact: true }).click();
    await book.click();
    let purchaseStatus: number | undefined;
    await page.route(
      "**/api/events/*/book",
      async (route) => {
        const response = await route.fetch();
        purchaseStatus = response.status();
        await route.abort("connectionreset");
      },
      { times: 1 },
    );
    await dialog.getByRole("button", { name: "Confirm booking" }).click();
    await expect(dialog.getByRole("alert")).toHaveText(
      /could not confirm the outcome/i,
    );
    expect(purchaseStatus).toBe(201);
    await dialog.getByRole("link", { name: "Check My bookings" }).click();
    await expect(page.getByText("Confirmed", { exact: true })).toBeVisible();
    expect(
      (
        await db.query(
          "SELECT e.available_seats, COUNT(b.id)::int AS bookings FROM events e JOIN bookings b ON b.event_id=e.id WHERE e.id=$1 GROUP BY e.id",
          [event.id],
        )
      ).rows,
    ).toEqual([{ available_seats: 0, bookings: 2 }]);

    await page.clock.fastForward(16 * 60 * 1000);
    await expect(page).toHaveURL(/\/login$/);
    await expect(page.getByText(/your session ended/i)).toBeVisible();
    await fillCredentials(page, customer.email, customer.password);
    await page.getByRole("button", { name: "Sign in" }).click();
    await expect(page).toHaveURL(/\/bookings$/);
  } finally {
    await context.setOffline(false);
    await removeFixture(db, customer.code, customer.email, rival.email);
  }
});
