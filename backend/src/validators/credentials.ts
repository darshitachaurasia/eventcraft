import { z } from "zod";
import { AppError } from "../errors/app-error.ts";

const email = z
  .string()
  .trim()
  .max(254)
  .regex(/^[!-~]+$/)
  .toLowerCase()
  .pipe(z.email());

const password = z
  .string()
  .refine(
    (value) =>
      value.isWellFormed() &&
      !value.includes("\0") &&
      Buffer.byteLength(value, "utf8") <= 72 &&
      Array.from(value).length >= 12,
  );

const credentials = z.strictObject({ email, password });

export function parseCredentials(input: unknown) {
  const result = credentials.safeParse(input);
  if (!result.success) {
    throw new AppError(
      "INVALID_INPUT",
      "Send only a valid email and a password of at least 12 characters and at most 72 UTF-8 bytes.",
    );
  }
  return result.data;
}
