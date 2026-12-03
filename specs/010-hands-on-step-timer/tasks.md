---

description: "Task list for spec 010: optional timer for hands-on steps"
---

# Tasks: Optional Timer for Hands-On Steps

**Input**: Design documents from `specs/010-hands-on-step-timer/` (plan.md, spec.md, research.md,
data-model.md, contracts/work-timer-module.md, contracts/work-timer-copy.md, quickstart.md)

**Prerequisites**: spec 008 built (Stories 1 to 7 green). Android app only; the website must not
change (FR-015).

**Tests**: required (constitution IV). Each phase's test tasks are written and seen failing before
its implementation tasks.

**Organization**: by user story (spec.md Stories 1 to 3). Story 2 (which steps offer it, nothing
starts by itself) is mostly the engine rule, built first in Phase 2 because Story 1 needs it.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: can run in parallel (different files, no dependency on an unfinished task)
- `DA/` is `apps/mobile/modules/dough-alarm/android/src/main/java/au/com/designandinspire/doughplanner/alarm/`,
  `DT/` the matching `src/test/java/...` folder.

---

## Phase 1: Setup

- [X] T001 Planning documents for spec 010 (plan.md, research.md, data-model.md, contracts/, quickstart.md) and this file

---

## Phase 2: Foundational (engine: recipe data and the offer rule)

**Purpose**: the recipe carries each hands-on step's alarm words, and the engine decides which
steps offer a timer, its length and every word (FR-001, FR-003, FR-006, FR-011). Blocks every story.

### Tests

- [X] T002 [P] Engine tests in `packages/domain/tests/work-timer.test.ts`: `offersWorkTimer` (hands-on 2 min and more yes; 1 min, a rest no); `workTimerOffer` on a poolish plan gives exactly the 7 hands-on steps with 3, 5, 5, 15, 10, 5, 10 minutes, labels ("Set a timer for 15 minutes"), the contract's words and countdown text, null for every rest and past the last step (SC-001); throws for an offered step without words; `workTimerEnd`; `workTimerSentence` at the three alert levels; `workTimerAlarm`; the sample recipe's steps; FR-009: `estimateReadyWithAlarms` and the plan are the same object values whatever timer was set
- [X] T003 [P] Recipe-check tests in `packages/domain/tests/recipe-rest-copy.test.ts` (or a new `recipe-timer-copy.test.ts`): poolish and both samples pass; a missing or empty `timer` on an offered step, `timer` on a rest and on a hands-on step under 2 minutes are each reported; the poolish words equal contracts/work-timer-copy.md word for word

### Implementation

- [X] T004 Add `WorkTimerCopy` and `RecipeStep.timer` to `packages/domain/src/recipe.ts`; add the words to the 7 hands-on steps of `packages/domain/src/recipes/poolish.ts` and to the hands-on steps of `packages/domain/tests/helpers/sample-recipe.ts`
- [X] T005 Extend `checkRecipe` in `packages/domain/src/recipe-check.ts` (data-model.md §1.1)
- [X] T006 Create `packages/domain/src/work-timer.ts` (data-model.md §1.2) and export it from `packages/domain/src/index.ts`; `npm run test:domain` green with the golden plans unchanged

**Checkpoint**: the engine says which steps offer a timer and with what words.

---

## Phase 3: User Story 1 - Set a timer while mixing the dough (Priority: P1) MVP

**Goal**: one tap on a hands-on step starts a countdown and an alarm that rings like a rest's, says
the step's words, offers Stop and Open, and never marks the step done; Done and Stop timer cancel it.

**Independent Test**: on Mix the dough, tap Set a timer, lock the phone, move the clock past its
end: the alarm shows over the lock screen with "Mixing time is up."; the step is still current.

### Tests

