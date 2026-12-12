# EventCraft architecture

```mermaid
flowchart LR
    Browser["React SPA: routes, feature screens, session context"] --> Query["TanStack Query and typed API client"]
    Query --> Proxy["Same-origin /api proxy"]
    Proxy --> Routes["Express routes and authorization middleware"]
    Routes --> Controllers["Controllers and Zod validation"]
    Controllers --> Services["Domain services and transaction boundaries"]
    Services --> Repositories["Repositories and Prisma"]
    Repositories --> Database[("PostgreSQL")]
```

React keeps bearer authentication in memory and scopes and invalidates query data by session. Express loads the caller's current role from PostgreSQL, and booking services also enforce ownership. Controllers serialize HTTP responses and common error middleware returns safe error objects. Services own the clock and transactions. Repositories use the transaction's Prisma client for all locked reads and writes.

[Database ER diagram and schema decisions](PERSISTENCE.md) show how event and owner UUIDs connect bookings to events and users. Both foreign keys restrict deletion, and PostgreSQL enforces normalized unique identifiers, valid inventory and consistent booking totals.

## Booking and cancellation

```mermaid
flowchart TD
    A["Authenticated request"] --> B["Begin PostgreSQL transaction and lock event row"]
    B --> C{"Action"}
    C -->|Book| D["Check event start and availability. Read locked price."]
    C -->|Cancel| E["Lock booking row. Check owner, status, start and restoration capacity."]
    D --> F["Decrement seats and insert confirmed booking with purchase price"]
    E --> G["Mark cancelled and restore original ticket quantity"]
    F --> H["Commit both writes"]
    G --> H
    D -->|Rejected| R["Roll back"]
    E -->|Rejected| R
    F -->|Write fails| R
    G -->|Write fails| R
```

Cancellation looks up the booking's immutable event ID before locking. All inventory mutations and event edits serialize on the event row. The next waiter sees the committed availability or cancelled status. Booking pays the locked price as recorded in the booking snapshot. [Race and rollback tests](BOOKINGS.md#transaction-and-race-verification)
