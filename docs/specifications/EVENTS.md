# Stage 4 event API

All five routes use the Stage 3 bearer guard. The API checks the current database role before allowing Admin writes.

| Route                    | Permission    | Success                        |
| ------------------------ | ------------- | ------------------------------ |
| `POST /api/events`       | Admin         | `201` with `{ event }`         |
| `GET /api/events`        | Authenticated | `200` with `{ events: [...] }` |
| `GET /api/events/search` | Authenticated | `200` with `{ events: [...] }` |
| `PUT /api/events/:id`    | Admin         | `200` with `{ event }`         |
| `DELETE /api/events/:id` | Admin         | `204` with an empty body       |

## Event writes and responses

The event response contains `id`, `code`, `name`, `venue`, `category`, `startsAt`, `ticketPrice`, and `availableSeats`. The database assigns the UUID. Requests use the following allowlist.

| Field                       | POST                                                                                                                   | PUT                                                                                                                                      |
| --------------------------- | ---------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| `code`                      | Required. Trim and uppercase the ASCII code. Use 1–32 alphanumeric characters or hyphen-separated alphanumeric groups. | Required. An event can retain its own normalized code.                                                                                   |
| `name`, `venue`, `category` | Required. Trimmed nonblank text, up to 160 UTF-16 code units each.                                                     | Required. Same rules.                                                                                                                    |
| `startsAt`                  | Required. ISO 8601 timestamp with explicit offset or `Z`, at most millisecond precision, and a strictly future start.  | Required. An unchanged instant permits metadata edits. A reschedule requires both the existing and requested starts to be in the future. |
| `ticketPrice`               | Required. Non-negative decimal string with up to ten whole digits and two fractional digits. Zero is valid.            | Required. Same rules.                                                                                                                    |
| `availableSeats`            | Required. JSON integer from 0 to 2,147,483,647.                                                                        | Rejected even when equal to current inventory. Seat additions use the Stage 5 operation.                                                 |

Extra body fields are rejected. Responses return UTC ISO timestamps and decimal prices formatted with two fractional digits in INR. An event starting at the sampled current time counts as started. Update and delete lock the event row in a PostgreSQL transaction. Update samples the clock after locking when evaluating a reschedule. Delete checks all booking statuses and rejects any booking history. The foreign key also protects history. PostgreSQL uniqueness is the authority for create and update conflicts.

## Search

Both list and search include strictly upcoming events, including sold-out events, ordered by `startsAt ASC, id ASC`. `/api/events/search` applies all supplied filters with AND. Supply each parameter at most once. Omit unused bounds. Repeated, unknown, blank, malformed, and reversed filters receive `400`.

| Parameter   | Matching rule                                                       |
| ----------- | ------------------------------------------------------------------- |
| `name`      | Case-insensitive literal substring.                                 |
| `venue`     | Case-insensitive literal substring.                                 |
| `category`  | Case-insensitive exact text match.                                  |
| `startDate` | `YYYY-MM-DD` in UTC, inclusive at midnight.                         |
| `endDate`   | `YYYY-MM-DD` in UTC, exclusive at midnight after the specified day. |
| `minPrice`  | Inclusive lower price bound. Same decimal format as `ticketPrice`.  |
| `maxPrice`  | Inclusive upper price bound. A value of `0` selects free events.    |

Text filters are trimmed and accept 1–160 UTF-16 code units. SQL pattern characters such as `%` and `_` match literally. Price bounds use ordinary decimal notation with unpadded whole digits, such as `0`, `0.00`, and `1250.5`. No matches return `{ "events": [] }`.

```http
GET /api/events/search?name=jazz&venue=river&category=Concert&startDate=2035-04-06&endDate=2035-04-06&minPrice=0&maxPrice=500
Authorization: Bearer <accessToken>
```

Given an upcoming `RIVER-JAZZ` Concert at River Hall on April 6, 2035 UTC priced at `"0.00"`, a jazz event at Park Hall, and a River Hall jazz concert priced at `"500.01"`, the response contains only `RIVER-JAZZ`. That result is included even when its available seats are zero.

## Errors

All errors use `{ "error": { "code": "...", "message": "..." } }`.

| Status | Code                   | Condition                                                                |
| ------ | ---------------------- | ------------------------------------------------------------------------ |
| 400    | `INVALID_INPUT`        | Invalid UUID, body, filter, or requested start.                          |
| 401    | `UNAUTHENTICATED`      | Missing or invalid bearer token, expired token, or unavailable account.  |
| 403    | `FORBIDDEN`            | Authenticated caller lacks the Admin role for a write.                   |
| 404    | `EVENT_NOT_FOUND`      | Valid event ID with no corresponding event for update or delete.         |
| 409    | `DUPLICATE_EVENT_CODE` | Another event owns the normalized code.                                  |
| 409    | `EVENT_STARTED`        | Attempt to reschedule an event that has started.                         |
| 409    | `EVENT_HAS_BOOKINGS`   | Deleting the event would discard confirmed or cancelled booking history. |

Controllers validate HTTP inputs and serialize success responses. Services enforce discovery and write policies and scope transactions. The repository owns Prisma queries, database locks, and constraint handling.

## Stage 4 verification

| Test-first slice              | Observed red                                                                                                            |
| ----------------------------- | ----------------------------------------------------------------------------------------------------------------------- |
| Create and list (`4fe75b7`)   | Twenty cases received `404` before the handlers existed.                                                                |
| Search (`90cde8a`)            | Twenty cases received `404`; the existing guest guard already returned `401`.                                           |
| Update and delete (`7bd23d4`) | Ten cases exposed the absent handlers. The preceding 41 cases stayed green.                                             |
| Input boundaries (`840fc81`)  | A minute-precision timestamp received `400` and malformed URL encoding received `500`. The latest date boundary passed. |

The final local run passed clean install, Prisma generation, test migration, formatting, lint, type checks, both builds, two smoke tests, and 87 PostgreSQL-backed tests (54 event, 20 authentication, and 13 persistence). The compiled API returned only the free, sold-out `RIVER-JAZZ` fixture for the combined search above. Hosted CI remains unverified.
