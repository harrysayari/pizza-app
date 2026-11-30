# Feature Specification: Too Early to Start, with a Calendar Reminder

**Feature Branch**: `005-too-early-reminder`

**Created**: 2026-11-20

**Status**: Draft

> **Superseded in part by spec 006 (2026-11-20, constitution 2.0.0):** FR-003 (the note now reads "This dough takes about 24 hours, so starting now would leave it resting too long. Come back on <weekday> at <time> to start. Do you want a calendar reminder?"), FR-003a (the line is now a warning with an icon), FR-012 (AA contrast in the one light theme). See `specs/006-kitchen-simplification/spec.md`.
>
> **Superseded in part by spec 009 (2026-11-30):** a too-early plan now uses the 24-hour fridge, so it starts 29 hr 53 min before the bake: the independent test's "Come back on Friday at 7:37 pm" is now 1:37 pm. The too-early threshold (30 hr 23 min) is unchanged. See `specs/009-longest-fridge-rest/spec.md`.

**Input**: User description: "When a user sets a day and time that is further away than the preparation takes, including the rests, the app should tell them it's too early, you need to come back at ..., do you want me to add a calendar notification? If the user says yes, the app adds a calendar notification. First calculate the min and max preparation time for the dough including the rests and the fridge rest."

## Clarifications

### Session 2026-11-20

