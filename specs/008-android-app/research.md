# Research: Android App with Guided Steps and Alarms

Phase 0 of `/speckit-plan` for spec 008. Each entry: Decision, Rationale, Alternatives considered.
Decisions were made without asking the owner; the notable ones are marked **(owner may revisit)**.

## R1. Repository layout

- **Decision**: npm workspaces in the existing repository. The web app stays at the root;
  `packages/domain` holds the shared engine from spec 007; `apps/mobile` holds the Expo app.
- **Rationale**: the web app's scripts, deploy, Playwright and budget checks keep working
  untouched. Expo supports npm-workspace monorepos and configures Metro for them automatically
  (SDK 52 and later), so no custom Metro set-up is needed.
- **Alternatives**: move the web app to `apps/web` (cleaner, but churns every script and the
  deploy for no user benefit); a separate repository for the app (loses the single shared engine
  and its tests, against constitution III); pnpm or Yarn workspaces (the repo already uses npm).

## R2. Expo set-up

- **Decision**: Expo SDK, the latest stable at implementation time, with the New Architecture;
  development builds through `expo-dev-client`; Continuous Native Generation (`npx expo prebuild`)
  so `apps/mobile/android/` is generated and git-ignored; native code only in the local module
  `apps/mobile/modules/dough-alarm` (created with `npx create-expo-module --local`). Builds are
  made locally with Gradle (`npx expo run:android`, and `./gradlew bundleRelease` after prebuild
  for the store); EAS Build MAY be used later but is not required.
- **Rationale**: Expo Go cannot load custom native code, so a development build is required.
  Keeping native code in a local module means `prebuild --clean` never loses work, and the iOS spec
  adds Swift to the same module.
- **Alternatives**: bare React Native (more upkeep of the generated project); committing
  `android/` (drifts from the config, harder SDK upgrades).

## R3. Alarms: one local module instead of notification libraries

- **Decision**: one Kotlin module, `dough-alarm`, owns alarms, the ringing alarm notification, the
  full-screen alarm screen, notification actions, the countdown notification, start reminders,
  permission status and the settings shortcuts. No `expo-notifications` and no third-party
  notification library.
- **Rationale**: the alarm needs `setAlarmClock`, an insistent alarm-category notification, a
  full-screen intent to a native activity, actions that run with the app closed, boot
  re-registration and a journal. No single library covers that, and two libraries would each hold
  part of the state. The remaining needs (two reminders, the notification permission prompt)
  are a few lines in the same module. Fewer dependencies (constitution V).
- **Alternatives**: `expo-notifications` for reminders plus a custom alarm module (two owners of
  notification channels and permission state); an alarm-clock library from the community (none
  covers the rest chain and journal; maintenance risk).

## R4. Scheduling the rest alarm

- **Decision**: `AlarmManager.setAlarmClock(AlarmClockInfo(triggerAt, showIntent), operation)`
  where `operation` is a broadcast to `AlarmReceiver` and `showIntent` opens the app on the
  running rest. Permission: `SCHEDULE_EXACT_ALARM` (checked with `canScheduleExactAlarms()`, asked
  through `ACTION_REQUEST_SCHEDULE_EXACT_ALARM`). Without it, the module uses
  `setAndAllowWhileIdle` and a normal high-priority notification: the spec's "alerts only" level.
- **Rationale**: `setAlarmClock` is the one alarm type Doze and makers' battery savers exempt, and
  it shows the alarm icon in the status bar like the clock app. `SCHEDULE_EXACT_ALARM` is off by
  default for new installs on Android 14 and later, which the spec's three alert levels already
  cover.
- **Alternatives**: `USE_EXACT_ALARM` (granted automatically, but Google Play allows it only for
  apps whose core function is an alarm clock or calendar; rejection risk) **(owner may revisit if
  Play accepts the app as an alarm app)**; `setExactAndAllowWhileIdle` (rate-limited in Doze, not
  exempt from some battery savers); WorkManager (not exact).

## R5. How the alarm rings

- **Decision**: when `AlarmReceiver` fires it posts a notification on the channel `rest-alarm`
  (importance high, sound = the default alarm sound with `AudioAttributes.USAGE_ALARM`, vibration
  pattern, bypass lock-screen visibility public), with `CATEGORY_ALARM`, `FLAG_INSISTENT` (the
  sound repeats until stopped) and a full-screen intent to `AlarmActivity`. It then sets an exact
  alarm for 2 minutes later that silences it, posts the repeat 5 minutes after that for 2 more
  minutes, and finally replaces it with a quiet "missed" notification (FR-023). Do Not Disturb
  treats an alarm-category notification with alarm audio as an alarm, so it rings exactly when the
  phone's clock alarms would (FR-020).
- **Rationale**: no foreground service is needed, so there is no foreground-service type to
  declare to Google Play and no background-start restriction to work around.
