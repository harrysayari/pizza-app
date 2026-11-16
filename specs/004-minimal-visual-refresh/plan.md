# Implementation Plan: Minimal Visual Refresh (Design System v2)

**Branch**: `004-minimal-visual-refresh` | **Date**: 2026-11-16 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `/specs/004-minimal-visual-refresh/spec.md`

## Summary

Move the design system from v1 to v2: a few token changes (more space, flatter surfaces, a lighter question heading, a wider gutter), one new component (**Tile**, which replaces the Chip and the Stepper), a small set of our own drawn icons, a rule for decorative emoji, and a progress indicator. Then use them: the planning slides (with feature 003), and the schedule, step, alert and settings screens, which only pick up the new tokens. The files in `design/` stay the source of truth and the reference page is rebuilt to show everything. No runtime dependency, no new font, no network request.

## Technical Context

**Language/Version**: TypeScript (strict), plain CSS custom properties, Vite, Node 22

**Primary Dependencies**: none new. Icons are inline SVG strings in one TypeScript file; no icon library (constitution V, and the design rule "no icon library without an amendment" is not triggered by our own drawings)

**Storage**: none (nothing is saved by this feature)

**Testing**: Vitest (token build and contrast, icon registry, emoji helper); Playwright with axe in both appearances, tap and text size checks, a content-count check per slide, an emoji-strip check, and the existing suites unchanged for the schedule, steps, alert and offline behaviour

**Target Platform**: mobile Safari 16.4+, Chrome on Android; desktop for development

**Project Type**: static single-page web app (client only)

**Performance Goals**: gzipped JavaScript grows by at most 3 KB (now 26.3 KB of 50 KB); no layout shift when the icons draw (fixed viewBox and size)

**Constraints**: all values from `design/tokens.json`; AA contrast in both appearances (`npm run tokens` checks it); tap targets 48 px and 8 px apart; 16 px body text; reduced motion honoured; relative URLs only

**Scale/Scope**: about 14 token changes or additions, 1 new component, 12 icons, 1 progress component, rewritten reference page entries, and a restyle that is mostly token-driven

## Constitution Check

*GATE: passes before research and again after design (v1.2.1).*

| Principle | Result |
|---|---|
| I Design tokens | Pass, and strengthened: every new value is a token and `check-style.mjs` is extended to reject emoji characters outside one helper. |
| II Kitchen-ready | Pass. Tiles are 64 to 112 px tall and 8 px apart, text stays 16 px or more, contrast is checked by the token build, selection uses a tick as well as colour, motion honours reduced-motion. A flat look does not remove the control edges: tiles keep a `border-strong` edge (3:1). |
| III Dough math | Not touched. |
| IV Test the behaviour | Pass. Each acceptance scenario gets a test written failing first. |
| V Simplicity | Pass. One Tile replaces Chip and Stepper, so there is less CSS, not more. |
| VI to IX | Pass. No account, no network, works offline, tap choices only, no backend. |

**Design-rule amendments** (in `design/reference/`, not the constitution): `copy.md`, `README.md` and `rules.md` currently say "no emoji", and the README says the dough ball is "the one decorative motif". The plan amends them: emoji only as decoration under spec FR-011; the dough ball stays the signature of progress and timing, and the drawn icons are supporting marks, not a second motif. No constitution amendment is needed.

## Design values (resolving the spec's open numbers)

