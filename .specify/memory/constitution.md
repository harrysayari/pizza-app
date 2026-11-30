<!--
Sync Impact Report (remove before committing)
- Version change: 2.0.0 → 3.0.0 (MAJOR: principle VI redefined; it no longer forbids installation)
- Modified principles:
  - I. Design Tokens Are the Source of Truth: tokens.json also generates the app theme
  - II. Kitchen-Ready Usability: applies to the apps; respects the system text size
  - III. Correct Dough Math: one shared domain package, never reimplemented per platform
  - IV. Test the Behavior That Matters: alarm scheduling testable without real waiting
  - VI. Zero-Friction Access → Zero-Friction Access on Every Platform (web stays, apps optional,
    no accounts, permissions asked in context and optional)
  - VII. Offline After First Load → Offline First (apps fully offline from install)
  - IX. No Backend by Default: apps schedule alarms on the device; the reminder service exception
    is web-only; one narrow exception for over-the-air code updates
- Added principles: X. Steps Start Their Own Timers; XI. Recipes Are Data
- Added constraints: app stack (React Native + Expo), platform order and targets, app alarm delivery
- Removed sections: none
- Follow-up TODOs:
  - CLAUDE.md still says "constitution v2.0.0" and describes a web-only product; update it when the
    app work starts (not changed here)
  - Spec 001 and spec 003 describe the web flow; check them against X when the app spec is written
  - Android minimum version: to be decided in the app plan
-->
# Pizza Dough Planner Constitution

## Core Principles

### I. Design Tokens Are the Source of Truth
All colour, spacing, type, motion and tap-target values MUST come from `design/tokens.json`.
The web app's `design/tokens.css` and the mobile apps' theme are generated from it and MUST
NOT be edited by hand. Styles on every platform MUST reference tokens and MUST NOT use literal
colour values. The product has one light theme, and every screen MUST render in it whatever
the device's dark-mode setting.
Rationale: one source keeps the web app and both mobile apps consistent, and a single theme
keeps every screen tested in the colours the cook actually sees.

### II. Kitchen-Ready Usability
The product is used with floury hands, in dim light, at arm's length. On every platform, every
tappable control MUST meet the `tap-min` size and `tap-gap` spacing tokens. Body text MUST be
at least 16px (16pt or 16sp in the apps), step instruction text at least 18, and countdown
digits at least 48, and the apps MUST respect the system text-size setting without clipping.
Text MUST meet WCAG AA contrast. Every control MUST have an accessible name that a screen
reader (TalkBack, VoiceOver) announces, and focus MUST always be visible. Meaning MUST NOT be
conveyed by colour alone. Animation MUST honour the reduced-motion setting. The primary flow
MUST work one-handed on a phone-width screen (about 430px).
Rationale: usability under real cooking conditions is the product's reason to exist.

### III. Correct Dough Math (NON-NEGOTIABLE)
Ingredient quantities, hydration, yeast amounts and fermentation timings MUST be computed by
pure, deterministic functions that are separate from the UI. These functions MUST live in one
shared domain package that the web app, the Android app and the iOS app all use; they MUST NOT
be reimplemented per platform. Each function MUST have unit tests that include edge cases (very
small and very large batches) before any screen uses it. Results MUST NOT be silently rounded
to values that change the recipe's ratios; displayed rounding MUST be explicit.
Rationale: a wrong number ruins food, users cannot easily detect it, and two copies of the
maths would drift apart.

### IV. Test the Behavior That Matters
Features MUST have tests for their acceptance scenarios from the spec. Tests for a behavior
MUST be written and observed failing before the implementation that satisfies them. Timers,
scheduling and alarm planning (which alarms to set, when, and with what words) MUST be
testable without real waiting (injectable clock). Native alarm and notification modules MUST
be thin enough that the decisions they act on are tested in the shared code.
Rationale: planning and timing logic is easy to get subtly wrong and costly to debug by hand.

