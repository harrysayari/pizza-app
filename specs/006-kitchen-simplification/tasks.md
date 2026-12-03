# Tasks: Kitchen Simplification

**Input**: Design documents from `specs/006-kitchen-simplification/`

**Prerequisites**: plan.md, spec.md, research.md, data-model.md, contracts/ (ui-copy.md, rest-end-ics.md, saved-preferences.md), quickstart.md

**Tests**: Required (constitution IV). Each new behaviour gets a test seen failing first. Each removal gets a test asserting the control or text is gone (from `contracts/ui-copy.md` "Removed text"), and the old tests for the removed feature are deleted in the same task.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: can run in parallel (different files, no dependency on unfinished tasks)
- **[Story]**: US1, US2 or US3 from spec.md

---

## Phase 1: Setup

- [X] T001 Commit or set aside the open spec 005 work first. Today it sits uncommitted on branch `005-too-early-reminder`, and it is live. Then create branch `006-kitchen-simplification` from it and confirm `npm run lint && npm test` pass.
- [X] T002 Amend the constitution with `/speckit-constitution` to v2.0.0 in `.specify/memory/constitution.md`:
  - principle I: "Both the light and the dark themes MUST be supported" becomes "The product has one light theme; it MUST render in the light theme whatever the device's dark-mode setting";
  - principle II: "WCAG AA contrast in both themes" becomes "WCAG AA contrast";
  - add a Sync Impact Report and update the version line in `CLAUDE.md`.
  
  Do not touch other principles.

---

## Phase 2: Foundational (blocking prerequisites)

**Purpose**: shrink the saved preferences first. Settings, mute, keep-on and theme all read them.

- [X] T003 Write failing tests in `tests/unit/persistence.test.ts` and `tests/unit/store.test.ts` for `contracts/saved-preferences.md`:
  - the default `preferences` is `{}`;
  - a save holding `muted`, `keepScreenOn` and `theme` loads, and the three are dropped on the next save;
  - a save without them, previously rejected, now loads;
  - `notify: 'on'` round-trips.
- [X] T004 In `src/state/persistence.ts`, stop requiring and writing `muted`, `keepScreenOn` and `theme` (`readPreferences`, `isEmpty`, `serialise`), so T003 passes. In `src/state/store.ts`, make the three fields optional in `Preferences` and drop them from `initialState()`. The code that still reads them treats a missing value as today's default (not muted, keep-on true, system theme) until US1 removes it, and T017 then deletes the three fields from the type. Run `npm run lint`.
- [X] T005 Update `specs/001-pizza-dough-planner/contracts/saved-state.schema.json`: `preferences.required` becomes empty, and the `muted`, `keepScreenOn` and `theme` properties are removed. Edit only those lines.

**Checkpoint**: saved data is in its new shape, and old saves still load.

---

## Phase 3: User Story 1: fewer controls (P1) 🎯 MVP

**Goal**: no typed entry, no Settings, no Share, no Mute, no Keep screen on, light theme only, and the footer with New plan and Clear saved data.

**Independent test**: quickstart scenarios 1, 2, 8, 9 and 10.

### Tests for User Story 1 (write first, see them fail)

- [X] T006 [P] [US1] Create `tests/e2e/simplified.spec.ts` asserting that none of these appear on the wizard (all 3 slides), the schedule or the step-by-step screen: "Or type it", a textbox role, "Settings", "Share this plan", "Mute sound", "Unmute sound", "Keep screen on", or a theme radio group.
- [X] T007 [P] [US1] In `tests/e2e/simplified.spec.ts`, cover the footer:
  - it is the last thing on every screen, with **New plan** then **Clear saved data**;
  - New plan is disabled with the accessible description "No saved plan yet" on a first visit, and enabled after Make my plan;
  - New plan, then "Start a new plan?", then **Start a new plan** returns to slide 1 with New plan disabled, while **Not now** keeps the plan;
  - Clear saved data, then **Clear saved data**, clears everything;
  - run `expectTapTargets` and `expectNoAxeViolations`.
- [X] T008 [P] [US1] Add a unit test in `tests/unit/persistence.test.ts` (and `tests/e2e/notify.spec.ts` if the stub supports it): after `clearSavedData`, `preferences.notify` is still `'on'` if it was `'on'`, `forgetReminders` is not called, and no DELETE is sent to the reminder service (FR-006, research R3).
- [X] T009 [P] [US1] In `tests/e2e/simplified.spec.ts`, with `page.emulateMedia({ colorScheme: 'dark' })`, the body background on the wizard, schedule and steps equals the light `surface-ground` token value. `<meta name="color-scheme" content="light">` is present.

### Implementation for User Story 1

