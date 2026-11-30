# Feature Specification: Longest Fridge Rest the Bake Time Allows

**Feature Branch**: `009-longest-fridge-rest`

**Created**: 2026-11-30

**Status**: Draft

**Input**: User description: "Longest fridge rest the bake time allows. Today the plan aims for an
18-hour fridge rest and only shortens it toward 16 hours when time is short; with more time, the
fridge stays at 18 hours and the first step moves later, so the cook waits before starting. The
owner wants the plan to use the longest fridge rest the time allows, up to 24 hours, and shorten
it only when there is less time, counting the steps after the fridge in full."

This changes how the shared recipe engine sets the fridge length, so both the web app and the
Android app (spec 008) plan the same way. It came out of the spec 008 alarm-copy review
(`specs/008-android-app/contracts/alarm-copy.md`, review decision 2).

## Clarifications

### Session 2026-11-30

- Q: Should a plan more than 30 hr 23 min away (too early to start) also use the 24-hour fridge,
  so the cook is told to come back about 30 hours before baking instead of about 24? → A: Yes.
  Too-early plans use the 24-hour fridge, so the come-back time is 29 hr 53 min before the bake
  and the note says "about 30 hours".

## Background: the numbers today (poolish)

| Part | Length |
|---|---|
| Steps before the fridge (mix, uncovered rest, sealed rest) | 1 hr 18 min |
| Fridge rest | 16 to 24 hours (planned 18 hours) |
| Steps after the fridge (1 hour warming, mixing, two rests, final proof at its planned 1 hr 30 min) | 4 hr 35 min |
| Fixed steps in all (everything but the fridge) | 5 hr 53 min |
| Shortest preparation (spec 005; final proof at 1 hour) | 21 hr 23 min |
| Planned preparation (fridge 18 hours) | 23 hr 53 min |
| Plan with the fridge at 24 hours | 29 hr 53 min |
| Longest preparation, the too-early threshold (spec 005; final proof at 2 hours) | 30 hr 23 min |

Today the fridge is 18 hours unless less time is left, in which case it shortens to fit (never
below 16 hours). When more than 23 hr 53 min is left, the fridge stays at 18 hours and the first
step moves later, so the cook waits up to 6 hr 30 min before they can start.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Start now when there is a day or more to go (Priority: P1)

A cook plans a bake 26 hours away. Today the schedule tells them to wait 2 and a half hours
before mixing the poolish. With this change the schedule starts now and the fridge rest is longer,
so the dough is ready at the same bake time and the cook can make it while they are in the
kitchen.

**Why this priority**: this is the change the owner asked for. It removes a wait that has no
reason behind it, since the recipe allows up to 24 hours in the fridge.

**Independent Test**: with the clock at Sunday 15 Nov 2026 10:00 (Sydney), plan Monday lunch
(12:30). The schedule's first step starts at 10:00 am on Sunday and the fridge rest lasts 20 hr
37 min. Before this change, the first step started at 12:37 pm and the fridge lasted 18 hours.

**Acceptance Scenarios**:

1. **Given** the time to the bake is more than 23 hr 53 min and at most 29 hr 53 min, **When**
   the cook makes a plan, **Then** the first step starts at the moment the plan is made and the
   fridge rest lasts the time to the bake minus 5 hr 53 min.
2. **Given** the time to the bake is more than 29 hr 53 min and at most 30 hr 23 min, **When**
   the cook makes a plan, **Then** the fridge rest lasts 24 hours and the first step starts at
   most 30 minutes later than now. The plan is not too early to start.
3. **Given** any such plan, **When** the cook looks at the schedule, **Then** the steps after the
   fridge keep their planned lengths and the last step ends exactly at the bake time.

---

### User Story 2 - Nothing changes when time is short (Priority: P1)

A cook with 23 hours or less to go gets exactly the plan they get today: the fridge shortens to
fit, never below 16 hours, and a bake too close to fit even the shortest rests is still too soon.

**Why this priority**: the change must only touch the plans the owner meant. Every other plan,
saved plan and shared link must behave as it does now.

**Independent Test**: with the clock at Sunday 15 Nov 2026 13:00, plan Monday lunch (12:30). The
fridge lasts 17 hr 37 min and the first step starts at 1:00 pm, the same as today.

**Acceptance Scenarios**:

1. **Given** the time to the bake is 23 hr 53 min or less, **When** the cook makes a plan,
   **Then** the plan is identical to the plan made before this change.
2. **Given** a bake too soon for even the shortest rests, **When** the cook chooses it, **Then**
   it is too soon exactly as before.
3. **Given** a plan saved before this change, **When** the app restores it, **Then** its fridge
   length and every step time are as they were saved.

---

### User Story 3 - Too early to start (Priority: P2)

A cook plans a bake more than 30 hr 23 min away. As today, the schedule says it is too early to
start, says when to come back and offers a calendar reminder. What changes is the come-back time
(6 hours earlier, so the cook gets the full 24-hour fridge) and the hour figure in the note.

**Why this priority**: it follows from the owner's rule ("if they have 24 hours or more, use 24")
but it changes visible text and moves the come-back time 6 hours earlier, so it is checked on its
own.

**Independent Test**: with the clock at Sunday 15 Nov 2026 10:00, plan Monday early dinner
(18:00, 32 hours away). The schedule says too early to start. With a 24-hour fridge it says "This
dough takes about 30 hours, … Come back on Sunday at 12:07 pm to start." Today it says "about 24
hours" and "Sunday at 6:07 pm".

