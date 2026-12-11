# EventCraft — Design System

## 1. Objective and references
Create an independent event ticket booking application inspired by Incubyte's editorial, human-centered visual language. Avoid a generic SaaS dashboard aesthetic and avoid implying official affiliation.

Reference website: https://incubyte.co/
Reference images: `design/references/` (seven PNG screenshots in the supplied folder).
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

## 9. Stage 6 reference observations

All seven captures were inspected before drawing the Stage 6 assets. The screenshots show desktop-width layouts. Mobile behavior below is EventCraft’s adaptation.

| Screenshot | Direct observation | EventCraft choice |
| --- | --- | --- |
| [230526](../references/Screenshot%202026-12-10%20230526.png) | Mint hero, dark teal editorial serif heading, generous spacing, white capsule navigation and a separate lime arrow accent. | Mint introduction, rounded navigation and a teal booking button with a lime icon inset. |
| [230542](../references/Screenshot%202026-12-10%20230542.png) | Three slim-bordered cards with pastel illustration panels, dark outlined artwork, serif card headings and smaller sans-serif descriptions. | Separate illustration and content panels with original concert art. Keep the date, venue, price and availability in text. |
| [230550](../references/Screenshot%202026-12-10%20230550.png) | A navy feature section uses white serif text and a cream inset with a faint grid. | Keep navy as a high-contrast text and dark-surface option. Use quiet geometric texture inside artwork. |
| [230559](../references/Screenshot%202026-12-10%20230559.png) | Aligned cards use lime, mint and cyan geometric panels. Borders and spacing separate the cards. | Use an original quarter-arc grid in the concert illustration and retain subtle card dividers. |
| [230611](../references/Screenshot%202026-12-10%20230611.png) | Deep teal framing, pale mint editorial cards, thumbnail geometry and an arrow paired with an action. | Pair teal outlines and a lime accent with a booking label. Give the full button one keyboard stop. |
| [230620](../references/Screenshot%202026-12-10%20230620.png) | Pastel cyan side-by-side panels and thin geometric line patterns sit above a lighter editorial section. | Use cyan as the concert art surface and a restrained line pattern around the empty-bookings tickets. Stack companion content on narrow screens. |
| [230632](../references/Screenshot%202026-12-10%20230632.png) | Dark footer, compact navigation groups, and a white pill-shaped input paired with a teal/lime action. | Use a persistent filter label, stronger control border, and a white input that expands to the available width. |

## 10. Implemented foundations

[Tailwind CSS 4.3 theme](../../frontend/src/styles/theme.css) defines the reusable `--color-*`, `--font-*`, `--container-*`, `--breakpoint-*`, and radius tokens. The supplied teal, navy, lime, mint, cyan, pastel lime, ink and border values are retained as approximations. Surface white is a neutral choice. The canvas, muted ink, action hover, field border, focus, disabled, and status colors are EventCraft additions picked for legibility.

- **Type.** Lora Variable 600 for editorial headings. DM Sans Variable for body, navigation and controls. Display is 36–64 px, section titles 24–32 px, card titles 20 px, body 16 px, and compact labels 13–14 px.
- **Layout.** Use the 4 px spacing unit, 16–32 px viewport gutters, a 72 rem content maximum and a 28 rem dialog maximum. Breakpoints are 40, 48 and 64 rem. The preview stacks through 47.99 rem and switches to a two-column layout at 48 rem. Keep navigation links visible and allow them to wrap.
- **Shape.** Cards and panels use a 24 px radius, input controls 12 px, and action pills a fully rounded radius. Use dividers on panels and the darker control border on fields.
- **Interaction.** Actions use a 44 px minimum height, a darker enabled hover, and a blue three-pixel keyboard outline with a white gap. Loading and disabled actions use native disabled behavior with readable text. Pending actions expose `aria-busy` and reduce animation with the system setting. Status badges carry icon and text. Inputs carry persistent labels and associate errors with the input. Native modal dialogs support Escape, contained keyboard focus and focus restoration; the safe action appears first.
- **Artwork and fonts.** Lora and DM Sans variable files are available through the installed Fontsource packages and use SIL OFL 1.1. These are editorial approximations of the reference typography. Functional icons use Lucide React with a consistent 1.75 stroke in the preview. [Asset and license sources](ASSET_SOURCES.md)

### Measured contrast

Ratios use relative luminance from the implemented sRGB token values.

| Pair | Ratio |
| --- | ---: |
| Ink on white | 18.42:1 |
| Muted text on white / mint / canvas | 7.18 / 6.86 / 6.82:1 |
| White on teal action / hover teal | 9.78 / 12.21:1 |
| Teal icon on lime | 8.52:1 |
| Lime against white | 1.15:1 |
| Field border against white | 4.37:1 |
| Blue keyboard ring against white / mint / canvas | 7.59 / 7.25 / 7.21:1 |
| Disabled label against disabled surface | 6.08:1 |
| Success / warning / error text against matching tint | 7.96 / 7.73 / 7.26:1 |

Use lime as an accent with teal foreground, inside a teal action or with a sufficiently contrasting boundary. The white/lime edge is too subtle to identify a control. Keep the darker border for inputs and reserve the soft divider for nonessential separation.

### Review preview

Run `npm run dev:frontend` and open `/design-preview`. The development route supplies a representative concert card, a functional search field, a keyboard-accessible confirmation dialog, and loading, disabled, status and empty states for review.

- [Desktop preview with keyboard focus](../previews/stage-6-desktop.png)
- [Mobile preview](../previews/stage-6-mobile.png)

Edge verification at 375, 768 and 1440 px confirmed local font loads, image loads, no horizontal overflow, filtering, disabled and busy controls, reduced motion, visible keyboard focus, the safe initial dialog focus, Escape, focus restoration and successful confirmation feedback. The preview test failed before the route existed in `9ea5269` and passed after implementation. Formatting, lint, type checks, three smoke and preview tests, 119 PostgreSQL tests, and both builds passed locally.
