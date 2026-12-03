---

description: "Task list for spec 008: Android app with guided steps and alarms"
---

# Tasks: Android App with Guided Steps and Alarms

**Input**: Design documents from `specs/008-android-app/` (plan.md, spec.md, research.md,
data-model.md, contracts/alarm-module.md, contracts/alarm-copy.md, contracts/deep-links.md,
quickstart.md)

**Prerequisites**: spec 007 (recipe as data) fully implemented and merged: every task in
`specs/007-recipe-as-data/tasks.md` checked, its golden test, `npm run test:domain`, lint, unit,
e2e and budget gates green. 007 leaves the engine self-contained in `src/domain/` (007 research
R1); Phase 1 of this file moves it to `packages/domain/`.

**Tests**: required. Constitution IV says tests for a behaviour are written and seen failing
before the code that satisfies it, and FR-019 asks for tested pure alarm rules. Test tasks come
first in every phase.

**Organization**: grouped by user story (spec.md, Stories 1 to 7) so each can be built and checked
on its own.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: can run in parallel (different files, no dependency on an unfinished task)
- **[Story]**: US1 to US7, matching spec.md
- Paths are repository-relative. `apps/mobile/modules/dough-alarm/android/src/main/java/.../` is
  written `DA/` below, where `...` is the package path derived from the application id (T008).

---

## Phase 0: Gate (spec 007 done)

- [X] T001 Confirm spec 007 is complete: every task in `specs/007-recipe-as-data/tasks.md` is checked, `npm run lint`, `npm test`, `npm run test:domain`, `E2E_PORT=4395 npm run test:e2e` and `npm run build` pass on the branch this work starts from, and nothing in `src/domain/` imports outside it. Stop here if any fails.

---

## Phase 1: Setup (shared infrastructure)

**Purpose**: move the engine into a workspace package, scaffold the Expo app and the native
module, and extend the token and style tooling. The web app must behave identically after T002
to T007.

- [X] T002 Move the engine with history: `git mv src/domain packages/domain/src`, and move the domain test files listed in `DOMAIN_TESTS` in `vite.config.ts` (the Vitest `domain` project, 007 research R10), their helper `tests/unit/helpers/sample-recipe.ts` and `tests/unit/fixtures/golden-plans.json` to `packages/domain/tests/` (helpers and fixtures in `packages/domain/tests/helpers/` and `packages/domain/tests/fixtures/`), keeping their contents unchanged except import paths and the golden test's fixture path (today built from `process.cwd()` as `tests/unit/fixtures/golden-plans.json`; resolve it relative to the test file instead). The fixture's content must not change
- [X] T003 Create `packages/domain/package.json` (name `@pizza/domain`, `"private": true`, `"type": "module"`, `"exports": { ".": "./src/index.ts" }`, no dependencies), `packages/domain/tsconfig.json` (strict, no DOM lib) and `packages/domain/src/index.ts` re-exporting the public surface listed in `specs/007-recipe-as-data/contracts/engine-api.md`
- [X] T004 Add `"workspaces": ["packages/*", "apps/*"]` to the root `package.json`, depend on `@pizza/domain` from the web app, and run `npm install`
- [X] T005 Repoint every web import of `src/domain/...` in `src/` and `tests/` to `@pizza/domain` (or its subpaths), and update `tsconfig.json` and `vite.config.ts`: keep the two Vitest projects, with the `domain` project (`environment: 'node'`) now including `packages/domain/tests/**/*.test.ts` instead of the `DOMAIN_TESTS` list, and the `web` project including `tests/unit/**/*.test.ts` with no exclude. `npm test` still runs both projects once each, and `test:domain` stays `vitest run --project domain`
- [X] T006 Update `scripts/check-style.mjs` (the domain import rule now covers `packages/domain/src/**`: relative imports only, never leaving the package), `scripts/export-step-ids.mjs` (reads `packages/domain/src/recipes/poolish.ts`) and `tests/unit/steps-drift.test.ts`
- [X] T007 Run the full web gates (`npm run lint`, `npm test`, `npm run test:domain`, `npm run steps && git diff --exit-code service/src/steps.json`, `E2E_PORT=4395 npm run test:e2e`, `npm run build`); the golden-plan test must pass unchanged, and gzipped JS must not grow
- [X] T008 Owner decision recorded in `specs/008-android-app/research.md` R14: the final Android application id (cannot change after the first Play upload) and the app's display name
- [X] T009 Scaffold the Expo app in `apps/mobile/` (`npx create-expo-app` with the TypeScript template, latest stable SDK, New Architecture), add `expo-dev-client`, `expo-sqlite`, `expo-font`, `react-native-svg` and `@pizza/domain`; remove template screens, navigation and sample assets *(Done 2026-12-01: Expo SDK 58, React Native 0.88, TypeScript 6; also `expo-build-properties` and `expo-system-ui`, the latter needed for the light-only setting.)*
- [X] T010 Configure `apps/mobile/app.json`: name and application id from T008, `"userInterfaceStyle": "light"`, URL scheme `doughplanner` (contracts/deep-links.md), Android `minSdkVersion` 26 and `targetSdkVersion` 36 (via `expo-build-properties`), no `expo-updates`, and the plugin entry for `dough-alarm`; add `apps/mobile/android/` and `apps/mobile/ios/` to `.gitignore` *(Done 2026-12-01: `targetSdkVersion` 36 and `minSdkVersion` 26. The local module autolinks, so it has no plugin entry yet; one is added when the module first declares manifest permissions.)*
- [X] T011 [P] Create the local module `apps/mobile/modules/dough-alarm` with `npx create-expo-module --local`; keep `index.ts`, `expo-module.config.json` (Android only for now) and an empty `DA/DoughAlarmModule.kt` *(Done 2026-12-01 with `create-expo-module --local`, Android only; Kotlin package `au.com.designandinspire.doughplanner.alarm`.)*
- [X] T012 [P] Set up Jest in `apps/mobile` (`jest-expo` preset, `@testing-library/react-native`, `apps/mobile/jest.config.js`, `npm -w apps/mobile test`) with one passing smoke test in `apps/mobile/tests/smoke.test.tsx` *(Done 2026-12-01; `@testing-library/react-native` 14 renders asynchronously, so tests `await render(...)`.)*
- [X] T013 [P] Set up Robolectric for the module in `apps/mobile/modules/dough-alarm/android/build.gradle` (JUnit 4, Robolectric, AndroidX test core) with one passing test in `apps/mobile/modules/dough-alarm/android/src/test/java/.../SmokeTest.kt` *(Done 2026-12-01: Robolectric 4.16 at SDK 35; run with `npm run mobile:test:native`.)*
- [X] T014 [P] Create `apps/mobile/e2e/` with a Maestro `config.yaml` and a flow `apps/mobile/e2e/launch.yaml` that launches the development build and sees the first wizard question's heading *(Done 2026-12-01: Maestro 2.13 from Homebrew; `npm run mobile:e2e` passed on a Samsung S26 (SM-S947B, Android 17).)*
- [X] T015 [P] Bundle the fonts (Atkinson Hyperlegible regular and bold, Fraunces in the weights the web uses) as TTF in `apps/mobile/assets/fonts/` with their OFL licence files, loaded with `expo-font` in `apps/mobile/src/app.tsx` before first render (research R13) *(Done 2026-12-01: the TTFs come from `@expo-google-fonts` (Fraunces 500 and 600, Atkinson Hyperlegible 400 and 700, the weights `tokens.json` uses), and the `expo-font` config plugin builds them into the app, so there is no loading step before the first render.)*
- [X] T016 Extend `scripts/build-tokens.mjs` to also write `apps/mobile/src/theme/tokens.ts` (colours, spacing, type sizes, radii, motion, `tap-min`, `tap-gap` as numbers in dp, 1 CSS px = 1 dp) and `apps/mobile/modules/dough-alarm/android/src/main/res/values/tokens.xml` (colours and dimensions for the alarm screen and notification accent), each with a "generated, do not edit" header *(Done 2026-12-01; `tests/unit/mobile-tokens.test.ts` fails if either generated file drifts from the tokens.)*
- [X] T017 Extend `scripts/check-style.mjs` to scan `apps/mobile/src/**` and the module's `res/layout/**` and `*.kt` files: no literal colours (tokens only), and no emoji outside `apps/mobile/src/components/decor.ts` *(Done 2026-12-01; the generated `theme/tokens.ts` is the one file allowed to hold colour values.)*
- [X] T018 Add root scripts in `package.json`: `mobile:test` (`npm -w apps/mobile test`), `mobile:android` (`npm -w apps/mobile run android`), and make `npm run lint` also type-check `apps/mobile` and `packages/domain` *(Done 2026-12-01: also `mobile:install` (release build onto the plugged-in phone), `mobile:start`, `mobile:e2e` (Maestro, analytics off) and `mobile:test:native`.)*
- [X] T019 Owner review of `specs/008-android-app/contracts/alarm-copy.md` (every rest sentence, alarm title and body, countdown, missed, ready-time, permission, undo and reminder text). Record approval or edits in that file. Blocks T024 and every UI task that shows copy