| Item | v1 | v2 |
|---|---|---|
| Side gutter, 360 to 430 px | `space-4` 16 px | `space-5` 24 px (spec FR-003) |
| Side gutter, 431 px and up | `space-5` | `space-6` 32 px |
| Gap between groups on a slide | `space-5` | `space-6` 32 px (the minimum), `space-7` 48 px around the question |
| New spacing token | n/a | `space-9` 96 px, headroom above the first slide's illustration |
| Tile height | chip 56 to 80 px | number and day tiles `tile-md` 64 px; size and time tiles `tile-lg` 112 px |
| Radius | `radius-lg` 20 px | tiles `radius-xl` 28 px (new); primary button `radius-pill` |
| Shadow | raised plus key shadows (3D) | tiles flat (no shadow); `shadow-raised` lightened for banners only; key shadows retired from buttons |
| Control edge | `border-strong` 2 px | tiles 1.5 px `border-strong`; selected: 2 px `tomato` edge on `tomato-soft` plus a tick |
| Question heading (new `question` type) | h2 26 px 600 | Fraunces 32/40 weight 500, and 40/48 from 768 px |
| App title | h1 40 px | small `eyebrow`: Atkinson 16/24 bold in `ink-muted` |
| Icon sizes (new) | n/a | `icon-sm` 24, `icon-md` 48, `icon-lg` 96 |
| Colours | warm palette | unchanged; no new colour (one accent: tomato) |
| Press | sink 3 px | tiles scale to 0.97 over `motion-fast`; buttons dim to `tomato-pressed` |
| Slide change | n/a | fade and 24 px slide over `motion-base`, only under `prefers-reduced-motion: no-preference` |

The two numbers that most affect fit at 360 px are checked here: with a 24 px gutter the content is 312 px wide. Size tiles are 3 across at about 98 px each; number tiles are 4 across at 72 px (1 to 4, then 5, 6 and More); time tiles are 3 across at about 98 px with the label allowed to wrap to two lines.

## Project Structure

### Documentation (this feature)

```text
specs/004-minimal-visual-refresh/
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── contracts/
│   └── design-system-v2.md   # token deltas, Tile markup, icon and emoji API
└── tasks.md                  # next step (/speckit-tasks)
```

### Source code (changes only)

```text
design/
├── tokens.json                  # version 2.0.0; new and changed tokens above
├── tokens.css                   # regenerated, never hand-edited
├── components.css               # + .tile, .progress; chip and stepper rules removed once nothing uses them; flatter .btn
└── reference/
    ├── README.md, rules.md, layout.md, motion.md, copy.md   # amended (emoji rule, signature, gutter, slide motion)
    └── components/
        ├── Tile/  (preview.html, README.md)   # NEW all five states, light and dark
        ├── Icons/ (preview.html, README.md)   # NEW every icon at 24, 48, 96, light and dark
        ├── Progress/ (preview.html, README.md)# NEW
        ├── Chip/, Stepper/                    # marked as replaced by Tile
        └── (Button, Banner, ...)              # previews refreshed for the flat style
src/
├── ui/components/
│   ├── icons.ts          # NEW: the icon registry, `icon(name, { size, label? })`
│   ├── decor.ts          # NEW: the only place an emoji may appear in source; `decor('🍕')` returns an aria-hidden span
│   ├── tile.ts           # NEW: tile group (radio group, single choice) and the number group with "More"
│   ├── wizard-progress.ts# feature 003 uses this; defined here as the Progress component
│   ├── chip.ts, stepper.ts   # removed when nothing imports them
│   └── (others)          # restyled by tokens only
├── ui/screens/           # plan uses tiles (feature 003); the rest unchanged in markup
└── styles/app.css        # gutter, vertical rhythm, slide layout and animation
scripts/
├── build-tokens.mjs      # contrast pairs for any new surface pair (none expected)
└── check-style.mjs       # also rejects emoji characters under src/ except decor.ts

tests/
├── unit/                 # icons registry, decor helper, token build for the new tokens
└── e2e/                  # design-v2.spec.ts (content count, no-scroll at 360 by 640, tile states, emoji strip, reduced motion); existing specs updated for Tile in place of Chip and Stepper
```

**Structure Decision**: tokens and components stay in `design/`; app code only composes them. One Tile component covers size, number, time and day, so the Chip and Stepper go away.

## Delivery order

1. Tokens, icons, emoji helper, Tile, Progress, reference page and rule amendments (design system v2, spec stories 2 and 4).
2. Feature 003's wizard built on them (spec story 1). The old form is not migrated first; the wizard replaces it directly.
3. Restyle the schedule, step, alert and settings screens by the new tokens (spec story 3), with the existing tests as the safety net.

## Complexity Tracking

None.
