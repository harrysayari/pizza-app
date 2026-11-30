# Feature Specification: Kitchen Simplification

**Feature Branch**: `006-kitchen-simplification`

**Created**: 2026-11-20

**Status**: Draft

**Input**: User description: "Some small changes: (1) remove 'Or type it' and the text box, and the code for it; (2) when clearing data, do not remove the notification permission; (3) have a New plan button at the bottom of the page instead of Settings, disabled when there is no saved plan; (4) remove the Settings page altogether; (5) remove dark mode; (6) use colours for the icons; (7) the one-liner for too early should have an icon and visible warning colours; (8) refine the Too early to start text: dough takes ~22 hours; (9) instead of 'Step 1 of 14', show x steps or x minutes until the rest, and make the rest dots in the progress bar larger and a different colour; (10) remove the Mute sound button and function, and Keep screen on, as it is not working (all pages); (11) Add to calendar on the schedule should only add events for the times after a rest is complete, so the user gets a notification, and the events should have notifications." Decided with the user on 2026-11-20: Share this plan and the Settings notifications switch are dropped; Clear saved data moves to the bottom of the pages; dark mode is removed after a constitution amendment.

> **Superseded in part by spec 009 (2026-11-30):** FR-013's figure is now the preparation of the plan on screen, rounded to the hour: a too-early plan uses the 24-hour fridge, so the note says "about 30 hours" (was "about 24 hours", the recipe's planned 23 hr 53 min). The note's wording is otherwise unchanged. See `specs/009-longest-fridge-rest/spec.md`.

## Clarifications

### Session 2026-11-20

- Q: With the Settings notifications switch dropped, do timer notifications stay? → A: Yes. The switch stays on the step-by-step screen with the reminder service (spec 002). Clear saved data leaves notifications on and the phone's subscription in place.
- Q: Which hour figure should the "Too early to start" note use? → A: "about 24 hours", the planned preparation (23 hr 53 min) rounded to the nearest hour.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Fewer controls: no Settings, no typing, no mute, no keep-on (Priority: P1)

The cook only taps. The first question has no "Or type it" box. There is no Settings page. At the bottom of every page sit two plain buttons, **New plan** and **Clear saved data**, each with its existing confirmation. The step-by-step screen loses the Mute sound and Keep screen on controls. There is one look, the light theme, whatever the phone's dark-mode setting.

**Why this priority**: removing things is the bulk of the request. It also shrinks what every later change has to work around.

**Independent Test**: open the app, answer the three questions by tapping, make a plan, open the steps. At no point is there a text box, a Settings button, a theme choice, a mute button or a keep-screen-on switch. The bottom of each page shows New plan and Clear saved data. With the phone in dark mode, the page is still light.

**Acceptance Scenarios**:

1. **Given** the first question, **When** it shows, **Then** there is no "Or type it" box, and the "when" question shows no sentence summary.
2. **Given** any screen, **When** the cook scrolls to the bottom, **Then** they see **New plan** and **Clear saved data**, and no **Settings** button.
3. **Given** no saved plan (a first visit, or straight after New plan), **When** the bottom of the page shows, **Then** **New plan** is disabled, and the reason is available to a screen reader ("No saved plan yet").
4. **Given** a saved plan, **When** the cook taps **New plan** and confirms "Start a new plan?", **Then** the plan, ticks, steps and timers are cleared and the first question shows. **Not now** changes nothing.
5. **Given** any saved data, **When** the cook taps **Clear saved data** and confirms, **Then** everything the page remembers is removed, **except** that timer notifications stay on if they were on (FR-006).
6. **Given** the step-by-step screen, **When** it shows, **Then** there is no Mute sound button and no Keep screen on switch. A finished timer always sounds and vibrates where the phone allows.
7. **Given** the phone set to dark mode, **When** any screen shows, **Then** it uses the light theme.
8. **Given** an old saved state that holds a theme, a muted flag or a keep-screen-on choice, **When** the app opens, **Then** it loads normally and those values are ignored and dropped on the next save.

---

### User Story 2 - Clearer warnings and progress (Priority: P2)

The too-early line on the "when" question looks like a warning: a warning icon and warning colours. The schedule's "Too early to start" note leads with the simple fact that the dough takes about 24 hours. Icons across the app have colour. On the step-by-step screen, instead of "Step 1 of 14", the cook sees how far the next rest is, and the rests stand out in the progress dots.

**Why this priority**: these make the app easier to read at arm's length. None of them blocks the flow.

**Independent Test**: at Sun 15 Nov 2026 10:00, choose Sat and Dinner. The line has a warning icon on a warning-coloured background. Make the plan: the note starts "This dough takes about 24 hours." Start the steps: the label reads "1 step until the rest", and rest dots are bigger and in the rest colour.