---

## Phase 2: Foundational (blocking prerequisites)

**Purpose**: the engine's alarm rules and copy, the app's store, persistence and platform wrapper,
the base components, and the native module's storage. No story work starts until this phase is
done.

### Tests first (write, run, see them fail)

- [X] T020 [P] Write `packages/domain/tests/recipe-rest-copy.test.ts`: `checkRecipe` reports a waiting step without `rest.nowSentence` or `rest.endText`, and a step after the first without `nextText`; passes for `POOLISH` and for both test-only sample recipes of spec 007 (`SAMPLE`, whose last step is active, and `SAMPLE_WITH_LONG_REST`). A recipe may end on an active step (data-model.md §1.1)
- [X] T021 [P] Write `packages/domain/tests/alarm-timing.test.ts` with an injected clock: `restAlarmRule` for each of the 7 poolish rests (fixed: `minMs === maxMs` = recipe length, no target; fridge: target = bake time minus planned lengths after it, range 960 to 1440 min; final proof: target = bake time, range 60 to 120 min); `alarmAt(rule, startedAt) = clamp(target ?? startedAt + minMs, startedAt + minMs, startedAt + maxMs)` for on-time, late and early Done up to 8 hours on every step, never outside the range (FR-015 to FR-017, SC-004); `restChain(plan, i)` stops before the next active step; `snoozeAllowed` true only for ranged rests while `alarmAt + 5 min ≤ startedAt + maxMs`; `ringTimes(alarmAt)` = first `[alarmAt, +2 min]`, repeat `[+7 min, +9 min]`, `missedAt` `+9 min`; export the clamp test vectors as `packages/domain/tests/fixtures/alarm-vectors.json` for the Kotlin tests
- [X] T022 [P] Write `packages/domain/tests/alarm-copy.test.ts`: `restScreenSentence` gives "Leave it uncovered at room temperature. I'll ring you in 15 minutes, at 7:55 pm." for rests of 2 hours or less and "Put the sealed poolish in the fridge. I'll ring you tomorrow at 2:55 pm." for longer ones (with "today" and "on Saturday" beyond tomorrow), plus the "alerts" and "none" variants; `alarmText` gives `{ title: endText, body: "Next: <nextText>." }` and "Your dough is ready to bake." for the last rest; every text equals contracts/alarm-copy.md as approved in T019
- [X] T023 [P] Write `packages/domain/tests/alert-level.test.ts` and `packages/domain/tests/start-reminders.test.ts`: `alertLevel` is "full" when notifications are granted and exact alarms allowed (whatever `fullScreen` is, research R6), "alerts" with notifications only, "none" otherwise; `startReminderTimes(comeBackAt)` = `[comeBackAt − 30 min, comeBackAt]`

### Engine implementation

- [X] T024 Add `rest: { nowSentence, endText }` to every waiting step and `nextText` to every step after the first in `packages/domain/src/recipes/poolish.ts`, with the approved texts from contracts/alarm-copy.md, and the same fields (test wording) to `SAMPLE` and `SAMPLE_WITH_LONG_REST` in `packages/domain/tests/helpers/sample-recipe.ts`; extend the `RecipeStep` type in `packages/domain/src/recipe.ts` and the rules in `packages/domain/src/recipe-check.ts`. T020 passes, and `recipe-check.test.ts`, `recipe-sample.test.ts` and the golden-plan test stay green unchanged apart from the sample's new fields
- [X] T025 Implement `restAlarmRule`, `alarmAt`, `restChain`, `snoozeAllowed`, `ringTimes` in `packages/domain/src/alarm-timing.ts`, reading ranges and lengths from `plan.recipe` only, never from a poolish step id (constitution XI) (T021 passes)
- [X] T026 Implement `restScreenSentence`, `alarmText` and `readyMessage` (stub returning null until US3) in `packages/domain/src/alarm-copy.ts`, using `formatClock` and new spoken formatters `formatSpokenDuration` ("15 minutes", "1 hour 30 minutes") and `formatDayWords` ("today", "tomorrow", "on Saturday") in the same file (T022 passes)
- [X] T027 [P] Implement `alertLevel` and `startReminderTimes` in `packages/domain/src/alarm-timing.ts` and export everything new from `packages/domain/src/index.ts` (T023 passes)

### App foundation