### V. Simplicity First
Start with the simplest design that satisfies the spec. New dependencies, abstractions,
native modules and services MUST be justified in the plan's complexity section. Features
outside the current spec MUST NOT be built speculatively.
Rationale: a small codebase is easier to keep correct, accessible and fast.

### VI. Zero-Friction Access on Every Platform
The web app MUST stay live as a page that opens from a link, with no installation. The
Android and iOS apps are an optional way to get reliable alarms, installed from the platform's
store. No platform MUST require an account or a sign-in to plan dough or follow the steps.
The apps MUST ask for a permission (notifications, exact alarms, alarms) only when the cook
reaches the feature that needs it, with a plain sentence about why, and MUST keep working
when a permission is declined, saying in plain words what the cook loses.
Rationale: some people use this a few times a year and will not install anything; those who
bake often get dependable alarms without an account.

### VII. Offline First
The apps MUST work fully with no network connection from installation onwards. The web app
MUST work with no network connection once the page has loaded. Creating a plan, viewing the
schedule, following the steps and every timer and alarm MUST work offline on all platforms.
Features that need a network MUST be optional and MUST fail without blocking the core flow.
Rationale: kitchens often have poor signal.

### VIII. Simple Inputs, Forgiving Behaviour
Inputs MUST be tap choices (size, number of pizzas, bake day, bake time). The product MUST NOT
use a date picker. A request that leaves too little time MUST show the earliest possible ready
time with a one-tap way to use it, and MUST NOT end in an error dead end. Choices MUST be
made by tapping: typed entry (a text box that reads a sentence) was removed on 2026-11-20 and
is not offered.
Voice input (a microphone button or speech recognition) MUST NOT be offered on any platform:
it was built and removed on 2026-11-16 because it did not work well in the kitchen, and it
MUST NOT be added back without amending this principle first.
Rationale: taps are fast with wet hands, and a wrong guess should cost one tap, not a restart.

### IX. No Backend by Default
The product MUST NOT include analytics, crash reporting that sends data, accounts or
third-party runtime services, and MUST NOT add any server component, except the exceptions
below. Any other server or service requires the constitution to be amended first. The apps
MUST schedule every alarm and notification on the device itself and MUST NOT need a server.

Exception, web timer reminders: the web app MAY use a small reminder service for the optional
"notify me when a timer ends" feature, and the browser's and phone's own notification channel
MAY carry the message. The service MUST hold only an address for the phone's notification
channel, the timer's end time and the step name. It MUST NOT receive a plan, a name, an email
address, a location or any identifier used for analytics. It MUST delete a registration once
its reminder (and its single repeat) is sent or cancelled, and in any case within 24 hours
after its end time. It MUST keep no logs that link an address to a step or time, and MUST send
only the fixed timer-end message, once and then at most once more as a single repeat 5 minutes
later, to a phone that opted in. The web app MUST work fully when the service is off, down or
unreachable, and the user MUST be told in plain words, before agreeing, exactly what is sent.
The apps MUST NOT use this service.

Exception, app updates: besides store updates, the apps MAY check an over-the-air update
service for new app code. The check MUST send only what the service needs to pick an update
(platform, app and runtime version) and never plan data or any identifier used for analytics,
and the app MUST work fully when the check fails.
Rationale: no backend means no accounts, no data to protect and nothing to keep running. The
exceptions are the smallest ones that let a locked web page remind the cook and let app fixes
arrive quickly, and neither holds plan data.

