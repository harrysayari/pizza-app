---

description: "Task list for the Minimal Visual Refresh (design system v2)"
---

# Tasks: Minimal Visual Refresh (Design System v2)

**Input**: Design documents from `/specs/004-minimal-visual-refresh/`

**Prerequisites**: plan.md, spec.md, research.md, data-model.md, contracts/design-system-v2.md, quickstart.md. Constitution v1.2.1 applies to every task.

**Tests**: Included. Constitution principle IV requires a test for each acceptance scenario, written first and seen failing before the code that satisfies it.

**Organization**: grouped by user story. The slides themselves are built by feature 003 (`specs/003-guided-plan-wizard/`); tasks here that need those slides say so.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: can run in parallel (different files, no dependency on unfinished tasks)
- **[Story]**: US1 planning slides look (P1), US2 icons and emoji (P1), US3 other screens (P2), US4 reference page and rules (P2)
- All paths are relative to the repository root `/Users/harrysayari/Code/pizza-app`

## Conventions for every task

- Every value comes from `design/tokens.json`. Never edit `design/tokens.css` by hand: run `npm run tokens`. No literal colour under `src/` (`npm run lint`).
- Tap targets 48 px and 8 px apart, body text 16 px, contrast AA in light and dark, reduced motion honoured, relative URLs only.
- Before pushing a tests-first task's code, run the new test and see it fail (principle IV).
- Kill stray servers before e2e, and set `E2E_PORT` to a free port.
- Run the whole suite at each checkpoint: `npm run lint && npm test`, then `E2E_PORT=<port> npx playwright test`, then `npm run build`.

---

## Phase 1: Setup

- [X] T001 Record the baseline: run lint, unit tests, the full e2e suite and `npm run build`; write the gzipped JavaScript size (26.3 KB at the time of the plan) and the pass counts under "Notes" at the end of this file, so the 3 KB growth limit (FR-017, SC-004) can be checked at the end

---

## Phase 2: Foundational (blocks every story)

- [X] T002 [P] Write the failing unit test `tests/unit/tokens-v2.test.ts`: `design/tokens.json` has `space-9` = 96px, `radius-xl` = 28px, `tile-md` = 64px, `tile-lg` = 112px, `icon-sm` = 24px, `icon-md` = 48px, `icon-lg` = 96px, text styles `question` (Fraunces 32px/40px, weight 500) and `eyebrow` (Atkinson 16px/24px, weight 700), a `shadow-raised` lighter than v1, no new colour token, `version` = "2.0.0"; and the contrast check in `scripts/build-tokens.mjs` still passes for every text and non-text pair in light and dark
- [X] T003 Edit `design/tokens.json` to add and change those tokens and set the version to 2.0.0, then run `npm run tokens` so `design/tokens.css` is regenerated (depends on T002; the test passes)
- [X] T004 [P] Add the Tile styles to `design/components.css`: `.tileset`, `.tiles`, `.tiles-3`, `.tiles-4`, `.tiles-row`, `.tile`, `.tile-face`, `.tile-main`, `.tile-sub`, `.tile-check`, `.tile-md`, `.tile-lg`; the radio input covers the tile and is visually hidden; flat, `radius-xl`, 1.5px `border-strong` edge; selected = 2px `tomato` edge on `tomato-soft` plus the tick; pressed = scale 0.97 over `motion-fast`; disabled; `:focus-visible` ring; mirror classes `is-pressed`, `is-selected`, `is-disabled`, `is-focus`; text 16px or more; tiles at least 48px in both directions with `tap-gap` between them
- [X] T005 Add the Progress styles to `design/components.css`: `.progress`, `.progress-text`, `.progress-dots` with `is-done`, `is-current` (dough-ball dots from the existing `dough` and `dough-ball` tokens; the current one is larger as well as darker)
- [X] T006 Make the global look flatter in `design/components.css` and `src/styles/app.css`: `.btn` loses the key shadows (primary uses `tomato`, then `tomato-pressed` when pressed; the main button is `radius-pill`), banners use the lighter `shadow-raised`, gutter is `space-5` from 360 to 430 px and `space-6` from 431 px, gap between groups `space-6`, `.screen > h1` becomes the quiet `eyebrow` style (depends on T003)
- [X] T007 Checkpoint: run the whole suite and `npm run build` after T003 to T006. Fix only through tokens and CSS (not by changing what a test checks) until everything that passed in T001 still passes