- [X] T010 [US1] Remove typed entry:
  - delete `src/ui/slots/sentence.ts`, `src/domain/request.ts`, `tests/unit/request.test.ts` and `tests/e2e/sentence.spec.ts`;
  - remove `renderSentence` and `renderSentenceSummary` from `src/ui/screens/plan.ts`;
  - remove any sentence styles from `design/components.css`;
  - remove sentence references in `src/ui/components/banner.ts` and `src/ui/components/decor.ts` only if they are sentence-specific;
  - change `tests/e2e/privacy.spec.ts` to plan by tapping (`answerWizard(page, { day: 'Tomorrow', time: 'Dinner' })`) instead of the sentence box.
- [X] T011 [US1] Create `src/ui/slots/footer.ts` with `renderFooter(state)`, which renders **New plan** and **Clear saved data** with the inline confirmations moved from `src/ui/screens/settings.ts` (copy from `contracts/ui-copy.md`). New plan is `disabled` with `aria-describedby` to a `.visually-hidden` "No saved plan yet" when `state.request === null`. Calls `startNewPlan()` and `clearSavedData()` from `src/state/hydrate.ts`.
- [X] T012 [US1] In `src/state/hydrate.ts` `clearSavedData`:
  - do not call `forgetReminders()`;
  - after clearing, restore `preferences.notify` if it was `'on'` (and write it, per `contracts/saved-preferences.md`);
  - remove the `setMuted` call.
- [X] T013 [US1] Remove Settings and Share:
  - delete `src/ui/screens/settings.ts`;
  - in `src/ui/app.ts`, remove the settings route, `isSettingsOpen` and the import, and render `renderFooter(state)` at the end of every screen instead of `renderMenu()`;
  - in `src/ui/slots/menu.ts`, keep only `renderShareChoice` (rename the file to `share-choice.ts` and update imports);
  - remove `writeLink` from `src/state/share-link.ts` and its tests in `tests/unit/share-link.test.ts`, but keep `readLink` and its tests, and delete the spec 005 "choices only" test (it only tested `writeLink`).
- [X] T014 [US1] Remove Mute: delete `setMuted` and the muted state from `src/state/actions/timer.ts`, the mute gate in `src/platform/audio.ts`, the Mute button in `src/ui/screens/steps.ts`, and any `muted` reads in `src/state/actions/notify.ts`, `src/domain/reminders.ts`, `src/ui/screens/plan.ts` and `src/styles/app.css`. Update the affected tests:
  - `tests/e2e/alert.spec.ts`, `steps.spec.ts`, `resume.spec.ts` and `notify.spec.ts`;
  - `tests/unit/reminders.test.ts`, `push-handler.test.ts` and `hydrate-wizard.test.ts`;
  - remove the steps "Mute sound" click from `tests/e2e/privacy.spec.ts`.
- [X] T015 [US1] Remove Keep screen on: delete `src/platform/wake-lock.ts` and its uses in `src/state/actions/timer.ts` and `src/ui/screens/steps.ts`, and the wake-lock stubs in `tests/e2e/steps-helpers.ts` and any tests that assert on it.
- [X] T016 [US1] Remove the dark theme:
  - in `design/tokens.json`, drop the `dark` theme and every `dark` value;
  - in `scripts/build-tokens.mjs`, write only `:root` (no `prefers-color-scheme` media, no `[data-theme]` blocks), check light contrast only, and add `color-scheme: light;` to `:root`;
  - run `npm run tokens`;
  - add `<meta name="color-scheme" content="light">` to `index.html`;
  - remove `data-theme` handling from `src/ui/app.ts` and `src/styles/app.css`;
  - update `scripts/check-budget.mjs` comments and checks that mention both themes, and `scripts/build-app-icons.py` only if it reads dark values.
- [X] T017 [US1] Delete `muted`, `keepScreenOn` and `theme` from `Preferences` in `src/state/store.ts` (no users are left). Make every test light-only:
  - `expectNoAxeViolations` in `tests/e2e/helpers.ts` runs once with no theme switching;
  - remove the dark cases in `tests/e2e/a11y.spec.ts`, `plan.spec.ts`, `offline.spec.ts`, `notify.spec.ts`, `alert.spec.ts`, `resume.spec.ts` and `steps.spec.ts`, and in `tests/unit/tokens-v2.test.ts` and `store.test.ts`;
  - remove or redirect the Settings uses in `tests/e2e/design-v2.spec.ts`, `notify-help.spec.ts`, `version.spec.ts` and `tests/unit/deploy.test.ts` (version footer checks keep working without Settings).
- [X] T018 [US1] Run `npm run lint && npm test` and `E2E_PORT=4395 npx playwright test tests/e2e/simplified.spec.ts tests/e2e/privacy.spec.ts tests/e2e/offline.spec.ts` on both browsers. T006–T009 now pass.

**Checkpoint**: US1 works alone. That's the MVP.

---

