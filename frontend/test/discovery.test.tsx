import { onlineManager } from "@tanstack/react-query";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { App } from "../src/app/App";

// jsdom has no native dialog methods. Focus and modal behavior are verified in Playwright.
Object.defineProperties(HTMLDialogElement.prototype, {
  showModal: {
    value(this: HTMLDialogElement) {
      this.setAttribute("open", "");
    },
    configurable: true,
  },
  close: {
    value(this: HTMLDialogElement) {
      this.removeAttribute("open");
    },
    configurable: true,
  },
});

const fixture = {
  id: "event-1",
  code: "JAZZ",
  name: "Evening Jazz",
  venue: "River Hall",
  category: "Concert",
  startsAt: "2035-04-06T12:00:00Z",
  ticketPrice: "500.00",
  availableSeats: 3,
};
afterEach(() => {
  cleanup();
  onlineManager.setOnline(true);
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  window.history.replaceState(null, "", "/");
});

async function discover(mode: "network" | "inventory" | "empty" = "network") {
  window.history.replaceState(null, "", "/events");
  let availableSeats = fixture.availableSeats;
  const fetcher = vi.fn(async (path: string) => {
    if (path === "/api/auth/login")
      return Response.json({
        user: { id: "reader", email: "reader@example.test", role: "USER" },
        accessToken: "token",
        expiresIn: 900,
      });
    if (path.endsWith("/book")) {
      if (mode === "network") throw new TypeError("Disconnected");
      availableSeats = 1;
      return Response.json(
        {
          error: {
            code: "INSUFFICIENT_SEATS",
            message: "Only one seat remains.",
          },
        },
        { status: 409 },
      );
    }
    return Response.json({
      events:
        mode === "empty" || path.includes("name=Unavailable")
          ? []
          : [{ ...fixture, availableSeats }],
    });
  });
  vi.stubGlobal("fetch", fetcher);
  render(<App />);
  await screen.findByRole("heading", { name: "Sign in" });
  fireEvent.change(screen.getByLabelText("Email"), {
    target: { value: "reader@example.test" },
  });
  fireEvent.change(screen.getByLabelText("Password"), {
    target: { value: "test password phrase" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Sign in" }));
  if (mode !== "empty")
    await screen.findByRole("heading", { name: fixture.name });
  return fetcher;
}

it("submits combined API filters and clears them", async () => {
  const fetcher = await discover();
  fireEvent.change(screen.getByLabelText("Name"), {
    target: { value: "Jazz" },
  });
  fireEvent.change(screen.getByLabelText("Venue"), {
    target: { value: "River" },
  });
  fireEvent.change(screen.getByLabelText("Category"), {
    target: { value: "Concert" },
  });
  fireEvent.change(screen.getByLabelText("Start date (UTC)"), {
    target: { value: "2035-04-06" },
  });
  fireEvent.change(screen.getByLabelText("End date (UTC)"), {
    target: { value: "2035-04-07" },
  });
  fireEvent.change(screen.getByLabelText("Minimum price (₹)"), {
    target: { value: "0" },
  });
  fireEvent.change(screen.getByLabelText("Maximum price (₹)"), {
    target: { value: "500" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Apply filters" }));
  expect(fetcher).toHaveBeenCalledWith(
    "/api/events/search?name=Jazz&venue=River&category=Concert&startDate=2035-04-06&endDate=2035-04-07&minPrice=0&maxPrice=500",
    expect.anything(),
  );
  fireEvent.click(screen.getByRole("button", { name: "Clear filters" }));
  expect(screen.getByLabelText("Name")).toHaveProperty("value", "");
});

it("distinguishes an empty catalogue from a filtered search with no matches", async () => {
  await discover("empty");
  await screen.findByRole("heading", { name: "No upcoming events" });
  fireEvent.change(screen.getByLabelText("Name"), {
    target: { value: "Unavailable" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Apply filters" }));
  const heading = await screen.findByRole("heading", {
    name: "No matching events",
  });
  fireEvent.click(
    within(heading.closest("section")!).getByRole("button", {
      name: "Reset search",
    }),
  );
  expect(screen.getByLabelText("Name")).toHaveProperty("value", "");
});

it("restores applied filters after opening My bookings", async () => {
  await discover();
  fireEvent.change(screen.getByLabelText("Name"), {
    target: { value: "Jazz" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Apply filters" }));
  await screen.findByRole("heading", { name: fixture.name });
  fireEvent.click(screen.getByRole("link", { name: "My bookings" }));
  fireEvent.click(screen.getByRole("link", { name: "Events" }));
  expect(screen.getByLabelText("Name")).toHaveProperty("value", "Jazz");
});

it("refreshes stale inventory after a conflict and requires a valid new quantity", async () => {
  await discover("inventory");
  fireEvent.click(screen.getByRole("button", { name: "Book tickets" }));
  const dialog = await screen.findByRole("dialog");
  const control = within(dialog).getByLabelText("Ticket quantity");
  fireEvent.change(control, { target: { value: "2" } });
  fireEvent.click(
    within(dialog).getByRole("button", { name: "Confirm booking" }),
  );
  await within(dialog).findByText("Only one seat remains.");
  expect(control.getAttribute("max")).toBe("1");
  expect(
    within(dialog).getByRole("button", { name: "Confirm booking" }),
  ).toHaveProperty("disabled", true);
});

it("shows an exact total and sends one purchase after an uncertain response", async () => {
  const fetcher = await discover();
  fireEvent.click(screen.getByRole("button", { name: "Book tickets" }));
  const dialog = await screen.findByRole("dialog");
  fireEvent.change(within(dialog).getByLabelText("Ticket quantity"), {
    target: { value: "2" },
  });
  expect(within(dialog).getByText("₹1,000.00")).toBeTruthy();
  fireEvent.click(
    within(dialog).getByRole("button", { name: "Confirm booking" }),
  );
  await within(dialog).findByText(/could not confirm the outcome/i);
  expect(
    within(dialog).getByRole("button", { name: "Confirm booking" }),
  ).toHaveProperty("disabled", true);
  expect(
    fetcher.mock.calls.filter(([path]) => path.endsWith("/book")),
  ).toHaveLength(1);
});

it("disables booking when the open page reaches the event start", async () => {
  const clock = vi
    .spyOn(Date, "now")
    .mockReturnValue(Date.parse(fixture.startsAt) - 1000);
  await discover();
  clock.mockReturnValue(Date.parse(fixture.startsAt));
  fireEvent.focus(window);
  expect(
    await screen.findByRole("button", { name: "Event started" }),
  ).toHaveProperty("disabled", true);
});

it("reports an offline purchase immediately instead of queuing it for reconnect", async () => {
  const fetcher = await discover();
  fireEvent.click(screen.getByRole("button", { name: "Book tickets" }));
  onlineManager.setOnline(false);
  const dialog = screen.getByRole("dialog");
  fireEvent.click(
    within(dialog).getByRole("button", { name: "Confirm booking" }),
  );
  await within(dialog).findByText(/could not confirm the outcome/i);
  onlineManager.setOnline(true);
  expect(
    fetcher.mock.calls.filter(([path]) => path.endsWith("/book")),
  ).toHaveLength(1);
});