---

## Phase 3: User Story 2 - Drawn icons and decorative emoji (Priority: P1)

**Goal**: the small icon set and the emoji rule exist, are accessible and are enforced.

**Independent Test**: unit tests for the registry and helper pass; the style check rejects an emoji outside `decor.ts`; the reference page (US4) shows the icons.

- [X] T008 [P] [US2] Write the failing unit test `tests/unit/icons.test.ts`: the registry has exactly pizza-slice, pizza, tomato, olive, basil, oil-drop, sun-high, sun-low, moon, tick, back, more; `icon(name)` returns an inline SVG with `aria-hidden="true"` and `focusable="false"`; with `label` it has `role="img"` and `aria-label` and no `aria-hidden`; sizes `sm`, `md`, `lg` map to 24, 48 and 96; an unknown name throws; no output contains a hex or `rgb` colour (only `currentColor` and CSS variables); `pizzaOfSize(12 | 14 | 16)` draws a circle whose diameter is the inches times 4 (48, 56, 64)
- [X] T009 [P] [US2] Write the failing unit test `tests/unit/decor.test.ts`: `decor('🍕')` returns `<span class="emoji" aria-hidden="true">🍕</span>`; and a test for `findEmoji(text)` exported from `scripts/check-style.mjs` (returns the emoji and its position; ignores digits, `©` and `×`; returns nothing for plain text)
- [X] T010 [US2] Implement `src/ui/components/icons.ts`: the 12 icons drawn on a 24 by 24 grid, stroke 2, round caps and joins, `currentColor`; `icon(name, { size, label, accent })` and `pizzaOfSize`; accent only through the `--icon-accent` custom property (depends on T008)
- [X] T011 [US2] Implement `src/ui/components/decor.ts` (the only file under `src/` allowed to contain an emoji) and `findEmoji` in `scripts/check-style.mjs`; make `npm run lint` fail on an emoji anywhere else under `src/` (depends on T009)
- [X] T012 [US2] Add the icon styles to `design/components.css`: `.icon`, `.icon-sm`, `.icon-md`, `.icon-lg`, accent classes `.icon-tomato` and `.icon-basil` that set `--icon-accent` from tokens, and `.emoji` (inline, no layout effect); no literal colours
- [X] T013 [P] [US2] Add the helper `expectEmojiIsDecoration(page)` to `tests/e2e/helpers.ts`: every `.emoji` is `aria-hidden`, and after removing all `.emoji` from a cloned DOM no pictographic character remains in the visible text (SC-006); call it from `tests/e2e/a11y.spec.ts` on every screen it already visits

**Checkpoint**: icon and emoji rules enforced; US4 can show them.

---

## Phase 4: User Story 1 - A calmer planning slide (Priority: P1)

**Goal**: the Tile and Progress components, and the size, number, time and day tiles that the wizard slides use.

**Independent Test**: unit tests for the components pass now; the slide-level e2e tests (T020) run once feature 003's slides exist.

