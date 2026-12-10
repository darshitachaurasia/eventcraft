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
      const event = await events.create(data);
      if (!event)
        throw new AppError(
          "DUPLICATE_EVENT_CODE",
          "An event already uses this code.",
        );
      return event;
    },
    listUpcoming(filters?: Parameters<typeof events.listUpcoming>[1]) {
      return events.listUpcoming(now(), filters);
    },
  };
}
