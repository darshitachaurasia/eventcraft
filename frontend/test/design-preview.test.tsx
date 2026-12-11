import { fireEvent, render, screen } from "@testing-library/react";
import { expect, it } from "vitest";
import { App } from "../src/app/App";

it("renders the design preview and filters the example event with a labeled control", async () => {
  window.history.replaceState(null, "", "/design-preview");
  const view = render(<App />);
  try {
    expect(
      await screen.findByRole("heading", { name: "Evening Jazz" }),
    ).toBeTruthy();
    expect(screen.getByRole("button", { name: "Sold out" })).toHaveProperty(
      "disabled",
      true,
    );
    expect(screen.getByRole("button", { name: "Booking…" })).toHaveProperty(
      "disabled",
      true,
    );
    fireEvent.change(screen.getByRole("searchbox", { name: "Search events" }), {
      target: { value: "unmatched" },
    });
    expect(screen.queryByRole("heading", { name: "Evening Jazz" })).toBeNull();
    expect(screen.getByText("No matching events")).toBeTruthy();
  } finally {
    view.unmount();
    window.history.replaceState(null, "", "/");
  }
});
