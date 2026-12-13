# EventCraft

EventCraft is a ticket booking kata for the Incubyte assessment. Customers register, sign in, filter upcoming events, reserve tickets and manage their own bookings. Administrators create, edit and delete eligible events and add inventory. The application records booking totals in INR and does not collect payment.

**Stack:** Node.js, Express, strict TypeScript, Zod, Prisma, PostgreSQL, bcrypt and JWT. The SPA uses React, Vite, Tailwind CSS, React Router and TanStack Query. Tests use Vitest, Supertest, React Testing Library and Playwright.

[API reference](docs/specifications/API.md) ? [Architecture and transaction diagrams](docs/specifications/ARCHITECTURE.md) ? [Database diagram](docs/specifications/PERSISTENCE.md) ? [Test report](docs/specifications/TEST_REPORT_2026-12-12.md) ? [Assessment evidence matrix](docs/specifications/REQUIREMENTS_CHECKLIST.md) ? [Optional deployment runbook](docs/specifications/DEPLOYMENT.md)

## Run locally

Install Git, **Node.js 24.21.0** (see [.nvmrc](.nvmrc)), **npm 11.19.0** and PostgreSQL 17. Docker can supply PostgreSQL. Run commands from the repository root unless specified.

1. Install dependencies with `npm ci`.
2. Create empty PostgreSQL databases `eventcraft_dev` and `eventcraft_test` with a database role allowed to apply migrations. For Docker, set `POSTGRES_PASSWORD` in your shell first, run the container, and wait until it accepts connections before creating the test database.

   ```sh
   docker run --name eventcraft-db -d -p 127.0.0.1:55432:5432 -e POSTGRES_PASSWORD -e POSTGRES_USER=eventcraft -e POSTGRES_DB=eventcraft_dev -v eventcraft-pgdata:/var/lib/postgresql/data postgres:17
   docker exec eventcraft-db pg_isready -U eventcraft -d eventcraft_dev
   docker exec eventcraft-db createdb -U eventcraft eventcraft_test
   ```

3. Copy [backend/.env.example](backend/.env.example) to `backend/.env`. Uncomment and set the development values below. URL-encode special characters in database credentials. Generate a signing secret with `node -p "require('node:crypto').randomBytes(32).toString('hex')"` and keep the resulting value in the backend environment.

   | Variable            | Local value or purpose                                                                                                                             |
   | ------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------- |
   | `DATABASE_URL`      | PostgreSQL URL for `eventcraft_dev`                                                                                                                |
   | `JWT_SECRET`        | 64 hexadecimal characters from the generator above                                                                                                 |
   | `NODE_ENV`          | `development` for seeding and development reset                                                                                                    |
   | `HOST`, `PORT`      | Defaults are `127.0.0.1` and `3000`                                                                                                                |
   | `TEST_DATABASE_URL` | Dedicated loopback `eventcraft_test` URL. Export it in the shell for Playwright.                                                                   |
   | `API_PROXY_TARGET`  | Vite defaults to `http://127.0.0.1:3000`. Override in `frontend/.env` using [the frontend example](frontend/.env.example) if the API port differs. |

4. Generate Prisma Client, migrate and seed.

   ```sh
   npm run db:generate
   npm run db:migrate
   npm run db:seed
   ```

   The seed adds one bookable event, one sold-out event and one historical event. Re-running skips existing fixtures. Seed and reset are guarded for loopback `eventcraft_dev`. The destructive reset command is `npm run db:reset:dev -- --confirm-eventcraft-dev`.

5. Run `npm run dev:backend` and `npm run dev:frontend` in separate terminals. Open `http://127.0.0.1:5173`. Direct and proxied `GET /api/health` should return `{"status":"ok"}`. Register your own account, sign in and try the **Evening Jazz** fixture.

### Provision a local Admin

