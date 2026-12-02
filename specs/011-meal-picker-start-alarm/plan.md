# Implementation Plan: Meal Picker and Start Alarm

**Branch**: `011-meal-picker-start-alarm` | **Date**: 2026-12-03 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `specs/011-meal-picker-start-alarm/spec.md`

## Summary

The Android app's "When" question becomes one list of meals: the next three meals that are not too
soon, then **Later**, which opens every meal up to the end of the 5th day after today, grouped by
day. Each tile says what choosing it means ("Start now" or "Start today 1:37 pm"). One result card
under the list gives the main action: **Make my plan** for a meal that fits, or, for a too-early
meal, the suggested start time with **Set an alarm for <time>** and **Make my plan without an
alarm**. Set an alarm makes the plan and sets a real start alarm with the phone (alarm clock,
ringing like a rest's alarm, over the lock screen) plus one heads-up notification 30 minutes
before. Opening the alarm shows step 1 with no "too early" question, the plan rebuilt by the engine
for that start time (spec 009's fridge rule).

Rules live in the shared engine (`packages/domain`): two new pure modules, `meals.ts` (meal options
with their status and the first and Later lists) and `start-alarm.ts` (the start window, the
suggested start time of FR-006 and the alarm's words and times). The app replaces its day and time
rows with the meal list, swaps the two Remind me notifications of spec 008 FR-030 for the start
alarm, and the `dough-alarm` module gains a start alarm in new Kotlin files. The website does not
change.

## Technical Context

**Language/Version**: TypeScript (strict) for the engine and the app; Kotlin for the native module.
Node 22, JDK 17 (Android Studio's JBR).

**Primary Dependencies**: unchanged from spec 008 (Expo SDK 58, React Native, `expo-sqlite`
kv-store, `react-native-svg`, the local `dough-alarm` module). No new dependency.

**Storage**: the app's saved state (`AppState`) keeps the chosen meal as `wizard.day` and
`wizard.time` (unchanged fields) and gains `wizard.later` and `startAlarm`; `reminder` is dropped
on load. The module stores the start alarm in its SharedPreferences under `start_` keys.

**Testing**: Vitest for the engine (including the exhaustive SC-002 test across a week of reference
clocks in Australia/Sydney, the daylight-saving week of October 2026 included); Jest and React
Native Testing Library for the When question, the card, the schedule note, the start-alarm actions,
saved-state migration and parity; Robolectric for the native start alarm (schedule, heads-up, ring
cycle, missed, Stop, Open, cancel, boot); Maestro flows updated but run by the lead on a device.

**Target Platform**: Android 8.0 (API 26) and newer, as spec 008.

**Project Type**: mobile app in the npm-workspaces monorepo; the shared engine is also used by the
web app, which must not change behaviour.

**Performance Goals**: the meal list is computed in well under a millisecond (at most 18 meals);
the start alarm rings within 1 minute of its time (SC-003; setAlarmClock is exact).

**Constraints**: no change to any schedule, limit or golden plan (FR-007, SC-004); no network
(FR-014); taps only; kitchen sizes at the largest text size (FR-012); tokens only; Kotlin changes to
shared files kept small and additive because spec 010 edits the same module in parallel.

**Scale/Scope**: one question screen rewritten, one card, one schedule note, two engine modules,
four new Kotlin files and small additive edits to five shared Kotlin/manifest files.

## Constitution Check

*GATE: checked before Phase 0 and again after Phase 1 (constitution v3.0.0).*

| Principle | How this plan complies | Status |
|---|---|---|
| I. Design tokens | New components use `theme/tokens.ts` only; the start alarm screen reuses the token-styled `activity_alarm.xml`; no literal colours (style check). | Pass |
| II. Kitchen-ready | Meal tiles are full-width rows at least `tileMd` tall, 8 dp apart, read as one sentence; the card is a polite live region; text scales and wraps; selection shown by border, fill and tick. | Pass |
| III. Correct dough math | The meal statuses, the start window, the suggested start and the alarm times are pure engine functions with unit tests; the app only displays them. No schedule rule changes. | Pass |
| IV. Tests first | Engine tests (with the exhaustive SC-002 sweep), app tests and Robolectric tests are written and seen failing first; the alarm decisions (when, heads-up or not, words) are in the engine. | Pass |
| V. Simplicity | No new dependency or module; the start alarm is a small sibling of the rest alarm, reusing its channels, layout and words helpers. The unused native Reminders code is left in place for now to avoid conflicts with spec 010 (research R9). | Pass |
| VI. Zero friction | Alert permission is asked only when the cook taps Set an alarm, through the existing explanation; without it the plan is still made and the card says what is lost, with Turn on alerts. | Pass |
| VII. Offline first | Everything is on the device. | Pass |
| VIII. Taps only | Tiles and buttons; no date picker (Later is a tap list of named days); no text entry; no voice. Too soon is never offered, so no dead end. | Pass |
| IX. No backend | The start alarm is scheduled on the device; no network. | Pass |
| X. Steps start their own timers | Opening the start alarm goes straight to step 1; the alarm names what to do first. | Pass |
| XI. Recipes are data | The windows come from the recipe's step lengths and long-rest range; the alarm body uses the recipe's first step title; no step id is named. | Pass |

Post-design re-check (after data-model.md and contracts/): no violations.

## Project Structure

### Documentation (this feature)

```text
specs/011-meal-picker-start-alarm/
├── plan.md              # This file
├── research.md          # Phase 0: decisions R1 to R10
├── data-model.md        # Phase 1: engine types, app saved state, native store
├── quickstart.md        # Phase 1: how to validate
├── contracts/
│   ├── start-alarm-module.md  # the dough-alarm additions (JS interface and behaviour)
│   └── meal-copy.md           # every new word: tiles, card, schedule note, alarm (draft, owner to approve)
└── tasks.md             # Phase 2
```

### Source Code (repository root)

```text
packages/domain/
├── src/meals.ts               # NEW: mealOptions, mealLists, findMeal, mealDayLabel
├── src/start-alarm.ts         # NEW: startWindow, suggestedStart, startAlarmPlan, startAlarmText
├── src/index.ts               # exports the two new modules
└── tests/meals.test.ts, tests/start-alarm.test.ts, tests/suggested-start-sweep.test.ts   # NEW
apps/mobile/
├── src/screens/when.tsx       # REWRITTEN: meal list, Later, Fewer days
├── src/screens/wizard.tsx     # the result card instead of the too-soon banner and the warning line
├── src/components/meal-tile.tsx, meal-card.tsx    # NEW
├── src/components/too-early.tsx                   # REWRITTEN: the schedule note with the start alarm
├── src/store/actions/plan.ts  # meal draft, Later, makePlan with or without an alarm
├── src/store/actions/start-alarm.ts               # NEW (replaces reminder.ts)
├── src/store/state.ts         # wizard.later, startAlarm, old reminder dropped
├── src/store/actions/journal.ts, restore.ts, src/actions.ts   # small: the start link, re-set on open, back closes Later
├── modules/dough-alarm/src/DoughAlarm.types.ts    # + StartAlarm, scheduleStartAlarm, cancelStartAlarm
├── modules/dough-alarm/android/src/main/java/.../StartAlarm.kt, StartAlarmReceiver.kt, StartAlarmActivity.kt, StartAlarmRecord.kt  # NEW
├── modules/dough-alarm/android/src/main/res/values/start_alarm_strings.xml   # NEW
├── modules/dough-alarm/android/src/main/AndroidManifest.xml  # + receiver, + activity
├── modules/dough-alarm/android/src/main/java/.../DoughAlarmModule.kt, AlarmScheduler.kt (cancelAll), BootReceiver.kt   # one or two lines each
├── modules/dough-alarm/android/src/test/java/.../StartAlarmTest.kt   # NEW
├── tests/                      # meal list, card, start alarm, migration, parity; old tests updated
└── e2e/us4-plan.yaml, e2e/us6/*, e2e/run-device-flows.sh             # meal list and start alarm flows
```

**Structure Decision**: as spec 008. New engine rules go in new modules so the web bundle and the
existing engine files are untouched (the web imports by subpath; `index.ts` only re-exports). New
native behaviour goes in new Kotlin files; shared files get one-line hooks.

## Complexity Tracking

No violations to justify.
