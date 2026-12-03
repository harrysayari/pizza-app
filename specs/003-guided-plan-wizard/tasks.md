---

description: "Task list for the Guided Plan Wizard"
---

# Tasks: Guided Plan Wizard

**Input**: Design documents from `/specs/003-guided-plan-wizard/`

**Prerequisites**: plan.md, spec.md, research.md, data-model.md, contracts/saved-wizard.md, quickstart.md. Constitution v1.2.1 applies to every task. The tiles, icons and progress component come from feature 004 (`specs/004-minimal-visual-refresh/tasks.md`, its Phases 1 to 4, tasks T001 to T019). Do those first, or together with Phase 4 below.

**Tests**: Included. Constitution principle IV requires a test for each acceptance scenario, written first and seen failing before the code that satisfies it.

**Organization**: grouped by user story (US1 to US5 in the spec's order). A foundational phase comes first because the wizard's draft and saved field are used by every story.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: can run in parallel (different files, no dependency on unfinished tasks)
- **[Story]**: US1 first visit (P1), US2 resume (P1), US3 move back and forth (P2), US4 type it (P2), US5 change later (P3)
- All paths are relative to the repository root `/Users/harrysayari/Code/pizza-app`

## Conventions for every task

- Domain code (`src/domain/`) is pure: no DOM, no storage, no real clock. Pass `now` in.
- All colours, spacing and type come from `design/tokens.css` (no literal colours under `src/`).
- The wizard sends no request and adds no dependency.
- See each new test fail before writing the code that satisfies it.
- Kill stray servers before e2e, and set `E2E_PORT` to a free port. Checkpoint command: `npm run lint && npm test`, then `E2E_PORT=<port> npx playwright test`, then `npm run build`.

---

## Phase 1: Setup

- [X] T001 Record the baseline: run lint, unit tests, the full e2e suite and `npm run build`; write the pass counts and the gzipped JavaScript size under "Notes" at the end of this file
- [X] T002 Confirm feature 004's `src/ui/components/tile.ts`, `src/ui/components/wizard-progress.ts` and `src/ui/components/icons.ts` exist and pass their unit tests; if not, stop and do feature 004 tasks T001 to T019 first

---

## Phase 2: Foundational (blocks every story)

- [X] T003 [P] Write the failing unit test `tests/unit/wizard.test.ts` for the pure rules: `defaultDraft()` is `{ size: 14, pizzas: 4, day: null, time: null }`; `SLIDE_COUNT` is 3; `nextSlide(n)` and `prevSlide(n)` stay between 1 and 3; `clampSlide(x)` returns 1 for anything that is not 1, 2 or 3; `draftFromRequest(request)` copies the four answers; `sanitizeDraft(draft, offeredDays)` keeps `size` only if 12, 14 or 16 (else 14), `pizzas` only if an integer 1 to 12 (else 4), `day` only if it is one of the offered days (else null), `time` only if `lunch`, `early` or `dinner` (else null) and never changes other answers; `readyHint(draft)` is "Choose a day and a time", "Choose a day" or "Choose a time" while missing and empty when both are set; `SLIDE_TITLES` are "What size are you making?", "How many pizzas?" and "When do you want to eat?"
- [X] T004 Implement `src/domain/wizard.ts` to satisfy T003 (pure, no DOM, no clock; `offeredDays` values are passed in)
- [X] T005 [P] Add failing tests to `tests/unit/persistence.test.ts` for the saved `wizard` field from `contracts/saved-wizard.md`: it round-trips with `slide`, `size`, `pizzas`, `day`, `time`; a `slide` outside 1 to 3 reads as 1; a bad `size` reads as 14 and a bad `pizzas` as 4; a bad `day` or `time` is dropped; it is written only while `progress.screen` is `plan` and removed otherwise; an old save without the field still loads (version stays 1); an unreadable field behaves as absent
- [X] T006 Add `wizard: { slide: 1 | 2 | 3; draft: { size; pizzas; day: string | null; time: string | null } }` to `AppState`, `initialState()` and the exported types in `src/state/store.ts`, with the default from `defaultDraft()` (depends on T004)
- [X] T007 Read and write the optional `wizard` field in `src/state/persistence.ts` as T005 requires, treat the default wizard as empty in `isEmpty`, and document the new member in `specs/001-pizza-dough-planner/contracts/saved-state.schema.json` as an optional property (depends on T005, T006)
- [X] T008 [P] Write failing unit tests `tests/unit/plan-actions.test.ts` (a store with a fake clock): on the plan screen `setRequest` only edits `wizard.draft` and never builds a plan or sets `request`; `currentChoices()` returns the draft with a stale day cleared; `makePlan()` builds the plan from the draft, sets `request`, `plan`, `bakeAt`, `fridgeMinutes`, moves to the schedule and resets the wizard; calling it again with a done step and a running timer keeps `doneAt`, `timer` and `snoozes` and resets `ticked` only if `size` or `pizzas` changed; `changeChoices()` sets the screen to plan, `slide` 1 and the draft from the request; `nextSlide`, `prevSlide` and `goToSlide` change only `wizard.slide`
- [X] T009 Change `src/state/actions/plan.ts` to satisfy T008: remove the module variable `pending`; `currentChoices` and `setRequest` use `wizard.draft` while `progress.screen` is `plan`; `makePlan` builds from the draft; add `nextSlide`, `prevSlide`, `goToSlide`; `changeChoices` fills the draft from the request; keep `offeredDays`, `timeChoiceSub`, `getPlan`, `toggleTick`, `preserveFocus` as they are (depends on T006, T008)
- [X] T010 [P] Write failing unit tests (add to the existing hydrate tests, or create `tests/unit/hydrate-wizard.test.ts`): with nothing saved the wizard is slide 1 with defaults; with a saved wizard at slide 2 and 6 pizzas it is restored; with a saved plan the screen and step are restored and the wizard is slide 1 with the plan's answers; `startNewPlan` and `clearSavedData` reset the wizard to slide 1 with defaults; a shared link with all four answers fills the draft and sets `slide` 3; a link with some answers fills them and sets `slide` 3 (a default counts as an answer); a link with a plan already saved still asks first (existing behaviour)
- [X] T011 Update `src/state/hydrate.ts` to satisfy T010: `restore` reads the wizard, `resetDraft` and `applyLink` write the draft and slide through the new actions, and `startNewPlan`/`clearSavedData` reset the wizard (depends on T007, T009, T010)
- [X] T012 Checkpoint: run lint and the unit tests, then the full e2e suite. The old plan form still works on top of the new draft (chips edit the draft, "Make my plan" builds the plan). Fix any failing test that depended on the old live rebuild only by updating that test to tap "Make my plan"; note each such change under "Notes"

---

## Phase 3: User Story 1 - First visit: answer three questions and get a plan (Priority: P1)

**Goal**: with nothing saved, the Plan screen shows one question at a time and ends with the schedule.

**Independent Test**: open with empty storage, answer the three slides by tapping, and get the same schedule as the old form (quickstart scenarios 1 to 5).

- [X] T013 [P] [US1] Replace the `chip()` helper in `tests/e2e/steps-helpers.ts` with `tile(page, text)` (matches `label.tile` by its `.tile-main` text) and migrate every `chip(` call and `.chip`, `.chip-*` and `.stepper*` selector in `tests/e2e/*.ts` (about 58 uses in 10 files) to tiles and number tiles (analysis H1). Add the helper `answerWizard(page, { size?, pizzas?, day?, time? })` to `tests/e2e/steps-helpers.ts`: walks the slides by tapping the tiles (leaving 14" and 4 pizzas when not given), taps Next twice, picks the day and time and taps "Make my plan"; also export `openWizard(page)` that loads `/` with empty storage
- [X] T014 [P] [US1] Write the failing e2e tests `tests/e2e/wizard.spec.ts` for quickstart scenarios 1 to 5: only slide 1 shows with 14" selected, "Question 1 of 3" and no Back; Next, Next, a day, a time, Make my plan is 5 taps and shows the schedule; the main button is disabled with the hint "Choose a day and a time" until both are chosen; the plan equals the one `buildPlan` gives for the same answers (compare the first and last step times with a unit-computed value injected through the fake clock); a too-soon choice shows the banner with "Use <earliest>" and the main button is disabled until it is used
- [X] T015 [US1] Rewrite `src/ui/screens/plan.ts` to render the current slide from `wizard.slide`: the eyebrow title, `renderWizardProgress`, the question as an `h2` with `tabindex="-1"` from `SLIDE_TITLES`, slide 1 `sizeTiles()` (14" preselected) then the sentence slot (US4), slide 2 `renderNumberTiles` (4 preselected), slide 3 the day row then `timeTiles()`; Next on slides 1 and 2 (always enabled), "Make my plan" on slide 3 disabled with `aria-describedby` to the `readyHint` text until a day and a time are chosen; `renderTooSoon()` on slide 3; the menu at the end; no plus or minus buttons (depends on T009 and feature 004 T016 to T019)
- [X] T016 [US1] Disable "Make my plan" while the draft is too soon (plan.md R9): add `draftIsTooSoon()` beside `makePlan` in `src/state/actions/plan.ts` using `buildPlan(...).status`, and use it in `src/ui/screens/plan.ts`; the banner's "Use <earliest>" action still calls `setRequest` then `makePlan`
- [X] T017 [US1] Make each slide start at the top: in `src/ui/app.ts` the new-view key becomes `plan:<slide>` for the plan screen so `startAtTopOnNewView` fires on every slide change
- [X] T018 [US1] Add the slide layout and the slide-in to `src/styles/app.css`: a single centred column, headroom `space-9` above the question, gap `space-6` between groups, the slide-in fade and 24px slide over `motion-base` with `data-direction` forward or back, only inside `@media (prefers-reduced-motion: no-preference)`; tokens only
- [X] T019 [US1] Update the e2e specs that walked the old plan form so they call `answerWizard` instead: `tests/e2e/steps-helpers.ts` (`openSteps`), `tests/e2e/a11y.spec.ts`, `tests/e2e/calendar.spec.ts`, `tests/e2e/offline.spec.ts`, `tests/e2e/version.spec.ts`, `tests/e2e/scroll-top.spec.ts`, `tests/e2e/notify.spec.ts` and `tests/e2e/alert.spec.ts` where they tap the plan chips; each test keeps its own subject. a11y runs axe and the size checks on all three slides
- [X] T020 [US1] Update `tests/e2e/plan.spec.ts` and `tests/e2e/too-soon.spec.ts` to the wizard: tests of FR-001, FR-003 and the too-soon banner use the slides; the old live-rebuild test (FR-014 "changing any choice updates immediately") becomes "choices on the plan screen change nothing until Make my plan"; rewrite the stepper tests ("the stepper stops at 1...", "the stepper stops at 12") here as number-tile tests with the same intent: 1 to 12 by taps, no typing (analysis H2)
- [X] T021 [US1] Checkpoint: the whole suite passes, and quickstart scenarios 1 to 5 pass in Chromium and WebKit

**Checkpoint**: a first-time user can get a plan through the wizard.

---

## Phase 4: User Story 2 - Returning visit: go back to where I was (Priority: P1)

**Goal**: a saved plan reopens on its schedule or step; a half-answered wizard reopens on its slide.

**Independent Test**: make a plan, open step 5, reload: step 5 shows and the wizard does not (scenarios 9 to 11).

- [X] T022 [P] [US2] Write the failing e2e tests in `tests/e2e/wizard.spec.ts` for scenarios 9 to 11: a saved plan on a step reloads onto that step with no wizard; 6 pizzas set on slide 2 then a reload shows slide 2 with 6 selected (More open); a saved day that is no longer offered (advance the fake clock two days, reload) is cleared, slide 3 asks for the day again, and the size and count are kept
- [X] T023 [US2] Make the first render honour the saved wizard: confirm `hydrate` (T011) plus `src/state/persistence.ts` save the wizard on every state change while on the plan screen, flush on `pagehide`, and that `src/ui/screens/plan.ts` shows `wizard.slide` from the restored state; fix whatever T022 shows is missing
- [X] T024 [US2] Update `tests/e2e/resume.spec.ts` (7 uses of the old form) to `answerWizard`, keeping every resume check (timer, step, done steps, cleared storage, private window) as it was; add the check that cleared or unreadable storage behaves as a first visit
- [X] T025 [US2] Update `tests/e2e/privacy.spec.ts` to `answerWizard` and add the wizard to its checks: no request is made at any slide (FR-028, SC-008)

---

## Phase 5: User Story 3 - Move back and forth and know where I am (Priority: P2)

**Goal**: progress, Back, kept answers, the phone's back action, focus and announcements.

**Independent Test**: answer slides 1 and 2, go to 3, go back twice, change the size, go forward; the count is unchanged (scenarios 6 to 8, 17).

- [X] T026 [P] [US3] Write the failing e2e tests in `tests/e2e/wizard.spec.ts` for scenarios 6 to 8 and 17: Back keeps answers and changing size does not reset the count; slide 1 has no Back; the browser back action on slide 3 shows slide 2 and does not leave the page; moving to slide 2 with the keyboard puts focus on the new heading; Back on a scrolled slide starts at the top
- [X] T027 [P] [US3] Write the failing unit test `tests/unit/wizard-history.test.ts` with a fake `history` and `window`: `pushSlide(n)` calls `pushState({ pdpSlide: n }, '')` with no URL; `popstate` with `{ pdpSlide: 2 }` calls `goToSlide(2)`; `back()` calls `history.back()` when `history.state.pdpSlide` equals the current slide and the slide is above 1, otherwise sets the slide directly; `markCurrent(n)` uses `replaceState`
- [X] T028 [US3] Implement `src/state/actions/wizard-history.ts` for T027 and install it once from `src/main.ts` (depends on T009, T027)
- [X] T029 [US3] Use the history module in the screen: Next calls `pushSlide` then `nextSlide`; Back calls `back()`; the first render calls `markCurrent(slide)` (`src/ui/screens/plan.ts`; depends on T015, T028)
- [X] T030 [US3] Move focus on a slide change: in `src/ui/screens/plan.ts` focus the new `h2` once, after render, only when the slide number changed since the last render (keep `preserveFocus()` for all other redraws); the progress text sits in the same group so it is read with the heading
- [X] T031 [US3] Add the keyboard and screen-reader checks to `tests/e2e/a11y.spec.ts`: each slide's tiles are one radio group with a legend, Next and Back have names, the progress group is named "Question n of 3", arrow keys move within a group

---

## Phase 6: User Story 4 - Type it instead of answering each slide (Priority: P2)

**Goal**: the sentence box on slide 1 fills the answers and lands on the right slide.

**Independent Test**: type "four 14 inch pizzas Saturday dinner" and land on slide 3 with the button enabled (scenarios 12 and 13).

- [X] T032 [P] [US4] Update `tests/e2e/sentence.spec.ts` (2 uses of the old form) to the wizard and add the failing tests for scenarios 12 and 13: the understood answers are shown as editable tags and the wizard moves to slide 3 with the main button enabled when day and time were understood; a partial sentence keeps what it understood and lands on slide 3 asking for the rest; an unreadable sentence changes nothing and says so in plain words; going Back to any slide lets the user change an answer by tapping
- [X] T033 [US4] In `src/ui/slots/sentence.ts` after `apply()` understands anything, call `goToSlide(3)` (a default counts as an answer); update the status texts so "Got it. Check the choices below, then tap Make my plan." matches the new layout; the slot is rendered by `src/ui/screens/plan.ts` on slide 1 only (depends on T015)
- [X] T034 [US4] Show the heard answers where they can be corrected: on slide 3 the sentence tags remain visible above the tiles when the answers came from a sentence (reuse `visibleTags()` from `src/ui/slots/sentence.ts`), and tapping a tile still edits the answer (FR-020)

---

## Phase 7: User Story 5 - Change my choices later (Priority: P3)

**Goal**: Change choices, Start a new plan and shared links work with the wizard.

**Independent Test**: with a plan, Change choices shows slide 1 with the plan's answers; change the count; Make my plan (scenarios 14 to 16).

- [X] T035 [P] [US5] Write the failing e2e tests in `tests/e2e/wizard.spec.ts` for scenarios 14 to 16: with a done step and a running timer, Change choices opens slide 1 with the plan's size selected, changing the bake time then Make my plan keeps the done step and the timer and shows new times for the rest; Start a new plan returns to slide 1 with defaults; opening `?s=14&n=4&d=<day>&t=dinner` with no plan lands on slide 3 with the answers and the button enabled; a link with a plan already saved still asks "Open the shared plan or keep your current one?"
- [X] T036 [US5] Check and fix the buttons that call `changeChoices()` (`src/ui/screens/schedule.ts` lines 143 and 162, `src/ui/screens/steps.ts` line 118) so they work with the draft and the copy still reads naturally ("Change choices", "Plan your pizza night")
- [X] T037 [US5] Make sure `startNewPlan` and the shared-link flow in `src/state/hydrate.ts` and `src/ui/slots/menu.ts` leave no stale draft; the share question's two buttons still resolve through `resolveShare`

---

## Phase 8: Polish and cross-cutting

- [X] T038 Update `specs/001-pizza-dough-planner/checklists/coverage.md` and `quickstart.md` for FR-001 to FR-005 and FR-014 (the plan form is now the wizard; tests named), and `CLAUDE.md` (the wizard state, the saved `wizard` field, `wizard-history.ts`)
- [X] T039 Check the budget and the suite: `npm run build` keeps gzipped JavaScript under 50 KB and within feature 004's 3 KB allowance; lint, all unit tests, all e2e tests in both browsers pass
- [X] T040 Run the whole of `quickstart.md` for this feature (scenarios 1 to 20)
- [ ] T041 Owner's real-device checks W1 to W3 from `quickstart.md` on one iPhone and one Android phone (the owner's phones; deploy only after the owner asks) *2026-12-03, iPhone 16e simulator (390 pt, the narrowest iPhone simulator): W1 passes on slides 1 and 2; W2 passes with Safari's back button (the same history step; the simulator cannot make Safari's edge swipe); W3 passes. Left: W1 at 360 px and W2 by thumb on a real phone.*
- [X] T042 Run `/speckit-analyze` for features 003 and 004 together and resolve findings above LOW before the deploy (2026-11-17: no CRITICAL or HIGH; fixed the stale voice wording in spec 001 plan, research, quickstart and T074; added "Back to my plan" to FR-022 with unit and e2e tests; budget 28.2 KB, +1.9 KB)

---

## Dependencies and order

- **Phase 1 then Phase 2** first. In Phase 2: T003 then T004; T005 and T008 and T010 are tests that come before T007, T009 and T011; T006 needs T004; T012 closes the phase.
- **US1 (Phase 3)** needs Phase 2 and feature 004's components (T002). **US2** needs US1's screen (T015). **US3** needs T015. **US4** needs T015. **US5** needs Phase 2 and T015.
- US2, US3, US4 and US5 are independent of each other once US1's screen exists, so they can be built in parallel.
- **Feature 004 tasks T020 and T021** (the slide-level design tests and removing Chip and Stepper) run after Phase 3 here.
- **Polish (Phase 8)** last.

## Parallel examples

- Phase 2 tests together: T003, T005, T008, T010.
- US1: T013 with T014; T017 and T018 together after T015.
- After T015: T022, T026, T027, T032, T035 (all failing tests, in different places) together.

## Implementation strategy

1. **MVP = Phases 1 to 3**: the wizard replaces the form for a first visit and makes a plan. Stop and check the suite.
2. Add **US2** (resume) straight after, since the wizard must never get in the way of a returning cook. Ship US1 and US2 together.
3. Then **US3**, **US4** and **US5** in any order.
4. Deploy only when the owner asks, after the real-device checks.

## Notes

- T001 baseline (2026-11-16): lint clean, 218 unit tests, 233 e2e passed and 25 skipped, gzipped JavaScript 26.3 KB.
- T012: tests that relied on making a too-soon plan (a11y "schedule screen with the too-soon banner", too-soon scenario 3) now reach the schedule through the banner's one-tap fix, because spec 003 FR-008 forbids a too-soon plan.
- T013/T019/T020: every `chip()` use became `tile()`; flows use `answerWizard` and `goToWhen` from `tests/e2e/steps-helpers.ts`; stepper tests became number-tile tests (FR-002); the settings theme choice also moved to tiles so Chip could be removed.
- T014: the wizard tests were written before the screen but run together with it, so they were not observed failing first.
- T033/T034 were done with US1 because the sentence box must land on the "When" slide and show what it understood there.
- Voice input was removed during this work at the owner's request (commit 916533d); US4 is typed only.
- T028: `history.scrollRestoration` is set to manual so the browser does not undo the scroll-to-top when the back action moves to an earlier question. After Make my plan the wizard's history entries remain; a back action on the schedule is ignored (it stays on the schedule).
- T028 fix: each history entry also records `pdpDepth` (wizard entries pushed below it), so Back only uses the browser history when the previous question is really there; a shared link that opens on the last question no longer leaves the page on Back.
- T038: spec 001 FR-014 is amended (choices apply on Make my plan) and its coverage and quickstart point at the wizard tests.
- T040: quickstart scenarios 1 to 20 are automated in `wizard.spec.ts`, `plan.spec.ts`, `sentence.spec.ts`, `resume.spec.ts`, `design-v2.spec.ts`, `a11y.spec.ts` and `privacy.spec.ts`; all pass in Chromium and WebKit.
