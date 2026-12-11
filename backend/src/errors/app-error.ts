const statuses = {
  INVALID_INPUT: 400,
  EMAIL_ALREADY_REGISTERED: 409,
  INVALID_CREDENTIALS: 401,
  UNAUTHENTICATED: 401,
  FORBIDDEN: 403,
  DUPLICATE_EVENT_CODE: 409,
  EVENT_NOT_FOUND: 404,
  EVENT_STARTED: 409,
  EVENT_HAS_BOOKINGS: 409,
  INSUFFICIENT_SEATS: 409,
  INVENTORY_LIMIT: 409,
  BOOKING_NOT_FOUND: 404,
  BOOKING_ALREADY_CANCELLED: 409,
} as const;

export class AppError extends Error {
  readonly code: keyof typeof statuses;
  readonly status: number;

  constructor(code: keyof typeof statuses, message: string) {
    super(message);
    this.code = code;
    this.status = statuses[code];
  }
}