- **Alternatives**: a foreground service playing the sound with `MediaPlayer` (more control over
  volume ramp; needs a `mediaPlayback` or `systemExempted` service type and a Play declaration).
  **Fallback**: if the device checks in quickstart.md show a maker muting or cutting short
  insistent notifications, switch the ringing to a foreground service; the module's interface does
  not change.

## R6. The full-screen alarm and the actions

- **Decision**: `AlarmActivity` is a small native activity (`showWhenLocked`, `turnScreenOn`)
  showing the alarm text, **Done** (only when the next step is a rest), **5 more minutes** (only
  when the engine said it is allowed) and **Open**. The same actions appear on the notification.
  Done and 5 more minutes go to `ActionReceiver`, which works without starting JavaScript. Open
  launches the app with a deep link (contracts/deep-links.md). The full-screen permission
  (`USE_FULL_SCREEN_INTENT`, checked with `canUseFullScreenIntent()` on Android 14 and later) is
  declared; when it is not granted the alarm still rings on time as a heads-up notification.
- **Rationale**: the screen must appear within a second even when the app process is dead.
- **Alternatives**: open the React Native app over the lock screen (slow cold start; the whole app
  would show over the lock screen).
- **Note (owner may revisit)**: the spec's "full" level says "over the lock screen". When only
  the full-screen permission is missing the alarm is still exact and loud, so the plan counts it as
  "full" and shows no message. Google Play grants the full-screen permission to apps it accepts as
  alarm apps, so this case should be rare.

## R7. Done on the alarm with the app closed (the rest chain)

- **Decision**: when the app schedules a rest, it passes the module the rest's alarm plus the chain
  of the rests that follow it directly (up to the next active step), each as data computed by the
  engine: step id, copy, `target` instant, `minMs` and `maxMs`. A fixed rest has
  `minMs = maxMs = length`. When the cook taps Done on an alarm, `ActionReceiver` computes the
  next rest's alarm as `clamp(target, now + minMs, now + maxMs)`, schedules it, updates the
  countdown and appends `{type: "done", stepId, at}` to the journal. The app drains the journal on
  every start and resume, and replays it through the same store actions.
- **Rationale**: FR-022 asks for the next rest to start without opening the app. The engine keeps
  every decision (see plan.md, Complexity Tracking); the module evaluates one clamp.
- **Alternatives**: Headless JS from the receiver (needs the JS runtime to start in the
  background; slower and fragile with battery savers); precomputing fixed alarm times (wrong, the
  start is the tap).

## R8. Reboot, update, clock change and force-stop

- **Decision**: `BootReceiver` listens for `BOOT_COMPLETED`, `MY_PACKAGE_REPLACED` and
  `TIME_SET`. `LOCKED_BOOT_COMPLETED` is not used: the store is in credential-protected storage,
  so an alarm due before the first unlock after a restart rings at unlock (a known limit). On boot
  and update it
  re-registers the stored alarm and reminders; an alarm already past posts the missed notification
  at once (FR-034). Each scheduled alarm is stored with its wall-clock time and its
  `elapsedRealtime` deadline plus the boot count; on `TIME_SET` in the same boot the wall time is
  recomputed from the elapsed deadline, so a manual clock change keeps the real elapsed time (spec
  edge case). Time-zone changes need nothing (instants are UTC). After a force-stop the OS drops
  the alarms; the app re-registers them and shows any missed rest on next open.
- **Amended in T077 (2026-12-02)**: on `TIME_SET` the alarm is set again at its stored wall-clock
  time, not moved to keep the elapsed time: the app shows and counts down to that wall-clock time,
  so moving the alarm would make the app and the alarm disagree, and quickstart.md tests alarms by
  moving the emulator clock to their end. A past alarm after `TIME_SET` rings at once (the phone
  delivers it); after a restart or update it is missed. `TIMEZONE_CHANGED` only posts the countdown
  again. The elapsed deadline and boot count are still stored and kept current.
- **Rationale**: covers Story 7 and the edge cases with the standard broadcasts.
- **Alternatives**: direct-boot aware storage to ring before first unlock (adds complexity for a
  rare case; can be added if testers hit it).

## R9. Minimum Android version

- **Decision**: `minSdkVersion` 26 (Android 8.0); `targetSdkVersion` as Google Play requires at
  release (API 36 for new apps in 2026). Behaviour by version: API 26 to 30 exact alarms need no
  permission; API 31 to 32 `SCHEDULE_EXACT_ALARM` is granted on install; API 33+ asks for
  `POST_NOTIFICATIONS` at run time; API 34+ `SCHEDULE_EXACT_ALARM` off by default and
  `canUseFullScreenIntent()`; API 36 adds promoted Live Updates (R11).
- **Rationale**: API 26 is where notification channels begin, which the alarm sound and Do Not
  Disturb behaviour depend on; phones older than that are a very small share and run Expo's
  current React Native poorly. Expo's own minimum is at or below this.
- **Alternatives**: API 24 (Expo's floor; would need a non-channel code path); API 29 (drops more
  phones for little gain).

## R10. Testing

