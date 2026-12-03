# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## What this is

Pizza Dough Planner: a static, offline-capable phone web app that plans one pizza dough recipe back from a bake time and walks the cook through the steps with timers. TypeScript, Vite, Vitest and Playwright. The web app has no runtime dependencies; nothing has a backend or analytics (constitution v3.0.0: one light theme, taps only, offline first; the Android app in `apps/mobile` comes first, iOS later). Specs: `specs/001-pizza-dough-planner/` (the app), `002-timer-notifications/`, `003-guided-plan-wizard/` (the Plan screen as three questions), `004-minimal-visual-refresh/` (design system v2: tiles, icons, decorative emoji), `005-too-early-reminder/` (a bake more than 30 hr 23 min away is too early to start: says when to come back, offers a one-event calendar reminder, and asks before Start step-by-step), `006-kitchen-simplification/` (no typed entry, no Settings page, no Share, Mute or Keep screen on, light theme only; New plan and Clear saved data at the bottom of every screen; Add to calendar exports one event per rest end), `007-recipe-as-data/` (a recipe is data the engine takes as input; poolish is the only one; nothing visible changed), `008-android-app/` (the Expo Android app in `apps/mobile`: Stories 1 to 7 built and green on the emulator; device checks and the Play release are left; privacy findings in `checklists/privacy.md`, store text in `release/play-listing.md`), `009-longest-fridge-rest/` (the fridge rest uses the longest length the bake time allows, up to 24 hours; too-early plans start 29 hr 53 min before the bake), `010-hands-on-step-timer/` (Android only: every hands-on step of 2 minutes or more offers Set a timer for its planned length; it rings like a rest's alarm, offers Stop and Open, never Done, and never moves the schedule), `011-meal-picker-start-alarm/` (Android only: the "when" question is one list of the next three meals that are not too soon, then Later up to 5 days ahead; a too-early meal suggests the earliest start in its window between 7 am and 10 pm and offers a start alarm, which replaced Remind me). Voice input was removed on 2026-11-16 and must not come back (constitution VIII).

## Commands

Node 22 or newer. Run `npm install` once.

| Command | What it does |
|---|---|
| `npm run dev` | Vite dev server (runs `npm run tokens` first) |
| `npm run build` | Writes `dist/` (runs `tokens` first), then `scripts/check-budget.mjs`: fails if gzipped JavaScript passes 50 KB or if the manifest or icon colours drift from `design/tokens.json` |
| `npm run preview` | Serves `dist/` the way a host would (the service worker only registers in a build) |
| `npm run tokens` | Regenerates `design/tokens.css` from `design/tokens.json` and checks contrast. Never hand-edit `tokens.css` |
| `npm run deploy` | Runs lint, tests and the build, then uploads `dist/` over SFTP using `.env.deploy` (git-ignored; copy `.env.deploy.example`). `-- --dry-run` uploads nothing. Do not run it unless the user asks |
| `npm run lint` | `tsc --noEmit`, `tsc -p packages/domain` (the engine with no DOM types), the app's typecheck (`apps/mobile`) and `scripts/check-style.mjs` (no literal colours under `src/`, `packages/domain/src/`, `apps/mobile/src/` (except the generated `theme/tokens.ts`) or the alarm module's Kotlin and layouts; no emoji outside `src/ui/components/decor.ts` and `apps/mobile/src/components/decor.tsx`; no import leaving `packages/domain/src/`) |
| `npm run icons:preview` | Regenerates `design/reference/components/Icons/preview.html` from `src/ui/components/icons.ts` |
| `python3 scripts/build-app-icons.py` | Redraws the home-screen, Apple and tab icons (the pizza from `pizza-art.ts` on tomato) from the tokens; needs Pillow. The build checks their colours |
| `npm test` | Vitest: the `domain` project (`packages/domain/tests/`, plain Node) and the `web` project (`tests/unit/`, jsdom) |
| `npm run test:domain` | Only the recipe engine's tests (`packages/domain/tests/`), in Node with no browser |
| `npm run steps` | Rewrites `service/src/steps.json` from the recipe steps (a unit test fails if it drifts) |
| `cd service && vendor/bin/phpunit` | PHP tests for the optional reminder service (needs `composer install` in `service/`) |
| `npm run test:e2e` | Playwright in `tests/e2e/`, Chromium (Pixel 7) and WebKit (iPhone 14) at 390 px, fake clock, axe |
| `npm run mobile:install` | Builds the Android app (`apps/mobile`, spec 008) in release mode and installs it on the phone plugged in over USB (USB debugging on; Samsung: Auto Blocker off). Uses Android Studio's Java and SDK. First build about 17 min, later ones a few minutes |
| `npm run mobile:bundle` | The Play upload: `expo prebuild`, then a release `.aab` signed with the upload key (`-PdoughUpload`; the key and passwords live in `~/.gradle/gradle.properties`, never in the repo; steps in `specs/008-android-app/release/play-listing.md`). Other release builds stay debug-signed so `mobile:install` can update the phone |
| `npm run mobile:android` / `npm run mobile:start` | Development build on the phone, then the Metro server for live reload |
| `npm run mobile:test` / `npm run mobile:test:native` / `npm run mobile:e2e` | The app's Jest tests (`apps/mobile/tests/`, including `privacy.test.ts`: no analytics, crash, push or update package); the `dough-alarm` module's Robolectric tests (runs `expo prebuild` first if `apps/mobile/android/` is missing); the Maestro flows in `apps/mobile/e2e/` against the installed app, through `apps/mobile/e2e/run-device-flows.sh [serial] [us1 us2 us4 …]`, which grants the alarm permissions and moves the device clock with `adb shell cmd alarm set-time` (no root needed) |

