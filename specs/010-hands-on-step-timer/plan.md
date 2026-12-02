# Implementation Plan: Optional Timer for Hands-On Steps

**Branch**: `010-hands-on-step-timer` | **Date**: 2026-12-03 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `specs/010-hands-on-step-timer/spec.md`

## Summary

On the Android app, every hands-on step whose planned length is 2 minutes or more offers one
button, **Set a timer for N minutes**. A tap starts a countdown on the step screen and sets an
alarm with the phone that rings like a rest's alarm (sound, vibration, over the lock screen, the
spec 008 ring cycle and missed notice) with the step's own words, and offers **Stop** and
**Open**, never Done. Done, Stop timer, Undo, Back one step, New plan and Clear saved data cancel
it; it survives the app closing and the phone restarting.

The recipe gains the alarm words of each hands-on step as data (`RecipeStep.timer`), checked by
`checkRecipe`. A new engine module `work-timer.ts` decides which steps offer a timer, how long it
is (the step's planned `minutes`) and every word the app and the alarm show. The app keeps the
running timer in its saved progress (`progress.workTimer`). The `dough-alarm` module gains a
second, independent alarm, the **work timer**, in new Kotlin files (`WorkTimer.kt`,
`WorkAlarmActivity.kt`) with its own preferences key, request codes 3000 to 3099 and notification
ids, reusing the module's channels, `Phase`, `AlarmWords`, `InAppRinger` and the ring-cycle
times. Rests, their alarm, chain and journal are not touched. The website does not change.

## Technical Context

**Language/Version**: TypeScript (strict) for the engine and the app; Kotlin for the module. Node 22, JDK 17 (Android Studio's JBR).

**Primary Dependencies**: none new. Expo SDK 58 / React Native (spec 008), the local `dough-alarm` module, `@pizza/domain`.

**Storage**: the app's saved state (`expo-sqlite/kv-store`, one JSON document) gains `progress.workTimer`; the module's `SharedPreferences` file `dough-alarm` gains one key, `work_timer`.

**Testing**: Vitest (engine, `packages/domain/tests/work-timer.test.ts`, recipe check); Jest + React Native Testing Library (actions, saved state, step screen, restore); JUnit + Robolectric (`WorkTimerTest.kt`, `WorkAlarmActivityTest.kt`); a Maestro flow written for the lead to run on a device (`apps/mobile/e2e/us10-work-timer.yaml`).

**Target Platform**: Android 8.0 (API 26) and newer, as spec 008. Not the website (FR-015).

**Project Type**: mobile app in the npm-workspaces monorepo (spec 008 layout).

**Performance Goals**: one tap starts the timer and its alarm in under 1 s; the alarm rings within 1 minute of its time with exact alarms allowed (SC-003; `setAlarmClock` gives seconds).

**Constraints**: no network (FR-014); the golden plans and ready estimates must not change (SC-005); the web budget and behaviour unchanged (FR-015); kitchen sizes and largest text (FR-012); minimal, additive edits to files spec 011 also changes (module entry points, `Store`/`BootReceiver`/`AlarmScheduler.cancelAll`, app state and alarm wrapper).

**Scale/Scope**: 7 hands-on poolish steps (3 to 15 minutes); one new engine module of about 80 lines; about 350 lines of Kotlin in two new files; one new app component and one new action file.

## Constitution Check

*GATE: checked before Phase 0 and again after Phase 1 (constitution v3.0.0).*

| Principle | How this plan complies | Status |
|---|---|---|
| I. Design tokens | The new panel uses `theme/tokens.ts` only; the alarm screen reuses `activity_alarm.xml` and the generated `tokens.xml`. No literal colour. | Pass |
| II. Kitchen-ready | The control is the app's `Button` (56 dp, `accessibilityLabel`); the countdown is the spec 008 `Countdown` (48 sp+ digits that grow with text size); start, stop and end are announced; the alarm screen is the same scrollable sp layout. | Pass |
| III. Correct dough math | Which steps offer a timer, its length and its words come from the shared engine (`work-timer.ts`) from recipe data, unit tested with edge cases (a 1-minute and a 2-minute step, a wait). The timer never changes a planned time. | Pass |
| IV. Tests first | Engine, app and Kotlin tests are written and seen failing before each implementation task (tasks.md). Clocks are injected everywhere (`fakeClock`, `DoughClock`). | Pass |
| V. Simplicity | No new dependency. A second small alarm in the existing module instead of generalising the rest alarm (research R2 explains why). | Pass, justified below |
| VI. Zero friction | No new permission and no prompt: Set a timer uses what the cook already allowed; the step screen shows the spec 008 alert-level line when alarms are off. | Pass |
| VII. Offline first | Everything is on the phone. | Pass |
| VIII. Taps only | One button; no voice, no typed entry. | Pass |
| IX. No backend | The alarm is set with `AlarmManager`; no request leaves the phone. | Pass |
| X. Steps start their own timers | Rests still start themselves on Done. The hands-on timer is a separate, optional reminder the spec asks to start only on a tap (FR-002); it never blocks or replaces Done, and its alarm names the step and what to do next ("Tap Done when…"). | Pass |
| XI. Recipes are data | The alarm words and the timer's length are recipe data; the engine names no step id; the app names none. | Pass |

Post-design re-check (after data-model.md and contracts/): no new violations.

## Project Structure

### Documentation (this feature)

```text
specs/010-hands-on-step-timer/
├── plan.md              # This file
├── research.md          # Phase 0: decisions R1 to R9
├── data-model.md        # Phase 1: recipe field, engine functions, saved state, native store
├── quickstart.md        # Phase 1: how to build, test and check it on a phone
├── contracts/
│   ├── work-timer-module.md   # the dough-alarm additions (JS interface and behaviour)
│   └── work-timer-copy.md     # every hands-on step's alarm words (draft, owner to approve) and screen copy
└── tasks.md             # Phase 2 (/speckit-tasks)
```

### Source Code (repository root)

```text
packages/domain/
├── src/recipe.ts                # RecipeStep.timer?: WorkTimerCopy
├── src/recipes/poolish.ts       # the 7 hands-on steps gain `timer` words
├── src/recipe-check.ts          # timer words where (and only where) a timer is offered
├── src/work-timer.ts            # NEW: offer, length, end, sentences, labels
├── src/index.ts                 # re-export
└── tests/work-timer.test.ts     # NEW (+ recipe-check additions, sample recipes gain words)
apps/mobile/
├── src/store/state.ts           # Progress.workTimer, validated by parseState
├── src/store/actions/work-timer.ts   # NEW: set, stop, mark rang, reset on open
├── src/store/actions/steps.ts   # Done/Undo/Back cancel the work timer (one call)
├── src/store/actions/restore.ts # reset the work timer on open (one call)
├── src/components/work-timer.tsx     # NEW: the step screen's timer panel
├── src/screens/steps.tsx        # renders the panel on hands-on steps
├── src/platform/alarm.ts        # two wrapper methods
├── modules/dough-alarm/src/DoughAlarm.types.ts   # WorkTimerAlarm, two methods
├── modules/dough-alarm/android/src/main/
│   ├── AndroidManifest.xml      # WorkTimerReceiver, WorkAlarmActivity
│   └── java/.../alarm/
│       ├── WorkTimer.kt         # NEW: store, schedule, ring cycle, restore, receiver, record
│       ├── WorkAlarmActivity.kt # NEW: Stop and Open over the lock screen
│       ├── DoughAlarmModule.kt  # scheduleWorkTimer, cancelWorkTimer
│       ├── BootReceiver.kt      # restore the work timer
│       ├── AlarmScheduler.kt    # cancelAll also cancels it
│       └── InAppRinger.kt       # ringing in the app quiets its notification
├── modules/dough-alarm/android/src/test/java/.../WorkTimerTest.kt, WorkAlarmActivityTest.kt  # NEW
├── tests/work-timer-actions.test.ts, tests/work-timer-screen.test.tsx  # NEW (+ state, restore cases)
├── tests/__mocks__/alarm.ts     # two recorded methods
└── e2e/us10-work-timer.yaml     # NEW, run by the lead on a device
```

**Structure Decision**: the spec 008 layout, unchanged. New behaviour goes in new files; shared
files get one- or few-line additive edits so the parallel spec 011 merges cleanly.

## Complexity Tracking

| Item | Why needed | Simpler alternative rejected because |
|---|---|---|
| A second alarm in the module (`WorkTimer.kt`) whose ring cycle mirrors `RingCycle` | FR-005: the hands-on alarm must ring like a rest's with the app closed and after a restart; FR-013: rests must not change | Generalising `RingCycle`/`ScheduledRest` to two "slots" would rewrite the rest alarm that spec 008 validated on devices and that spec 011 is editing in parallel. Reusing the rest slot would make Set a timer cancel or be cancelled by rest alarms and journal `rang`/`missed` against the rest journal the app replays. The copy is about 150 lines and reuses the channels, `Phase`, `AlarmWords`, the ring times and `InAppRinger`. |
| A second full-screen activity (`WorkAlarmActivity`) | FR-007: the alarm offers Stop and Open, not Done; it reads the work timer, not the rest | Branching `AlarmActivity` on an extra would edit a file spec 011 may change and mix two stores in one screen. The new activity reuses the same layout. |
