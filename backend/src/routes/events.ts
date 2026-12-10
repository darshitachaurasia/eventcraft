import express, { Router, type RequestHandler } from "express";
import type { createEventController } from "../controllers/events.ts";
import { requireAdmin } from "../middleware/authentication.ts";

export function createEventRouter(
  events: ReturnType<typeof createEventController>,
  authenticate: RequestHandler,
  book: RequestHandler,
) {
  const router = Router();
  const parseJson = express.json({ limit: "8kb" });
  router.use(authenticate);
  router.post("/", requireAdmin, parseJson, events.create);
  router.post("/:id/book", parseJson, book);
  router.post("/:id/add-seats", requireAdmin, parseJson, events.addSeats);
  router.get("/", events.list);
  router.get("/search", events.search);
  router.put("/:id", requireAdmin, parseJson, events.update);
  router.delete("/:id", requireAdmin, events.remove);
  return router;
}
