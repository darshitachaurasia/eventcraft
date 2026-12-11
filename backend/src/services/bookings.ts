import { Prisma } from "../../prisma/generated/client.ts";
import { AppError } from "../errors/app-error.ts";
import type { createBookingRepository } from "../repositories/bookings.ts";
import type { createEventRepository } from "../repositories/events.ts";
import { MAX_SEAT_COUNT } from "../utils/seat-count.ts";
import { eventNotFound } from "./events.ts";

// The product of a NUMERIC(12,2) price and an integer quantity can need 22 significant digits.
const PurchaseDecimal = Prisma.Decimal.clone({ precision: 22 });

export function createBookingService(
  bookings: ReturnType<typeof createBookingRepository>,
  events: ReturnType<typeof createEventRepository>,
  now: () => Date = () => new Date(),
) {
  return {
    cancel(id: string, ownerId: string) {
      return events.transaction(async (tx) => {
        const reference = await bookings.findEventId(tx, id);
        if (!reference) throw bookingNotFound();

        // Inventory mutations always acquire the event lock before any booking lock.
        const event = await events.lockEvent(tx, reference.eventId);
        if (!event) throw bookingNotFound();
        const booking = await bookings.lockBooking(tx, id);
        if (!booking) throw bookingNotFound();
        if (booking.ownerId !== ownerId) {
          throw new AppError(
            "FORBIDDEN",
            "Only the booking owner can cancel it.",
          );
        }
        if (booking.status !== "CONFIRMED") {
          throw new AppError(
            "BOOKING_ALREADY_CANCELLED",
            "This booking has already been cancelled.",
          );
        }
        if (event.startsAt <= now()) {
          throw new AppError(
            "EVENT_STARTED",
            "This event has already started.",
          );
        }
        if (event.availableSeats + booking.quantity > MAX_SEAT_COUNT) {
          throw new AppError(
            "INVENTORY_LIMIT",
            "Restoring these tickets would exceed the inventory limit.",
          );
        }

        const cancelled = await bookings.markCancelled(tx, id);
        await events.changeAvailableSeats(
          tx,
          reference.eventId,
          booking.quantity,
        );
        return cancelled;
      });
    },
    listForOwner(ownerId: string) {
      return bookings.listForOwner(ownerId);
    },
    book(eventId: string, ownerId: string, tickets: number) {
      return events.transaction(async (tx) => {
        const event = await events.lockEvent(tx, eventId);
        if (!event) throw eventNotFound();
        const bookedAt = now();
        if (event.startsAt <= bookedAt) {
          throw new AppError(
            "EVENT_STARTED",
            "This event has already started.",
          );
        }
        if (event.availableSeats < tickets) {
          throw new AppError(
            "INSUFFICIENT_SEATS",
            "There are not enough available seats.",
          );
        }

        await events.changeAvailableSeats(tx, eventId, -tickets);
        const unitPrice = event.ticketPrice.toFixed(2);
        return bookings.create(tx, {
          eventId,
          ownerId,
          quantity: tickets,
          unitPrice,
          totalPrice: new PurchaseDecimal(unitPrice).times(tickets).toFixed(2),
          bookedAt,
          status: "CONFIRMED",
        });
      });
    },
  };
}

function bookingNotFound() {
  return new AppError("BOOKING_NOT_FOUND", "No booking was found for this ID.");
}
