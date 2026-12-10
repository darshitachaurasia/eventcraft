import express, { Router, type RequestHandler } from "express";
import type { createEventController } from "../controllers/events.ts";
import { requireAdmin } from "../middleware/authentication.ts";

export function createEventRouter(
  events: ReturnType<typeof createEventController>,
  authenticate: RequestHandler,
) {
  const router = Router();
  router.use(authenticate);
  router.post("/", requireAdmin, express.json({ limit: "8kb" }), events.create);
  router.get("/", events.list);
  router.get("/search", events.search);
  return router;
}
