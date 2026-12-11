# EventCraft assessment checklist

Page numbers count from the first page of the [assessment PDF](../requirements/Event%20Ticket%20Booking%20System%20Incubyte%20Assessment.pdf). Evidence cells name the expected evidence and remain pending until a test, commit, or artifact is linked. Stage numbers follow the sequence in [AGENTS.md](../../AGENTS.md).

## API contracts

All 11 routes come from PDF p. 1. The PDF groups events and bookings as protected. The proposed interpretation for event reads is in the [stage 0 review](STAGE_0_REVIEW.md).

| Requirement | PDF | Observable acceptance example | Stage | Evidence to link |
| --- | --- | --- | --- | --- |
| POST `/api/auth/register` | 1 | A valid new account can log in. A public request cannot create an Admin. | 3 | [PostgreSQL registration integration tests](../../backend/test/auth.db.test.ts) |
| POST `/api/auth/login` | 1 | Valid credentials return a usable token. Invalid credentials are rejected. | 3 | [PostgreSQL login and token integration tests](../../backend/test/auth.db.test.ts) |
| POST `/api/events` | 1 | An Admin creates a valid event. A User and an unauthenticated caller are denied. | 4 | [Creation and permissions tests](../../backend/test/events.db.test.ts) |
| GET `/api/events` | 1 | An authenticated caller sees upcoming events. Past events are excluded. | 4 | [Listing and authentication tests](../../backend/test/events.db.test.ts) |
| GET `/api/events/search` | 1 | Queries by name, venue, category, date range, and price range each return matching events. Access requires authentication. | 4 | [Search contract and example](EVENTS.md#search) and [integration tests](../../backend/test/events.db.test.ts) |
| PUT `/api/events/:id` | 1 | An Admin changes an event's metadata. A User and an unauthenticated caller are denied. | 4 | [Update and permissions tests](../../backend/test/events.db.test.ts) |
| DELETE `/api/events/:id` | 1 | An Admin deletes an eligible event. A User and an unauthenticated caller are denied. | 4 | [Deletion policy and permissions tests](../../backend/test/events.db.test.ts) |
| POST `/api/events/:id/book` | 1 | An authenticated User requests two tickets for an upcoming event with sufficient seats. A booking is saved and availability drops by two. An unauthenticated caller is denied. | 5 | [Purchase tests](../../backend/test/bookings.db.test.ts) |
| POST `/api/events/:id/add-seats` | 1 | An Admin adds 50 available seats. A User and an unauthenticated caller are denied. | 5 | [Seat-addition tests](../../backend/test/bookings.db.test.ts) |
| GET `/api/bookings/me` | 1 | A signed-in caller sees their own bookings. Another account's bookings are absent. An unauthenticated caller is denied. | 5 | [Booking history tests](../../backend/test/bookings.db.test.ts) |
| POST `/api/bookings/:id/cancel` | 1–2 | The booking owner cancels an eligible booking and seats return. Another account, including an Admin acting on someone else's booking, is denied. | 5 | [Cancellation tests](../../backend/test/bookings.db.test.ts) |

## Data and behavior

| Requirement | PDF | Observable acceptance example | Stage | Evidence to link |
| --- | --- | --- | --- | --- |
| Persistent database and event fields | 1 | An event survives API restart with its unique ID, code, name, venue, category, date and time, ticket price, and available seats. | 2, 4 | [Stage 2 migration and constraint tests](PERSISTENCE.md). API restart evidence pending stage 4. |
| Token-based access | 1 | An absent, invalid, or expired token cannot authorize protected actions. | 3 | [Middleware test-app coverage](../../backend/test/auth.db.test.ts). Domain-route wiring follows in stages 4–5. |
| Unique event code | 1–2 | Creating or updating to another event's code returns a clear error and leaves existing data intact. | 2, 4 | [Database checks](../../backend/test/persistence.db.test.ts) and [create/update conflict tests](../../backend/test/events.db.test.ts). |
| Ticket quantity and availability | 2 | Zero, fractions, and quantities above available inventory are rejected with a clear error. Availability stays unchanged. | 5 | [Quantity and inventory tests](../../backend/test/bookings.db.test.ts) |
| Past events | 2 | A booking request for an event that already started is rejected and inventory stays unchanged. | 5 | [Exact-start test](../../backend/test/bookings.db.test.ts) |
| Booking record | 2 | Two tickets at 12.50 create a confirmed record with owner, event, quantity, total 25.00, and booking timestamp. A later price change preserves the booked total. | 5 | [Price snapshot tests](../../backend/test/bookings.db.test.ts) |
| Cancellation eligibility and restoration | 2 | Cancellation before start changes status to cancelled and restores the original quantity. Repeating cancellation or cancelling at/after start leaves inventory unchanged. | 5 | [Restoration tests](../../backend/test/bookings.db.test.ts) |
| Inventory integrity | 2 (business outcomes); AGENTS.md §4 (verification) | Competing requests cannot oversell or restore seats twice. A failed transaction leaves records and inventory consistent. | 5 | [Coordinated race and rollback evidence](BOOKINGS.md#transaction-and-race-verification) |

## SPA and design

| Requirement | PDF | Observable acceptance example | Stage | Evidence to link |
| --- | --- | --- | --- | --- |
| HTML5, CSS3, Tailwind and React SPA | 2 | The app builds and presents responsive views at mobile and desktop widths. | 6–8 | [Stage 7 browser and component evidence](FRONTEND.md) |
| Registration and login forms | 2 | A visitor creates an account, signs in, and can recover from a validation error. | 7 | [Stage 7 browser and component evidence](FRONTEND.md) |
| Upcoming events homepage or dashboard | 2 | The event view shows persisted upcoming events from the API. | 7 | [Stage 7 browser and component evidence](FRONTEND.md) |
| Search and filters | 2 | A user filters events and sees the result list reflect the search criteria. | 7 | [Stage 7 browser and component evidence](FRONTEND.md) |
| Booking control and quantity selection | 2 | The user selects a quantity and books an available event. Booking controls are disabled for sold-out or started events. | 7–8 | [Stage 7 browser and component evidence](FRONTEND.md) |
| My Bookings and cancellation | 2 | The signed-in user's records appear and only eligible bookings offer cancellation. | 7–8 | [Stage 7 browser and component evidence](FRONTEND.md) |
| Admin event management | 2 | An Admin creates, edits, deletes an eligible event, and adds seats through the UI. | 7–8 | [Stage 7 browser and component evidence](FRONTEND.md) |
| Visual quality and responsiveness | 2 | Critical journeys remain readable and usable across mobile and desktop. | 6, 8–9 | Pending — visual review and screenshots |

## Workflow and submission

| Requirement | PDF | Observable acceptance example | Stage | Evidence to link |
| --- | --- | --- | --- | --- |
| Real TDD and meaningful coverage | 2 | History shows a meaningful first failure, the smallest passing change, and subsequent refactoring where useful. | 1–9 | Pending — commit IDs and test results |
| Clean code and frequent descriptive commits | 2–3 | Review shows readable names, focused code, and commits that explain incremental work. | 1–10 | Pending — review and Git log |
| Fresh kata repository and original work | 4 | The root commit genuinely follows assessment receipt, and the work originates in this kata. | 0–1, 10 | Pending — owner receipt confirmation and root commit |
| AI co-authorship | 3 | Each AI-assisted commit ends with two empty lines followed by a trailer naming the actual tool. | 0–10 | Pending — raw commit messages |
| Complete AI evidence | 3–4 | Every session, including planning and design, resolves to its original export, public share link, or complete tool-named copy when export/storage is unavailable. | 0–10 | Pending — prompts index and reviewer-access checks |
| README and interview readiness | 3 | README explains the project and local backend/frontend setup, includes final screenshots and **My AI Usage**, and records tools, uses, and the owner's verified reflection. | 9–10 | Pending — README and screenshots |
| Actual test report | 3 | Report contains suite commands and actual outcomes from the submitted revision. | 9–10 | Pending — test report |
| Submit a public Git repository link or Git bundle | 3–4 | Reviewer can open the public repository, or the uploaded bundle verifies and contains all committed work. | 10 | Pending — public link or bundle verification and upload |
| Live deployment (optional) | 4 | If pursued, the link opens a running application. | 10 | Optional — deployment link |