## Phase 4: User Story 2: clearer warnings and progress (P2)

**Goal**: warning-styled too-early line, "about 24 hours" note, coloured icons, step label, rest dots.

**Independent test**: quickstart scenarios 3, 4, 6 and 7.

### Tests for User Story 2 (write first, see them fail)

- [X] T019 [P] [US2] Unit tests in `tests/unit/progress.test.ts` for `restLabel(plan, index, timer)` over all 14 standard steps (SC-004):
  - index 0 gives "1 step until the rest";
  - index 5 (`final-flours`) gives "4 steps until the rest";
  - a wait step gives "Resting" when idle, "Resting: 15 min left" while running or paused, and "Rest over" when finished; the fridge step gives "Resting until Sat 1:37 pm" (its end, from the plan).
- [X] T020 [P] [US2] Unit test in `tests/unit/too-early.test.ts`: `plannedPrepMinutes()` is 1433 and the rounded hours are 24.
- [X] T021 [P] [US2] e2e in `tests/e2e/too-early.spec.ts`:
  - update the note body to the FR-013 text, starting "This dough takes about 24 hours, so starting now would leave it resting too long. Come back on Friday at 7:37 pm to start.";
  - the wizard line has an `svg` icon with `aria-hidden`, a visually hidden "Warning:", and a computed background equal to the warning token. Run `expectNoAxeViolations`.
- [X] T022 [P] [US2] e2e in `tests/e2e/steps.spec.ts`:
  - no "Step 1 of 14" text;
  - the label on step 1 is "1 step until the rest";
  - after Done, next step it is "Resting";
  - wait-step dots (`.dot.is-rest`) are at least 16 px wide, and other dots 12 px.

### Implementation for User Story 2

- [X] T023 [US2] Add `plannedPrepMinutes()` to `src/domain/earliest.ts` (the sum of `STEPS` minutes, default fridge). In `src/ui/slots/too-early.ts`, use `Math.round(plannedPrepMinutes() / 60)` in the note body, with the exact FR-013 text.
- [X] T024 [US2] Add warning tokens to `design/tokens.json` if `semolina-soft` / `semolina-text` don't reach AA for a warning line (check with `npm run tokens`). Add `.warning-line` to `design/components.css` with the warning background, text colour, border, `--space-*` padding and `--radius-lg`, plus a grid for icon and text. Add a `warning` icon to `src/ui/components/icons.ts` (and run `npm run icons:preview`).
- [X] T025 [US2] In `src/ui/slots/too-early.ts` `renderTooEarlyLine`, render `.warning-line` with `icon('warning')` (aria-hidden), a `<span class="visually-hidden">Warning: </span>` and the existing text. Keep `role="status"` and `data-slot="too-early-line"`.
- [X] T026 [US2] Colour icons: in `design/components.css`, give each icon use a token colour through `--icon-*` custom properties: tomato for timer and bake; basil for done and check; semolina-text for warning and clock; dough or the rest token for rest. Set them in the icon wrappers in `src/ui/components/icons.ts`, `tile.ts`, `banner.ts` and `timer.ts`. No literal colours (`npm run lint`).
- [X] T027 [US2] Add `restLabel()` to `src/domain/progress.ts` (research R5). In `src/ui/components/step-card.ts`:
  - replace `Step ${p.index} of ${p.total}` with the label;
  - add `is-rest` to the dots of wait steps (pass the step kinds in props from `src/ui/screens/steps.ts`).
- [X] T028 [US2] In `design/components.css`, make `.dot.is-rest` 18 px, in the rest token colour (add a `rest` token to `design/tokens.json` if no existing token reaches 3:1 against the surface), keeping the `is-done` and `is-now` borders and fills so state never relies on colour. Run `npm run tokens`.
- [X] T029 [US2] Run `npm test` and `E2E_PORT=4395 npx playwright test tests/e2e/too-early.spec.ts tests/e2e/steps.spec.ts tests/e2e/a11y.spec.ts`. T019–T022 now pass.

**Checkpoint**: US1 and US2 work.

---

## Phase 5: User Story 3: calendar only when a rest is over (P3)

**Goal**: "Add to calendar" exports 7 rest-end events, each with one relative alert.

**Independent test**: quickstart scenario 5.

### Tests for User Story 3 (write first, see them fail)

- [X] T030 [P] [US3] Rewrite `tests/unit/ics.test.ts` for `contracts/rest-end-ics.md`:
  - 7 VEVENTs, with UIDs `<planId>-<wait id>@pizza-dough-planner` in plan order;
  - each DTSTART is the wait's `endAt`, and DTEND is 5 min later;
  - SUMMARY is the next step's title, or "Pizza dough: time to bake" for `final-proof`;
  - DESCRIPTION starts "Rest over. Next: ";
  - exactly one VALARM per event, with `TRIGGER;RELATED=START:PT0S`, and no `VALUE=DATE-TIME` anywhere;
  - no UID ends in `-start`;
  - keep the CRLF, folding and escaping tests.
