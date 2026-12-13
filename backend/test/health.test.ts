import request from "supertest";
import { expect, it } from "vitest";
import { createApp } from "../src/app.ts";

it("reports HTTP liveness without starting the server process", async () => {
  const response = await request(createApp()).get("/api/health");

  expect(response.status).toBe(200);
  expect(response.body).toEqual({ status: "ok" });
});

it("allows browser requests from the local Vite origin", async () => {
  const origin = "http://127.0.0.1:5173";
  const response = await request(createApp())
    .options("/api/auth/login")
    .set("Origin", origin)
    .set("Access-Control-Request-Method", "POST")
    .set("Access-Control-Request-Headers", "authorization,content-type");

  expect(response.status).toBe(204);
  expect(response.headers["access-control-allow-origin"]).toBe(origin);
  expect(response.headers["access-control-allow-methods"]).toContain("POST");
  expect(response.headers["access-control-allow-headers"]).toContain(
    "authorization",
  );
});