- Q: When the bake is too far away, which time should the app tell the cook to come back at? → A: The planned start, 23 hr 53 min before the bake (the plan's first step), the same time the timeline shows.
- Q: Where should the too-early message appear? → A: Both: a short line on the "when" question once a too-early day and time are chosen, and the full note with the reminder button on the schedule.
- Q: While it is too early, what happens when the cook taps "Start step-by-step"? → A: Ask first: "It is too early to start. Start anyway?" with "Start anyway" and "Not yet".
- Q: Should the reminder also alert before the start? → A: Yes, 30 min before as well as at the start (2026-11-20, after research: Apple Calendar keeps alerts from the file; Google Calendar often drops them on import and applies its own default, which is 30 min).
- Q: After the reminder is added, should the app remember it across visits? → A: Yes. It is saved with the plan, later visits show "Reminder added", and it resets when the plan changes.

## Preparation Time

All figures come from the recipe (spec 001). The steps with a fixed length add up to **263 min**: mixing, the 15 min open rest, the 1 hr sealed rest, the 1 hr warm-up, making the final dough, the 15 min rest, shaping and the 1 hr bulk rest, and cutting. Two rests have a range:

| Rest | Shortest | Longest | Planned |
|---|---|---|---|
| Poolish in the fridge | 16 hr (960 min) | 24 hr (1440 min) | 18 hr (1080 min) |
| Final proof before baking | 1 hr (60 min) | 2 hr (120 min) | 1 hr 30 min (90 min) |

| Total | Minutes | Shown as |
|---|---|---|
| **Shortest preparation** (263 + 960 + 60) | 1283 | 21 hr 23 min |
| **Longest preparation** (263 + 1440 + 120) | 1823 | 30 hr 23 min |
| Planned preparation (263 + 1080 + 90): the schedule the app gives | 1433 | 23 hr 53 min |
| Too-soon threshold (263 + 960 + 90), unchanged from spec 001 | 1313 | 21 hr 53 min |

The shortest and longest figures describe what the recipe allows. The too-soon threshold stays as it is because the plan always gives the final proof 90 min.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Told it is too early, and when to come back (Priority: P1)

A cook plans on Sunday morning for a Saturday dinner. The bake is six days away, much longer than the dough can take even with the longest rests. Today the schedule shows a first step on Friday evening, but nothing says so outright, and a cook who starts now would over-rest the dough. With this feature, the "when" question flags it as soon as the cook picks that day and time, and the schedule says plainly that it is too early to start, gives the range the dough takes, and names the weekday and time to come back.

**Why this priority**: This is the core of the request. On its own it stops the cook from starting days too early and ruining the dough.

**Independent Test**: With the clock set to Sunday 15 Nov 2026 at 10:00, plan Saturday dinner (19:30). The schedule shows "Too early to start", the range "21 hr 23 min to 30 hr 23 min" and "Come back on Friday at 7:37 pm".

**Acceptance Scenarios**:

1. **Given** the bake time is more than 30 hr 23 min away, **When** the schedule is shown, **Then** a note directly under the "Ready to bake …" line says "Too early to start", that the dough takes 21 hr 23 min to 30 hr 23 min so starting now would over-rest it, and "Come back on <weekday> at <time>", where that time is the plan's first step.
2. **Given** the bake time is exactly 30 hr 23 min away, **When** the schedule is shown, **Then** no too-early note appears.
3. **Given** the bake time is less than 30 hr 23 min away, **When** the schedule is shown, **Then** no too-early note appears, and the rest of the schedule is unchanged.
4. **Given** the cook is on the "when" question, **When** they choose a day and time more than 30 hr 23 min away, **Then** a short line under the choices reads "Too early to start now: come back on <weekday> at <time>.", and "Make my plan" still works.
5. **Given** that line is showing, **When** the cook changes to a day and time 30 hr 23 min away or less, **Then** the line disappears.
6. **Given** the too-early note is showing, **When** the cook looks at the rest of the schedule, **Then** the amounts, the timeline and "Add to calendar" are all still there and work as before.
7. **Given** the too-early note is showing, **When** the cook taps "Start step-by-step", **Then** the app asks "It is too early to start. Start anyway?" with "Start anyway" and "Not yet". "Start anyway" opens the steps as before. "Not yet" closes the question and leaves the cook on the schedule with nothing changed.
8. **Given** the bake is 30 hr 23 min away or less, **When** the cook taps "Start step-by-step", **Then** the steps open straight away with no question.

---

### User Story 2 - Yes, add a calendar reminder (Priority: P2)

The note ends with a question: "Do you want a calendar reminder?" and a "Yes, add a reminder" button. A tap hands a calendar file with one event to the phone, in the same way as the existing "Add to calendar". The event starts at the come-back time and has two alerts: 30 min before it and at that moment. The note then confirms that the reminder was added and repeats when to come back.

**Why this priority**: The reminder is what makes "come back later" work on a phone. It depends on Story 1 for its trigger.

**Independent Test**: In the Story 1 setup, tap "Yes, add a reminder". The phone receives a calendar file named for the start date with one event, alerting at Friday 7:07 pm and 7:37 pm, and "Reminder added to your calendar" appears.

**Acceptance Scenarios**:

1. **Given** the too-early note is showing, **When** the cook taps "Yes, add a reminder", **Then** one calendar event titled "Pizza dough: time to start" is handed to the device. It starts at the plan's first step, lasts 15 min, names the first step, and alerts 30 min before its start and at its start.
2. **Given** the file was handed over, **When** the note redraws, **Then** it reads "Reminder added to your calendar. Come back on <weekday> at <time> to start your dough." and the button is gone.
3. **Given** the device does not take the file, **When** the cook taps the button, **Then** the note says "Your device did not open the calendar file." and still says when to come back, with a "Try again" button. The plan does not change.
4. **Given** the same plan's reminder file reaches the calendar twice (for example after "Try again" when the first hand-over did go through), **When** the calendar imports both files, **Then** the second import updates the first event rather than adding a duplicate (where the calendar app supports this).
5. **Given** the cook ignores the question, **When** they keep using the app, **Then** nothing is added and nothing else changes.

---

### User Story 3 - The note goes away when the time comes (Priority: P3)

The cook comes back later, or keeps the app open. Once the bake is within the longest preparation time, the too-early note no longer shows. If the cook changes their choices and makes a new plan, the note and its reminder state follow the new plan.

**Why this priority**: This keeps the message true over time. It matters less than the message itself.

**Independent Test**: Make the plan from Story 1, move the clock to Friday 13:07 (30 hr 23 min before the bake) and reopen the app. The note is gone.

**Acceptance Scenarios**:

1. **Given** a saved plan that was too early, **When** the app is opened again at a moment when the bake is 30 hr 23 min or less away, **Then** the note does not show.
2. **Given** the reminder was added, **When** the cook closes the app and opens it again while it is still too early, **Then** the note reads "Reminder added to your calendar" with no question and no button.
3. **Given** the reminder was added for one plan, **When** the cook changes their choices and makes a different plan that is also too early, **Then** the note asks the question again for the new plan.

---

### Edge Cases

- **Exactly at the boundary**: a bake exactly 1823 min away is not too early. A bake 1824 min away is too early.
- **Between the longest preparation time and the planned start** (between 30 hr 23 min and 23 hr 53 min before the bake): the note is gone, and the timeline still shows the first step at the planned time. The cook can start then or slightly earlier within the recipe's ranges.
- **Too soon and too early**: these cannot both apply, because too soon means less than 21 hr 53 min away. At most one of the two notes shows.
- **Daylight-saving change between now and the bake**: durations are real elapsed time, so the come-back time is still exactly 23 hr 53 min before the bake by the clock on the wall at that moment.
- **A plan opened from a share link or restored on launch**: the same rule applies against the current time.
- **Offline**: the note and the reminder work with no network, because the reminder is a file built on the phone.
- **The cook taps "Start step-by-step" while it is too early**: the app asks first (FR-008a). The cook can still start, so there is no dead end (constitution VIII).
- **A step already started** (resumed from a saved session) while too early: the question does not appear again. It only guards the first start.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: The app MUST compute the shortest (1283 min) and longest (1823 min) preparation time from the recipe's step lengths and ranges, using a pure, unit-tested calculation (constitution III), so a recipe change updates both figures.
- **FR-002**: A plan MUST count as too early when its bake time is more than the longest preparation time after the current time, and MUST NOT count as too early at or below it.
- **FR-003**: When a plan is too early, the schedule MUST show a note directly under the "Ready to bake …" line with the title "Too early to start" and the body "This dough takes <shortest> to <longest>, so starting now would over-rest it. Come back on <weekday> at <time>. Do you want a calendar reminder?". The weekday is spelled in full and the time uses the app's clock format.
- **FR-003a**: On the "when" question, once both a day and a time are chosen and they are too early (FR-002), the app MUST show a short line under the choices: "Too early to start now: come back on <weekday> at <time>.". The line MUST NOT have a button, MUST NOT block "Make my plan", and MUST update when the choice changes. The come-back time is the one the plan would give (FR-004). The calendar reminder is offered only on the schedule (FR-005).
- **FR-004**: The come-back time MUST be the start of the plan's first step: the bake time minus the planned preparation (23 hr 53 min). It MUST NOT be the earliest moment the recipe allows (30 hr 23 min before), so the note, the reminder and the timeline always show the same time.
- **FR-005**: The note MUST offer one button, "Yes, add a reminder". Tapping it MUST hand the device one calendar event through the same path as "Add to calendar" (download, then the share sheet). The event starts at the come-back time, lasts 15 min, is titled "Pizza dough: time to start", names the first step in its description, and has two alerts written relative to its start: 30 min before ("Pizza dough: start in 30 minutes.") and at the start ("Time to start your pizza dough.").
- **FR-006**: The reminder's identifier MUST be stable for a given plan, and different from the identifiers of the full-plan calendar events.
- **FR-007**: After a successful hand-over, the note MUST change to a success note, "Reminder added to your calendar", that repeats when to come back and has no button.
- **FR-008**: If the hand-over fails, the note MUST say "Your device did not open the calendar file.", MUST still say when to come back, and MUST offer "Try again". The plan MUST NOT change.
- **FR-008a**: While a plan is too early (FR-002) and no step has been started, tapping "Start step-by-step" MUST first ask "It is too early to start. Start anyway?" with two choices, "Start anyway" and "Not yet". "Start anyway" MUST start the steps exactly as spec 001 does. "Not yet" (and closing the question by any other means, such as the phone's back action or Escape) MUST change nothing. Keyboard focus MUST move into the question when it opens and back to the button when it closes. Outside the too-early window, the button MUST start the steps without asking.
- **FR-009**: Whether the reminder was added MUST be saved on the phone with the plan, so it survives closing and reopening the app, and MUST reset when a new plan is made. A failed hand-over MUST NOT be saved: on the next visit the cook is asked again. Saved state from before this feature (with no reminder value) MUST load as "not added". A share link MUST NOT carry the reminder state.
- **FR-010**: The note MUST NOT show when the plan is not too early, and MUST stop showing on the next redraw after the bake comes within the longest preparation time.
- **FR-011**: The feature MUST NOT make any network request and MUST NOT use the optional reminder service (constitution VII and IX).
- **FR-012**: The note MUST follow the existing banner design: an icon plus words (never colour alone), at least 48 px tap targets, AA contrast in both themes, and a polite status announcement for screen readers.
- **FR-013**: The existing too-soon banner, the earliest-ready calculation and the full-plan "Add to calendar" MUST behave exactly as before. "Start step-by-step" MUST behave as before except for the question in FR-008a.

### Key Entities

- **Preparation range**: the shortest and longest time from the first step to the bake, derived from the recipe. It is not stored.
- **Start reminder**: a one-event calendar file for a plan. It has a start time (the plan's first step), a title, a description naming the first step, alerts 30 min before and at the start, and an identifier derived from the plan.
- **Reminder state**: whether the cook added the reminder for the current plan (saved with the plan and cleared when a new plan is made), plus whether the last attempt failed (this session only).

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: For every bake time more than 30 hr 23 min away, the schedule says it is too early and names the correct come-back weekday and time. For every bake time 30 hr 23 min away or less, it says nothing about this. Both are checked at the boundary to the minute.
- **SC-002**: A cook can go from seeing the note to having the reminder in their calendar in one tap plus the phone's own confirmation.
- **SC-003**: The reminder's last alert is at exactly the time the note told the cook to come back (0 min difference), and its first alert is 30 min earlier.
- **SC-004**: With the network switched off after the first load, the note and the reminder both work, and no request leaves the phone.
- **SC-005**: All existing automated checks for too-soon, calendar export, accessibility and privacy still pass.

## Assumptions

- Far-away days stay a valid choice in the wizard (spec 003). The too-early line there only informs and never blocks.
- "Calendar notification" means a calendar event with an alert, handed over as a file like the existing calendar export. The app does not write to a calendar directly, and does not send a push notification.
- The shortest and longest figures use the recipe's ranged rests only (fridge and final proof). Steps whose instructions give a small range, such as "mix 10 to 15 minutes", use their planned length.
