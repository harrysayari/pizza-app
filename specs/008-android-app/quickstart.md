# Quickstart: build, run and validate the Android app

How to prove spec 008 works end to end. Interfaces are in [contracts/](./contracts/), the data in
[data-model.md](./data-model.md), and the reasons in [research.md](./research.md).

## Prerequisites

- Node 22+, JDK 17, Android Studio with the Android SDK (API 36 platform and build tools).
- An emulator with a **Google APIs** image (not "Google Play"), API 36, so `adb root` can change
  the clock. Optionally a second emulator at API 26 for the minimum version.
- Maestro CLI for the acceptance flows.
- Devices for the final check: one recent Pixel and one Samsung phone, each with USB debugging.
- Spec 007 done: the shared engine is the workspace package `packages/domain`.

## Set up and run

```sh
npm install                          # root: installs every workspace
npm run tokens                       # also writes apps/mobile theme and module tokens.xml
cd apps/mobile
npx expo prebuild --platform android # generates android/ (git-ignored)
npx expo run:android                 # development build on the running emulator or phone
```

## Automated checks

```sh
npm test                                  # web + shared engine (Vitest), includes alarm rules
npm -w apps/mobile test                   # Jest: store, screens, parity with the engine
cd apps/mobile/android && ./gradlew :dough-alarm:testDebugUnitTest   # Robolectric
cd apps/mobile && maestro test e2e/       # acceptance flows on the emulator
npm run lint                              # tsc + style check, now also over apps/mobile
```

Expected: all green. The engine tests cover SC-004 (late and early Done up to 8 hours on every
step, no rest outside its range, the ready-time message exactly at 5 minutes or more). The Jest
parity test covers SC-005.

## Acceptance scenarios (emulator, Maestro, with clock moves)

Move the emulator clock with `adb root && adb shell date <MMDDhhmmYYYY.ss>` (or
`adb shell cmd alarm set-time <ms>`). Check scheduled alarms with
`adb shell dumpsys alarm | grep -A3 <applicationId>`.

| Story | Do | Expect |
|---|---|---|
| 1 | Make a plan, Start step-by-step, Allow, tap Done on "Mix the poolish" | "Rest uncovered" shows a running 15:00 countdown and "Leave it uncovered at room temperature. I'll ring you in 15 minutes, at <time>."; `dumpsys alarm` shows one alarm-clock alarm at that time; Undo is visible |
| 1 | Tap Undo within 60 s | Back on "Mix the poolish", not done; no alarm in `dumpsys alarm`; no countdown notification |
| 2 | Start the 15-minute rest, press Home, swipe the app away, lock, move the clock to 5 s before the end | The alarm screen shows over the lock screen with "Uncovered rest is over." / "Next: seal it and rest 1 hour.", Done and Open; it rings |
| 2 | Tap Done on that alarm | Ringing stops; a new alarm is set for 1 hour later; the countdown notification shows the sealed rest; open the app: it is on "Seal it and rest", running |
| 2 | Let an alarm ring untouched | It stops after 2 min, rings again 5 min later for 2 min, then leaves "… (<n> minutes ago). …" |
| 3 | Tap Done on "Mix the poolish" 25 min late (move the clock first) | Later alarms follow FR-015 to FR-017; no ready-time message |
| 3 | Put the poolish in the fridge 3 hours late (a plan with an 18-hour fridge rest) | "Your dough will now be ready at <time>, 30 minutes later than planned." |
| 4 | Make 14", 4 pizzas, Saturday, Dinner at a fixed clock in the web app and the app | Same amounts, step times, titles and part headings |
| 5 | Fresh install (`adb shell pm clear <id>`), Start step-by-step, Not now | Steps open; the step screen shows the "none" message and Turn on alerts |
| 5 | `adb shell cmd appops set <id> SCHEDULE_EXACT_ALARM deny`, start a rest | The "alerts" message and Turn on alarms, which opens the alarm setting |
| 6 | Set the clock to Sun 15 Nov 2026 10:00, plan Saturday dinner, Remind me | Note "Reminder set. Come back on Friday at 7:37 pm …"; reminders fire at Fri 7:07 pm and 7:37 pm and open the schedule |
| 7 | Start the fridge rest, `adb reboot`, do not open the app, move the clock to its end | The alarm rings |
| 7 | Start a 15-minute rest, power the emulator off, move past the end, boot | The missed notification shows at once |
| 7 | New plan, confirm | `dumpsys alarm` shows no app alarms; no app notifications remain |

## Device checklist (Pixel and Samsung, release build)

Each item passes on both phones. Record the phone, Android version and result.

1. Full permissions, app swiped away, screen locked: each of the 7 rest alarms of one real bake
   rings within 5 seconds of its time (SC-002), with the alarm screen over the lock screen.
2. Phone restarted during the fridge rest: the fridge alarm still rings on time without opening
   the app.
3. Do Not Disturb on (priority, alarms allowed): the app's alarm rings with sound. Silent mode: the
   alarm screen shows on time and the alarm makes no sound (owner's decision, 2026-12-03: the app
   respects silent mode; Samsung mutes alarm-channel sounds there).
4. Samsung: battery set to "Optimised" and the app put in "Sleeping apps": the alarm still rings
   (setAlarmClock). Note the result for the release notes either way.
5. Largest font and display size: every screen, the alarm screen and the notifications show all
   their words (FR-040).
6. TalkBack on: complete a plan and three steps by touch exploration; each control is named, a new
   step and a finished rest are announced (FR-041).
7. Aeroplane mode from installation, and normal mode (see `checklists/privacy.md`): plan, steps, alarms and reminders all work; a traffic capture
   (Android Studio Network Inspector or a proxy) shows no requests (SC-007).
8. App updated (install a higher versionCode over it) during a rest: the alarm still rings at the
   same time.

## Release

Follow research.md R14: internal track first, then the closed test (12 testers, 14 days), with the
SC-010 questions sent to testers at the end of their first bake.