- **Decision**:
  - Shared engine: Vitest in `packages/domain`, node environment, injected clock: alarm rules for
    late, early and on-time Done on every step (FR-019, SC-004), chain bounds, copy, ready-time
    threshold, reminder times, alert level mapping.
  - App: Jest with `jest-expo` and React Native Testing Library: store actions (Done, Undo, Back
    one step, journal replay, New plan cancelling everything), screens' text and accessibility
    labels, minimum sizes from tokens, the dough-alarm JS API mocked.
  - Parity: a Jest test builds plans for every wizard request through the app's store and compares
    them with the engine's output used by the web (SC-005).
  - Kotlin: JUnit + Robolectric for `AlarmScheduler` (clamp against the engine's exported test
    vectors), the journal, re-registration after boot and `TIME_SET`, ring-stop and repeat timing.
  - Acceptance: Maestro flows on an emulator (Google APIs image, so `adb root` can set the clock)
    for Stories 1, 4, 5, 6 and 7; alarm firing is checked by moving the emulator clock.
  - Devices: the manual checklist in quickstart.md on a Pixel and a Samsung phone (SC-002,
    battery savers, Do Not Disturb, reboot).
  - Accessibility: label and size checks in Jest; TalkBack and the largest text size by hand;
    Google Play's pre-launch report adds automated accessibility checks.
- **Rationale**: the decisions live in pure code that tests fast; only delivery needs devices.
- **Alternatives**: Detox (heavier set-up, flakier on CI than Maestro for this size); Appium.

## R11. Lock-screen countdown

- **Decision**: an ongoing notification on the channel `rest-countdown` (low importance, silent)
  with `setUsesChronometer(true)`, `setChronometerCountDown(true)` and `setWhen(alarmAt)` for rests
  of 2 hours or less; for longer rests the text shows the end weekday and time and no chronometer.
  Lock-screen visibility public. On API 36 and later the module also requests promotion as a Live
  Update (`setRequestPromotedOngoing`, `POST_PROMOTED_NOTIFICATIONS`) when the system allows it.
  The cook can dismiss it; dismissing does not touch the alarm (FR-024).
- **Rationale**: the chronometer counts down on its own, with no service or updates from the app.
- **Alternatives**: a foreground service updating a progress bar every second (battery, Play
  declaration); a home-screen widget (out of scope).

## R12. Over-the-air updates

- **Decision**: not in the first release. No `expo-updates`; fixes ship through the Play Store.
  **(owner may revisit)**
- **Rationale**: constitution IX allows the update check, but leaving it out means the app makes
  no network request at all, the privacy listing is simply "no data collected", and there is no
  Expo account or service to keep. Native changes (most of this feature) need a store release
  anyway.
- **Alternatives**: EAS Update (fast JS fixes; adds a runtime service and an account).

## R13. Theme, fonts and icons

- **Decision**: `scripts/build-tokens.mjs` gains two outputs: `apps/mobile/src/theme/tokens.ts`
  (colours, spacing, type sizes, radii, motion, tap sizes as numbers in dp) and the module's
  `res/values/tokens.xml` (colours and dimensions for `AlarmActivity` and notification accent).
  Both are generated and never hand-edited; the contrast check already runs on the source.
  Fonts are bundled as TTF (Atkinson Hyperlegible regular and bold, Fraunces variable or its
  needed weights) under the SIL Open Font License, loaded with `expo-font`. The drawn icons in
  `src/ui/components/icons.ts` are SVG strings, rendered with `react-native-svg`; decorative emoji
  keep their one home (a mobile `decor.ts`), and the style check enforces it there too.
- **Rationale**: constitution I, one source for every platform.
- **Alternatives**: hand-written theme (drifts); a design-token tool like Style Dictionary (a new
  dependency for two small outputs).

## R14. Google Play release

- **Decision**: steps, in order:
  1. Create the developer account (one-time fee) and the app with its final application id (it
     can never change), chosen before the first upload.
  2. Play App Signing on; keep the upload key out of the repository (like `.env.deploy`).
  3. Store listing, content rating, target audience, and the Data safety form: no data collected,
     no data shared.
  4. Declarations: exact alarm permission (`SCHEDULE_EXACT_ALARM`) and full-screen intent
     (`USE_FULL_SCREEN_INTENT`), each explained as "rings the cook when a dough rest is over".
  5. Internal testing track for the owner's phones, then a closed test with at least 12 testers
     for 14 days (required for new personal accounts), collecting SC-010 feedback.
  6. Apply for production access, then a staged rollout.
- **Rationale**: matches the spec's dependencies and Play's rules for new personal accounts.
- **Alternatives**: none; Play is the only store in scope.
- **Owner decision (T008, 2026-12-01)**: application id `au.com.designandinspire.doughplanner`
  (the web app's domain, reversed); display name under the icon "Pizza Dough Planner", the same as
  the web app. Before the Play account exists, the owner installs development builds on their own
  phone over USB (`npm run mobile:android` with USB debugging on); no Play upload is needed for that.