- [X] T007 [P] [US1] Robolectric tests in `DT/WorkTimerTest.kt`: `schedule` sets one alarm-clock alarm at `endAt` (inexact without exact alarms), stores the record and posts the countdown (title, text, chronometer); rejects `endAt <= startedAt`; at `endAt` it rings an insistent alarm notification with the full-screen intent to `WorkAlarmActivity`, actions Stop and Open only, the words; ring 2 min, quiet, ring 7 to 9, then the missed notice; no journal entries; Stop clears everything; `cancel` stops ringing and removes alarm, countdown and record; quiet while `InAppRinger` rings; the rest alarm and its countdown are untouched by schedule and cancel, and vice versa; `AlarmScheduler.cancelAll` cancels it
- [X] T008 [P] [US1] Robolectric tests in `DT/WorkAlarmActivityTest.kt`: shows the title and body, Stop (primary, labelled) and Open, hides Done's 5 more minutes; Stop stops ringing and clears the record and finishes; Open opens `doughplanner://step/<id>` and clears; finishes when no timer is ringing; every button at least 48 dp is the shared style
- [X] T009 [P] [US1] Jest tests in `apps/mobile/tests/work-timer-actions.test.ts`: `setWorkTimer` on Mix the dough saves `{stepId, startedAt: now, endAt: now + 15 min}` and calls `scheduleWorkTimer` with the engine's `workTimerAlarm`; does nothing on a rest; `stopWorkTimer` cancels and clears (and `stopRing` when it rang); `markWorkRang` rings in the app once at the end; Done with a timer cancels it before opening the next step (and the next rest still starts by itself, FR-008/FR-013); the schedule and ready estimate do not change (FR-009)
- [X] T010 [P] [US1] Jest tests in `apps/mobile/tests/work-timer-screen.test.tsx`: on Mix the dough the button "Set a timer for 15 minutes" (accessibility label and role) with no countdown; after the tap the countdown, the sentence, "Stop timer"; announcements on set and stop; at the end the words and the in-app ring; Stop timer goes back to the offer; Done remains and works; the alert-level line shows while running with alarms off; the largest text renders without errors

### Implementation

- [X] T011 [US1] Add `WorkTimerAlarm`, `scheduleWorkTimer` and `cancelWorkTimer` to `apps/mobile/modules/dough-alarm/src/DoughAlarm.types.ts`, `apps/mobile/src/platform/alarm.ts` and `apps/mobile/tests/__mocks__/alarm.ts`
- [X] T012 [US1] `DA/WorkTimer.kt`: record and store (`work_timer`), scheduling, ring cycle, missed notice, Stop, restore, `WorkTimerReceiver`, the Expo record (contracts/work-timer-module.md)
- [X] T013 [US1] `DA/WorkAlarmActivity.kt` on `activity_alarm.xml`; manifest entries for it and `WorkTimerReceiver` in `apps/mobile/modules/dough-alarm/android/src/main/AndroidManifest.xml`
- [X] T014 [US1] Wire it: `scheduleWorkTimer`/`cancelWorkTimer` in `DA/DoughAlarmModule.kt`; `WorkTimer.cancel` in `AlarmScheduler.cancelAll`; `WorkTimer.silence` in `InAppRinger.start`; `npm run mobile:test:native` green
- [X] T015 [US1] `Progress.workTimer` in `apps/mobile/src/store/state.ts`; `apps/mobile/src/store/actions/work-timer.ts` (set, stop, mark rang); `stopRunning` in `apps/mobile/src/store/actions/steps.ts` also cancels the work timer
- [X] T016 [US1] `apps/mobile/src/components/work-timer.tsx` (research R4) rendered on hands-on steps by `apps/mobile/src/screens/steps.tsx`; T009 and T010 green

**Checkpoint**: Story 1 works in tests; device check left for the lead (T024).

---

## Phase 4: User Story 2 - Every long hands-on step offers it, nothing starts by itself (Priority: P1)

**Goal**: all 7 hands-on steps offer their own timer; rests never do; nothing starts without the tap.

