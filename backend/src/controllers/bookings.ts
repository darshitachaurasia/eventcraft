import type { RequestHandler } from "express";
import { authenticatedUser } from "../middleware/authentication.ts";
import type { BookingDetails } from "../repositories/bookings.ts";
import type { createBookingService } from "../services/bookings.ts";
import { parseTickets } from "../validators/bookings.ts";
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
    res.status(201).json({ booking: publicBooking(booking) });
  };

  return { book };
}
