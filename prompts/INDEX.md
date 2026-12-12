# AI session index

| Session                                                   | Tool    | Original history                                  | Access or capture status                                                                                         |
| --------------------------------------------------------- | ------- | ------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------- |
| Project planning                                          | ChatGPT | [Original share link](raw/01-chatgpt-planning.md) | User-provided link. A public open attempt did not retrieve the conversation. Reviewer access remains unverified. |
| Stage 0 — requirements review and evidence setup          | Codex   | Pending — shared Codex conversation               | Public share link or original export needed.                                                                     |
| Stage 1 — architecture and runnable scaffold (approved)   | Codex   | Pending — shared Codex conversation               | Same original conversation as stage 0. Preserve the complete history once.                                       |
| Stage 2 — PostgreSQL persistence                          | Codex   | Pending — shared Codex conversation               | Same original conversation as stages 0 and 1.                                                                    |
| Stage 3 authentication and authorization                  | Codex   | Pending shared Codex history                      | Original export or share link needed.                                                                            |
| Stage 4 event APIs and validation                         | Codex   | Pending shared Codex history                      | Original export or share link needed.                                                                            |
| Stage 5 booking transactions and debugging                | Codex   | Pending shared Codex history                      | Original export or share link needed.                                                                            |
| Stage 6 design reference review and SVG artwork           | Codex   | Pending shared Codex history                      | Original export or share link needed.                                                                            |
| Stage 7 SPA journeys and browser checks                   | Codex   | Pending shared Codex history                      | Original export or share link needed.                                                                            |
| Stage 8 — UX and accessibility review                     | Codex   | Pending — shared Codex conversation               | The original session link or native export is still needed.                                                      |
| Stage 9 — QA and CI                                       | Codex   | Pending — shared Codex conversation               | The original session link or native export is still needed.                                                      |
| Stage 10 submission preparation and clean-checkout review | Codex   | Pending shared Codex history                      | Original export or share link needed.                                                                            |

The repository contains one original planning share link and no Codex export for the stages above. The stage rows identify work in this Codex thread. The owner should supply the complete original history and confirm whether any additional sessions were used. Link each supplied original record from [raw/](raw/) and record its reviewer access here. Check that public links are safe to disclose and accessible to reviewers before submission.

Save public share links or original exports in `raw/` and keep the export's original format. If the tool cannot export or store its history, save a complete copy of the conversation and identify the tool. Preserve the conversation verbatim except for any necessary redactions of credentials, personal information, or local file paths permitted by the assessment.

Keep structured prompts for future work in [planned-prompts/](planned-prompts/).

For every AI-assisted commit, leave two empty lines before the co-author trailer and substitute the actual tool name for `AI Tool Name` in `Co-authored-by: AI Tool Name <AI@users.noreply.github.com>`. Maintain the project README's **My AI Usage** section with the tools used, how they were used, and a reflection on their impact on the workflow.
