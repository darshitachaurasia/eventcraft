import { z } from "zod";
import { Prisma } from "../../prisma/generated/client.ts";
import { AppError } from "../errors/app-error.ts";
import { MAX_SEAT_COUNT } from "../utils/seat-count.ts";

const code = z
  .string()
  .trim()
  .max(32)
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/i)
  .toUpperCase();

const text = z
  .string()
  .trim()
  .min(1)
  .max(160)
  .refine((value) => value.isWellFormed() && !value.includes("\0"));

const price = z.string().regex(/^(?:0|[1-9][0-9]{0,9})(?:\.[0-9]{1,2})?$/);
const startsAt = z
  .union([
    z.iso.datetime({ offset: true, precision: -1 }),
    z.iso
      .datetime({ offset: true })
      .regex(
        /T[0-9]{2}:[0-9]{2}:[0-9]{2}(?:\.[0-9]{1,3})?(?:Z|[+-][0-9]{2}:[0-9]{2})$/,
      ),
  ])
  .transform((value) => new Date(value))
  .refine(
    (value) => value.getUTCFullYear() >= 1 && value.getUTCFullYear() <= 9999,
  );

const eventDetails = {
  code,
  name: text,
  venue: text,
  category: text,
  startsAt,
  ticketPrice: price,
};
const newEvent = z.strictObject({
  ...eventDetails,
  availableSeats: z.number().int().min(0).max(MAX_SEAT_COUNT),
});
const editedEvent = z.strictObject(eventDetails);
const eventId = z.uuid();
const utcDate = z.iso.date().refine((value) => !value.startsWith("0000-"));
const searchFilters = z.strictObject({
  name: text.optional(),
  venue: text.optional(),
  category: text.optional(),
  startDate: utcDate.optional(),
  endDate: utcDate.optional(),
  minPrice: price.optional(),
  maxPrice: price.optional(),
});

function parse<T>(schema: z.ZodType<T>, input: unknown, message: string): T {
  const result = schema.safeParse(input);
  if (!result.success) throw new AppError("INVALID_INPUT", message);
  return result.data;
}

export function parseNewEvent(input: unknown) {
  return parse(
    newEvent,
    input,
    "Send valid event details and non-negative integer initial seats.",
  );
}

export function parseEventUpdate(input: unknown) {
  return parse(
    editedEvent,
    input,
    "Send valid event metadata and omit inventory fields.",
  );
}

export function parseEventId(input: unknown) {
  return parse(eventId, input, "The event ID must be a UUID.");
}

export function parseEventSearch(input: unknown) {
  const { startDate, endDate, ...filters } = parse(
    searchFilters,
    input,
    "Use valid name, venue, category, UTC dates, or non-negative decimal price filters.",
  );
  if (startDate && endDate && startDate > endDate) {
    throw new AppError(
      "INVALID_INPUT",
      "The start date must be on or before the end date.",
    );
  }
  if (
    filters.minPrice &&
    filters.maxPrice &&
    new Prisma.Decimal(filters.minPrice).gt(filters.maxPrice)
  ) {
    throw new AppError(
      "INVALID_INPUT",
      "The minimum price must be at most the maximum price.",
    );
  }

  const from = startDate ? utcMidnight(startDate) : undefined;
  const before = endDate ? utcMidnight(endDate) : undefined;
  if (before) before.setUTCDate(before.getUTCDate() + 1);
  return { ...filters, from, before };
}

function utcMidnight(date: string) {
  return new Date(`${date}T00:00:00.000Z`);
}
