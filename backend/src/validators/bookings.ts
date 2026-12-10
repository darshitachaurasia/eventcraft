import { z } from "zod";
import { AppError } from "../errors/app-error.ts";
import { MAX_SEAT_COUNT } from "../utils/seat-count.ts";

const positiveQuantity = z.number().int().min(1).max(MAX_SEAT_COUNT);
const bookingRequest = z.strictObject({ tickets: positiveQuantity });
const seatIncrease = z.strictObject({ seats: positiveQuantity });

export function parseTickets(input: unknown) {
  const result = bookingRequest.safeParse(input);
  if (!result.success) {
    throw new AppError(
      "INVALID_INPUT",
      `Send a tickets integer from 1 to ${MAX_SEAT_COUNT}.`,
    );
  }
  return result.data.tickets;
}

export function parseSeatIncrease(input: unknown) {
  const result = seatIncrease.safeParse(input);
  if (!result.success) {
    throw new AppError(
      "INVALID_INPUT",
      `Send a seats integer from 1 to ${MAX_SEAT_COUNT}.`,
    );
  }
  return result.data.seats;
}
