# EventCraft REST API

Use JSON for request bodies and `Authorization: Bearer <accessToken>` on protected routes. Protected endpoints return `401 UNAUTHENTICATED` for a missing, invalid or expired token. Access violations return `403 FORBIDDEN`. IDs are UUIDs. Errors use `{"error":{"code":"...","message":"..."}}`. Invalid JSON or fields return `400 INVALID_INPUT`, oversized JSON returns `413 BODY_TOO_LARGE`, and unsupported JSON charsets return `415 UNSUPPORTED_MEDIA_TYPE`.

| Method and path                  | Access        | Request                            | Success                                                   | Important additional errors                                                                    |
| -------------------------------- | ------------- | ---------------------------------- | --------------------------------------------------------- | ---------------------------------------------------------------------------------------------- |
| POST `/api/auth/register`        | Public        | `{email,password}`                 | 201 `{user}`                                              | 409 `EMAIL_ALREADY_REGISTERED`, 429 `RATE_LIMITED`                                             |
| POST `/api/auth/login`           | Public        | `{email,password}`                 | 200 `{user,accessToken,tokenType:"Bearer",expiresIn:900}` | 401 `INVALID_CREDENTIALS`, 429 `RATE_LIMITED`                                                  |
| POST `/api/events`               | Admin         | Event fields plus `availableSeats` | 201 `{event}`                                             | 409 `DUPLICATE_EVENT_CODE`                                                                     |
| GET `/api/events`                | Signed in     | No body                            | 200 `{events:[...]}`                                      | Common authentication errors                                                                   |
| GET `/api/events/search`         | Signed in     | Optional search parameters below   | 200 `{events:[...]}`                                      | 400 `INVALID_INPUT` for malformed filters                                                      |
| PUT `/api/events/:id`            | Admin         | All event fields without inventory | 200 `{event}`                                             | 404 `EVENT_NOT_FOUND`, 409 `DUPLICATE_EVENT_CODE` or `EVENT_STARTED`                           |
| DELETE `/api/events/:id`         | Admin         | No body                            | 204, empty body                                           | 404 `EVENT_NOT_FOUND`, 409 `EVENT_HAS_BOOKINGS`                                                |
| POST `/api/events/:id/book`      | Signed in     | `{"tickets":2}`                    | 201 `{booking}`                                           | 404 `EVENT_NOT_FOUND`, 409 `INSUFFICIENT_SEATS` or `EVENT_STARTED`                             |
| POST `/api/events/:id/add-seats` | Admin         | `{"seats":50}`                     | 200 `{event}`                                             | 404 `EVENT_NOT_FOUND`, 409 `INVENTORY_LIMIT`                                                   |
| GET `/api/bookings/me`           | Signed in     | No body                            | 200 `{bookings:[...]}`                                    | Common authentication errors                                                                   |
| POST `/api/bookings/:id/cancel`  | Booking owner | No body                            | 200 `{booking}`                                           | 404 `BOOKING_NOT_FOUND`, 409 `EVENT_STARTED`, `BOOKING_ALREADY_CANCELLED` or `INVENTORY_LIMIT` |

Event writes require `code`, `name`, `venue`, `category`, `startsAt` and `ticketPrice`. Create also requires integer `availableSeats`. The returned event has those fields plus its UUID `id`. User responses contain `id`, `email` and `role`. Booking responses contain `id`, `event`, `quantity`, `unitPrice`, `totalPrice`, `bookedAt` and `status`; the embedded event contains display details without mutable prices or inventory. [Auth details](AUTHENTICATION.md) ... [Event fields](EVENTS.md) ... [Booking details](BOOKINGS.md)

## Examples

**Combined search.** With the local seed and a signed-in bearer token:

```http
GET /api/events/search...name=jazz&venue=riverside&category=Concert&startDate=2035-03-15&endDate=2035-03-15&minPrice=1000&maxPrice=1250
Authorization: Bearer <accessToken>
```

This returns the upcoming `DEV-JAZZ` event. Filters combine with AND. Name and venue match literal substrings, category matches exact text, and matching ignores case. Date filters use UTC calendar days with both specified days included. Price bounds are inclusive and can be omitted independently. Upcoming results sort by start then ID, and include sold-out events.

**Final-seat conflict.** Two signed-in users each send `POST /api/events/<event-id>/book` with `{"tickets":1}` when one seat remains. The first successful request receives `201` with a confirmed booking. The other receives `409`:

```json
{
  "error": {
    "code": "INSUFFICIENT_SEATS",
    "message": "There are not enough available seats."
  }
}
```

**Cancellation.** Before the event starts, the booking owner sends `POST /api/bookings/<booking-id>/cancel` with the bearer header and an empty body. A confirmed two-ticket booking returns `200` with `booking.status: "CANCELLED"` and both seats restored. Repeating the request returns `409 BOOKING_ALREADY_CANCELLED` with no further change.

## Domain policies

- Prices are exact decimal strings in INR. Bookings save the unit price and total at purchase. Later event edits leave these historical amounts intact.
- Timestamp inputs require an explicit UTC offset or `Z`, and the API emits UTC timestamps. The UI displays event times in IST. At the exact start instant the event counts as started for booking and cancellation.
- Ticket counts and additions must be positive whole JSON numbers. Only creation sets initial inventory. Use the dedicated addition operation after creation. Inventory limits preserve room to restore outstanding confirmed tickets.
- Event deletion requires no booking history, including cancelled bookings. Cancellation is owner-only even for Admins. Identical booking requests can be separate purchases.