The build uses a relative Vite base (`base: './'`), so `dist/` works at the site root or under a sub-path such as `/pizza/`. Keep every URL in the page, manifest and service worker relative (`check-budget.mjs` fails the build on a root-absolute one), and serve the app with a trailing slash (`/pizza/`).

Run one unit test file: `npx vitest run packages/domain/tests/schedule.test.ts` (engine), `npx vitest run tests/unit/persistence.test.ts` (web) or `npm -w apps/mobile test -- tests/steps-actions.test.ts` (app).
Android native project: `cd apps/mobile && npx expo prebuild --platform android --no-install`, then Gradle in `apps/mobile/android` with `JAVA_HOME` set to Android Studio's `jbr` and `ANDROID_HOME` to `~/Library/Android/sdk` (`scripts/mobile-run.mjs` sets both). Never edit `android/` by hand: change `app.json` or a config plugin in `apps/mobile/plugins/` and prebuild again. The merged release manifest (`./gradlew :app:processReleaseManifest`) must list only the alarm module's permissions; `plugins/with-release-permissions.js` removes `INTERNET`, `SYSTEM_ALERT_WINDOW` and the storage permissions from release builds. Android backup is off (`allowBackup: false`), so the saved plan never leaves the phone.
Run one e2e spec: `E2E_PORT=4395 npx playwright test tests/e2e/steps.spec.ts` (add `--project=chromium` for one browser, `-g "text"` for one test). Playwright builds and serves `dist/` itself. Always set `E2E_PORT` to a free port so it never reuses a server left over from another run or worktree. On macOS WebKit only Option+Tab reaches buttons and radios, which `a11y.spec.ts` accounts for.

## Architecture

npm workspaces: the web app at the root (`src/`), the shared recipe engine in `packages/domain` (`@pizza/domain`, imported by subpath such as `@pizza/domain/schedule`), and `apps/mobile` for the Android app (spec 008: Expo SDK 58, React Native, application id `au.com.designandinspire.doughplanner`; `apps/mobile/android/` is generated by `expo prebuild` and git-ignored). Dependencies point one way: the web's `ui` and `state` and the whole app use `@pizza/domain`; the engine imports nothing from the others.

