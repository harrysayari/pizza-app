# Implementation Plan: Android App with Guided Steps and Alarms

**Branch**: `008-android-app` | **Date**: 2026-11-30 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `specs/008-android-app/spec.md`

## Summary

An Android app that plans the poolish dough exactly as the web app does and walks the cook through
the 14 steps. Tapping Done starts the next rest and sets an alarm with the phone. The alarm rings
over the lock screen with the app closed, says what to do next, and can start the following rest
by itself when the cook taps Done on it. The app is a React Native + Expo (development build,
Continuous Native Generation) project in `apps/mobile/`. It uses the shared recipe engine from spec
007 as a workspace package and adds the alarm-timing rules (FR-015 to FR-019) to that engine. One
local Expo module, `dough-alarm` (Kotlin), owns everything the OS must do while JavaScript is not
running: `AlarmManager.setAlarmClock` alarms, an insistent alarm-category notification with a
full-screen native alarm screen, notification actions handled by a broadcast receiver, the
lock-screen chronometer countdown, re-registration after reboot, update and clock change, and a
small journal of what happened while the app was closed. There is no server, no network use and no
over-the-air update service in the first release.

## Technical Context

**Language/Version**: TypeScript (strict) for the app and the shared engine; Kotlin for the one
native module. Node 22 for tooling, JDK 17 for the Android build.

**Primary Dependencies**: Expo SDK (the latest stable at implementation time, New Architecture,
`expo-dev-client` for development builds), React Native (the version that SDK pins),
`expo-sqlite` (key-value store), `expo-font` (bundled Atkinson Hyperlegible and Fraunces),
`react-native-svg` (the drawn icons), the local Expo module `dough-alarm`. No navigation library,
no `expo-notifications`, no `expo-updates`, no analytics or crash SDK. See research.md R2 to R5.

**Storage**: `expo-sqlite/kv-store` for the app's saved state (one JSON document, synchronous reads
at start-up); Android `SharedPreferences` inside `dough-alarm` for the scheduled alarm, the
upcoming rest chain, the reminders and the journal (they must be readable by receivers without
JavaScript). Research R7.

**Testing**: Vitest for the shared engine (as today, node environment, no browser); Jest with the
`jest-expo` preset and React Native Testing Library for app screens and the store; JUnit with
Robolectric for the Kotlin module's logic (clamping, journal, re-registration); Maestro flows on an
Android emulator for acceptance scenarios; a written device checklist on a Pixel and a Samsung phone
for real alarm delivery (SC-002). Research R10.

**Target Platform**: Android 8.0 (API 26) and newer, phones; target SDK as Google Play requires at
release (API 36). Research R9.

**Project Type**: mobile app in an npm-workspaces monorepo alongside the existing static web app.

**Performance Goals**: cold start to the saved screen in under 2 s on a mid-range phone; an alarm
rings within 5 s of its time (SC-002); the countdown redraws once per second without dropped
frames; Done on an alarm starts the next rest in under 1 s with no JavaScript start-up.

**Constraints**: fully offline from installation (FR-036); no data leaves the phone (FR-037);
alarm behaviour must match the phone's clock alarms under Do Not Disturb (FR-020); kitchen sizes
and the phone's text size (FR-039, FR-040); the alarm logic's decisions live in the shared engine
(constitution III, FR-019).

**Scale/Scope**: one recipe (poolish, 14 steps, 7 rests); about 8 screens (3 wizard questions,
schedule, steps, permission explanation, confirm sheet, native alarm screen); one native module
of roughly 800 to 1,200 lines of Kotlin.

## Constitution Check

*GATE: checked before Phase 0 and again after Phase 1 (constitution v3.0.0).*

| Principle | How this plan complies | Status |
|---|---|---|
| I. Design tokens | `scripts/build-tokens.mjs` also writes `apps/mobile/src/theme/tokens.ts` and the module's `res/values/tokens.xml` (colours and dimensions for the native alarm screen and notifications). The style check is extended to `apps/mobile/src` and the module's Kotlin and layout files: no literal colours. One light theme; the app forces light (`userInterfaceStyle: "light"`). | Pass |
| II. Kitchen-ready | Token sizes in dp/sp (1 CSS px = 1 dp). `Text` keeps font scaling on; the native alarm screen uses sp and scrolls. Every control has `accessibilityLabel`/`contentDescription`; new step and rest end are announced (`AccessibilityInfo.announceForAccessibility`). Reduced motion via `AccessibilityInfo.isReduceMotionEnabled`. | Pass |
| III. Correct dough math (shared) | Planning, alarm times, the rest chain bounds, the ready estimate and all copy come from the shared engine. The native module evaluates only `clamp(target, start + min, start + max)` with bounds the engine computed (see Complexity Tracking). | Pass, justified |
| IV. Tests first | Alarm rules are pure engine functions with an injected clock (Vitest); store and screens with Jest; Kotlin logic with Robolectric; acceptance with Maestro; real-device checklist. | Pass |
| V. Simplicity | One native module instead of `expo-notifications` plus a notification library; no navigation library; no OTA updates in v1. Every dependency is listed in research.md with its reason. | Pass |
| VI. Zero friction | No account. Permissions are asked only on first Start step-by-step or Remind me, after one explanation screen; three alert levels keep every step usable. The web app stays live. | Pass |
| VII. Offline first | Fonts, icons and recipe are bundled; nothing is fetched. | Pass |
| VIII. Taps only | Tiles and buttons only; no date picker, no text entry, no voice. | Pass |
| IX. No backend | No server, no reminder service, no analytics, no crash reporting. The allowed update-check exception is not used in v1 (research R12). | Pass |
| X. Steps start their own timers | Done starts the rest and its alarm (in the app and on the alarm); every alarm names the finished rest and what is next; late Done moves later alarms through the engine rule; Undo for 60 s cancels the alarm. | Pass |
| XI. Recipes are data | New per-rest copy (screen sentence, alarm text, next phrase) is added to the recipe data of spec 007, not to app code. | Pass |