**Independent Test**: walk through every step: each hands-on step shows Set a timer with its
length, no rest does, arriving never starts a countdown.

- [X] T017 [P] [US2] Jest walk in `apps/mobile/tests/work-timer-screen.test.tsx`: Done through all 14 steps (Rest is over early on rests): each hands-on step shows its own "Set a timer for N minutes" and no countdown, no rest shows it, and no `scheduleWorkTimer` call happens without a tap (FR-002, SC-001, SC-004); a rest still shows its spec 008 screen
- [X] T018 [US2] Make T017 pass (expected to pass from Phases 2 and 3; fix anything it finds)

---

## Phase 5: User Story 3 - The timer survives what a rest's alarm survives (Priority: P2)

**Goal**: a running timer survives closing the app and restarting the phone; one that ended while
closed shows as finished.

**Independent Test**: start a 10-minute timer on Work the dough into a ball, close and reopen:
the countdown continues; restart the phone: it still rings.

### Tests

- [X] T019 [P] [US3] Jest tests in `apps/mobile/tests/work-timer-actions.test.ts` and `apps/mobile/tests/persistence.test.ts` (or `restore.test.tsx`): `parseState` keeps a valid `workTimer` and drops one on the wrong step, on a rest, or with bad times; on open a timer still ahead is set again, one past its ring cycle is marked rung at its end and shows "(N minutes ago)"; Undo and Back one step bring the step back with no timer and cancel the alarm; New plan and Clear saved data call `cancelAll` and drop it; Change choices keeps it
- [X] T020 [P] [US3] Robolectric tests in `DT/WorkTimerTest.kt`: after a restart a waiting timer is set again at `endAt` with its countdown; one that ended while the phone was off posts the missed notice; a ring cut short by the restart is missed; after a clock change a past timer is set anyway; `BootReceiver` does it

### Implementation

- [X] T021 [US3] `parseState` validation in `apps/mobile/src/store/state.ts`; `resetWorkTimer` in `apps/mobile/src/store/actions/work-timer.ts` called from `restoreOnOpen` in `apps/mobile/src/store/actions/restore.ts`
- [X] T022 [US3] `WorkTimer.restore` called from `DA/BootReceiver.kt`; T019 and T020 green

---

## Phase 6: Polish and cross-cutting

- [X] T023 [P] Maestro flow `apps/mobile/e2e/us10-work-timer.yaml` (plus subflow steps) and its `us10` case in `apps/mobile/e2e/run-device-flows.sh` (written, not run here)
- [x] T024 Device checks (quickstart.md §2) on the emulator and a phone, including SC-003 (rings within 1 minute, locked, app closed) and the `us10` flow. *2026-12-03: `us10` passed on the emulator (Medium Phone, Android 36) and a Samsung SM-S947B (Android 17, PIN lock), release build of `integrate-010-011`; the alarm rang over the lock screen at its time on both. Restart (step 5) on the emulator: the boot receiver set the timer again about 30 s after boot and `WORK_TIMER_OVER` was delivered at its time. Rests offer no timer (asserted in `us10`). Flow fixes for taller screens and PIN-locked phones in `apps/mobile/e2e/`.*
- [x] T025 Owner review of the alarm words in contracts/work-timer-copy.md (draft). *Approved as drafted, 2026-12-03.*
- [X] T026 Gates: `npm run lint`, `npm test`, `npm run mobile:test`, `npm run mobile:test:native`, `npm run build` (web budget unchanged), `npm run steps` leaves `service/src/steps.json` unchanged, `git status` clean

---

## Dependencies and order

- Phase 2 blocks everything. Phase 3 needs Phase 2. Phase 4 needs Phase 3's screen. Phase 5
  needs Phase 3's state and native timer. Phase 6 last.
- Within Phase 3: T011 before T012 to T016; T012 before T013 and T014; T015 before T016.
- Parallel: T002/T003; T007/T008/T009/T010; T019/T020.
