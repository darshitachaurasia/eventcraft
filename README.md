# EventCraft

EventCraft is an event ticket booking system for the Incubyte assessment. The React app supports registration, sign-in, event discovery, ticket purchases and cancellations, and management of upcoming events by an Admin. It uses the Express API and PostgreSQL.

## Local setup

Use Node.js **24.21.0** (pinned in `.nvmrc`) and npm **11.19.0**. Install both workspaces from the repository root using the committed root lockfile.

```sh
npm ci
```

Complete the PostgreSQL setup below and set the JWT signing secret before starting the API. Then open two terminals at the root.

```sh
npm run dev:backend
```

```sh
npm run dev:frontend
```

Open `http://127.0.0.1:5173` for the SPA. `GET http://127.0.0.1:3000/api/health` returns `{"status":"ok"}`. Vite also proxies `/api/health` to Express, so the browser can use same-origin API paths during development and local preview.

The backend validates the database URL, JWT secret, host, and port at startup. Vite validates the optional server-side `API_PROXY_TARGET` when loading its config. Update the proxy target if the backend port changes. Use a same-origin `/api` reverse proxy when hosting the built frontend alongside the API.

## Root commands

| Command                    | Purpose                                                                   |
| -------------------------- | ------------------------------------------------------------------------- |
| `npm ci`                   | Install both workspaces from the root lockfile                            |
| `npm run lint`             | Run ESLint                                                                |
| `npm run format:check`     | Check formatting with Prettier                                            |
| `npm run typecheck`        | Type-check both workspaces                                                |
| `npm test`                 | Run the backend and frontend Vitest suites                                |
| `npm run build`            | Compile the backend and bundle the frontend into each workspace's `dist/` |
| `npm run start:backend`    | Run the compiled API after building                                       |
| `npm run preview:frontend` | Preview the built SPA locally after building                              |
| `npm run test:e2e`         | Run both browser journeys against the isolated PostgreSQL database        |

For the browser suite, install Chromium with `npx playwright install chromium`. Export the local `TEST_DATABASE_URL` in the shell, run `npm run db:migrate:test`, then `npm run test:e2e` from the root. Playwright starts dedicated API and Vite processes on ports 43100 and 45174. Set `PLAYWRIGHT_CHANNEL=msedge` to use installed Edge. Set `E2E_SCREENSHOTS_DIR` to a directory to capture the review screens. To test the compiled app, run `npm run build` and set `E2E_PRODUCTION=1` before running Playwright. GitHub Actions uses this mode. Run `npm run test:coverage -w backend` and `npm run test:coverage -w frontend` for HTML coverage and JUnit results under `coverage/`. The backend command includes the PostgreSQL suite and needs the migrated test database. [Frontend integration and screenshots](docs/specifications/FRONTEND.md)

## PostgreSQL setup

Install PostgreSQL 17 locally or start a dedicated container. For Docker, set `POSTGRES_PASSWORD` in the current shell to a strong local password before running the first command. After PostgreSQL reports ready, create the isolated test database.

```sh
docker run --name eventcraft-db -d -p 127.0.0.1:55432:5432 -e POSTGRES_PASSWORD -e POSTGRES_USER=eventcraft -e POSTGRES_DB=eventcraft_dev -v eventcraft-pgdata:/var/lib/postgresql/data postgres:17
docker exec eventcraft-db createdb -U eventcraft eventcraft_test
```

For native PostgreSQL, create empty databases named `eventcraft_dev` and `eventcraft_test` with an owner that can run migrations. Copy [the backend env example](backend/.env.example) to `backend/.env`. Set `NODE_ENV=development`, `DATABASE_URL` for the development database, and `TEST_DATABASE_URL` for the test database. Use the actual local port and URL-encode special characters in credentials. Generate a separate JWT secret with `node -p "require('node:crypto').randomBytes(32).toString('hex')"` and set it as `JWT_SECRET` in that local file. Keep the file out of Git.

```sh
npm run db:generate
npm run db:migrate
npm run db:seed
npm run db:migrate:test
npm run test:db
```

