# EventCraft stage 0 review

## Inputs and authority

- The [assessment](../requirements/Event%20Ticket%20Booking%20System%20Incubyte%20Assessment.pdf) governs functionality, development evidence, and submission. Its actual filename is `Event Ticket Booking System Incubyte Assessment.pdf`. [AGENTS.md](../../AGENTS.md) points to `docs/requirements/incubyte-assessment.pdf`.
- [AGENTS.md](../../AGENTS.md) remains the engineering guide. The selected stack, layered backend, feature-oriented frontend, and real PostgreSQL verification are project choices or engineering instructions. The [checklist](REQUIREMENTS_CHECKLIST.md) maps assessment obligations to acceptance examples.
- The [design system](../../design/guidelines/DESIGN_SYSTEM.md) specifies an independent editorial style. Its colors and fonts are proposed approximations. [Design references](../../design/references/) contains seven PNG screenshots dated 2026-12-10 and a `desktop.ini` metadata file. The design guide says six screenshots. Inspect all seven before UI work and preserve the supplied files.
- This workspace has no project `.git` or first commit. Git did not find a repository when its search was bounded at the project. The assessment receipt time is unavailable. The owner should verify receipt against the genuine first commit when one exists. Preserve any actual project history and use original work throughout.

## Proposed decisions for review

| Topic | Proposal |
| --- | --- |
| Guest access and Admin assignment | Apply the PDF's protected classification to both event GET routes. Show guests the registration and login entry points. Public registration creates a User. Provision Admin through a controlled setup path. Apply booking ownership to every account, including Admin. |
| Event deletion with booking history | Allow deletion of events with no booking records. Return a conflict for an event with any booking history, including cancelled bookings, to preserve the record. Enforce this against concurrent booking requests. |
| Date and time boundaries | Store timestamps in UTC. Treat the event start instant as the cutoff for booking and cancellation. For date-only filters, use an inclusive first day and an exclusive boundary at the start of the day after the selected last day. Document the timezone used for conversion. |
| Money, search and identifiers | Use exact decimals and the booked price snapshot. Confirm currency and decimal precision before finalizing the contract. Combine supplied search filters with AND, match name and venue case-insensitively, and include price-range endpoints. Normalize event codes before enforcing uniqueness. |
| Inventory edits | Use add-seats for inventory increases. Confirm whether a general event update should accept a seat count. Until decided, keep inventory changes on dedicated paths so edits cannot overwrite intervening bookings. |

## Bee availability and actual use

Incubyte documents Bee's specification, implementation, test, verification, and review workflow. Its [Codex CLI adapter](https://github.com/incubyte/ai-plugins/tree/main/.codex) documents prompt commands including `/bee`, `/bee-review`, and `/bee-qc`. The adapter requires access to upstream prompt files and substitutions for Claude-specific tools. No Bee command was exposed to this session or invoked. Stage 0 used the public documentation to inform requirements traceability and the stage review workflow, with Codex carrying out the work directly. No Bee installation was performed.

## Later-stage workflow

1. Follow the order in AGENTS.md. Stages 0–10 are global instructions, architecture, database, authentication, event APIs, booking APIs, design system, frontend integration, UX refinement, QA, and submission. Review the corresponding structured prompt before starting each stage.
2. For each new behavior, write one meaningful test first. Run it and inspect whether it fails for the intended missing behavior. Commit the genuine failing test, implement the smallest passing change, rerun it, and commit the passing change. Refactor where useful and rerun relevant tests. Use ordinary descriptive commits for setup or documentation where a behavioral failing test is inapplicable.
3. Run focused checks during changes. At each stage boundary run the applicable full suite, lint, type checks, and builds. Record exact commands, actual outcomes, and checks that remain unverified. Include real PostgreSQL evidence for concurrency and rollback at the booking stage.
4. Add the co-author trailer after two empty lines in every AI-assisted commit, including planning, artwork, documentation, tests, and debugging. For Codex-assisted work, use `Co-authored-by: Codex <AI@users.noreply.github.com>`. Use the corresponding actual tool name for other tools.
5. Preserve original session evidence and update the index. Record factual AI uses for **My AI Usage** and ask the owner to verify their personal reflection before submission.

## Evidence layout

```text
docs/specifications/
  REQUIREMENTS_CHECKLIST.md
  STAGE_0_REVIEW.md
prompts/
  INDEX.md
  raw/
    01-chatgpt-planning.md
    <original history for each additional session>
  planned-prompts/
    README.md
    <11 structured stage prompts, in reviewed sequence>
```

Save native exports in their original format or public share links under `prompts/raw/`. If a tool cannot export or store history, save a complete verbatim copy and identify the tool. The assessment permits redacting credentials, personal information, and local paths. Include any separate pre-implementation planning or design sessions. The supplied ChatGPT share link remains unverified from this environment. The owner needs to provide an accessible link or original export for it if reviewer access fails, and a share link or native export for the Codex conversation covering evidence setup and stage 0. The original 11 structured prompts were unavailable. The sequence above follows AGENTS.md pending confirmation against the original prompts.

Factual notes for **My AI Usage**: The owner supplied a ChatGPT conversation identified as project planning, architecture, and design. Codex organized the evidence folders, extracted the assessment text, inspected the engineering and design guides, and drafted the requirements checklist and workflow. The owner will verify the reflection on how AI affected the workflow.

## Stage review format

- **Scope and files** — stage, requirements covered, changed files, and behavior delivered.
- **Decisions** — accepted policies and open questions for the owner.
- **Verification** — exact commands, actual outcomes, and blockers or unverified checks.
- **Evidence** — checklist links, red/green/refactor commit IDs where applicable, AI session records and trailers, plus relevant reports or screenshots.
- **Review** — risks, outstanding items, and the next stage for owner approval.

## Submission checks

Reused assessment repositories and plagiarism are grounds for rejection. Confirm genuine root-commit timing and retain incremental history. Summarized or edited AI histories can lead to immediate rejection. Check completeness, reviewer access, the AI trailers, and the README's **My AI Usage** before submission. Verify that the README includes reproducible setup and final screenshots and that the actual test report is included. Choose public repository or bundle. The PDF shows an upload placeholder, so obtain the actual destination from the assessment instructions if submitting a bundle.

Stage 0 verification covered PDF text extraction, source path checks, screenshot inventory, and the bounded Git check. Application tests, lint, type checks, and builds are inapplicable before scaffolding. Stage 0 ends at owner review.
