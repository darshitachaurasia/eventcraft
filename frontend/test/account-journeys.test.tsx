import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { App } from "../src/app/App";

const event = {
  id: "event-1",
  code: "DEMO",
  name: "Evening Jazz",
  venue: "River Hall",
  category: "Concert",
  startsAt: "2035-04-06T12:00:00Z",
  ticketPrice: "650.00",
  availableSeats: 3,
};
const future = {
  id: "future",
  event,
  quantity: 2,
  unitPrice: "500.00",
  totalPrice: "1000.00",
  bookedAt: "2026-12-09T00:00:00Z",
  status: "CONFIRMED",
};
const cancelled = {
  ...future,
  id: "cancelled",
  status: "CANCELLED",
  event: { ...event, name: "Cancelled Jazz" },
};
const ended = {
  ...future,
  id: "started",
  event: { ...event, name: "Earlier Jazz", startsAt: "2000-01-01T00:00:00Z" },
};
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  window.history.replaceState(null, "", "/");
});

async function signIn(email: string) {
  await screen.findByRole("heading", { name: "Sign in" });
  fireEvent.change(screen.getByLabelText("Email"), {
    target: { value: email },
  });
  fireEvent.change(screen.getByLabelText("Password"), {
    target: { value: "test password phrase" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Sign in" }));
}

it("shows historical totals and eligible cancellation controls, then isolates the next account", async () => {
  window.history.replaceState(null, "", "/bookings");
  vi.stubGlobal(
    "fetch",
    vi.fn(async (path: string, options: RequestInit) => {
      if (path === "/api/auth/login") {
        const { email } = JSON.parse(String(options.body)) as { email: string };
        return Response.json({
          user: { id: email, email, role: "USER" },
          accessToken: email,
          expiresIn: 900,
        });
      }
      const authorization = new Headers(options.headers).get("Authorization");
      return Response.json({
        bookings: authorization?.includes("first@")
          ? [future, cancelled, ended]
          : [],
      });
    }),
  );
  render(<App />);
  await signIn("first@example.test");
  const card = (
    await screen.findByRole("heading", { name: "Evening Jazz" })
  ).closest("article");
  expect(card).toBeTruthy();
  expect(within(card!).getByText("₹1,000.00")).toBeTruthy();
  expect(
    screen.getAllByRole("button", { name: "Cancel booking" }),
  ).toHaveLength(1);
  expect(screen.getByText("Cancelled", { exact: true })).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "Sign out" }));
  await signIn("second@example.test");
  await screen.findByRole("heading", { name: "No bookings yet" });
  expect(screen.queryByRole("heading", { name: "Evening Jazz" })).toBeNull();
});

it("exposes inventory on create and omits it when an admin edits a listed event", async () => {
  window.history.replaceState(null, "", "/admin");
  vi.stubGlobal(
    "fetch",
    vi.fn(async (path: string) =>
      path === "/api/auth/login"
        ? Response.json({
            user: { id: "admin", email: "admin@example.test", role: "ADMIN" },
            accessToken: "admin-token",
            expiresIn: 900,
          })
        : Response.json({ events: [event] }),
    ),
  );
  render(<App />);
  await signIn("admin@example.test");
  await screen.findByRole("heading", { name: "Manage events" });
  expect(screen.getByRole("link", { name: "Manage events" })).toBeTruthy();
  expect(screen.getByLabelText("Initial seats")).toBeTruthy();
  fireEvent.click(await screen.findByRole("button", { name: "Edit" }));
  expect(screen.queryByLabelText("Initial seats")).toBeNull();
  expect(screen.getByLabelText("Event code")).toHaveProperty("value", "DEMO");
});
