import type { Event } from "../../prisma/generated/client.ts";
import { AppError } from "../errors/app-error.ts";
import type { createEventRepository } from "../repositories/events.ts";

export function createEventService(
  events: ReturnType<typeof createEventRepository>,
  now: () => Date = () => new Date(),
) {
  return {
    async create(data: Parameters<typeof events.create>[0]) {
      if (data.startsAt <= now()) {
        throw new AppError(
          "INVALID_INPUT",
          "The event start time must be in the future.",
        );
      }
      return requireUniqueCode(await events.create(data));
    },
    listUpcoming(filters?: Parameters<typeof events.listUpcoming>[1]) {
      return events.listUpcoming(now(), filters);
    },
    update(id: string, data: Parameters<typeof events.update>[2]) {
      return events.transaction(async (tx) => {
        const current = await events.lockEvent(tx, id);
        if (!current) throw eventNotFound();

        if (current.startsAt.getTime() !== data.startsAt.getTime()) {
          const instant = now();
          if (current.startsAt <= instant) {
            throw new AppError(
              "EVENT_STARTED",
              "An event that has started cannot be rescheduled.",
            );
          }
          if (data.startsAt <= instant) {
            throw new AppError(
              "INVALID_INPUT",
              "The new start time must be in the future.",
            );
          }
        }

        return requireUniqueCode(await events.update(tx, id, data));
      });
    },
    remove(id: string) {
      return events.transaction(async (tx) => {
        if (!(await events.lockEvent(tx, id))) throw eventNotFound();
        if (
          (await events.hasBookingHistory(tx, id)) ||
          !(await events.remove(tx, id))
        ) {
          throw new AppError(
            "EVENT_HAS_BOOKINGS",
            "An event with booking history cannot be deleted.",
          );
        }
      });
    },
  };
}

function requireUniqueCode(event: Event | null) {
  if (!event)
    throw new AppError(
      "DUPLICATE_EVENT_CODE",
      "An event already uses this code.",
    );
  return event;
}

export function eventNotFound() {
  return new AppError("EVENT_NOT_FOUND", "No event was found for this ID.");
}
