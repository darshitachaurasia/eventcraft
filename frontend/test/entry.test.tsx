import { screen } from "@testing-library/react";
import { expect, it } from "vitest";

it("mounts the EventCraft home page through the browser entry point", async () => {
  document.body.innerHTML = '<div id="root"></div>';
  await import("../src/main");

  expect(
    await screen.findByRole("heading", { level: 1, name: "EventCraft" }),
  ).toBeTruthy();
});
