# Stage 5 booking and inventory API

| Route                            | Access                                                 | Request body    | Success                                                    |
| -------------------------------- | ------------------------------------------------------ | --------------- | ---------------------------------------------------------- |
| `POST /api/events/:id/book`      | Authenticated user or Admin                            | `{"tickets":2}` | `201 {"booking": ...}`                                     |
| `POST /api/events/:id/add-seats` | Admin                                                  | `{"seats":50}`  | `200 {"event": ...}` using the [event response](EVENTS.md) |
| `GET /api/bookings/me`           | Authenticated caller, own records                      | —               | `200 {"bookings":[...]}`                                   |
| `POST /api/bookings/:id/cancel`  | Booking owner, including an Admin who owns the booking | —               | `200 {"booking": ...}`                                     |

IDs are UUIDs. Tickets and seat additions accept a whole JSON number from 1 through 2,147,483,647. Request objects for those routes accept exactly their documented field. Additions cap available seats plus confirmed ticket quantities at the same maximum, preserving room for cancellations. Cancellation also checks the availability limit in case inventory was changed outside the API.

A booking includes `id`, `quantity`, `unitPrice`, `totalPrice`, `bookedAt`, `status`, and `event` with `id`, `code`, `name`, `venue`, `category`, and `startsAt`. Event display details are current. Purchase amounts are fixed two-decimal INR strings from the original transaction. The API returns UTC timestamps and `CONFIRMED` or `CANCELLED` status. History includes both statuses, ordered by `bookedAt DESC, id DESC`. An empty history returns `{"bookings":[]}`.

Each booking POST is a separate purchase. Two deliberate purchases can succeed when capacity allows. Cancellation is a one-time state transition. A repeat returns `409 BOOKING_ALREADY_CANCELLED`.

## Errors

Errors use `{"error":{"code":"...","message":"..."}}`.

| Status | Code                                   | Condition                                                                    |
| ------ | -------------------------------------- | ---------------------------------------------------------------------------- |
| 400    | `INVALID_INPUT`                        | Malformed ID, booking quantity, or seat increase                             |
| 401    | `UNAUTHENTICATED`                      | Missing or invalid authentication                                            |
| 403    | `FORBIDDEN`                            | Seat increase by a non-Admin or cancellation by someone other than the owner |
| 404    | `EVENT_NOT_FOUND`, `BOOKING_NOT_FOUND` | Target event or booking is missing                                           |
| 409    | `EVENT_STARTED`                        | Booking or cancellation at or after the event start instant                  |
| 409    | `INSUFFICIENT_SEATS`                   | Purchase exceeds availability                                                |
| 409    | `BOOKING_ALREADY_CANCELLED`            | Booking has already been cancelled                                           |
| 409    | `INVENTORY_LIMIT`                      | Seat addition or restoration would exceed the supported limit                |

## Transaction and race verification

The event repository runs a parameterized `SELECT ... FROM events WHERE id = $1::uuid FOR UPDATE` inside a PostgreSQL `READ COMMITTED` transaction. In the final-seat case, the first buyer locks the row, checks that one seat remains, decrements it, inserts the confirmed booking, and commits. The second buyer acquires the same row lock only after that transaction completes. It reads zero seats and returns `409 INSUFFICIENT_SEATS`. The event lock also serializes price and start-time edits with purchases.

Cancellation reads the immutable event ID and then locks the event followed by the booking. It checks ownership, confirmed status, start instant, and restoration capacity under the locks. It marks the booking cancelled and restores exactly its quantity in the same transaction. A later cancellation sees the committed cancelled status.

The [PostgreSQL tests](../../backend/test/bookings.db.test.ts) use two independent Prisma pools for competing HTTP requests. A third PostgreSQL connection holds the event row until `pg_stat_activity` reports both requests waiting for a lock.

| Scenario                                            | HTTP outcomes                                  | Final database assertions                                                                                                                                                                            |
| --------------------------------------------------- | ---------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Two buyers, one remaining seat                      | One `201`; one `409 INSUFFICIENT_SEATS`        | Zero seats, one confirmed booking for the successful user                                                                                                                                            |
| Two cancellations for a two-ticket booking          | One `200`; one `409 BOOKING_ALREADY_CANCELLED` | Availability moves from 3 to 5 exactly once; one cancelled booking retains quantity 2                                                                                                                |
| Book 2 while an Admin adds 5, starting from 2 seats | Booking `201`; addition `200`                  | 5 seats remain, with one confirmed booking for quantity 2                                                                                                                                            |
| Forced failure on booking insert                    | `500 INTERNAL_ERROR`                           | The test-only trigger advances a sequence after observing the decrement, then raises an error. The sequence proves the first write occurred; final availability is back at 2 and no booking remains. |

The historical-price test purchases two tickets at `500.00`, updates the event to `650.00` through the Admin API, and verifies the booking still stores `500.00` per ticket and `1000.00` total.

## Stage 5 regression results

Local checks passed on PostgreSQL 17.11. `npm run test:db` passed 119 tests, including 32 booking tests. `npm test` passed both smoke tests. Formatting, lint, type checks, test migration verification, and both builds passed. Hosted CI remains unverified.

The failing-test commits were `1ecd612` for purchases, `ea6d54d` for seat additions, `60eee3b` for history, and `0d2810a` for cancellations.
