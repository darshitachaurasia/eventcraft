import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { App } from "../src/app/App";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  window.history.replaceState(null, "", "/");
});

it("returns a guest to their protected destination after login and clears the session on sign-out", async () => {
  window.history.replaceState(null, "", "/bookings");
  const fetcher = vi.fn(async (path: string) =>
    path === "/api/bookings/me"
      ? Response.json({ bookings: [] })
      : Response.json({
          user: { id: "reader", email: "reader@example.test", role: "USER" },
          accessToken: "memory-token",
          tokenType: "Bearer",
          expiresIn: 900,
        }),
  );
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
  await screen.findByRole("heading", { name: "My bookings" });
  expect(window.location.pathname).toBe("/bookings");
  expect(screen.queryByRole("link", { name: "Manage events" })).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "Sign out" }));
  await screen.findByRole("heading", { name: "Sign in" });
  expect(window.localStorage.length).toBe(0);
  expect(window.sessionStorage.length).toBe(0);
});

it("validates the registration form before sending credentials", async () => {
  window.history.replaceState(null, "", "/register");
  const fetcher = vi.fn();
  vi.stubGlobal("fetch", fetcher);
  render(<App />);
  fireEvent.change(screen.getByLabelText("Email"), {
    target: { value: "new@example.test" },
  });
  fireEvent.change(screen.getByLabelText("Password"), {
    target: { value: "short" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Create an account" }));
  expect(screen.getByRole("alert").textContent).toContain("at least 12");
  expect(fetcher).not.toHaveBeenCalled();
});

it("clears a session when the protected API rejects its token", async () => {
  window.history.replaceState(null, "", "/events");
  const fetcher = vi.fn(async (path: string) =>
    path === "/api/auth/login"
      ? Response.json({
          user: { id: "reader", email: "reader@example.test", role: "USER" },
          accessToken: "expired",
          expiresIn: 900,
        })
      : Response.json(
          {
            error: { code: "UNAUTHENTICATED", message: "Sign in to continue." },
          },
          { status: 401 },
        ),
  );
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
  await vi.waitFor(() => {
    expect(fetcher).toHaveBeenCalledWith("/api/events", expect.anything());
    expect(window.location.pathname).toBe("/login");
  });
  expect(screen.queryByRole("button", { name: "Sign out" })).toBeNull();
  expect(screen.getByRole("status").textContent).toContain(
    "Your session ended",
  );
});