- [X] T028 [P] Write `apps/mobile/tests/persistence.test.ts`: the `AppState` document under key `dough-planner/state` (data-model.md §2) round-trips; unknown `version` or bad JSON starts fresh; `plan.recipe` absent means poolish and an unknown id drops the plan; `running` that does not name a waiting step at `progress.current` is dropped; `undo.until` in the past is dropped on load *(Done 2026-12-01; 14 tests.)*
- [X] T029 Implement `apps/mobile/src/store/state.ts` (the `AppState` type of data-model.md §2, saved plan inputs as in `specs/007-recipe-as-data/data-model.md`: `recipe` id, request, bake instant, `longRestMinutes`, rebuilt with `planFromSaved` after `recipeById`), `apps/mobile/src/store/store.ts` (single store, subscribe, dispatch) and `apps/mobile/src/store/persistence.ts` (`expo-sqlite/kv-store`, synchronous read at start-up, write after every action) (T028 passes) *(Done 2026-12-01; the store also has `reset`, so Clear saved data leaves nothing saved.)*
- [X] T030 [P] Implement `apps/mobile/src/platform/clock.ts` (`Clock` with `now()`, a fake for tests) and `apps/mobile/src/platform/back.ts` (Android hardware back via `BackHandler`) *(Done 2026-12-01.)*
- [X] T031 Define the JavaScript API of contracts/alarm-module.md in `apps/mobile/modules/dough-alarm/index.ts` (types `RestAlarm`, `ChainedRest`, `Permissions`, `JournalEntry`, `DoughAlarm`; error codes `E_NO_REST`, `E_SNOOZE_LIMIT`, `E_INVALID`) and wrap it in `apps/mobile/src/platform/alarm.ts`, with a Jest mock in `apps/mobile/tests/__mocks__/alarm.ts` that records calls *(Done 2026-12-01: the wrapper resolves quietly for methods the native side does not have yet.)*
- [X] T032 [P] Implement `DA/Store.kt`: SharedPreferences for `ScheduledRest`, `Chain`, `Reminders` and `Journal` (data-model.md §3); at most one `ScheduledRest`; journal capped at 50 entries; `cancelAll` clears everything except the journal; with Robolectric tests in `apps/mobile/modules/dough-alarm/android/src/test/java/.../StoreTest.kt` written first *(Done 2026-12-01; 7 Robolectric tests.)*
- [X] T033 [P] Build the base components in `apps/mobile/src/components/`: `tile.tsx`, `button.tsx`, `confirm-sheet.tsx` (one modal question), `icons.tsx` (render the SVG strings from the web's `src/ui/components/icons.ts` with `react-native-svg`), `decor.tsx` (the only emoji), `footer.tsx` (**New plan** and **Clear saved data**, spec 006, followed by the copyright line and the app's version from `app.json`, FR-005); sizes from `theme/tokens.ts` (`tap-min` 48 dp, `tap-gap` 8 dp, body 16 sp, step text 18 sp, countdown 48 sp), `allowFontScaling` on, `accessibilityLabel` on every control; Jest tests for labels and minimum sizes in `apps/mobile/tests/components.test.tsx` written first *(Done 2026-12-01: icons come from the web's `icons.ts` via `SvgXml`, coloured as in `components.css`; the footer's version comes from `expo-constants`; 13 tests.)*
- [X] T034 Implement `apps/mobile/src/app.tsx`: load fonts, read saved state, render the current screen from `state.screen` with no navigation library, handle back through `platform/back.ts`; a test in `apps/mobile/tests/app.test.tsx` that it renders the saved screen *(Done 2026-12-01: placeholder screens until their stories; safe areas via `react-native-safe-area-context`. Seen on a Samsung S26; its three-button navigation bar still shows Android's grey contrast band, to be fixed with the screens.)*

**Checkpoint**: engine rules, copy and checks green in Vitest; the app starts on an emulator and
renders an empty first screen; Jest and Robolectric run.

---

## Phase 3: User Story 1 - Done starts the next rest and sets the alarm (Priority: P1) 🎯 MVP

**Goal**: one step per screen; Done marks the step, opens the next, and on a rest starts its
countdown and sets one alarm with the phone, with the sentence saying what to do and when it rings;
Undo for 60 seconds; Back one step with a question after that.

**Independent test**: with a plan seeded in the store (fixed clock), tap Done on "Mix the poolish":
"Rest uncovered" shows a 15:00 countdown and "Leave it uncovered at room temperature. I'll ring you
in 15 minutes, at <time>."; `scheduleRest` was called once with the engine's `alarmAt`; Undo
within 60 s returns to "Mix the poolish" and cancels the alarm (quickstart Story 1 rows).

### Tests for User Story 1

- [X] T035 [P] [US1] Write `apps/mobile/tests/steps-actions.test.ts`: Done on an active step sets `doneAt[stepId] = now` and `current + 1`; when the next step is a rest, `running = { stepId, startedAt: now, alarmAt: alarmAt(rule, now), snoozes: 0 }`, `scheduleRest` called once with `restChain` and `alarmText` from the engine, `undo = { stepId, until: now + 60 s }`; only one rest runs at a time (FR-014); Undo before `until` removes `doneAt`, clears `running`, calls `cancelRest`; after `until` Undo is gone; Back one step asks "Go back to <step title>? The rest timer will stop." with **Go back** and **Stay** (FR-012, FR-013); "Rest is over early" acts as Done (FR-011); no pause action exists
- [X] T036 [P] [US1] Write `apps/mobile/tests/steps-screen.test.tsx`: one step per screen with title, instruction, scaled amounts and ball weight where the recipe says, the progress label of spec 006 FR-014 (from the engine's `restLabel`) and the part dots of spec 006 FR-015 (from `progressCrumbs`) (FR-007); the rest sentence from `restScreenSentence`; the countdown updates every second for rests of 2 hours or less and shows the end weekday and time for longer rests (FR-010); **Undo** visible for 60 s; **5 more minutes** only on ranged rests within range after the rest rang; when on screen as a rest ends it shows the finished state and rings in app through `ringInApp` (FR-025)
- [X] T037 [P] [US1] Write the Maestro flow `apps/mobile/e2e/us1-done-starts-rest.yaml` for the quickstart Story 1 rows (Done → countdown and sentence; `adb shell dumpsys alarm` shows one alarm-clock alarm; Undo removes it)
- [X] T038 [P] [US1] Write `apps/mobile/modules/dough-alarm/android/src/test/java/.../AlarmSchedulerTest.kt`: `scheduleRest` uses `setAlarmClock` at `alarmAt` when exact alarms are allowed and replaces any previous alarm; `cancelRest` removes alarm, countdown and chain; `E_INVALID` for `alarmAt < startedAt` or `minMs > maxMs`

### Implementation for User Story 1

- [X] T039 [US1] Implement the step actions (`done`, `restOverEarly`, `undo`, `backOneStep`, `confirmBack`) in `apps/mobile/src/store/actions/steps.ts`, calling only engine functions for times and text and `platform/alarm.ts` for the phone (T035 passes) *(Undo also restores a rest's timer when the step undone was a running rest (`undo.restore`); going back to a rest with no saved timer starts it again from now.)*
- [X] T040 [US1] Implement `DA/AlarmScheduler.kt` (`setAlarmClock` with a show-intent to the step deep link, replace semantics, validation errors) and expose `scheduleRest`, `cancelRest`, `ringInApp`, `stopRing` from `DA/DoughAlarmModule.kt`; declare `SCHEDULE_EXACT_ALARM` and the alarm receiver in `apps/mobile/modules/dough-alarm/android/src/main/AndroidManifest.xml` (T038 passes) *(The receiver only journals `rang` until T048.)*
- [X] T041 [US1] Build the steps screen in `apps/mobile/src/screens/steps.tsx` (with the progress label and part dots, `apps/mobile/src/components/progress-dots.tsx`) and the countdown in `apps/mobile/src/components/countdown.tsx` (48 sp digits, 1 s ticks, reduced motion respected, announces a finished rest with `AccessibilityInfo.announceForAccessibility`) (T036 passes) *(Until US4, builds made with `EXPO_PUBLIC_SAMPLE_PLAN=1` offer **Try a sample plan** on the first screen; removed in US4.)*
- [X] T042 [US1] Run `apps/mobile/e2e/us1-done-starts-rest.yaml` on the emulator and fix until green (T037 passes) *(Done 2026-12-01 on the API 36 emulator: the flow passes; `dumpsys alarm` shows one exact alarm-clock alarm after Done with exact alarms allowed (an inexact one with a ~11 min window without), and none after Undo.)*

**Checkpoint**: Story 1 works on the emulator with the app open; alarms are set with the phone.

---

## Phase 4: User Story 2 - The alarm rings with the phone locked, and says what to do next (Priority: P1)

**Goal**: with the app closed and the phone locked, the alarm rings over the lock screen, names
the finished rest and the next step, offers Done (when another rest follows) or Open, offers
5 more minutes on ranged rests, rings 2 min + 2 min, then leaves a missed notification; a
lock-screen countdown runs during the rest; the app replays what happened when opened.

**Independent test**: quickstart Story 2 rows: swipe the app away, lock, move the clock; the
alarm screen shows "Uncovered rest is over." / "Next: seal it and rest 1 hour."; Done on it starts
the sealed rest without opening the app; opening the app shows "Seal it and rest", running.

### Tests for User Story 2

- [X] T043 [P] [US2] Write `.../RingCycleTest.kt` (Robolectric): at `alarmAt` the insistent alarm-category notification and `AlarmActivity` start; ringing stops after 2 min; repeats from +7 to +9 min; then posts "<alarm title> (<n> minutes ago). <body>" and journals `rang` and `missed` (contracts/alarm-module.md guarantee 2, FR-023) *(Also checks the alarm channel's alarm audio, 5 more minutes only within the longest length, a stale step ignored, the plain `rest-alert` channel without exact alarms, and a late-delivered alarm still ringing its full cycle. `rang` is journalled at the first ring only, `missed` at the end.)*
- [X] T044 [P] [US2] Write `.../ActionReceiverTest.kt`: Done with `nextIsRest` stops ringing, starts `chain[0]` at the tap time with `alarmAt = clamp(target ?? now + minMs, now + minMs, now + maxMs)`, shifts the chain, journals `done`; results equal `packages/domain/tests/fixtures/alarm-vectors.json` (constitution III justification in plan.md); 5 more minutes only while `alarmAt + 5 min ≤ snoozeMaxAt`, journals `snooze`, else `E_SNOOZE_LIMIT` (FR-011, FR-022) *(Calls `AlarmActions` directly for the vectors and through `ActionReceiver` intents otherwise; the vector file is found by walking up from the Gradle working directory.)*
- [X] T045 [P] [US2] Write `.../CountdownTest.kt`: the `rest-countdown` channel is low importance and silent; chronometer counting down to `alarmAt` for rests of 2 hours or less; "Ends <weekday> at <time>" text for longer rests; public on the lock screen; dismissing it leaves the alarm (FR-024, research R11) *(Robolectric 4.16 has no API 36, so the Live Update request is tested by passing the SDK level to `Countdown`. Longer rests show "Ends <day words> at <clock>" with the next step in the expanded text, refreshed at local midnight so "tomorrow" becomes "today".)*
- [X] T046 [P] [US2] Write `apps/mobile/tests/journal-replay.test.ts`: on open and on `addJournalListener` events, `done`, `snooze`, `rang` and `missed` entries after `journalSeq` update `progress` exactly as the in-app actions would, then `clearJournal(uptoSeq)`; `doughplanner://step/<stepId>` drains the journal first and opens that step, or the current one if it is done; an unknown step or no plan opens the first wizard question (contracts/deep-links.md) *(Written as `journal-replay.test.tsx`, since it also renders the app to check the replay on open, on journal events and from the link that started it.)*
- [X] T047 [P] [US2] Write the Maestro flow `apps/mobile/e2e/us2-locked-alarm.yaml` for the quickstart Story 2 rows (alarm over the lock screen, Done on the alarm, untouched ring cycle) *(Real-time waits by default, with a note on moving the emulator clock instead; not run yet.)* *(Split into `apps/mobile/e2e/us2/1..4-*.yaml`, run by `run-device-flows.sh`, which moves the device clock with `adb shell cmd alarm set-time` instead of waiting.)*

### Implementation for User Story 2

- [X] T048 [US2] Implement `DA/AlarmReceiver.kt`: on the alarm, post the insistent notification on an alarm-category channel (`rest-alarm`, alarm audio attributes, so Do Not Disturb treats it like a clock alarm, FR-020) with a full-screen intent to `AlarmActivity`, schedule the stop, repeat and missed steps from `ringTimes`, and journal each phase (T043 passes) *(The cycle lives in `DA/RingCycle.kt`; `AlarmReceiver` routes the rest alarm, the cycle steps and the countdown's midnight refresh. While the app rings on screen (`InAppRinger`) the notification posts quietly, so only one rings; `ringInApp` silences the notification.)*
- [X] T049 [US2] Implement `DA/AlarmActivity.kt` and its layout in `apps/mobile/modules/dough-alarm/android/src/main/res/layout/activity_alarm.xml`: shows over the lock screen (`setShowWhenLocked`, `setTurnScreenOn`), title and body from the stored rest, buttons Done or Open and 5 more minutes when allowed, colours and sizes from the generated `tokens.xml`, text in sp, scrollable, `contentDescription` on every control; a light-only theme (`res/values/themes.xml`, parent `Theme.Material3.Light.NoActionBar` or equivalent, with no `values-night` variant) so it never turns dark (constitution I), with a Robolectric check in `.../AlarmActivityTest.kt` written first that it renders with the light theme when the night mode is on; declare it and `USE_FULL_SCREEN_INTENT` in the module manifest *(Platform `android:Theme.Material.Light.NoActionBar`, no Material Components dependency; `forceDarkAllowed=false` in `values-v29`. The notification's Open goes through `AlarmActivity` so the ringing stops before the app opens. Open and the missed notice link to the finished rest's step id, which the app shows finished with what is next.)*
- [X] T050 [US2] Implement `DA/ActionReceiver.kt` for Done and 5 more minutes from the notification and `AlarmActivity`, and expose `snooze` from `DoughAlarmModule.kt` (T044 passes) *(Logic in `AlarmActions`, shared by `ActionReceiver` and `AlarmActivity`; Done checks the step id so a stale notification does nothing.)*
- [X] T051 [US2] Implement `DA/Countdown.kt`, posted by `scheduleRest` when notifications are granted and removed by `cancelRest`; on API 36 request promotion as a Live Update (`setRequestPromotedOngoing`, `POST_PROMOTED_NOTIFICATIONS`) (T045 passes) *(`countdownText` now carries the step's title, the countdown's title in contracts/alarm-copy.md; the app's `restAlarmFor` sends it and the contract comment is updated. Ongoing only on Android 14 and later, where the cook can still swipe it away.)*
- [X] T052 [US2] Implement `readJournal`, `clearJournal` and `addJournalListener` in `DoughAlarmModule.kt`, the replay in `apps/mobile/src/store/actions/journal.ts`, and deep-link handling with `Linking` in `apps/mobile/src/app.tsx` (T046 passes) *(The event is `onJournal`, read in `platform/alarm.ts` with the module's `addListener`. The replay and links are in `store/actions/journal.ts`, wired by `hooks/use-alarm-journal.ts` (it also drains when the app comes back to the front); `app.tsx` gains one call. The step screen's on-screen ring drains the journal first, so it does not ring again after the alarm rang. A step link opens the current step: with the steps before it done and none after, that is the linked step unless it is done; a link with a plan but no steps started opens the schedule.)*
- [X] T053 [US2] Run `apps/mobile/e2e/us2-locked-alarm.yaml` on the emulator and fix until green (T047 passes) *(Green 2026-12-02 on the API 36 emulator via `npm run mobile:e2e -- emulator-5554 us2`: alarm over the lock screen, Done on it starts the sealed rest with the app closed, the second alarm rings, and the missed notice follows. Note: Maestro's default `launchApp` force-stops the app, which makes Android drop its alarms; the flow opens it with `stopApp: false`, and Story 7 re-sets alarms on open.)*

**Checkpoint**: MVP complete. Stories 1 and 2 work with a seeded plan, app closed, phone locked.

---

## Phase 5: User Story 3 - Running late moves the later alarms, and the cook hears only if dinner moves (Priority: P2)

**Goal**: ranged rests absorb lateness, fixed rests always run in full; the ready time is
re-estimated from actual Done times; a message appears only when it moves by 5 minutes or more.

**Independent test**: quickstart Story 3 rows: Done 25 min late on "Mix the poolish" shows no
message; the fridge started 3 hours late shows "Your dough will now be ready at <time>, 30 minutes
later than planned."

- [X] T054 [P] [US3] Write `packages/domain/tests/ready-estimate.test.ts`: `estimateReadyWithAlarms(plan, progress, now)` from actual Done times, the running rest's `alarmAt` plus snoozes, the rule applied to each later rest assuming planned active lengths; `readyMessage` null when `|readyAt − bakeAt| < 5 min`, otherwise "Your dough will now be ready at <clock>, <difference> later than planned." or "… earlier than planned." (FR-018, SC-004); the web's `estimateReady` is unchanged. *The difference is spelled out with `formatSpokenDuration` ("30 minutes", not the spec story's "30 min"), per contracts/alarm-copy.md; it counts the whole minutes the clock shows. The engine's progress input is its own `ProgressSoFar` type; the running rest's `alarmAt` already includes every snooze, and the step on screen never ends before `now`. SC-004 is covered on an 18-hour and a longest (spec 009) fridge.*
- [X] T055 [P] [US3] Write `apps/mobile/tests/ready-message.test.tsx`: after each Done and snooze the steps screen shows the message only when `readyMessage` returns text, and hides it again when the estimate returns within 5 minutes
- [X] T056 [US3] Implement `estimateReadyWithAlarms` and `readyMessage` in `packages/domain/src/alarm-copy.ts` and `packages/domain/src/alarm-timing.ts` (T054 passes)
- [X] T057 [US3] Show the ready-time message on `apps/mobile/src/screens/steps.tsx`, recomputed after Done, snooze and journal replay (T055 passes)
- [X] T058 [US3] Write and run the Maestro flow `apps/mobile/e2e/us3-running-late.yaml` (quickstart Story 3 rows, clock moved with `adb`) *Written, not run: Maestro cannot move the clock, so the flow marks each CLOCK step; the second row needs an 18-hour fridge plan, since the sample plan's longest fridge absorbs 3 hours.* *(Split into `apps/mobile/e2e/us3/1..4-*.yaml`; green 2026-12-02 on the API 36 emulator via `run-device-flows.sh emulator-5554 us3`. It plans at Fri 20 Nov 2026 7:37 pm for tomorrow's dinner (an 18-hour fridge): 25 minutes late shows nothing; the fridge started 3 hours late shows "Your dough will now be ready at 8:00 pm, 30 minutes later than planned.")*

---

## Phase 6: User Story 4 - Plan the dough exactly as on the web (Priority: P2)

**Goal**: the three-question wizard (size, how many, when), the schedule (ball weight, total,
ingredients by group with ticks, four parts), phone back moves one question back, New plan and
Clear saved data on every screen; no calendar, share, typing or voice.

**Independent test**: for every wizard request at a fixed clock, the app's plan equals the web
engine's (SC-005); quickstart Story 4 row matches the web app by eye.

- [X] T059 [P] [US4] Write `apps/mobile/tests/parity.test.ts`: for 3 sizes × 12 counts × 7 days × 3 times at the four clocks of 007's golden test, the plan built through the app's store equals `buildPlan(DEFAULT_RECIPE, …)` field for field, and its parts and crumbs equal `planParts` and `progressCrumbs` (FR-001, SC-005) *(The test drives the store as the cook taps (size, Next, count, Next, day, time, Make my plan) for all 3,024 requests; too-soon requests make no plan, and the earliest-ready tap gives the engine's earliest plan.)*
- [X] T060 [P] [US4] Write `apps/mobile/tests/wizard.test.tsx` and `apps/mobile/tests/schedule-screen.test.tsx`: tile choices only, no date picker or text entry (FR-002, constitution VIII); too-soon behaviour and the earliest ready time with a one-tap way to use it as in specs 003 and 006; hardware back moves one question or one screen back and never leaves mid-plan (FR-004); the schedule shows what specs 001 and 006 show with groups from `plan.recipe.groups` (FR-003); the schedule also shows the total time and, for a large batch, the large-batch note (FR-003); every screen ends with New plan and Clear saved data, each asking first, then the copyright line and the app version (FR-005); no Add to calendar, Share, typed entry or voice control exists, and opening the app from a web share link (`https://…/?s=14&n=4&d=…&t=…`) does not fill in or change the plan (FR-006) *(Share links: the test checks that `app.json` claims no http(s) address and that a share link from `Linking.getInitialURL` changes nothing.)*
- [X] T061 [US4] Implement the wizard actions in `apps/mobile/src/store/actions/plan.ts` (draft, slides, `makePlan` with `DEFAULT_RECIPE`, back) and the screens `apps/mobile/src/screens/size.tsx`, `count.tsx`, `when.tsx` with `apps/mobile/src/components/wizard-progress.tsx` *(Also `screens/wizard.tsx` (the frame: title, progress, question, Back, Next or Make my plan, Back to my plan), `components/banner.tsx`, `too-soon.tsx`, `tile-grid.tsx`, a stacked layout for the time tiles and `pizzaOfSize` ported to `icons.tsx`. Change choices and Back to my plan as in spec 003 FR-022; making the plan again keeps steps done and a running rest, as on the web. Phone back from the schedule opens the "when" question with the plan's answers. Story 6 seams are marked in `wizard.tsx` and `schedule.tsx`; `comeBackAt` is ready in `actions/plan.ts`.)*
- [X] T062 [US4] Implement `apps/mobile/src/screens/schedule.tsx` (ball weight, total dough, total time, the large-batch note when `isLargeBatch`, ingredients by group from `plan.recipe.groups` with ticks, the recipe's parts closed at first, **Start step-by-step** above the parts) (T059, T060 pass) *(Start step-by-step with steps under way returns to the step the cook was on instead of starting again (`openSteps`).)*
- [X] T063 [US4] Implement New plan and Clear saved data in `apps/mobile/src/store/actions/reset.ts`: confirm, then `cancelAll()` on the module and reset the state (FR-035 is completed in US7) *(New plan and Clear saved data were already built with the foundation in `apps/mobile/src/actions.ts` (cancelAll, then reset); kept there instead of moving to `actions/reset.ts`.)*
- [X] T064 [US4] Write and run `apps/mobile/e2e/us4-plan.yaml`: make 14", 4 pizzas, Saturday, Dinner at a fixed clock and check amounts, times and part headings against values taken from the web app's golden fixture *(Written, not run yet: it needs the phone set to the golden "ordinary" clock, Wed 18 Nov 2026 9:00 am Sydney. `us1-done-starts-rest.yaml` now makes its plan through the wizard.)* *(Ran green 2026-12-01 on the API 36 emulator with its clock set to Wed 18 Nov 2026 9:00 am Sydney by `adb shell cmd alarm set-time <ms>` (auto time off), which works without root on the Play image.)*

---

## Phase 7: User Story 5 - Allow alarms when they are needed, and still cook if not (Priority: P2)

**Goal**: one explanation screen on the first Start step-by-step or Remind me; three alert levels
(full, alerts, none) stated in plain words; every step works with every permission declined.

**Independent test**: quickstart Story 5 rows: fresh install, Not now → steps open with the "none"
message and **Turn on alerts**; exact alarms denied → the "alerts" message and **Turn on alarms**.

- [X] T065 [P] [US5] Write `apps/mobile/tests/permissions.test.tsx`: the explanation screen ("To ring you when each rest is over, even with your phone locked, the app needs to send alerts and ring alarms." with **Allow** and **Not now**) appears once, on the first Start step-by-step or Remind me (FR-026); `permissionsExplained` saved; the step screen states the level ("Alerts may arrive a few minutes late and follow your phone's sound settings." with **Turn on alarms**; "The app can only ring while it is open on your screen." with **Turn on alerts**) (FR-027); declining never blocks planning, the schedule or a step (FR-028, SC-006); the rest sentence switches to its "alerts" and "none" variants *(19 tests. The level line shows only while a rest runs (FR-027), so quickstart's first Story 5 row sees it after the first Done, not on the first step. `tests/__mocks__/alarm.ts` gains `answerRequest` for the phone's prompt.)*
- [X] T066 [P] [US5] Write `.../PermissionsTest.kt`: `getPermissions` reports `exactAlarms` true below API 31 and `fullScreen` true below API 34; without exact alarms `scheduleRest` falls back to `setAndAllowWhileIdle` on the `rest-alert` channel and never throws (contracts/alarm-module.md guarantee 1) *(13 tests, also covering "not-asked" until the app has asked on API 33+, alerts turned off in settings, and the intent each settings call starts.)*
- [X] T067 [US5] Implement `getPermissions`, `requestNotifications` (POST_NOTIFICATIONS on API 33+), `openExactAlarmSettings`, `openFullScreenSettings` and `openNotificationSettings` in `DoughAlarmModule.kt`, and the inexact fallback in `AlarmScheduler.kt` (T066 passes) *(The fallback was already in place from T040 and T048. The permission logic moved to `DA/AlarmPermissions.kt`; the module's `permissions()` calls it. On API 33+ "not-asked" is told from "denied" by a flag saved when the app first asks. A phone without a settings page falls back to the app's details page.)*
- [X] T068 [US5] Implement `apps/mobile/src/screens/permissions.tsx` and the level line in `apps/mobile/src/components/alert-level.tsx`; re-read permissions each time a step screen opens and when the app returns to the foreground (`AppState`) (FR-027) (T065 passes) *(Actions in `store/actions/permissions.ts`: `explainFirst(deps, then)` is the helper Remind me (Story 6) calls; `openSteps` now goes through it. Allow asks for alerts only when they are not on, then opens the exact-alarm setting only when alerts are on and exact alarms are not; it never opens the full-screen setting (research R6 counts that case as full). Turn on alerts shows the phone's prompt when it was never asked, otherwise the app's notification settings. The re-read is `hooks/use-permissions.ts`. The explanation sentence is the screen's heading; there is no other title, as the copy contract has none. `us1-done-starts-rest.yaml` taps Not now when the explanation appears.)*
- [X] T069 [US5] Write and run `apps/mobile/e2e/us5-permissions.yaml` (quickstart Story 5 rows, using `adb shell pm clear` and `adb shell cmd appops set <id> SCHEDULE_EXACT_ALARM deny`) *(Written 2026-12-02, not run yet: part 1 is the fresh install with Not now, part 2 taps Allow and the phone's prompt and leaves exact alarms off, part 3 checks the explanation does not come back.)* *(Green 2026-12-02 on the API 36 emulator via `run-device-flows.sh emulator-5554 us5`; the flow launches with `permissions: all: deny`, because Maestro otherwise grants every permission.)*

---

## Phase 8: User Story 6 - Too early: the app reminds me when to start (Priority: P3)

**Goal**: spec 005's too-early rule and come-back time; **Remind me** sets two phone reminders
(30 minutes before and at the come-back time) that open the schedule; "It is too early to start.
Start anyway?" guards the first Start step-by-step.

**Independent test**: quickstart Story 6 row: clock Sun 15 Nov 2026 10:00, plan Saturday dinner,
Remind me → "Reminder set. Come back on Friday at 7:37 pm to start your dough."; reminders at
Fri 7:07 pm and 7:37 pm open the schedule.

- [X] T070 [P] [US6] Write `apps/mobile/tests/too-early.test.tsx`: the too-early line on the "when" question and its note use the engine exactly as specs 005 and 006 (FR-029); Remind me calls `scheduleReminders` with `startReminderTimes(comeBackAt)` and the texts "Pizza dough: start in 30 minutes." and "Time to start your pizza dough." (FR-030); without alerts it shows "The app can't remind you without alerts. Come back on <weekday> at <time>." with **Turn on alerts**; the Start anyway question appears once and is remembered (FR-031) *(Since spec 009 the example's come-back time is Friday 1:37 pm, not 7:37 pm; the test takes it from the engine. The note keeps the web's spec 009 body with "Do you want a reminder?" at the end (FR-029). "Reminder set" is the banner's title and "Come back on … to start your dough." its body. "Once" means it guards only the first start, as on the web: with a step under way it does not ask.)*
- [X] T071 [P] [US6] Write `.../RemindersTest.kt`: reminders post at their times with a `doughplanner://schedule` intent; `cancelReminders` removes them *(Also: no clock-alarm icon, the inexact fallback, a past reminder is not set, scheduling again replaces, a cancelled reminder firing late posts nothing.)*
- [X] T072 [US6] Implement `scheduleReminders` and `cancelReminders` in `DoughAlarmModule.kt` and `AlarmScheduler.kt` (T071 passes) *(In a new `Reminders.kt` instead of `AlarmScheduler.kt`: `setExactAndAllowWhileIdle` when exact alarms are allowed (not `setAlarmClock`, so no alarm icon), else `setAndAllowWhileIdle`; fired by `AlarmReceiver` on the new `start-reminder` channel; `cancelAll` now cancels them too. `Reminders.setAgain()` is ready for Story 7's boot receiver.)*
- [X] T073 [US6] Implement the reminder action in `apps/mobile/src/store/actions/reminder.ts`, the too-early note and Remind me in `apps/mobile/src/screens/schedule.tsx`, and the Start anyway question with `confirm-sheet.tsx` (T070 passes) *(The line and the note are in `components/too-early.tsx`. Remind me asks for alerts through `askForAlerts` (asks the phone when not asked yet), a TODO seam for Story 5's explanation screen. Back from the settings with alerts on, the reminders are set. Making a different plan cancels the old plan's reminders (`dropStaleReminder` from `makePlan`). `doughplanner://schedule` was already handled by `openLink`.)*
- [X] T074 [US6] Write and run `apps/mobile/e2e/us6-too-early.yaml` (quickstart Story 6 row) *(Written, not run: needs the phone clock set with adb at each CLOCK line.)* *(Split into `apps/mobile/e2e/us6/1..3-*.yaml`; green 2026-12-02 on the API 36 emulator via `run-device-flows.sh emulator-5554 us6`, which sets the clock to Sun 15 Nov 2026 10:00, then Fri 1:07 pm and 1:37 pm.)*

---

## Phase 9: User Story 7 - Close the app, restart the phone, come back to the same place (Priority: P3)

**Goal**: everything saved survives closing, reboot and update; alarms and reminders are set again
by themselves; a rest that ended while it could not ring is shown at once; New plan and Clear saved
data cancel everything.

**Independent test**: quickstart Story 7 rows: start the fridge rest, reboot, do not open the app,
move the clock → it rings; power off past a 15-minute rest's end, boot → the missed notification
shows at once; New plan → `dumpsys alarm` lists no app alarms.

- [X] T075 [P] [US7] Write `.../BootReceiverTest.kt`: on `BOOT_COMPLETED`, `MY_PACKAGE_REPLACED` and `TIME_SET` the stored rest and reminders are scheduled again; one already past posts the missed notification immediately and journals `missed` (FR-033, FR-034, contracts/alarm-module.md guarantee 5) *(11 Robolectric tests, plus `CancelAllTest.kt` (2) for T078's native `cancelAll`. A ring cut short by a restart is missed too. TIME_SET keeps the wall-clock time; see research R8 amendment.)*
- [X] T076 [P] [US7] Write `apps/mobile/tests/restore.test.tsx`: reopening restores the wizard answers, plan, ticks, done steps and running rest at the same screen (FR-032); on open the app calls `scheduleRest` again for a running rest whose alarm is in the future; a running rest whose alarm time has passed with no `rang` journal entry (the app was force-stopped, so the phone dropped the alarm) is shown at once as missed, with how long ago it ended and what is next (FR-034); New plan and Clear saved data call `cancelAll` and leave no reminders, and Clear saved data also resets `permissionsExplained` so the explanation screen shows again (FR-035, SC-008) *(13 tests. "Shown at once as missed" applies once the ring would have ended (ringTimes, 9 minutes): the rest counts as rung at its alarm time and the screen says "<title> (<age> ago)." (engine `missedTitle`); within 9 minutes the steps screen rings it in the app as FR-025. The explanation screen itself is Story 5's; the test checks `permissionsExplained`.)*
- [X] T077 [US7] Implement `DA/BootReceiver.kt` and declare `RECEIVE_BOOT_COMPLETED` and the three intents in the module manifest (T075 passes) *(Also `TIMEZONE_CHANGED`, which only posts the countdown again. Reminder alarms are set by `ReminderAlarms.kt` (action `REMINDER`, one PendingIntent per id); Story 6 owns what a reminder posts when it fires and should call `ReminderAlarms.set` from `scheduleReminders`.)*
- [X] T078 [US7] Implement re-registration and the missed-on-open state in `apps/mobile/src/store/actions/restore.ts`, the `permissionsExplained` reset in `apps/mobile/src/store/actions/reset.ts`, and complete `cancelAll` (alarm, ringing, countdown, chain, reminders) in `DoughAlarmModule.kt` (T076 passes) *(`restoreOnOpen` runs at start from `use-alarm-journal.ts`. No `reset.ts`: New plan and Clear saved data stay in `src/actions.ts` (T063) and already keep or reset `permissionsExplained`. Native `AlarmScheduler.cancelAll`: alarm, ring steps, in-app ring, countdown, chain, reminder alarms, then every notification of the app; the journal stays. Change choices while a rest runs (`remakePlan`): the running rest keeps its alarm time, which the cook was told, and its chain is set again from the new plan. `markRang` now ignores a rest that has not ended, so a Done replayed from the journal is not marked rung. Reminders are set again on open by Story 6.)*
- [X] T079 [US7] Write and run `apps/mobile/e2e/us7-restart.yaml` (quickstart Story 7 rows that the emulator can script; the reboot rows by hand if Maestro cannot) *(Green 2026-12-02 on the API 36 emulator via `run-device-flows.sh emulator-5554 us7`. Checked with `dumpsys alarm`: one alarm while a rest runs, none after a force stop, one again after reopening, none after New plan; after `adb reboot`, without opening the app, the alarm came back for the same time about 35 s after boot.)*

---

## Phase 10: Polish and cross-cutting concerns

- [X] T080 [P] Accessibility pass: `accessibilityLabel` and `contentDescription` on every control, visible focus, announcements for a new step and a finished rest, reduced motion; Jest checks in `apps/mobile/tests/a11y.test.tsx` (FR-041, SC-009) *(Done: the test audits every screen's host tree (wizard slides, schedule, a step, a running, long and finished rest, the alert line, the explanation, all done, the confirm sheets) for role and name, 48 dp targets 8 dp apart, ticks with `accessibilityState`, and headers. Added: the steps screen announces each new step by its title and the end by "Your dough is ready"; the confirm sheet drops its fade when the phone asks for reduced motion (`src/hooks/use-reduce-motion.ts`). Native: `AlarmA11yTest.kt` checks every alarm control has a `contentDescription`. Focus visibility is TalkBack's own focus box; there is no custom focus drawing to check in Jest. Exception: the ingredient rows touch, split by a 1 dp line, as on the web.)*
- [X] T081 [P] Largest font and display size: every screen, `AlarmActivity` and every notification shows all its words (FR-040); fix clipping in the affected files *(Done by code review and tests, no device: no `allowFontScaling={false}` or `maxFontSizeMultiplier`, no fixed height on anything that holds text (Jest checks the rendered trees and the source; the five fixed-height boxes left hold only icons), the plan summary stacks above font scale 1.3, the countdown digits shrink to stay on one line instead of breaking mid-number. Native: `AlarmA11yTest.kt` at font scale 2 (sp sizes grow, ScrollView root, every view `wrap_content`, no line limit); the too-early reminders now use BigTextStyle like the ringing, missed and countdown notifications. **The on-device check at the phone's largest font and display size remains for T083.**)*
- [X] T082 [P] Privacy: confirm `apps/mobile/app.json` and the merged manifest have no `INTERNET`-using library besides React Native itself, no analytics or crash SDK, no `expo-updates`; record a traffic capture in aeroplane mode and normal mode showing zero requests (v1 has no update check, research R12, so SC-007's allowed update-check request does not occur) (FR-036, FR-037, SC-007) — static check done 2026-12-02 in `checklists/privacy.md` (release manifest now has only the alarm module's permissions; `INTERNET`, `SYSTEM_ALERT_WINDOW` and storage removed from release by `apps/mobile/plugins/with-release-permissions.js`; guarded by `apps/mobile/tests/privacy.test.ts`). The traffic capture in aeroplane and normal mode needs a phone and is done in T083
- [ ] T083 Run the device checklist in `specs/008-android-app/quickstart.md` (items 1 to 8, plus the one-handed check: every step of the primary flow reachable with one thumb on a phone-width screen, FR-042) on a Pixel and a Samsung phone with a release build; record phone, Android version and result in `specs/008-android-app/checklists/device-results.md` (SC-002) *2026-12-03: emulator rehearsal passed items 1, 2, 3, 5, 7 and 8 (4 with an emulator stand-in; 6 not run) after two fixes: an off-screen in-app ring no longer silences the alarm, and "More" no longer breaks at the largest text. Results and the script in `checklists/device-results.md`. The Pixel and Samsung runs are still to do.* *Samsung SM-S947B (Android 17), same day: items 2, 7 and 8 pass; every alarm screen within 4 s; **in silent mode the alarm makes no sound** (Clock app alarms normally do; not compared side by side), which the owner accepted on 2026-12-03 (the alarm respects silent mode; item 3 reworded). Later the same evening on the Samsung: item 4 with Sleeping apps, 5 (largest font and display size) and 6 (TalkBack, by the owner) pass, so every item passes on the Samsung. Left: the same run on a Pixel.*
- [X] T084 [P] Update `CLAUDE.md`: workspaces layout (`packages/domain`, `apps/mobile`), the new commands (`mobile:test`, `mobile:android`, Robolectric, Maestro with `adb` clock moves), the constitution version (v3.0.0) and where the engine now lives
- [X] T085 [P] Write the Play Store listing text, the Data safety answers (no data collected or shared) and the exact-alarm and full-screen-intent declarations ("rings the cook when a dough rest is over") in `specs/008-android-app/release/play-listing.md` (research R14)
- [ ] T086 Release: Play App Signing with the upload key kept out of the repository (git-ignored like `.env.deploy`), `./gradlew bundleRelease` after `npx expo prebuild`, internal track for the owner's phones, then the closed test with at least 12 testers for 14 days, collecting the SC-010 questions (research R14). Owner action; do not upload without the owner's go-ahead *(2026-12-02 prepared: Android backup off (owner's decision); privacy page `public/privacy.html`; upload signing through `plugins/with-upload-signing.js` and `npm run mobile:bundle`, checked with a throwaway key; steps in `release/play-listing.md`. Left to the owner: the Play account, the upload key, the contact email, deploying the privacy page, the upload and the testers.)*
- [X] T087 Final gates: `npm run lint`, `npm test`, `npm run test:domain`, `npm run mobile:test`, `npx expo prebuild --platform android` (the generated `android/` folder is not committed) then `./gradlew :dough-alarm:testDebugUnitTest` in `apps/mobile/android`, all Maestro flows, `E2E_PORT=4395 npm run test:e2e` and `npm run build` for the web app (unchanged behaviour and budget) *(2026-12-02: lint; Vitest 418 passed + 1 skipped (engine 247); Jest 212; Robolectric 85; every device flow (us1 to us7) green in one run on the API 36 emulator with the final release build via `npm run mobile:e2e`; web e2e 300 passed / 38 skipped (unchanged); web build 27.0 KB of 50 KB; steps.json unchanged. The release APK's permissions are only VIBRATE, SCHEDULE_EXACT_ALARM, POST_NOTIFICATIONS, USE_FULL_SCREEN_INTENT, POST_PROMOTED_NOTIFICATIONS and RECEIVE_BOOT_COMPLETED, no INTERNET. The real-phone checklist (T083) and the Play release (T086) remain with the owner.)*

---

## Dependencies and execution order

### Phase dependencies

- **Phase 0** blocks everything (spec 007 must be done).
- **Phase 1**: T002 → T003 → T004 → T005 → T006 → T007 in order (the web must be green before the
  app starts). T008 before T009/T010. T011 to T015 in parallel after T010. T016 and T017 after
  T009. T019 (copy review) can start at once and blocks T024 and all copy-showing UI.
- **Phase 2** blocks all stories. Tests T020 to T023 in parallel, then T024 → T025 → T026, T027;
  app foundation T028 → T029, T030 to T033 in parallel, T034 last.
- **US1 (Phase 3)** after Phase 2. **US2 (Phase 4)** after US1 (it extends the scheduler and the
  steps screen). Together they are the MVP.
- **US3** after US1 (needs the step actions); independent of US2.
- **US4** after Phase 2; can run in parallel with US1 (different files), but US1's independent
  test seeds a plan so it does not wait for US4.
- **US5** after US1 (the step screen shows the level) and T040 (the scheduler to fall back).
- **US6** after US4 (the schedule screen) and US5 (the alerts fallback text).
- **US7** after US2 (journal, missed notification) and US6 (reminders to re-register).
- **Polish** after the stories it checks; T086 last.

### Parallel examples

- Phase 1: T011, T012, T013, T014, T015 together after T010.
- Phase 2: T020, T021, T022, T023 together; then T030, T031, T032, T033 together.
- US1: T035, T036, T037, T038 together; then T039 and T040 in parallel, T041 after T039.
- US2: T043, T044, T045, T046, T047 together; T048 → T049; T050 and T051 in parallel.
- US4 can be built by a second person or agent alongside US1 and US2.

## Implementation strategy

1. **MVP (Stories 1 and 2)**: Phases 0 to 4. With a seeded plan, the cook taps Done, the rest
   starts by itself, and the alarm rings with the phone locked and says what to do next. Validate
   on the emulator and one real phone before going on.
2. **Increment 2 (Stories 3, 4, 5)**: running late, the full planning wizard and schedule, and the
   permission levels: a complete app for the internal test track.
3. **Increment 3 (Stories 6, 7)**: too-early reminders and surviving restarts, then the polish
   phase, the device checklist and the closed test.
