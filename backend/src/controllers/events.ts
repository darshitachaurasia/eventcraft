import type { RequestHandler } from "express";
import type { Event } from "../../prisma/generated/client.ts";
import type { createEventService } from "../services/events.ts";
import { parseNewEvent } from "../validators/events.ts";

function publicEvent(event: Event) {
  return {
    ...event,
    startsAt: event.startsAt.toISOString(),
    ticketPrice: event.ticketPrice.toFixed(2),
  };
}

export function createEventController(
  events: ReturnType<typeof createEventService>,
) {
  const create: RequestHandler = async (req, res) => {
    const event = await events.create(parseNewEvent(req.body));
    res.status(201).json({ event: publicEvent(event) });
  };
  const list: RequestHandler = async (_req, res) => {
    const result = await events.listUpcoming();
    res.json({ events: result.map(publicEvent) });
  };

  return { create, list };
}