- [X] T014 [P] [US1] Write the failing unit test `tests/unit/tile.test.ts`: `renderTileGroup` makes a fieldset with a legend and radio inputs, exactly one checked, a `tile-check` element, optional caption and icon (the icon is `aria-hidden`), classes `tile-md` or `tile-lg`; the accessible name of a tile is its label plus caption; `renderNumberTiles({ value, min: 1, max: 12 })` renders 1 to 6 radios and a "More" button with `aria-expanded="false"` (class `tile tile-md`) in a `tiles-4` grid; activating More reveals 7 to 12 as radios in the same group and sets `aria-expanded="true"`; when `value` is above 6 the extra tiles are rendered open and that tile is checked; choosing a number calls `onChange` with a number from 1 to 12; arrow keys move within the group
- [X] T015 [P] [US1] Write the failing unit test `tests/unit/wizard-progress.test.ts` for `renderWizardProgress({ position: 2, total: 3 })`: a group with `aria-label="Question 2 of 3"`, visible text "Question 2 of 3", three dots hidden from screen readers with `is-done`, `is-current` and plain classes
- [X] T016 [US1] Implement `src/ui/components/tile.ts` (`renderTileGroup`, `renderNumberTiles`, and the constant `TIME_ICONS` mapping lunch to sun-high, early to sun-low, dinner to moon) following `contracts/design-system-v2.md` (depends on T010, T014)
- [X] T017 [US1] Implement `src/ui/components/wizard-progress.ts` following the contract (depends on T005, T015)
- [X] T018 [US1] Size tile content in `src/ui/components/tile.ts`: a helper `sizeTiles()` building three tiles from `SIZES` in `src/domain/recipe.ts`, each with `pizzaOfSize(inches)`, the label `12"`, `14"`, `16"` and the caption `<n> g ball` (depends on T016)
- [X] T019 [US1] Time tile content in `src/ui/components/tile.ts`: a helper `timeTiles()` building three tiles from `TIME_CHOICES` with the label, the clock text from `timeChoiceSub` in `src/state/actions/plan.ts` and the icon from `TIME_ICONS`; day tiles use the text-only `tiles-row` variant of `offeredDays()` (depends on T016)
- [X] T020 [US1] Slide-level e2e test `tests/e2e/design-v2.spec.ts` (written when the slides from feature 003 exist; blocked on 003's slide tasks): FR-002 content count (one question, only the allowed groups, one main button), SC-001 (question, tiles and main button inside the viewport at 360 by 640 on slides 1 and 2), FR-003 (group gap at least 32 px, side margin at least 24 px at 360 px), FR-005 (three size tiles with growing circles), FR-006 (no plus or minus; 1 to 6 and More; More reveals 7 to 12; choose 9, reload, still open and 9 selected), FR-007 (time tiles with an icon each), FR-008 (selected tile shows the tick). (The old stepper tests are rewritten by feature 003 T020.)
- [X] T021 [US1] Remove `src/ui/components/chip.ts`, `src/ui/components/stepper.ts` and their CSS in `design/components.css` once nothing imports them (after feature 003 replaces `src/ui/screens/plan.ts`); run lint and the suite

**Checkpoint**: tiles and progress exist and are unit tested; slides test pending feature 003.

---

## Phase 5: User Story 4 - The reference page and written rules (Priority: P2)

**Goal**: `design/reference/` shows and explains everything in v2.

**Independent Test**: every preview opens in light and dark with no console errors and no axe violations.

- [X] T022 [P] [US4] Create `design/reference/components/Tile/preview.html` and `README.md`: all five states for the `md` and `lg` sizes, the number group closed and open, the day row, with the light and dark toggle used by the other previews
- [X] T023 [P] [US4] Create `design/reference/components/Icons/preview.html` and `README.md`: every icon at 24, 48 and 96 px with its name and its rule (decorative beside a label, labelled alone), the size drawings for 12, 14 and 16 inch, and the emoji rule with one allowed and one forbidden example
- [X] T024 [P] [US4] Create `design/reference/components/Progress/preview.html` and `README.md`: positions 1 to 3 of 3
- [X] T025 [P] [US4] Mark `design/reference/components/Chip/README.md` and `design/reference/components/Stepper/README.md` as "replaced by Tile in v2" and link to Tile
- [X] T026 [US4] Amend the written rules: `design/reference/copy.md` and `README.md` and `rules.md` ("no emoji" becomes "emoji only as decoration, at most one per message, never in controls, times, amounts or instructions, hidden from screen readers"; the dough ball stays the signature of progress and timing, drawn icons are supporting marks and at most one larger illustration per screen), `layout.md` (gutter 24 px then 32 px, group gap 32 px, one question per slide), `motion.md` (tile press scales to 0.97, slide change fades and slides 24 px over `motion-base`, both removed under reduced motion)
- [X] T027 [US4] Refresh the existing previews (Button, Banner, TextField, Toggle, TimelineItem, StepCard, CountdownTimer, IngredientRow, Cover) in `design/reference/components/*/preview.html` for the flat style, and update the cover page in `design/reference/components/Cover/preview.html` to name version 2
- [X] T028 [US4] Write `tests/e2e/reference.spec.ts` (Chromium only): open each `design/reference/components/*/preview.html` through a `file://` URL, run axe in light and dark, assert no console errors, and assert Tile and Icons previews list every state and every icon name (depends on T022 to T027)

---

## Phase 6: User Story 3 - The same look on the other screens (Priority: P2)

**Goal**: schedule, steps, alert and settings take the lighter look; content, order and behaviour do not change.

**Independent Test**: the existing suites for those screens pass unchanged, and axe, tap-size and text-size checks pass in both appearances.

- [X] T029 [P] [US3] Lighten the schedule in `design/components.css` (`.tl-*`, `.summary-*`, the closed parts list): fewer borders and dividers, more space between items, quieter surfaces; keep the Start step-by-step button first and clearly primary
- [X] T030 [P] [US3] Lighten step mode in `design/components.css` (`.step-card`, `.crumbs`, `.timer-*`, the bottom bar): step text stays 18 px or more, countdown digits 48 px or more, the Done bar stays reachable with one hand
- [X] T031 [P] [US3] Keep the alert and the too-soon banners clearly noticeable in `design/components.css` (`.banner`, alert banner): stronger edge and an icon plus words, never colour alone; the only places the new look is allowed to be louder
- [X] T032 [P] [US3] Lighten settings, the menu slot and the footer in `src/styles/app.css` and `design/components.css` (the version line stays 16 px)
- [X] T033 [US3] Add the e2e tests to `tests/e2e/design-v2.spec.ts` for FR-014 and FR-015: axe, tap sizes and text sizes on schedule, steps, alert and settings in both appearances; with reduced motion emulated, no tile press, selection or slide animation runs; at 200% text size tiles grow or wrap and nothing is clipped or overflows horizontally
- [X] T034 [US3] Run the existing e2e suites for schedule, steps, alert, settings, offline, privacy and resume unchanged (SC-003); fix any failure with tokens and CSS only. If a test fails because it assumed a v1 style (for example a class name of a retired rule), update only that selector and say so in the Notes

---

## Phase 7: Polish and cross-cutting

- [X] T035 Use `decor()` in a few places only where friendly copy already exists (the wizard's first question in feature 003, the schedule heading, the finished-timer message), never in controls, times or instructions; run the emoji helper test (T013) and the whole suite
- [X] T036 Check the budget: `npm run build` keeps gzipped JavaScript within 3 KB of the T001 baseline and under 50 KB (FR-017, SC-004)
- [X] T037 Update `CLAUDE.md` (Tile, icons, `decor`, v2 tokens, the emoji rule) and `specs/001-pizza-dough-planner/checklists/coverage.md` and `quickstart.md` for FR-002 (number tiles replace the stepper)
- [X] T038 Run the whole of `quickstart.md` for this feature (scenarios 1 to 16)
- [ ] T039 Owner's real-device checks V1 to V3 from `quickstart.md` on one iPhone and one Android phone (the owner's phones; deploy only after the owner asks) *2026-12-03, iPhone 16e simulator and Android emulator: V3 passes (emoji fine on both). V1: tiles fine, but on iPhone the selected tile's tick covers the end of "Tomorrow" when the tile has a second line ("Too soon"); fixed (owner's choice: room under the tick; day tiles with a second line start their label below it, `design-v2.spec.ts` V1). V2 no longer applies (light theme only).*
- [X] T040 Run `/speckit-analyze` for features 003 and 004 together and resolve findings above LOW before the final deploy (done together with 003 T042 on 2026-11-17)

