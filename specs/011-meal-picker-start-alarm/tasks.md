---
description: "Tasks for spec 011: meal picker and start alarm (Android app)"
---

# Tasks: Meal Picker and Start Alarm

**Input**: `specs/011-meal-picker-start-alarm/` (plan.md, spec.md, research.md, data-model.md,
contracts/, quickstart.md)

**Tests**: required (constitution IV, test-first): each story's tests are written and seen failing
before its implementation.

**Paths**: engine `packages/domain/`, app `apps/mobile/`, native module
`apps/mobile/modules/dough-alarm/android/src/` (`main/java/au/com/designandinspire/doughplanner/alarm/`
abbreviated `…/alarm/`).

## Format: `[ID] [P?] [Story] Description`

## Phase 1: Setup

- [X] T001 Point Spec Kit at the feature (`.specify/feature.json`) and install dependencies (`npm install`); confirm the baseline gates are green (`npm run lint`, `npm test`, `npm run mobile:test`, `npm run mobile:test:native`)

## Phase 2: Foundational (engine rules every story uses)

- [X] T002 [P] Write failing tests for `maximumLeadMinutes`, `startWindow` and `suggestedStart` (FR-006 table, 7 am clamp, 10 pm clamp with test recipe data, window outside the day range, not before now, too-soon fallback) in `packages/domain/tests/start-alarm.test.ts`
- [X] T003 [P] Write the exhaustive SC-002 sweep (every meal in the Later range, reference clocks every 30 minutes across an ordinary week and the Sydney daylight-saving week of October 2026: inside the window, 07:00 to 22:00, not before now, earliest such minute) in `packages/domain/tests/suggested-start-sweep.test.ts`
- [X] T004 [P] Write failing tests for `mealOptions`, `mealLists`, `findMeal` and `mealDayLabel` (Monday 9 am example, 11 pm, statuses against `isTooSoon`/`isTooEarly`, Later up to the end of day 5, a buildPlan-valid day for every listed meal) in `packages/domain/tests/meals.test.ts`
- [X] T005 Implement `packages/domain/src/start-alarm.ts` (window, suggestion, `startAlarmPlan`, `startAlarmText`) and `packages/domain/src/meals.ts`; export both from `packages/domain/src/index.ts`; T002 to T004 pass; golden plans and every existing engine test unchanged
- [X] T006 Add `startAlarmPlan`/`startAlarmText` tests (heads-up only when after now; words from the recipe's first step) to `packages/domain/tests/start-alarm.test.ts`

**Checkpoint**: the engine gives the lists and the suggestion; nothing visible changed.

## Phase 3: User Story 1 - Pick a meal from a short list (P1) MVP

**Goal**: the When question is one list of the next three meals, each saying what it means, then Later.

**Independent test**: Monday 9:00 am: the first tile is "Tomorrow lunch, 12:30 pm, start now", three meals in order, Later last, no Monday meal; picking a fitting meal and Make my plan gives the engine's plan.

- [X] T007 [P] [US1] Rewrite the When question tests in `apps/mobile/tests/wizard.test.tsx` (first list, tile sentences, none chosen with "Choose a meal", fits card and Make my plan equal to buildPlan, back from the schedule shows the plan's meal chosen) and see them fail
- [X] T008 [P] [US1] Write saved-state tests in `apps/mobile/tests/persistence.test.ts` (old saved wizard day and time still load; a saved meal now too soon or past the Later range is cleared on screen; old `reminder` dropped; `startAlarm` read and dropped without a plan; `wizard.later` kept only when true)
- [X] T009 [P] [US1] Update `apps/mobile/tests/parity.test.ts`: every meal the When question offers (first and Later) at the four golden clocks, every size and count, made through the app's actions, equals the web engine's `buildPlan` field for field
- [X] T010 [US1] Add `later` and `startAlarm` to `apps/mobile/src/store/state.ts` (readWizard, parseState, old `reminder` ignored)
- [X] T011 [US1] Meal draft in `apps/mobile/src/store/actions/plan.ts`: `mealListsNow`, `currentDraft` clearing a meal not offered, `chooseMeal`, `showLater`/`hideLater`, `meal hint`; remove the day/time helpers the When question no longer uses
- [X] T012 [P] [US1] `apps/mobile/src/components/meal-tile.tsx`: a radio row with name, clock time, start words and a tick when chosen, read as one sentence, at least the tile height, text wrapping at the largest size
- [X] T013 [P] [US1] `apps/mobile/src/components/meal-card.tsx`: the result card (fits and too-early cases, polite live region, buttons from meal-copy.md)
- [X] T014 [US1] Rewrite `apps/mobile/src/screens/when.tsx` (first list and Later tile) and `apps/mobile/src/screens/wizard.tsx` (the card instead of Make my plan once a meal is chosen; no too-soon banner or too-early line on the question)
- [X] T015 [US1] Update the other app tests that tapped day and time tiles (`a11y.test.tsx`, `app.test.tsx`, `restore.test.tsx`, `schedule-screen.test.tsx` and others) to the meal list; all of `npm run mobile:test` passes

**Checkpoint**: US1 works alone (fits meals; too-early meals make a plan without an alarm).

## Phase 4: User Story 2 - See more days with Later (P1)

**Goal**: Later opens every meal up to the end of the 5th day after today, grouped by day; Fewer days and the back action return.

**Independent test**: Monday 9:00 am, Later: Wednesday to Saturday under day headings, in order; tapping one selects it; back returns with the selection kept if it is in the first list.

- [X] T016 [P] [US2] Tests in `apps/mobile/tests/wizard.test.tsx` for Later (headings, order, last meal Saturday dinner, select, Fewer days, phone back closes Later before leaving the question, a Later meal chosen keeps Later open when the question is shown again)
- [X] T017 [US2] Later list with day headings and Fewer days in `apps/mobile/src/screens/when.tsx`; back action in `apps/mobile/src/actions.ts` closes Later first

## Phase 5: User Story 3 - Too early: suggested start and a start alarm (P1)

**Goal**: a too-early meal shows its suggested start; Set an alarm makes the plan and sets a start alarm that rings like a rest's; Open shows step 1.

**Independent test**: Monday 9:00 am, Tomorrow dinner: card "Start today at 1:37 pm"; Set an alarm: the module gets the alarm at 1:37 pm with a heads-up at 1:07 pm and the schedule says "Start alarm set for today at 1:37 pm"; the start link opens step 1 with the plan the engine builds at 1:37 pm.

- [X] T018 [P] [US3] Contract additions in `apps/mobile/modules/dough-alarm/src/DoughAlarm.types.ts` (`StartAlarm`, `scheduleStartAlarm`, `cancelStartAlarm`), `apps/mobile/src/platform/alarm.ts` and `apps/mobile/tests/__mocks__/alarm.ts`
- [X] T019 [P] [US3] Rewrite `apps/mobile/tests/too-early.test.tsx` for the start alarm: card words; Set an alarm (explanation first time, phone prompt when never asked, granted: scheduleStartAlarm with the engine's times and words, saved); without alerts: plan made, note with Turn on alerts, alarm set on return with alerts on; schedule note set/not set, Cancel alarm; cancelled by a new plan, a plan without an alarm, New plan and Clear saved data; Start anyway kept; `doughplanner://start` opens step 1 with the plan rebuilt at that time and the start alarm forgotten; Start step-by-step cancels a set start alarm; restore on open sets a future start alarm again
- [X] T020 [US3] `apps/mobile/src/store/actions/start-alarm.ts` (replaces `reminder.ts`): suggested start of the saved plan, `makePlanWithAlarm`, `setStartAlarm`, `cancelStartAlarm`, `dropStaleStartAlarm`, `openFromStartAlarm`, `resetStartAlarm`; wire into `plan.ts` (makePlan cancels a stale alarm), `journal.ts` (the start link), `restore.ts` (set again on open) and `permissions.ts` (Start step-by-step cancels it)
- [X] T021 [US3] Rewrite `apps/mobile/src/components/too-early.tsx` as the schedule's start-alarm note and use it in `apps/mobile/src/screens/schedule.tsx` (Start anyway text uses the suggested start); the card's Set an alarm and without-an-alarm buttons in `meal-card.tsx`
- [X] T022 [P] [US3] Robolectric `…/test/…/alarm/StartAlarmTest.kt`: alarm clock at `at` with the start show-intent; heads-up set only when ahead, posts its text on the reminder channel opening the schedule; ring: insistent alarm notification with full-screen intent to the start screen, Open and Stop; the ring cycle to the missed notice; Open and Stop on the screen; cancel and cancelAll clear everything; boot sets it again or posts missed; time set rings it; inexact without exact alarms
- [X] T023 [US3] Native: `…/alarm/StartAlarm.kt`, `StartAlarmReceiver.kt`, `StartAlarmActivity.kt`, `StartAlarmRecord.kt`, `res/values/start_alarm_strings.xml`; one-line hooks in `DoughAlarmModule.kt`, `AlarmScheduler.cancelAll`, `BootReceiver.restore` and `AndroidManifest.xml`; T022 passes
- [X] T024 [US3] Update Maestro flows: `apps/mobile/e2e/us4-plan.yaml` (meal list), `apps/mobile/e2e/us6/*` (plan, heads-up, start alarm), any flow that picks a day and time tile, and `run-device-flows.sh` names (written, not run: device runs are the lead's)

## Phase 6: Polish

- [X] T025 [P] Accessibility tests in `apps/mobile/tests/a11y.test.tsx`: meal tiles 48 dp and 8 dp apart, one-sentence labels, the card announced, largest font scale wraps, selection not by colour alone
- [X] T026 Record decisions taken while building in `research.md` (R11 to R16); CLAUDE.md's spec list is left for the lead to update at merge (R16)
- [X] T027 Gates: `npm run lint`, `npm test`, `npm run mobile:test`, `npm run mobile:test:native`, `npm run build` (budget unchanged), web e2e (`E2E_PORT=4520 npm run test:e2e`: 300 passed, 38 skipped), `git status` clean
- [x] T028 Device checks (SC-003: rings within a minute locked, Open shows step 1; Maestro us4 and us6 flows). *2026-12-03: `us4` and `us6` passed on the emulator (Android 36) and a Samsung SM-S947B (Android 17); the start alarm rang over the lock screen at 1:37 pm and Open showed Mix the poolish with no too-early question. When the phone is in use, Android shows the same alarm as a heads-up instead of full screen.*

## Dependencies

- Phase 2 blocks everything. US1 (Phase 3) before US2 (Later shares the screen) and US3 (the card).
- T018 before T019 to T021; T022 before T023. Native work (T022, T023) is independent of the app work (T019 to T021) once T018 has fixed the contract.

## Parallel examples

- Phase 2: T002, T003 and T004 in parallel (different files).
- US1: T007, T008 and T009 in parallel; then T012 and T013 in parallel.
- US3: T018 and T022 in parallel; T019 alongside T022.

## Implementation strategy

MVP is US1 (a meal list that makes the same plans). US2 adds the longer range; US3 the suggestion
and the alarm. Commit after each phase.
