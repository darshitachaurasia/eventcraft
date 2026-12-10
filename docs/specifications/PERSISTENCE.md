# Stage 2 persistence decisions

The [assessment](../requirements/Event%20Ticket%20Booking%20System%20Incubyte%20Assessment.pdf) requires durable users, events, and bookings. The schema uses UUIDs with PostgreSQL defaults. Roles are `USER` and `ADMIN`. Guests have no authenticated account context. Only a controlled process will create administrators.

```mermaid
erDiagram
    USER ||--o{ BOOKING : owns
    EVENT ||--o{ BOOKING : receives
    USER {
        uuid id PK
        varchar email UK
        text password_hash
        enum role
    }
    EVENT {
        uuid id PK
        varchar code UK
        text name
        text venue
        text category
        timestamptz starts_at
        numeric ticket_price
        integer available_seats
    }
    BOOKING {
        uuid id PK
        uuid owner_id FK
        uuid event_id FK
        integer quantity
        numeric unit_price
        numeric total_price
        timestamptz booked_at
        enum status
    }
```

## Storage and API contract

- Trim login emails and lowercase the whole ASCII address before lookup or insert. Validate syntactic email and the 254-character limit at the API boundary. The database enforces uniqueness and checks for printable ASCII, no whitespace, and lowercase. Dots and plus tags keep their meaning. Store only a password hash supplied by the authentication layer.
- Trim event codes and uppercase ASCII letters. Allow one to 32 characters in alphanumeric groups separated by single hyphens, such as `JAZZ-2027`. The database checks canonical form and uniqueness. The API will translate duplicate codes into a clear conflict even when two requests race.
- Store event and paid unit prices as `numeric(12,2)`, and paid totals as `numeric(22,2)` to accommodate the largest unit price times a PostgreSQL integer quantity. The API accepts decimal strings with up to two fractional digits and returns decimal strings with two digits, such as `"1250.00"`. Reject excess precision before writing. Use Prisma Decimal for arithmetic. Display INR (₹), including the currency label where needed. INR is a product choice for review.
- Record both unit price and total at purchase. The unit price makes receipts and audits clear after an event price edit. A database check ties total to unit price times quantity. The service will treat both values and the booking's owner and event as immutable. Cancellation changes status only on the booking.
- Store start and booking instants as `timestamptz(3)`. Accept an ISO 8601 timestamp with an explicit UTC offset or `Z` and at most millisecond precision. Return UTC ISO 8601 strings with `Z`. An offset identifies an instant. A viewer's display timezone is a presentation choice. For date-only search filters, interpret the first and last day in UTC, using an inclusive first midnight and exclusive midnight after the last day. The frontend should label that basis if it exposes date-only filters.
- Use one injected application clock in time-sensitive services. Sample it once after acquiring the relevant row locks. Booking and cancellation require `startsAt > now`. Exactly equal means the event has started. The booking timestamp uses the same sampled instant. Tests can inject fixed instants, including equality. Upcoming reads sample once per query. The schema uses explicit booking timestamps so a separate database default cannot disagree with the clock.

## Inventory and history

Event creation supplies initial seats. A general event PUT rejects any inventory field with a validation error, even if its value matches the current count. The admin edit form must omit inventory fields and offer seat additions through the dedicated action. That action increments the locked current count. Admins cannot directly edit or decrease inventory under this contract. Stale metadata forms therefore cannot restore sold seats.

Delete events only when they have no bookings of any status. Both booking foreign keys use `RESTRICT` to prevent deleting an event or owner with booking history. Translate event deletion blocked by history into a conflict. Price edits affect subsequent bookings. Start-time edits on upcoming events may affect existing holders' cancellation cutoff, so the admin flow should make a reschedule explicit. The service should reject rescheduling a started event and require a future new instant for rescheduling.

Indexes support actual assessment access paths. `events(starts_at, id)` supports upcoming lists and date-range searches ordered by start and ID. `bookings(owner_id, booked_at DESC, id DESC)` supports stable most-recent-first My Bookings and owner foreign-key lookups. `bookings(event_id)` supports history checks and the event foreign key. Code and email have unique indexes. Text or price indexes can be evaluated against real query plans once search exists.

## Transaction strategy for the feature stages

Use short interactive Prisma transactions at PostgreSQL `READ COMMITTED`. Take an event row lock with a parameterized `SELECT ... FOR UPDATE` before any state-dependent event decision. Use the same transaction client for locking, checks, and writes. Never call external services while holding the lock.

1. **Booking.** Lock the event, sample the clock, and validate its current start and seats. Snapshot its locked price, decrement seats, and insert the purchase within the same transaction.
2. **Cancellation.** Read the booking's immutable event ID without locking. Lock the event, then lock and reread the booking. Recheck ownership, confirmed status, and the start cutoff. Mark cancelled and increment seats in the same transaction. The second cancellation sees the committed status and cannot increment again.
3. **Seat additions, event edits, and deletes.** Lock the event first. Add seats using the current count and validate integer bounds. Apply metadata edits or check history before deletion. A racing booking either sees the committed new price or start time, or completes first using the prior locked values. The foreign key also prevents deleting a referenced event.

The lock order is event first, booking second. If a future operation needs multiple event rows, acquire event locks in ascending UUID order. Constraint errors, timeouts, and other transaction failures roll back the entire attempted change, including any prior seat delta. Service tests in the booking stage will exercise rollback and competing transactions through the real entry points.

**Rejected alternative.** Reading available seats and later writing a computed absolute count without a lock lets concurrent purchasers act on the same snapshot. A conditional seat decrement alone can protect inventory, but coordinating the start instant, price snapshot, cancellation, and admin changes still requires a shared serialization rule. The event row lock provides that rule and leaves independent events free to proceed concurrently.

## Stage 2 verification

- Red commit `1bf716d` recorded 13 failures against empty PostgreSQL 17.11 because the tables were absent. Prisma applied the initial migration to empty test and development databases. The same 13 tests passed afterward, including duplicate codes (`23505`), negative inventory (`23514`), and orphan booking owner and event IDs (`23503`).
- `npm ci`, `npm run db:generate`, `prisma validate`, and the Prisma datasource-to-schema diff passed. Prisma reported no schema difference. The raw SQL tests verify the check constraints that Prisma's schema does not represent.
- `npm run db:seed` inserted three events on its first run and zero on its second. The seed and reset refused the test database as a development target. Reset refused a missing confirmation and seed refused production mode.
- `npm run format:check`, `npm run lint`, `npm run typecheck`, `npm test` (two smoke tests), `npm run test:db` (13 tests), and `npm run build` passed locally. The workflow defines a dedicated PostgreSQL service for GitHub Actions. Hosted execution is pending.