**Acceptance Scenarios**:

1. **Given** the too-early line on the "when" question, **When** it shows, **Then** it has a warning icon (hidden from screen readers, with the word "Warning" available to them) and uses the warning colours from the design tokens, with AA contrast. Its text is unchanged.
2. **Given** the schedule note "Too early to start", **When** it shows, **Then** its text is: "This dough takes about 24 hours, so starting now would leave it resting too long. Come back on <weekday> at <time> to start. Do you want a calendar reminder?"
3. **Given** any icon in the app (tiles, buttons, banners), **When** it shows, **Then** it is drawn in a token colour chosen for that icon rather than plain ink, and no icon is the only carrier of its meaning.
4. **Given** the step-by-step screen on an active step with N active steps left before the next rest (counting this one), **When** it shows, **Then** the label reads "N steps until the rest" ("1 step until the rest" when N is 1).
5. **Given** a rest (wait) step on screen, **When** it shows, **Then** the label reads "Resting" before its timer starts, "Resting: <time left> left" while it runs or is paused, and "Rest over" when it finishes. The fridge rest, which has no timer, reads "Resting until <weekday> <time>".
6. **Given** the progress dots, **When** they show, **Then** each rest step's dot is larger and uses the rest colour. Done, current and later states stay distinguishable by shape as well as colour (constitution II).

---

### User Story 3 - Calendar reminders only when a rest is over (Priority: P3)

"Add to calendar" on the schedule adds one event for each moment a rest ends, which is when the cook has to come back and do something. Each event has an alert at that moment. Active steps get no event, because the cook is already in the kitchen for them.

**Why this priority**: it makes the calendar useful instead of noisy. It changes an existing export rather than adding a screen.

**Independent Test**: plan Sat dinner from Sun 10:00 and tap Add to calendar. The file has 7 events, one at the end of each rest. Each has one alert at its start, written relative to the event start.

**Acceptance Scenarios**:

1. **Given** a plan, **When** the cook taps **Add to calendar**, **Then** the file holds one event per rest step, 7 today, starting at that rest's end time.
2. **Given** an event for a rest that is followed by an active step, **When** it is read, **Then** its title is "Pizza dough: <next step title>" and its description says the rest is over and what to do next. The event for the final proof's end is titled "Pizza dough: time to bake".
3. **Given** any event in the file, **When** it is read, **Then** it has exactly one alert, `ACTION:DISPLAY`, triggered at the event start and written relative to it (no fixed clock-time triggers).
4. **Given** the same plan exported twice, **When** a calendar imports both files, **Then** the events update rather than duplicate (stable identifiers per plan and rest).
5. **Given** the "too early" start reminder from spec 005, **When** it is added, **Then** it is unchanged: one event with alerts 30 min before and at the start.

---

### Edge Cases

- **A shared link arrives** (`?s=…&n=…`): links still open and fill the choices, and the "Open the shared plan or keep your current one?" question still appears. Only the way to *make* a link (Share this plan) is gone.
- **New plan while on the steps screen with a timer running**: the confirmation says timers are cleared, and confirming stops the timer.
- **Clear saved data with nothing saved**: the button stays enabled and the confirmation still says what it does. Afterwards, New plan is disabled.
- **A rest that ends while the cook is mid-way through the step-by-step screen**: the calendar alert still fires. The in-page timer alert is unchanged.
- **The fridge rest** (16–24 hr): its end event is at the plan's fridge end (bake minus the steps after it).
- **Old saved preferences** (theme, muted, keepScreenOn): they are ignored on load, and nothing breaks.
- **Phone dark mode with a high-contrast setting**: the page stays light. Forced-colours (Windows high contrast) still works through the system colours.

## Requirements *(mandatory)*

### Functional Requirements

**Removals**

- **FR-001**: The app MUST NOT offer typed entry. The "Or type it" box, the sentence summary and the sentence understanding behind them MUST be removed with their tests. Choices are made only by tapping.
- **FR-002**: The Settings page and every way to reach it MUST be removed.
- **FR-003**: "Share this plan" MUST be removed. Opening an incoming shared link MUST keep working as in spec 001.
- **FR-004**: The Mute sound control and the muted state MUST be removed from every screen and from saved data. A finished timer always plays its sound and vibration where the phone allows.
- **FR-005**: The Keep screen on control and the screen wake behaviour MUST be removed from every screen and from saved data.
- **FR-006**: Timer notifications (spec 002) MUST stay, switched on and off only from the step-by-step screen. Clear saved data MUST keep the notifications choice and the phone's subscription with the reminder service, and MUST NOT revoke the phone's notification permission. Everything else is cleared.
- **FR-007**: The dark theme MUST be removed after the constitution is amended (principle I, to v2.0.0: light theme only). The page MUST look the same whatever the phone's dark-mode setting, and the dark design tokens MUST be removed.

