# Stage 7 frontend integration

| Page                  | Journey                                                                                                                                                      |
| --------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `/register`, `/login` | Validate credentials, register through the API, then sign in. An authenticated session returns to an allowed intended path.                                  |
| `/events`             | List upcoming events and apply name, venue, category, UTC date and INR price filters. Select a ticket count and review the total before booking.             |
| `/bookings`           | Show only the signed-in user's booking history, with historical totals and cancellation for confirmed bookings that have yet to start.                       |
| `/admin`              | Create, edit, add seats and delete upcoming events as an Admin. Editing omits inventory. PostgreSQL-backed API rules determine whether deletion is eligible. |

The Admin listing follows the [existing event read policy](EVENTS.md#search) and includes upcoming events. Event dates display in IST, the Admin editor interprets local time as IST, and search date boundaries are labeled UTC. INR displays use integer arithmetic over the API's exact decimal strings.

The [Stage 3 session contract](AUTHENTICATION.md#sessions-and-browser-transport) governs browser authentication. The bearer token remains in memory, expires on its deadline or a protected `401`, and clears on reload or sign-out. Protected redirects accept only the three internal page paths and honor the user's role. Query keys include a per-session scope. Sign-out and account changes clear cached queries and mutations. Requests for query data carry cancellation signals. Auth credentials stay in the submitting form and request.

The same-origin typed client maps API and transport failures. Successful mutations invalidate the current session scope, refreshing active screens and marking inactive event, search and booking queries stale. Confirmation reports the total returned by the booking API. A definitive inventory conflict refreshes the card and quantity limits. A lost or unreadable purchase response produces an explicit uncertain outcome with a link to check My bookings, and the UI blocks another confirmation for that event in the current view. Booking mutations run without automatic retry. A deadline timer and focus check disable booking and cancellation on an open page when the event starts.

## Browser verification

The [Playwright tests](../../frontend/test/journeys.e2e.ts) run on a migrated loopback `eventcraft_test` PostgreSQL database. They launch the actual Express server and Vite proxy, provision scoped fixtures, and remove their own rows afterward.

- Customer journey registers, signs in through a protected return path, filters events, books two tickets for ₹1,000.00, views the confirmed booking and cancels it. The database verifies 12 restored seats, quantity 2, stored total `1000.00` and `CANCELLED` status.
- Admin journey registers a test account, provisions its Admin role through PostgreSQL, signs in, creates an eight-seat event, edits its name and price, adds five seats and deletes it. The database verifies the event is gone.

### Review screens

- [Discovery at 375 px](../../design/previews/stage-7-discovery-mobile.png)
- [Booking history at 768 px](../../design/previews/stage-7-bookings-tablet.png)
- [Discovery at 1440 px](../../design/previews/stage-7-discovery-desktop.png)
- [Admin at 1440 px](../../design/previews/stage-7-admin-desktop.png)

Local verification passed formatting, lint, type checks, both builds, eleven frontend Vitest cases, one API smoke test, 119 PostgreSQL tests, and both Playwright journeys in Edge. The captures checked for horizontal overflow. GitHub Actions is configured to run the browser suite with Chromium and remains unverified as a hosted run.

The test-first commits were `d83b472` for protected sessions, `331ce0d` for discovery and booking, and `70650b1` for history and management.
