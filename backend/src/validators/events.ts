import { z } from "zod";
import { AppError } from "../errors/app-error.ts";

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
const startsAt = z.iso
  .datetime({ offset: true })
  .regex(
    /T[0-9]{2}:[0-9]{2}:[0-9]{2}(?:\.[0-9]{1,3})?(?:Z|[+-][0-9]{2}:[0-9]{2})$/,
  )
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
  availableSeats: z.number().int().min(0).max(2_147_483_647),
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
