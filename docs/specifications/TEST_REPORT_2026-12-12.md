# EventCraft Stage 9 test report

**Run date** 12 December 2026 (IST)  
**Tested revision** `f0502e80efa2e3fac6f1438c627203d03fcefde2`  
**Environment** Windows NT 10.0.26300.0, Node.js 24.21.0, npm 11.19.0, Prisma 7.10.1, PostgreSQL 17.11, Vitest 4.1.12, and Microsoft Edge 158.0.4370.61.

[Assessment evidence matrix](REQUIREMENTS_CHECKLIST.md) ? [Prior browser and accessibility evidence](STAGE_8_REVIEW.md)

## Local results

The final run used a fresh Git clone with `core.autocrlf=true`, the committed npm lockfile, and a dedicated loopback `eventcraft_test` database with zero public tables before migration. Playwright used `E2E_PRODUCTION=1` and `PLAYWRIGHT_CHANNEL=msedge`, serving the compiled Express application and Vite production output. All commands below exited 0. Durations are elapsed command times, including npm overhead.

| Command                             | Result                                                             | Duration |
| ----------------------------------- | ------------------------------------------------------------------ | -------: |
| `npm ci`                            | Installed from the lockfile                                        |  13.86 s |
| `npm run db:generate`               | Generated the Prisma client                                        |   1.88 s |
| `npm run db:migrate:test`           | Applied `20261211000100_initial_persistence` to the empty database |   3.35 s |
| `npm run lint`                      | Passed                                                             |   3.58 s |
| `npm run typecheck`                 | Both workspaces passed                                             |   7.68 s |
| `npm run format:check`              | Passed in the fresh Windows clone                                  |   1.40 s |
| `npm run test:coverage -w backend`  | 123 passed, 0 failed, 0 skipped                                    |   6.16 s |
| `npm run test:coverage -w frontend` | 14 passed, 0 failed, 0 skipped                                     |   4.52 s |
| `npm run build`                     | Backend and frontend production builds passed                      |   5.89 s |
| `npm run test:e2e`                  | 3 passed, 0 failed, 0 skipped                                      |  13.69 s |

**Total:** 140 passed, 0 failed, 0 skipped. The checks above took 62.01 seconds, excluding clone and database creation. The backend total consists of 1 smoke, 22 authentication, 54 events, 33 bookings, and 13 persistence cases.

| V8 coverage (`src/**`) |       Statements |         Branches |       Functions |            Lines |
| ---------------------- | ---------------: | ---------------: | --------------: | ---------------: |
| Backend                | 92.21% (320/347) | 89.61% (138/154) |  93.87% (92/98) | 93.31% (307/329) |
| Frontend               | 71.29% (298/418) | 66.03% (278/421) | 68.06% (81/119) | 73.36% (281/383) |

Browser journeys contribute separate cross-layer evidence. The V8 percentages exclude Playwright and do not measure visual quality, PostgreSQL constraint logic, or assistive-technology behavior.

## Defects reproduced and fixed

| Severity                         | Observed red                                                                                               | Green                                                                                                                                                                                            |
| -------------------------------- | ---------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Medium, API contract             | The real auth route returned `500` for JSON with an unsupported charset. The failing test is in `2c33b07`. | `3aa0764` returns a stable `415 UNSUPPORTED_MEDIA_TYPE` and keeps the response and captured process streams free of test credential canaries. Malformed JSON returns `400` under the same check. |
| Medium, checkout reproducibility | A clean Windows clone of `57d32a0` converted 78 files to CRLF and failed `npm run format:check`.           | `f0502e8` pins LF for repository text and preserves bytes in raw AI histories. Another clean clone with the same Git setting passed the formatting gate and the full run.                        |

## Transaction and cross-layer checks

- **Final seat and double cancellation.** Two separate request pools queue behind a third connection holding the event row. The tests wait for PostgreSQL to report both lock waiters before releasing them. Final-seat contention must produce one success, one conflict, one confirmed booking and zero remaining seats. Double cancellation must produce one success, one conflict and one exact two-seat restoration. A missing lock fails the waiter assertion. A stale recheck or repeated write fails the HTTP or final-state assertion.
- **Race with edits and seat additions.** With the old price deliberately visible to ordinary readers, the blocker updates the event price inside its transaction and commits only after both requests are waiting. The waiting purchase must use `650.00` per seat and record `1300.00` for two tickets. The concurrent addition must leave exactly one seat. Reading the price before the lock or writing a stale inventory value fails these assertions.
- **Rollback.** A test-only insert trigger verifies the decrement and advances a sequence before failing. The sequence proves the earlier write ran, and the final assertions require original inventory and zero bookings. This detects an implementation that commits the decrement separately.
- **Browser/API agreement.** Edge exercised a stale last-seat view, a dropped response after a committed purchase, Admin deletion blocked by booking history, and account switching in the same tab. The second account showed no prior history while its own request was loading and received an empty history from the server. Supertest separately verifies Guest and User write restrictions and cancellation ownership, including denial to an Admin who does not own the booking.

[PostgreSQL race tests](../../backend/test/bookings.db.test.ts) ? [Browser journeys](../../frontend/test/journeys.e2e.ts)

### Compiled API restart

On the reviewed revision, a separate local process check started `backend/dist/src/server.js` in production mode against the migrated test database. It registered a disposable account, promoted it in the database and created an event through the Admin API. After restarting the process against the same database, an authenticated search returned the same event ID, code, metadata, UTC start, price and inventory. The error response and both server output streams omitted the disposable password, token and signing key. Fixture rows were removed afterward. This check is outside the 140 automated suite cases.

## Generated evidence and hosted CI

The clean run produced HTML coverage and JUnit XML in `coverage/backend/` and `coverage/frontend/`, Playwright HTML in `playwright-report/`, and browser JUnit XML at `test-results/playwright.xml`. These generated files are ignored by Git. CI is configured to upload them as `test-evidence`, including Playwright failure screenshots and traces attached to the HTML report. Browser runs use synthetic credentials and an isolated database. A separate, intentionally failing browser probe generated one screenshot, one trace, and an HTML report. The probe file was removed and its result is outside the suite totals.

**Hosted CI:** unverified for the reviewed revision. Local browser testing used Edge on Windows. GitHub Actions is configured for Ubuntu, PostgreSQL 17 and Playwright-managed Chromium.

## Outstanding items

| Severity             | Open item                                                                                                                                                                            |
| -------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| High, submission     | Original Codex history and reviewer access are still pending. The commit-message audit found `7c0d252` and `a698a87` lack the assessment trailer. Original Git history is preserved. |
| High, submission     | Verify that the assessment receipt predates root commit `7c0d252` (11 December 2026, 00:22:57 IST).                                                                                  |
| Medium, verification | A hosted workflow run and artifact upload for this revision remain unverified.                                                                                                       |
| Low, verification    | Screen-reader speech, native date-picker operation on physical devices, and additional browser engines remain unverified.                                                            |

No open functional defect was observed in the covered journeys. The report, evidence matrix and AI usage notes are documented after the tested code revision.