**Bottom-of-page actions**

- **FR-008**: Every screen MUST end with **New plan** and **Clear saved data**, in that order, both full width and following the tap-size and spacing rules.
- **FR-009**: **New plan** MUST be disabled when there is no saved plan, with an accessible description "No saved plan yet". When enabled, it MUST ask "Start a new plan?" before clearing, using the wording in contracts/ui-copy.md and its "Not now" choice.
- **FR-010**: **Clear saved data** MUST ask before clearing, with the wording "Everything this page remembers on this device is removed." When timer notifications are on, it adds "Timer notifications stay on."

**Warnings and look**

- **FR-011**: Icons MUST be drawn in token colours chosen per icon, with no literal colours. Meaning MUST NOT rely on icon colour alone.
- **FR-012**: The too-early line on the "when" question MUST show a warning icon and the warning colours from the design tokens, at AA contrast. A screen reader MUST hear "Warning:" before the text.
- **FR-013**: The schedule's "Too early to start" note body MUST read: "This dough takes about 24 hours, so starting now would leave it resting too long. Come back on <weekday> at <time> to start. Do you want a calendar reminder?" The "about 24 hours" figure is the planned preparation (23 hr 53 min) rounded to the nearest hour, computed from the recipe, not typed in.

**Step-by-step progress**

- **FR-014**: The step-by-step screen MUST replace "Step N of 14" with: on an active step, "N steps until the rest" (singular at 1), where N counts this step and the active steps after it up to the next rest; on a rest step with a timer, "Resting" before it starts, "Resting: <time left> left" while it runs or is paused, and "Rest over" when it has finished; on the long fridge rest (no timer), "Resting until <weekday> <time>".
- **FR-015**: In the progress dots, rest steps MUST be drawn larger than active steps and in a rest colour from the tokens. The done, current and later states MUST stay distinguishable without colour.

**Calendar**

- **FR-016**: "Add to calendar" MUST export one event per rest step, starting at that rest's end, and no events for active steps.
- **FR-017**: Each event MUST be titled "Pizza dough: <next step title>", or "Pizza dough: time to bake" after the final proof. It MUST have a description saying the rest is over and naming what to do next, with that step's amounts when it has any.
- **FR-018**: Each event MUST have exactly one `ACTION:DISPLAY` alert at its start, written relative to the start. Identifiers MUST be stable per plan and rest step, and distinct from the spec 005 start reminder.
- **FR-019**: The spec 005 start reminder MUST NOT change.

**Unchanged**

- **FR-020**: Everything in features 001 to 005 not named above MUST keep working: offline use, no network after the first load, tap sizes, AA contrast, the too-soon and too-early behaviour, and the "Start anyway?" question.

### Key Entities

- **Rest-end event**: one calendar event per rest step. It has a start (the rest's end), a title naming the next step, a description, one alert at the start, and a stable identifier from the plan and the rest step.
- **Progress label**: derived from the current step and the plan. It is "N steps until the rest" or "Resting …". It is not stored.
- **Saved preferences**: reduced. Theme, muted and keepScreenOn are no longer stored, and older saves that have them still load.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: A full plan, from the first question to the first step, needs no typing and passes through no Settings page, and every control on the way meets the tap and contrast rules.
- **SC-002**: With the phone in dark mode, every screen renders in the light theme, and automated contrast checks pass in that one theme.
- **SC-003**: The calendar file for a plan holds exactly as many events as the plan has rests (7 today), each with exactly one alert at its start.
- **SC-004**: On every step of a plan, the step-by-step label matches the rule in FR-014. Checked for all 14 steps of the standard plan.
- **SC-005**: Clear saved data followed by reopening the app leaves timer notifications in the same state as before.
- **SC-006**: The production JavaScript does not grow: removing typed entry, Settings, mute and wake lock leaves it at or below today's 29.5 KB gzipped.

## Assumptions

- Incoming shared links keep working. Only creating them is removed (FR-003).
- The bottom-of-page buttons appear on every screen, including the wizard and the steps screen. On the wizard with no saved plan, New plan is disabled.
- Removing the theme also removes the "data-theme" switch on the page. Tests that ran in both themes run in light only.
- The rest colour and the warning colours come from existing tokens where they fit (`semolina-*` for warning, `basil-*` or a new token for rests). New tokens go into `design/tokens.json` and are generated, never hand-written.
- The timer's alert sound stays. Only the ability to mute it goes.
- Constitution v2.0.0 changes principle I (light theme only) and the related rule in principle II ("AA contrast in both themes" becomes "AA contrast"). Nothing else changes.
