# Stage 3 authentication contract

## Public API

Requests use JSON with exactly two fields, `email` and `password`. Both routes send `Cache-Control: no-store`.

| Route                     | Success                                                                                       | Expected errors                                                                                                                     |
| ------------------------- | --------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------- |
| `POST /api/auth/register` | `201` with `{ user: { id, email, role } }`; the caller can then log in.                       | `400 INVALID_INPUT` for invalid input or extra fields, including `role`. `409 EMAIL_ALREADY_REGISTERED` for a normalized duplicate. |
| `POST /api/auth/login`    | `200` with `{ user: { id, email, role }, accessToken, tokenType: "Bearer", expiresIn: 900 }`. | `400 INVALID_INPUT` for invalid input. `401 INVALID_CREDENTIALS` with the same message for an unknown address and a wrong password. |

Malformed JSON receives `400`, bodies over 8 KiB receive `413`, unsupported JSON charsets receive `415`, and throttled requests receive `429 RATE_LIMITED` with `Retry-After`. Errors use `{ error: { code, message } }`. Auth rate limits are per client IP and route over 15 minutes, at 10 requests for registration and 30 for login. The limiter runs before body parsing and bcrypt. The current in-memory store is per API process. Configure trusted ingress explicitly before relying on client IPs behind a proxy, and use a shared limiter store for a multi-instance deployment.

The email is trimmed, restricted to printable ASCII without internal whitespace, lowercased in full, and validated as an email of at most 254 characters. Passwords keep their exact string contents and require 12 or more Unicode code points, well-formed Unicode, a maximum of 72 UTF-8 bytes, and no NUL. bcrypt uses cost 12 with a fresh salt per account, and unknown addresses perform a dummy comparison at the same cost. The byte ceiling avoids bcrypt truncation. [bcrypt documentation](https://github.com/kelektiv/node.bcrypt.js/#security-issues-and-concerns)

## Sessions and browser transport

- **Login** — After successful login, keep the bearer token and public user in memory in the Stage 7 auth provider. Send `Authorization: Bearer <token>` only to the configured same-origin API. Use HTTPS in production. Keep tokens out of URLs, persistent browser storage, logs, and frontend query caches.
- **Reload and expiry** — A full reload or closing the tab clears the in-memory session. At 15 minutes or on an authentication `401`, clear the session and ask the user to sign in. Frontend expiry handling is for UX, and the API verifies the token on every protected request.
- **Logout** — Clear the token, public user, and user-specific cached results. A copied bearer token can still be used until expiry while the account exists and the signing secret remains valid. In-memory storage reduces persistence, and JavaScript running through an XSS flaw can still use or expose the token.
- **Browser origin** — Vite proxies `/api` locally. Production should use the same-origin proxy described in the README. The API does not set auth cookies or enable credentialed CORS. The browser attaches the bearer header in application code.

Both auth routes come from the assessment. This flow adds zero session endpoints.

## Request flow and administration

The auth router applies throttling and JSON parsing. Controllers validate with Zod and translate results to HTTP. The auth service hashes or verifies credentials and issues JWTs. The user repository reads and writes through Prisma. Registration lets PostgreSQL resolve concurrent inserts against the normalized unique email, translates the conflict to `409`, and uses the database's `USER` default. Responses expose exactly `id`, `email`, and `role` for users.

`JWT_SECRET` must be 32 random bytes encoded as 64 hexadecimal characters. The server validates it and `DATABASE_URL` at startup. JWTs are signed and verified with HS256, issuer `eventcraft`, and audience `eventcraft-api`. The reusable `createAuthentication` middleware verifies the signature, algorithm, claims, and expiration, then looks up the UUID subject in PostgreSQL. It attaches the public account as `req.authUser`. `requireAdmin` runs after authentication and checks the current database role. An invalid, missing, expired, or deleted-account token receives `401` with a Bearer challenge. A valid user lacking the required permission receives `403`.

An authorized database operator provisions an administrator by verifying an existing registered account and updating its role by UUID through privileged database access. Keep that operation out of the public API and use the normal password registration path for the account. For example, in an authorized database session, substitute the verified UUID and inspect the returned row:

```sql
UPDATE users SET role = 'ADMIN'
WHERE id = '<verified account UUID>'::uuid AND role = 'USER'
RETURNING id, email, role;
```

Promotion and demotion take effect on the next protected request with an existing token. The token asserts user identity and carries no role. Login's returned role is a UI snapshot. Signing in again refreshes that snapshot.

## Assessment permission matrix

| Route                            | Guest  | User                      | Admin                     |
| -------------------------------- | ------ | ------------------------- | ------------------------- |
| `POST /api/auth/register`        | Public | Public                    | Public                    |
| `POST /api/auth/login`           | Public | Public                    | Public                    |
| `GET /api/events`                | 401    | Allowed                   | Allowed                   |
| `GET /api/events/search`         | 401    | Allowed                   | Allowed                   |
| `POST /api/events`               | 401    | 403                       | Allowed                   |
| `PUT /api/events/:id`            | 401    | 403                       | Allowed                   |
| `DELETE /api/events/:id`         | 401    | 403                       | Allowed                   |
| `POST /api/events/:id/add-seats` | 401    | 403                       | Allowed                   |
| `POST /api/events/:id/book`      | 401    | Allowed                   | Allowed                   |
| `GET /api/bookings/me`           | 401    | Own records               | Own records               |
| `POST /api/bookings/:id/cancel`  | 401    | Own eligible booking only | Own eligible booking only |

The [event routes](EVENTS.md) and [booking routes](BOOKINGS.md) use these guards. Cancellation checks ownership using the authenticated user ID even for Admin and applies the eligibility cutoff from the [persistence decisions](PERSISTENCE.md). The Stage 3 authorization tests exercise the real middleware in a separate Express app.

## Stage 3 verification

| Test-first slice          | Observed red                                                                                                               |
| ------------------------- | -------------------------------------------------------------------------------------------------------------------------- |
| Registration (`2a3c9fd`)  | Six cases received `404` before the route existed.                                                                         |
| Login (`d20a2a3`)         | Two cases received `404` while registration stayed green.                                                                  |
| Authorization (`14ff642`) | Ten cases exposed the missing checks in the test app, including absent user context and missing `401` and `403` responses. |
| Rate limiting (`523cab7`) | Two cases continued returning `400` beyond each intended threshold.                                                        |

Locally, `npm ci`, `npm run db:generate`, `npm run db:migrate:test`, formatting, lint, type checks, `npm test` (two smoke tests), `npm run test:db` (20 authentication and 13 persistence tests), and both builds passed. Both `npm run dev:backend` and `npm run start:backend` served live health, register, and login requests against PostgreSQL. The compiled server rejected an invalid signing secret without echoing its value. Hosted CI remains unverified.
