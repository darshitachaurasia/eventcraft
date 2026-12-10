# EventCraft

EventCraft is an event ticket booking system for the Incubyte assessment. Stage 1 provides the Express API and React application foundations. Its runnable behavior is a liveness endpoint and a minimal home page.

## Local setup

Use Node.js **24.21.0** (pinned in `.nvmrc`) and npm **11.19.0**. Install both workspaces from the repository root using the committed root lockfile.

```sh
npm ci
```

Open two terminals at the root.

```sh
npm run dev:backend
```

```sh
npm run dev:frontend
```

Open `http://127.0.0.1:5173` for the SPA. `GET http://127.0.0.1:3000/api/health` returns `{"status":"ok"}`. Vite also proxies `/api/health` to Express, so the browser can use same-origin API paths during development and local preview.

Defaults work without environment files. To override them, copy each workspace's `.env.example` to `.env` beside it. The backend validates `HOST` and `PORT` at startup. Vite validates the server-side `API_PROXY_TARGET` when loading its config. Update the proxy target if the backend port changes. Use a same-origin `/api` reverse proxy when hosting the built frontend alongside the API.

## Root commands

| Command                                           | Purpose                                                                   |
| ------------------------------------------------- | ------------------------------------------------------------------------- |
| `npm ci`                                          | Install both workspaces from the root lockfile                            |
| `npm run lint`                                    | Run ESLint                                                                |
| `npm run format:check`                            | Check formatting with Prettier                                            |
| `npm run typecheck`                               | Type-check both workspaces                                                |
| `npm test`                                        | Run the backend and frontend Vitest suites                                |
| `npm run build`                                   | Compile the backend and bundle the frontend into each workspace's `dist/` |
| `npm run start:backend`                           | Run the compiled API after building                                       |
| `npm run preview:frontend`                        | Preview the built SPA locally after building                              |
| `npm run test:e2e -- --list --pass-with-no-tests` | Load the Playwright configuration during Stage 1                          |

Playwright will discover `*.e2e.ts` journeys under `frontend/test/` as they are added. For browser suites, install Chromium with `npx playwright install chromium` and run `npm run test:e2e` from the root. The GitHub Actions workflow uses the pinned Node version, clean installation, lint, type checks, the Vitest suites, and both builds.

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

- ChatGPT supported early project planning, architecture, and design discussions.
- Codex organized session evidence, drafted the requirements checklist, and implemented and checked the Stage 1 scaffold and smoke tests.
- The [session index](prompts/INDEX.md) tracks original history and pending evidence. The project owner will verify the personal reflection on AI's impact before submission.