**Acceptance Scenarios**:

1. **Given** the time to the bake is more than 30 hr 23 min, **When** the cook makes a plan,
   **Then** it is too early to start, as today.
2. **Given** a too-early plan, **When** the note shows, **Then** its come-back time is the plan's
   first step and its hour figure is that plan's preparation rounded to the nearest hour.
3. **Given** a too-early plan, **When** the cook adds the start reminder to the calendar, **Then**
   the event is at the same come-back time the note shows.

### Edge Cases

- The time to the bake is exactly 23 hr 53 min: the fridge is 18 hours, the same as today.
- The time to the bake is exactly 29 hr 53 min: the fridge is 24 hours and the first step starts
  now.
- The time to the bake is between 29 hr 53 min and 30 hr 23 min: the fridge is 24 hours, the final
  proof keeps its planned 1 hr 30 min, and the first step starts up to 30 minutes later. Only the
  fridge stretches; the final proof's range is used by the Android app's alarms (spec 008), not by
  planning.
- The cook makes the plan, then starts the steps later than planned (web app): the plan's step
  times are fixed when it is made, as today; the web app's running-late estimate is unchanged.
- A shared plan link opened later is rebuilt from the link at the moment it is opened, as today,
  so it gets the fridge length the new rule gives at that moment.
- Daylight-saving changes: the fridge length is counted in real minutes between now and the bake,
  as today.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: When a plan is made, the fridge rest MUST last the time from now to the bake minus
  the recipe's fixed steps (everything but the fridge, each at its planned length), kept within
  the fridge's range of 16 to 24 hours, in whole minutes.
- **FR-002**: The first step MUST start within the minute the plan is made whenever the fridge
  is shorter than 24 hours. Only when the fridge is at 24 hours MAY the first step start later.
- **FR-003**: Every plan whose time to the bake is 23 hr 53 min or less MUST be the same as before
  this change, step for step and minute for minute.
- **FR-004**: The too-soon rule (spec 001) and the too-early threshold of 30 hr 23 min (spec 005)
  MUST NOT change.
- **FR-005**: The too-early note's hour figure MUST be the preparation of the plan on screen,
  rounded to the nearest hour, and its come-back time MUST be that plan's first step. The note's
  wording is otherwise unchanged (spec 006 FR-013). Too-early plans use the 24-hour fridge (FR-001),
so for poolish the figure is "about 30 hours" and the come-back time is 29 hr 53 min before the
bake. This supersedes the "about 24 hours" figure of spec 006 FR-013.
- **FR-006**: Plans restored from saved data MUST keep the fridge length they were saved with;
  saved data needs no new field and no new version.
- **FR-007**: The fridge rule MUST be a rule of the shared recipe engine that reads the recipe's
  long rest and its range, so the web app and the Android app plan the same way and no step id
  is named in the rule (constitution III and XI).
- **FR-008**: The recipe's fridge instruction ("Put the sealed poolish in the fridge for 16 to 24
  hours. Do not go past 24 hours.") and every other step text MUST stay as they are.
- **FR-009**: The pinned plan snapshot used by the tests MUST be updated only for the plans whose
  fridge length changes under FR-001, with the reason (this spec) recorded next to it. Every
  other pinned plan MUST stay byte for byte the same, and a test MUST check that the changed set
  is exactly the plans with more than 23 hr 53 min to the bake.
- **FR-010**: The Android app's alarm rule for ranged rests (spec 008 FR-015 to FR-017) MUST NOT
  change: the fridge alarm still aims for the bake time minus the planned steps after it, kept
  within 16 to 24 hours of when the fridge rest actually started.

### Key Entities

- **Long rest**: the recipe's one rest whose length the plan chooses (poolish: the fridge), with
  its range (16 to 24 hours). After this change the plan picks the longest length in range that
  fits, instead of the planned length.
- **Fixed steps**: every step but the long rest, at its planned length (poolish: 5 hr 53 min).
- **Plan**: as today; its stored long-rest minutes is what changes for plans with a day or more to
  go.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: For every bake between 23 hr 53 min and 29 hr 53 min away, the cook can start the
  first step at once: the wait before the first step drops from up to 6 hours to 0.
- **SC-002**: No bake that fits the recipe asks the cook to wait more than 30 minutes before the
  first step.
- **SC-003**: 100% of plans with 23 hr 53 min or less to the bake are unchanged, checked over the
  full set of pinned plans (3 sizes, 12 counts, 7 days, 3 meal times, 4 clocks).
- **SC-004**: Every changed plan still ends exactly at the bake time, with the fridge between 16
  and 24 hours.
- **SC-005**: Plans saved before the change restore with the same step times, checked by test.
- **SC-006**: For a too-early bake, the come-back time is 29 hr 53 min before the bake and the
  calendar reminder is at that same time.

## Assumptions

- The owner accepts that a fridge rest longer than 18 hours makes the dough taste a little more
  sour; this is a recipe decision, recorded here (2026-11-30).
- The recipe's planned fridge length (18 hours) stays in the recipe data. It is still used for
  the "planned preparation" figure where a spec asks for it, and by the Android app's alarm rule
  for the steps after the fridge.
- The final proof stays at its planned 1 hr 30 min in every plan; only the long rest varies, as
  spec 007 settled.
- Pinned plans are updated by a deliberate, reviewed step tied to this spec, which the project's
  rule ("never regenerate the snapshot to make a change pass") allows when the owner changes the
  plan on purpose.
- The reminder service (spec 002) only learns timer end times from the page, so it needs no
  change.