---

## Dependencies and order

- **Phase 1 then Phase 2** first. T003 needs T002; T006 needs T003; T007 closes Phase 2.
- **US2 (Phase 3)** needs Phase 2. **US1 (Phase 4)** needs T010 (icons) from US2 and Phase 2.
- **US4 (Phase 5)** needs the Tile, Icons and Progress components and styles (T004, T005, T010 to T012, T016, T017).
- **T020 and T021** need feature 003's slide tasks (the wizard replaces `src/ui/screens/plan.ts`).
- **US3 (Phase 6)** can start after Phase 2 and runs in parallel with US2 and US4, but its checkpoint T034 comes last, after the wizard is in place.
- **Polish (Phase 7)** last.

## Parallel examples

- After T003: T004, T005 (different sections of the same file; take turns or split by marker comment), and T008, T009 together.
- After T010: T014, T015 together; T022, T023, T024, T025 together.
- US3 tasks T029 to T032 touch different rules and can be done together.

## Implementation strategy

1. **Design system first**: Phases 1 and 2, then US2 (icons, emoji) and the US1 components. Stop and run the whole suite.
2. **The wizard**: build feature 003's slides on these components, then do T020 and T021.
3. **Reference page and rules** (US4) in parallel with step 2.
4. **Other screens** (US3), then Polish.
5. The MVP of this feature is Phases 1 and 2, US2 and the US1 components: a v2 design system that the wizard can use.

