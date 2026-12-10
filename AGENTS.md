# EventCraft — Engineering Instructions

## 1. Sources of truth
Before starting a task, inspect the relevant repository files and read:
- `docs/requirements/incubyte-assessment.pdf`
- `design/guidelines/DESIGN_SYSTEM.md` and `design/references/` for UI work
- `docs/specifications/`, `docs/adr/` and `prompts/INDEX.md` when available.

The assessment takes precedence over proposed implementation choices. Report missing references or conflicting requirements; do not invent requirements. Preserve existing files and work. Execute only the requested phase.

## 2. Technology stack
- Backend: Node.js, Express, TypeScript strict mode, PostgreSQL, Prisma, Zod.
- Authentication: JWT, bcrypt, server-side RBAC and ownership checks.
- Frontend: React, Vite, Tailwind CSS, React Router, TanStack Query; React Context for genuinely shared client state such as authentication.
- Testing: Vitest, Supertest, React Testing Library, Playwright.
- Tooling: ESLint, Prettier, lockfiles, environment validation, GitHub Actions.
- Inspect Incubyte's public Bee toolkit (https://github.com/incubyte/ai-plugins) and use compatible capabilities where available. Do not claim installation or compatibility without verification.

## 3. Architecture
Use a modular MVC-inspired backend with `config`, `controllers`, `services`, `repositories`, `models`, `routes`, `middleware`, `validators`, `errors`, `types` and `utils`. Keep Prisma schema and migrations in `backend/prisma/`. Organize files by domain within layers as complexity grows.

Dependency direction: Routes → Controllers → Services → Repositories → Database. Controllers translate HTTP; services own business rules; repositories own persistence. Pass transaction context explicitly where necessary. Separate `app.ts` from `server.ts` for Supertest. Avoid circular dependencies, unnecessary abstractions and duplicated logic.

Use a feature-oriented frontend: `app`, `assets`, `components/ui`, `components/layout`, `features/{auth,events,bookings,admin}`, `pages`, `contexts`, `hooks`, `services`, `routes`, `styles`, `types`, `utils`. Keep feature-specific logic inside its feature. Use shared directories only for reusable code. Centralize API configuration, query keys and error handling. Do not duplicate server state in Context.

Create directories only when useful. Use descriptive names, small focused functions, explicit types and consistent API contracts.

## 4. Functional requirements
Treat the assessment as authoritative. Preserve its endpoint names and methods:
- POST `/api/events` (admin), GET `/api/events`, GET `/api/events/search`, PUT and DELETE `/api/events/:id` (admin).
- POST `/api/events/:id/book`, POST `/api/events/:id/add-seats` (admin).
- GET `/api/bookings/me`, POST `/api/bookings/:id/cancel` (owner).
- Implement registration and login; document their routes.

Guest is an unauthenticated access level, not a persisted privileged role. Persist User and Admin roles; public registration must never grant admin privileges. Protect endpoints as required by the assessment. Enforce permissions on the server, not only in the UI.

Validate unique event codes, event dates, prices, positive integer ticket quantities and availability. Prevent bookings for past events. Record booking owner, event, quantity, total price at booking, date and status. Only owners may cancel eligible bookings before the event starts; restore seats exactly once. Use PostgreSQL transactions and concurrency-safe conditional updates or locking to prevent overselling and double cancellation. Test rollback and concurrent requests against real PostgreSQL. Store money using exact decimal or integer minor units and dates consistently in UTC. Document ambiguous policies (including event deletion with existing bookings) before implementation.

## 5. Security and reliability
Validate input at boundaries; hash passwords with bcrypt; validate JWT signature and expiry; keep secrets out of Git and logs. Use appropriate rate limiting, CORS, safe error responses and secure token handling. Never trust client-provided roles, ownership, prices or inventory. Use database constraints as a second line of defense. Provide `.env.example` without real credentials.

## 6. Frontend and design
Follow `design/guidelines/DESIGN_SYSTEM.md` and inspect screenshots before UI work. Build reusable accessible components. Use real backend integration, not mock data in production. Include loading, empty, error, success and disabled states. Disable unavailable booking actions; enforce the same rules server-side. Keep user and admin journeys clear and responsive. Record asset provenance in `design/guidelines/ASSET_SOURCES.md`.

## 7. Genuine TDD and verification
For each behavior: write a failing test, observe the failure, implement the smallest passing change, observe the pass, then refactor with tests green. Record meaningful incremental commits reflecting actual work. Do not fabricate failures, test output, timestamps or commit history.

Use Vitest for unit tests, Supertest for API integration, React Testing Library for component behavior and Playwright for critical end-to-end flows. Cover authentication, authorization, validation, search, booking, cancellation, inventory concurrency and regression cases. Keep tests isolated and deterministic. Use a dedicated test database, never production data.

After changes run relevant tests, lint, type checks and builds; run the full suite at phase boundaries. Report commands, actual outcomes and blockers. Never claim checks passed without execution. Configure CI to enforce quality gates.

## 8. Git and AI transparency
Use a fresh repository as required by the assessment. Preserve original AI conversation histories or permitted share links under `prompts/raw/`; keep planned prompts separately under `prompts/planned-prompts/`. Maintain `prompts/INDEX.md` as a navigation index, not a substitute for raw history. Do not rewrite or summarize original transcripts as evidence. Apply only assessment-permitted privacy redactions. Verify share links are accessible and safe to disclose.

Every AI-assisted commit must include the assessment-required AI co-authorship trailer, using the actual tool identity and required formatting. Example (two blank lines before the trailer):

```
Co-authored-by: AI Tool Name <AI@users.noreply.github.com>
```

Do not conceal AI assistance. Maintain the README's `My AI Usage` section. Never commit secrets or private credentials.

## 9. Documentation and phase completion
Maintain setup instructions, architecture, API contracts, decisions, screenshots and actual test reports. Document environment requirements and reproducible commands. At the end of each phase report files changed, behavior implemented, design decisions, tests and results, remaining risks and next phase. Stop for review before proceeding.

Development sequence: global instructions → architecture → database → authentication → event APIs → booking APIs → design system → frontend integration → UX refinement → QA → submission.
