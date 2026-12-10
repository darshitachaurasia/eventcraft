# EventCraft — Design System

## 1. Objective and references
Create an independent event ticket booking application inspired by Incubyte's editorial, human-centered visual language. Avoid a generic SaaS dashboard aesthetic and avoid implying official affiliation.

Reference website: https://incubyte.co/
Reference images: `design/references/` (all six screenshots supplied by the project owner).
Inspect the actual screenshots before implementing or modifying UI. The palette and typography below are proposed approximations from planning, not verified official brand specifications. Refine them against the references and publicly accessible styles where appropriate; document changes.

## 2. Design tokens
| Token | Proposed value | Usage |
|---|---|---|
| primary | #034D43 | Deep teal actions, headings, line art |
| navy | #0E1D30 | Dark editorial sections |
| accent | #D1FF78 | Lime highlights and circular arrow actions |
| mint | #E8FFF5 | Soft section backgrounds |
| cyan | #D9F0F4 | Pastel cards |
| pastel-lime | #EAF4CC | Alternate cards |
| surface | #FFFFFF | Navigation and content surfaces |
| ink | #141414 | Body text |
| border | #C9D8D4 | Subtle separators |

Centralize semantic tokens in `frontend/src/styles/` and expose them through the installed Tailwind version's supported theme mechanism. Define accessible semantic success, warning and error colors. Do not rely on color alone for status. Verify contrast rather than assuming these combinations pass.

## 3. Typography and spacing
Use editorial serif headings and a modern, rounded sans-serif body. Verify actual reference fonts and licensing where possible; proposed fallbacks are Lora and DM Sans. Use responsive heading sizes, readable body text (typically 16px), comfortable line height and consistent hierarchy. Use a 4px spacing base, generous section whitespace, consistent gutters and readable content widths. Proposed card radii: 16–24px; buttons and capsule navigation: full radius. Prefer subtle borders over heavy shadows.

## 4. Components
- Navigation: floating white capsule, clear brand and active navigation, accessible mobile menu.
- Buttons: deep teal pill-shaped primary actions, lime circular arrow accents where appropriate, outlined secondary actions; visible hover, focus, loading and disabled states.
- Event cards: clear event name, category, date, venue, price, availability and booking action; consistent pastel artwork areas.
- Filters: accessible search, category, date and price controls with clear/reset actions.
- Forms: persistent labels, inline validation, helpful errors and predictable focus behavior.
- Status: readable confirmed/cancelled/sold-out labels with text and icons.
- Dialogs: clear confirmation for consequential actions, keyboard support and focus restoration.
- Feedback: skeletons or loading indicators, actionable errors, empty states and confirmation messages.
- Admin tables: readable inventory, event management and seat actions; responsive alternatives on small screens.

Build shared primitives in `frontend/src/components/ui/` and layout components in `frontend/src/components/layout/`. Keep domain-specific components in their feature folders.

## 5. Icons, illustrations and patterns
Use Lucide React for standard functional icons, with consistent stroke weight and sizing. Create original SVG illustrations inspired by the reference visual language: dark teal hand-drawn line art, pastel fields, botanical and geometric motifs. Do not copy proprietary artwork or use the Incubyte logo as the application brand.

Create only assets needed by actual features: event categories, authentication, booking confirmation, cancellation, empty states and error states. Keep runtime assets in `frontend/src/assets/{icons,illustrations,patterns}/`. Use `design/icons/` and `design/illustrations/` only for distinct source artwork or design exploration; avoid duplicate copies.

Record each custom asset's origin, AI session reference, source/license where applicable and usage in `design/guidelines/ASSET_SOURCES.md`. Preserve original AI sessions in `prompts/raw/`. Verify third-party licenses. Mark AI-assisted artwork as original AI-assisted work, not official Incubyte artwork. Decorative images should be hidden from assistive technology; meaningful images require appropriate alternative text.

## 6. Page and journey guidelines
- Authentication: calm, focused forms with clear login/register switching and helpful validation.
- Event discovery: editorial introduction, searchable and filterable event cards, clear availability and price.
- Booking: clear quantity selection, total price, confirmation and feedback; avoid unnecessary screens. Prevent duplicate submissions.
- My bookings: status, event details, quantity, total and cancellation eligibility; confirm cancellation.
- Admin: efficient event creation/editing/deletion and seat management with clear permissions and feedback.

Guest, User and Admin navigation must reflect actual permissions. Do not expose restricted actions as usable controls. Use real API responses and handle stale inventory or expired authentication gracefully.

## 7. Responsive and accessible behavior
Design mobile-first, then tablet and desktop. Avoid horizontal overflow; adapt cards, filters, tables and navigation. Aim for WCAG 2.2 AA: contrast, semantic HTML, keyboard navigation, visible focus, accessible names, form errors and reduced-motion support. Prefer touch targets around 44px where practical. Do not hide essential information on smaller screens.

## 8. Visual quality gates
Before completing any frontend change:
1. Inspect the reference screenshots and compare the rendered result.
2. Verify tokens, typography, spacing, iconography and component reuse.
3. Check mobile, tablet and desktop layouts (suggested widths: 375, 768, 1440px).
4. Check loading, empty, error, success, disabled and permission states.
5. Test keyboard navigation, contrast and responsive overflow.
6. Run relevant component, integration and end-to-end tests; record actual results.
7. Document approved design changes and capture representative application screenshots for submission.

Avoid excessive gradients, gratuitous animation, generic stock illustrations, inconsistent icon sets and unnecessary visual clutter. Prioritize clarity, usability and consistency over decoration.