## Notes

- T001 baseline (2026-11-16): lint clean, 218 unit tests, 233 e2e passed and 25 skipped, gzipped JavaScript 26.3 KB of 50 KB.
- T011: `decor()` takes a name (`decor('pizza')`), not the character, so the emoji live only in `decor.ts`; the contract is updated to match.
- T023: the Icons preview is generated from `src/ui/components/icons.ts` by `npm run icons:preview` (`scripts/build-icon-preview.mjs`), so it cannot drift.
- T027: the existing previews take the flat look from `design/components.css` without markup changes; the cover names v2.
- T028: previews are fragments, so the test renders each inside a page with `tokens.css` and `components.css` (a hidden h1 and h2 give axe a page outline).
- T020: `tests/e2e/design-v2.spec.ts` measures with reduced motion so a slide is not read halfway through its slide-in; a separate test checks the animation runs with normal motion and not with reduced motion.
- T021: Chip and Stepper are removed from the code, the CSS and the reference page; the settings theme choice uses tiles.
- T033: text sizes are set in px, so the "200% text" check is done as reflow at 320px (no sideways scroll on any question or the schedule), which is what WCAG 1.4.10 asks.
- T034: no existing test needed a change for the restyle.
- T035: two decorations only, both hidden from screen readers: a pizza on the first question and a tomato on "Your steps". None in controls, times, amounts, instructions or the timer.
- T036: gzipped JavaScript 28.2 KB (baseline 26.3 KB, +1.9 KB with features 003 and 004 together), under the 3 KB allowance and the 50 KB budget.
- T038: quickstart scenarios 1 to 16 are automated (`tokens-v2`, `icons`, `decor`, `tile`, `design-v2`, `reference`, `a11y` specs) and pass: lint clean, 290 unit tests, 293 e2e passed and 39 skipped (single-browser tests).
- 2026-11-17 fix (owner: "not fit on mobile any more"): with enlarged phone text the three time tiles and the Back + Make my plan row overflowed. Time of day is now full-width rows, the main button is full width with Back below it, tile text wraps inside its tile and the size drawings shrink. New test: `design-v2.spec.ts` "enlarged text: at 260px every tile and button holds its content".