- `packages/domain/src/`: the recipe engine (moved from `src/domain/` in spec 008 T002). It imports nothing outside itself (`check-style.mjs` fails otherwise) and compiles without DOM types, so the apps can share it. A recipe is data (`recipe.ts` types; `recipes/poolish.ts`, the only one; `recipes/index.ts` with `DEFAULT_RECIPE`; `recipe-check.ts`, used by tests): every rule takes the recipe or reads `plan.recipe`, and none names a step id. `choices.ts` holds sizes and meal times, `time.ts` `Instant` and `localDateOf`. `packages/domain/tests/golden-plans.test.ts` pins every plan to its pre-007 output, plus amendments recorded by a spec (009): never regenerate its fixture to make a change pass; amend it only with `GOLDEN_AMEND=<spec>`, which refuses changes the spec did not predict. Pure, deterministic functions with unit tests (amounts, schedule and `buildPlan`, earliest ready time and the shortest, planned and longest preparation (`earliest.ts`), timer, running-late estimate, the step label (`progress.ts`), the Android alarms' timing and words (`alarm-timing.ts`, `alarm-copy.ts`, `work-timer.ts` for hands-on timers), the meal list and suggested start time (`meals.ts`, `start-alarm.ts`), calendar files (`ics.ts`: rest-end events and the start reminder), saved-state shape). No DOM, no `Date.now()`; the clock is passed in.
- `src/platform/`: thin adapters over browser APIs (clock, audio, vibration, notifications, calendar-file hand-off). There is no speech recognition: voice input was removed on 2026-11-16 because it did not work well, and the constitution (principle VIII) forbids adding it back without an amendment. Each degrades quietly when the API is missing.
- `src/state/`: the single store (`store.ts`, which also holds `wizard`: the Plan screen's slide and answers so far), actions (`actions/plan.ts`: the draft, `makePlan`, slides; `actions/wizard-history.ts`: the phone's back action moves one question back; `actions/timer.ts`; `actions/reminder.ts`: whether the too-early calendar reminder was added, as `reminderFor`, the plan's id), persistence to `localStorage` (`persistence.ts`), share-link read and write, and start-up restore (`hydrate.ts`).
- `src/ui/`: `app.ts` renders the current screen from state; `screens/` (plan is a three-question wizard: size, how many, when; then schedule and steps), `components/` (design system v2: `tile.ts` for every single choice including the 1 to 12 number tiles, `icons.ts` our own drawn icons (each coloured by its `data-icon` in `components.css`), `decor.ts` the only place emoji may live, `confirm.ts` the one modal question, `wizard-progress.ts`, timers, banner and so on) and `slots/` (`footer.ts`: New plan and Clear saved data on every screen; share-choice question for an incoming link, too-soon note, too-early warning line and note, schedule actions). There is no Settings page.

- `apps/mobile/`: `src/` (`app.tsx`, `screens/` for the wizard (its "when" question is the meal list of spec 011, from the engine's `meals.ts` and `start-alarm.ts`), schedule, permissions and steps, `components/`, `store/` saved with `expo-sqlite/kv-store`, `platform/alarm.ts` the wrapper over the native module, `theme/tokens.ts` generated by `npm run tokens`), `modules/dough-alarm/` (Kotlin: `setAlarmClock` alarms for rests, hands-on timers (`WorkTimer.kt`, spec 010) and the start alarm (`StartAlarm.kt`, spec 011), the alarm screen over the lock screen, notifications, the countdown, boot re-registration; its `res/values/tokens.xml` is also generated), `plugins/` (config plugins), `tests/` (Jest) and `e2e/` (Maestro). The app makes no network request and the apps must never use the reminder service (constitution IX).

Outside `src/`: `service/` is the optional reminder service (PHP 8.2, SQLite, Web Push; spec 002): `public/api/reminders.php` takes the page's set of timer ends, `send-due.php` runs from cron every minute. It is not part of `dist/`, `config.php` (VAPID private key) is git-ignored, and the app must work fully without it. The page talks to it only when `VITE_VAPID_PUBLIC_KEY` is set at build time (`.env.production`).

Also outside `src/`: `design/tokens.json` is the source of truth for colour, type, spacing and motion; `design/components.css` holds the component styles; `public/` holds the manifest, icons and `sw.js` (its precache list is filled in by a plugin in `vite.config.ts`); `scripts/` holds the token build, the style check and the budget check.

Rules that tests enforce: tap targets at least 48 px and 8 px apart, body text 16 px, step text 18 px, timer digits 48 px, AA contrast, no state shown by colour alone, reduced motion respected, and no network request after the first load (`tests/e2e/privacy.spec.ts`).

## Workflow: Spec Kit (spec-driven development)

Spec Kit v1.0.8 is installed with the `claude` integration (scripts in Python, `script: "py"`). Features are developed through slash-command skills in `.claude/skills/`, normally in this order:

1. `/speckit-constitution`: fill in `.specify/memory/constitution.md` (filled in, v3.0.0). Run it again only to amend a principle.
2. `/speckit-specify`: create a feature spec. Features are numbered sequentially (`feature_numbering: sequential`).
3. `/speckit-clarify`: resolve underspecified areas in the spec.
4. `/speckit-plan`: generate design artifacts (`plan.md`).
5. `/speckit-tasks`: generate a dependency-ordered `tasks.md`. `/speckit-taskstoissues` converts it to GitHub issues.
6. `/speckit-analyze` checks consistency across spec, plan and tasks. `/speckit-checklist` generates a feature checklist.
7. `/speckit-implement` executes `tasks.md`. `/speckit-converge` appends any unbuilt work to `tasks.md` as new tasks.

## Layout

- `.specify/templates/`: templates (spec, plan, tasks, checklist, constitution) that the skills fill in.
- `.specify/scripts/python/` (with `bash/` equivalents): helpers the skills call, such as `create_new_feature.py`, `setup_plan.py`, `setup_tasks.py` and `check_prerequisites.py`. Prefer invoking these through the skills rather than editing them.
- `.specify/workflows/speckit/workflow.yml`: workflow definition.
- `.specify/integrations/*.manifest.json`: track files installed by Spec Kit. Don't hand-edit them.
