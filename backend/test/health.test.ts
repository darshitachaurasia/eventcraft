import request from "supertest";
import { expect, it } from "vitest";
import { createApp } from "../src/app.ts";

it("reports HTTP liveness without starting the server process", async () => {
  const response = await request(createApp()).get("/api/health");

  expect(response.status).toBe(200);
  expect(response.body).toEqual({ status: "ok" });
});
