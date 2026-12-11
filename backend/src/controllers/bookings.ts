import type { RequestHandler } from "express";
import { authenticatedUser } from "../middleware/authentication.ts";
import type { BookingDetails } from "../repositories/bookings.ts";
import type { createBookingService } from "../services/bookings.ts";
import { parseBookingId, parseTickets } from "../validators/bookings.ts";
import { parseEventId } from "../validators/events.ts";

function publicBooking({
  id,
  event,
  quantity,
  unitPrice,
  totalPrice,
  bookedAt,
  status,
}: BookingDetails) {
  return {
    id,
    event: { ...event, startsAt: event.startsAt.toISOString() },
    quantity,
    unitPrice: unitPrice.toFixed(2),
    totalPrice: totalPrice.toFixed(2),
    bookedAt: bookedAt.toISOString(),
    status,
  };
}

export function createBookingController(
  bookings: ReturnType<typeof createBookingService>,
) {
  const book: RequestHandler = async (req, res) => {
    const booking = await bookings.book(
      parseEventId(req.params.id),
      authenticatedUser(req).id,
      parseTickets(req.body),
    );
    res
      .set("Cache-Control", "no-store")
      .status(201)
      .json({ booking: publicBooking(booking) });
  };

  const list: RequestHandler = async (req, res) => {
    const result = await bookings.listForOwner(authenticatedUser(req).id);
    res
      .set("Cache-Control", "no-store")
      .json({ bookings: result.map(publicBooking) });
  };

  const cancel: RequestHandler = async (req, res) => {
    const booking = await bookings.cancel(
      parseBookingId(req.params.id),
      authenticatedUser(req).id,
    );
    res
      .set("Cache-Control", "no-store")
      .json({ booking: publicBooking(booking) });
  };

  return { book, list, cancel };
}