- [X] T031 [P] [US3] Update `tests/e2e/calendar.spec.ts` scenario 8: 7 VEVENTs instead of 14, and the confirmation text "You will get a reminder each time a rest is over."

### Implementation for User Story 3

- [X] T032 [US3] Rewrite `buildIcs` in `src/domain/ics.ts` to emit events only for `kind === 'wait'` steps, per `contracts/rest-end-ics.md`, reusing `utc`, `escapeText`, `fold` and `planId`. Leave `buildStartReminderIcs` untouched (FR-019).
- [X] T033 [US3] In `src/ui/slots/schedule-actions.ts`, change the success text to "You will get a reminder each time a rest is over."
- [X] T034 [US3] Update `specs/001-pizza-dough-planner/contracts/calendar-ics.md` with a note at the top that spec 006 replaces it with `specs/006-kitchen-simplification/contracts/rest-end-ics.md`.

**Checkpoint**: all three stories work.

---

## Phase 6: Polish and cross-cutting

- [X] T035 [P] Update `CLAUDE.md`:
  - add spec 006 to the spec list;
  - remove the Settings, sentence, mute, wake-lock and theme mentions (Architecture and the `src/platform/` list);
  - mention `slots/footer.ts`;
  - update the constitution version.
- [X] T036 [P] Update `specs/005-too-early-reminder/contracts/ui-copy.md` with a pointer that spec 006 changes the note body and the wizard line's look.
- [X] T040 [P] Add a test for FR-011 in `tests/e2e/design-v2.spec.ts`: each icon's computed stroke colour equals its assigned token colour, and every icon sits next to text or has an accessible name (colour never the only carrier).
- [X] T041 [P] Mark the conflicting requirements in `specs/001-pizza-dough-planner/spec.md`, `specs/002-timer-notifications/spec.md`, `specs/004-minimal-visual-refresh/spec.md` and `specs/005-too-early-reminder/spec.md` (FR-012 "both themes") with "Superseded by spec 006" notes (constitution 2.0.0 governance: open specs must be checked). Then remove the Sync Impact Report comment from `.specify/memory/constitution.md`.
- [X] T037 Run the full check: `npm run tokens && npm run lint && npm test && npm run build`. The gzipped JS must be ≤ 29.5 KB (SC-006). Then run `E2E_PORT=4396 npx playwright test` on both browsers and fix any remaining spec still using removed controls.
- [x] T038 Walk through `specs/006-kitchen-simplification/quickstart.md` scenarios 1 to 10 in `npm run preview` at 390 px, then on a real phone (dark mode on). *2026-12-03: preview part done: Chromium at 390 px with `colorScheme: 'dark'`, build 0e801df. Scenarios 1 to 7 and 9 walked by hand with screenshots (light page in dark mode, warning line with icon and "Warning:", about 30 hours (spec 009), 7 events each with an at-start alert, first Seal it and rest Fri 1:55 pm, "1 step until the rest", "Resting: 15 min left"); 8 and 10 by `simplified.spec.ts` and `notify.spec.ts`. Left: the real-phone pass in dark mode.* *Phone part on the iPhone 16e simulator (iOS 26.2) in Safari with dark mode on: the page stays light. Done on a simulator, as the owner asked, not a real phone.*
- [X] T039 Deploy with `npm run deploy` only when the user asks.

---

## Dependencies and execution order

- T001, then T002 (constitution), then Phase 2 (T003–T005), then US1, then US2, then US3, then Polish.
- In US1: T010, T013, T014, T015 and T016 each touch different files and can follow their tests in any order. T017 comes after T013–T016. T018 is last.
- US2 needs US1's T016 (tokens light-only) before adding warning and rest tokens (T024, T028).
- US3 is independent of US2 and can run after US1.

### Parallel opportunities

- US1 tests T006–T009 together.
- US2 tests T019–T022 together. T023 and T027 (different files) together.
- US3 tests T030 and T031 together.
- Polish T035 and T036 together.

## Parallel example: User Story 2

```text
Together: T019 restLabel unit · T020 plannedPrep unit · T021 too-early e2e · T022 steps e2e
Then: T023 note text · T024→T025 warning line · T026 icon colours · T027→T028 label and dots
```

## Implementation strategy

1. **MVP**: Phases 1–3. The app is simpler at once: no Settings, no typing, no mute or keep-on, light only, and the footer.
2. Add US2 (warnings and progress), then US3 (rest-end calendar).
3. Polish, full suite, then deploy on request.

## Notes

- Never hand-edit `design/tokens.css`. Always run `npm run tokens`.
- Never reintroduce voice input (constitution VIII).
- Keep every URL relative.