Post-design re-check (after data-model.md and contracts/): no new violations. The one justified
item is unchanged.

## Project Structure

### Documentation (this feature)

```text
specs/008-android-app/
├── plan.md              # This file
├── research.md          # Phase 0: decisions R1 to R14
├── data-model.md        # Phase 1: engine additions, app saved state, native store
├── quickstart.md        # Phase 1: how to build, run and validate
├── contracts/
│   ├── alarm-module.md  # TypeScript interface of the dough-alarm native module
│   ├── alarm-copy.md    # every rest's screen sentence, alarm text and actions; permission copy
│   └── deep-links.md    # what each notification and alarm opens
└── tasks.md             # Phase 2 (/speckit-tasks), not created here
```

### Source Code (repository root)

```text
package.json                     # root: the web app, plus "workspaces": ["packages/*", "apps/*"]
src/                             # web app (unchanged layout; imports the engine package)
packages/
└── domain/                      # shared recipe engine from spec 007 (name settled by 007's plan)
    ├── src/
    │   ├── recipes/poolish.ts   # recipe data, gains rest copy (data-model.md §1)
    │   ├── alarm-timing.ts      # NEW: FR-015..FR-018 rules, rest chain, snooze bounds
    │   ├── alarm-copy.ts        # NEW: screen sentence, alarm text, ready-time message
    │   └── ...                  # schedule, amounts, earliest, estimate, progress (from 007)
    └── tests/                   # Vitest, node environment
apps/
└── mobile/                      # Expo app (Android now, iOS in a later spec)
    ├── app.json                 # app id, light only, android permissions, plugins
    ├── src/
    │   ├── app.tsx              # renders the current screen from the store
    │   ├── store/               # state, actions (plan, steps, undo, reminders), persistence
    │   ├── screens/             # size, count, when, schedule, steps, permissions
    │   ├── components/          # tile, button, confirm sheet, countdown, icons, footer
    │   ├── platform/            # alarm.ts (wraps dough-alarm), clock.ts, back.ts
    │   └── theme/tokens.ts      # GENERATED from design/tokens.json
    ├── assets/fonts/            # Atkinson Hyperlegible and Fraunces (TTF, OFL)
    ├── modules/
    │   └── dough-alarm/         # local Expo module
    │       ├── index.ts         # typed JS API (contracts/alarm-module.md)
    │       ├── expo-module.config.json
    │       └── android/src/
    │           ├── main/AndroidManifest.xml     # permissions, receivers, AlarmActivity
    │           ├── main/java/.../DoughAlarmModule.kt
    │           ├── main/java/.../AlarmScheduler.kt   # setAlarmClock, clamp, chain
    │           ├── main/java/.../AlarmReceiver.kt    # ring, 2-min stop, repeat, missed
    │           ├── main/java/.../ActionReceiver.kt   # Done, 5 more minutes
    │           ├── main/java/.../BootReceiver.kt     # boot, update, time set
    │           ├── main/java/.../AlarmActivity.kt    # full-screen alarm over lock screen
    │           ├── main/java/.../Countdown.kt        # chronometer notification
    │           ├── main/java/.../Store.kt            # SharedPreferences: schedule, journal
    │           ├── main/res/values/tokens.xml        # GENERATED
    │           └── test/java/...                     # Robolectric tests
    ├── tests/                   # Jest + React Native Testing Library
    └── e2e/                     # Maestro flows
scripts/build-tokens.mjs         # also writes the two mobile token files
scripts/check-style.mjs          # also scans apps/mobile/src and the module's res and Kotlin
```

**Structure Decision**: keep the web app at the repository root so its scripts, deploy and
Playwright set-up do not move; add npm workspaces for `packages/*` (the shared engine from spec
007) and `apps/*` (the Expo app). The iOS spec later adds `ios/` code to the same `dough-alarm`
module and the same `apps/mobile` app. The Android project (`apps/mobile/android/`) is generated by
`expo prebuild` and is not committed; all native code lives in the local module.

**Assumption on spec 007**: this plan assumes 007 delivers the engine as a workspace package at
`packages/domain` with the recipe as data and no imports from the web app. If 007's plan settles a
different folder or package name, only paths here change.

## Complexity Tracking

| Item | Why needed | Simpler alternative rejected because |
|---|---|---|
| The native module computes the next rest's alarm time as `clamp(target, start + min, start + max)` when the cook taps Done on an alarm with the app closed | FR-022 requires Done on the alarm to start the next rest and set its alarm without opening the app, at the moment of the tap | Starting JavaScript in the background (Headless JS) to call the engine is slower, can be blocked by maker battery savers and fails if the JS runtime cannot start. Every number the module uses (target, min, max, copy) is computed by the shared engine in advance and passed as data, so the rule's decisions stay in tested shared code; the module only evaluates one clamp, which its Robolectric tests check against the engine's test vectors. |
| A second test runner (Jest) besides Vitest | `jest-expo` is the supported way to test React Native components | Vitest has no maintained React Native preset. The shared engine stays on Vitest. |
| A native full-screen alarm screen (`AlarmActivity`) instead of a React Native screen | It must appear over the lock screen within a second, even when the app's process was dead | Cold-starting React Native on the lock screen takes seconds and would make the whole app show over the lock screen. |
