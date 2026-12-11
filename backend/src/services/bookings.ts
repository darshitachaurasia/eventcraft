import { Prisma } from "../../prisma/generated/client.ts";
import { AppError } from "../errors/app-error.ts";
import type { createBookingRepository } from "../repositories/bookings.ts";
import type { createEventRepository } from "../repositories/events.ts";
import { eventNotFound } from "./events.ts";

// The product of a NUMERIC(12,2) price and an integer quantity can need 22 significant digits.
const PurchaseDecimal = Prisma.Decimal.clone({ precision: 22 });

export function createBookingService(
  bookings: ReturnType<typeof createBookingRepository>,
  events: ReturnType<typeof createEventRepository>,
  now: () => Date = () => new Date(),
) {
  return {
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
