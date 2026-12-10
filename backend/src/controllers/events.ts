import type { RequestHandler } from "express";
import type { Event } from "../../prisma/generated/client.ts";
import type { createEventService } from "../services/events.ts";
import { parseSeatIncrease } from "../validators/bookings.ts";
import {
  parseEventId,
  parseEventSearch,
  parseEventUpdate,
  parseNewEvent,
} from "../validators/events.ts";

function publicEvent(event: Event) {
  return {
    id: event.id,
    code: event.code,
    name: event.name,
    venue: event.venue,
    category: event.category,
    startsAt: event.startsAt.toISOString(),
    ticketPrice: event.ticketPrice.toFixed(2),
    availableSeats: event.availableSeats,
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

  const search: RequestHandler = async (req, res) => {
    const result = await events.listUpcoming(parseEventSearch(req.query));
    res.json({ events: result.map(publicEvent) });
  };

  const update: RequestHandler = async (req, res) => {
    const event = await events.update(
      parseEventId(req.params.id),
      parseEventUpdate(req.body),
    );
    res.json({ event: publicEvent(event) });
  };

  const remove: RequestHandler = async (req, res) => {
    await events.remove(parseEventId(req.params.id));
    res.status(204).end();
  };

  const addSeats: RequestHandler = async (req, res) => {
    const event = await events.addSeats(
      parseEventId(req.params.id),
      parseSeatIncrease(req.body),
    );
    res.json({ event: publicEvent(event) });
  };

  return { create, list, search, update, remove, addSeats };
}