Register a separate account through the ordinary form. In an authorized session against the intended database, look up the normalized email and verify its UUID. Substitute that UUID in the promotion query, inspect the returned row, then sign out and sign back in for the Admin UI. Seed creates events only. [Authentication and provisioning](docs/specifications/AUTHENTICATION.md#request-flow-and-administration)

```sql
SELECT id, email, role FROM users WHERE email = '<normalized email>';
UPDATE users SET role = 'ADMIN'
WHERE id = '<verified account UUID>'::uuid AND role = 'USER'
RETURNING id, email, role;
```

## Verify and build

```sh
npm run lint
npm run format:check
npm run typecheck
npm test
npm run db:migrate:test
npm run test:db
npm run build
npx playwright install chromium
npm run test:e2e
```

Playwright starts its own API and frontend on ports 43100 and 45174. Set `PLAYWRIGHT_CHANNEL=msedge` to use an installed Edge, or `E2E_PRODUCTION=1` after building to exercise the production output, as hosted CI is configured to do. Export `TEST_DATABASE_URL` in the shell before running browser tests. For coverage and JUnit reports, use `npm run test:coverage -w backend` and `npm run test:coverage -w frontend`. The backend coverage command includes the database suite. For a manual production preview, run `npm run start:backend` and `npm run preview:frontend` in separate terminals after building.

## Screenshots

| Event discovery on mobile                                                                                                    | Confirming a booking                                                                                       |
| ---------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------- |
| [![Filtered events at 375 px](design/previews/stage-10-discovery-mobile.png)](design/previews/stage-10-discovery-mobile.png) | [![Booking options and total](design/previews/stage-10-booking.png)](design/previews/stage-10-booking.png) |

[Desktop event discovery](design/previews/stage-10-discovery-desktop.png) ? [My Bookings](design/previews/stage-10-bookings-tablet.png) ? [Admin seat management](design/previews/stage-10-admin-seats.png) ? [Asset attribution](design/guidelines/ASSET_SOURCES.md)

## My AI Usage

### Tools used

- **ChatGPT** supported early project planning, architecture, and design discussions.
- **Codex** assisted with requirements, implementation, tests, verification, and documentation in the workspace.

### Use by stage

- **Stage 0** — Codex organized session evidence and drafted the requirements checklist and development workflow.
- **Stage 1** — Codex implemented the approved architecture scaffold, smoke tests, and CI configuration.
- **Stage 2** — Codex drafted persistence decisions, wrote the constraint tests, implemented the Prisma schema and migration, and verified them against PostgreSQL.
- **Stage 3** — Codex implemented and tested registration, login, JWT verification, role checks, and authentication throttling, and documented the browser session contract.
- **Stage 4** — Codex implemented and tested the five protected event routes and documented search semantics, authorization, and database-backed update and deletion rules.
- **Stage 5** — Codex implemented purchases, seat additions, private booking history, and cancellation. Coordinated PostgreSQL tests checked lock ordering, inventory reconciliation, and rollback. [Booking API and verification](docs/specifications/BOOKINGS.md)
- **Stage 6** — Codex compared the supplied visual references, authored original SVG illustrations and accessible UI primitives, measured contrast, and verified the development preview. [Design system and review](design/guidelines/DESIGN_SYSTEM.md#9-stage-6-reference-observations)
- **Stage 7** — Codex built the real customer and Admin journeys, added component and browser tests, and captured responsive screens from the API-backed app. [Frontend integration](docs/specifications/FRONTEND.md)
- **Stage 8** — Codex reproduced task failures in Edge and component tests, refined search, session, booking and admin feedback, and captured before-and-after screens. [Stage 8 review](docs/specifications/STAGE_8_REVIEW.md)
- **Stage 9** — Codex audited assessment coverage, reproduced and fixed the JSON charset and clean-checkout defects, and verified the production journeys and test reporting. [Stage 9 test report](docs/specifications/TEST_REPORT_2026-12-12.md)

- **Stage 10** — Codex prepared the reviewer setup, consolidated the API and deployment documentation, captured the production UI, and audited the submission evidence.

### Owner review and workflow impact

The owner confirmed Git was configured and authorized Stage 1, explicitly approved the Stage 1 scaffold and Stage 2 persistence decisions, and directed later stages in sequence. After the Stage 6 visual review, the owner approved proceeding with the Stage 7 frontend integration. For submission, the owner chose the public GitHub option and asked that this account cover the work and approvals across all stages.

AI assistance helped turn requirements into testable slices and review notes. The tests corrected two Stage 4 implementation errors: a valid minute-precision timestamp initially failed, and malformed URL encoding initially returned a server error. Stage 9 also reproduced and corrected the unsupported JSON charset response and a Windows clean-checkout formatting failure.

### Original session evidence and co-authorship

npm run dev:backend
The [session index](prompts/INDEX.md) tracks original history and pending evidence. Codex-created commits from Stage 1 onward use the assessment's trailer. The existing Stage 0 commit `7c0d252` and the intervening commit `a698a87` that contains Stage 8 work lack the trailer. Both are preserved in the original history.
