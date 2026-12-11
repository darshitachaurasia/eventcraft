import { Router, type RequestHandler } from "express";
import type { createBookingController } from "../controllers/bookings.ts";

export function createBookingRouter(
  bookings: ReturnType<typeof createBookingController>,
  authenticate: RequestHandler,
) {
  const router = Router();
  router.use(authenticate);
  router.get("/me", bookings.list);
  router.post("/:id/cancel", bookings.cancel);
  return router;
}