### X. Steps Start Their Own Timers
In the apps, marking a step done MUST start the next waiting step's timer and schedule its
alarm with no further tap. The screen MUST then say in plain words what to do now and when the
alarm rings (for example: "Cover it and leave it at room temperature. I'll ring you in 15
minutes."). Every alarm and notification MUST say which step has finished and what to do next,
and opening it MUST go straight to that step. When a step is marked done later than planned,
the remaining alarms MUST move to match, and the cook MUST be told only if the ready time
moves. An accidental Done MUST be undoable with one tap, which also cancels the alarm it set.
The web app SHOULD follow the same flow as far as the browser allows.
Rationale: the cook should never have to set a timer or remember what comes next; finishing
a step is the only action they take.

### XI. Recipes Are Data
A recipe (its ingredients, ratios, steps, step lengths and ranges, and sizes) MUST be data
that the shared domain functions take as input, not constants the scheduling code depends on
directly. Adding a recipe MUST NOT require changing the scheduling code, and each recipe's
data MUST be tested as principle III requires. Only the poolish recipe ships now; other doughs,
pizza styles and toppings MUST NOT be built until a spec adds them (principle V).
Rationale: more doughs, pizzas and toppings are planned, and recipe-as-data lets them arrive
as content rather than rewrites.

## Additional Constraints

- Web stack: TypeScript (strict) built with Vite into static files, with plain DOM and no UI
  framework. Unit tests use Vitest with jsdom. End-to-end and accessibility checks use
  Playwright (Chromium and WebKit) with axe-core. The two typefaces are self-hosted through
  `@fontsource` packages, and offline use comes from a hand-written service worker. The web
  app MUST have no runtime dependencies; every package is a build or test dependency.
  Rationale: `specs/001-pizza-dough-planner/plan.md` and `research.md`.
- App stack: React Native with Expo, in TypeScript (strict), using the shared domain package
  from principle III. Native code (Kotlin on Android, Swift on iOS) is allowed only for alarms,
  notifications and lock-screen countdowns (Android `setAlarmClock` exact alarms, full-screen
  alarm notifications and chronometer or Live Update notifications; iOS AlarmKit and Live
  Activities), and each native module is a dependency that principle V governs.
- Platform order and targets: Android first, then iOS. iOS supports 26 and newer (AlarmKit).
  Support for older iOS MAY be added later by a spec, using time-sensitive notifications as a
  fallback, and MUST then tell the cook that the silent switch can mute them. The Android
  minimum version is set in the app plan.
- Alarm delivery: in the apps, alarms MUST be scheduled with the operating system so they
  fire when the app is closed and the phone is locked. When the cook declines the alarm
  permission, the app MUST fall back to scheduled notifications and say so plainly. In the web
  app, timer alerts (sound, vibration and the finished state) are guaranteed only while the
  page is open, the product MUST NOT promise that any alert arrives on a locked or closed
  page, and the calendar export MUST add alarms for the end of each waiting step as a backup.
- User data (recipes, plans) MUST stay local to the device unless a spec explicitly adds sync
  and defines its privacy behavior. The only data allowed to leave the device is the web
  reminder registration and the app update check described in principle IX.

## Development Workflow

- Work follows Spec Kit order: constitution, specify, clarify, plan, tasks, implement.
  Implementation MUST NOT begin without a spec, plan and tasks for the feature.
- Every plan MUST include a Constitution Check against the principles above, with any
  violation justified in writing.
- Every change MUST be reviewed against this constitution before merge. Reviewers MUST
  check token usage, tap-target and contrast compliance, and test coverage of dough math.
- Build, lint and test commands for the web app and each mobile app MUST be recorded in
  `CLAUDE.md`.

## Governance

This constitution supersedes other project practices. Amendments MUST be made through
`/speckit-constitution`, with a stated rationale, a version bump and an updated Last Amended
date. Versioning follows semantic versioning: MAJOR for removing or redefining a principle in
a backward incompatible way, MINOR for adding a principle or section or materially expanding
guidance, PATCH for clarifications and wording fixes. When an amendment changes obligations,
open specs, plans and tasks MUST be checked for conflicts and updated. Compliance is reviewed
at each plan (Constitution Check) and each pull request. Runtime guidance for agents lives in
`CLAUDE.md`.

**Version**: 3.0.0 | **Ratified**: 2026-11-15 | **Last Amended**: 2026-11-30