Run client generation after a clean install before type-checking or building. Seeding inserts three fixed event fixtures (available, sold out, and historical) and skips existing fixtures. The database suites require the dedicated test database and clean up their writes. The health endpoint checks process liveness. The [authentication contract](docs/specifications/AUTHENTICATION.md) covers bearer sessions and permissions. The [event API contract](docs/specifications/EVENTS.md) covers routes, search filters, and errors.

For a disposable development database, `npm run db:reset:dev -- --confirm-eventcraft-dev` drops and recreates its schema by applying the migrations. It requires explicit confirmation, `NODE_ENV=development`, and the exact loopback database name `eventcraft_dev`. Seed uses the same development target guard. Test migration and tests require loopback `eventcraft_test`. The [persistence design](docs/specifications/PERSISTENCE.md) includes the ER diagram, data contracts, and transaction strategy.

## Stage 1 source tree

```text
backend/
  .env.example
  package.json
  tsconfig.json
  tsconfig.build.json
  src/
    app.ts
    server.ts
    config/env.ts
    routes/health.ts
  test/health.test.ts
frontend/
  .env.example
  index.html
  package.json
  tsconfig.json
  vite.config.ts
  src/
    main.tsx
    app/App.tsx
    pages/HomePage.tsx
    styles/index.css
  test/entry.test.tsx
```

**Request path.** `server.ts` validates configuration and listens with the Express app from `app.ts`. `GET /api/health` goes through the router mounted at `/api`. Its handler responds directly because liveness has no business or persistence dependency. Supertest imports `createApp()` and manages its own ephemeral listener.

Domain work follows routes → controllers → services → repositories → Prisma, with schema and migrations under `backend/prisma/`. Validate input with Zod at the HTTP boundary. Authentication and role checks belong in middleware, with ownership and other resource-level checks in the service. Controllers translate validated input and service results to HTTP. Central error middleware will translate known failures to safe responses. Services own transaction boundaries and pass transaction clients explicitly to repositories. Repositories own Prisma queries and reuse generated model types. Add these directories as the corresponding behavior arrives.

**Frontend dependency path.** Vite's `index.html` loads `main.tsx`, which mounts `App` and loads Tailwind. `App` creates the provider boundary for TanStack Query and React Router and currently routes `/` to `HomePage`. Add route modules under `src/routes/` when routing grows, domain code under `src/features/{auth,events,bookings,admin}/`, and route-level screens under `src/pages/`. Reserve `src/components/ui/` and `src/components/layout/` for shared primitives and layouts, `src/hooks/` and `src/contexts/` for cross-feature client concerns, `src/services/` for shared API configuration and error handling, `src/styles/` for global styles, and `src/assets/` for runtime assets. Keep feature-specific hooks and components beside their feature.

## Stage 1 verification

- Red commit `d676846` records the tests that observed HTTP 404 and a missing page heading. Both tests passed after implementation.
- Local Windows checks passed with Node.js 24.21.0 and npm 11.19.0. Ran `npm ci`, `npm run format:check`, `npm run lint`, `npm run typecheck`, `npm test` (two tests), and `npm run build`.
- Launched both development commands and both built-app commands. A local Edge check using Playwright found the visible heading and working Tailwind styles without horizontal overflow at 375, 768, and 1440 px. Direct and proxied health requests returned HTTP 200. Invalid backend port and frontend proxy settings were rejected.
- Playwright configuration discovery succeeded with zero journey tests. The hosted GitHub Actions run remains unverified.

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

### Reflection on workflow impact

AI assistance helped turn assessment requirements into acceptance tests, implementation, and review notes. Running the tests before and after each implementation slice made observed failures and fixes traceable in Git. For example, the Stage 4 database-backed tests caught a timestamp format the first implementation rejected and a malformed URL that returned the wrong status. The project owner will verify the personal reflection before submission.

### Original session evidence and co-authorship

The [session index](prompts/INDEX.md) tracks original history and pending evidence. Codex-created commits from Stage 1 onward use the assessment's trailer. The existing Stage 0 commit `7c0d252` and the intervening commit `a698a87` that contains Stage 8 work lack the trailer. Both are preserved in the original history.
