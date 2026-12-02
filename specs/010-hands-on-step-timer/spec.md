# Feature Specification: Optional Timer for Hands-On Steps

**Feature Branch**: `010-hands-on-step-timer`

**Created**: 2026-12-02

**Status**: Draft

**Input**: User description: "Optional timer for hands-on steps. Today only rests get a timer and
an alarm: tapping Done starts the next rest and the phone rings when it ends. Hands-on steps have
no timer, even when the cook works for a long time, e.g. 'Mix the dough: Mix for 10 to 15 minutes,
until the dough comes together'. The owner wants every hands-on step that takes about 2 minutes or
more to offer the cook an option to set an alarm for it: one tap on the step screen starts a
countdown and an alarm that rings when the time is up, including with the phone locked. It is
optional: nothing starts by itself, and the timer must never block Done (tapping Done stops it).
When the alarm rings it says what was being done and that the step is finished when the cook is
ready; it does not mark the step done by itself. Range steps ('10 to 15 minutes') need a rule for
the timer length. Rests and their automatic alarms are unchanged; taps only, no voice; no network
for the Android app."

Owner's words (2026-12-02): "For the section which it makes the dough for 15 minutes, that doesn't
have an alarm or the timer. That needs an alarm as well. So pretty much any sections which they
have to do a work for a long period, like maybe after 1 or 2 minutes, I would like to have an
option for the user to say set an alarm for that."

## Background: the hands-on steps today (poolish)

A step is either a **rest** (the dough waits; the app times it and rings at the end, starting it by
itself when the step before is marked Done, spec 008 Story 1) or **hands-on** (the cook works; the
app shows the instruction and waits for Done, with no timer). The planned length of a hands-on step
is used only to build the schedule.

| Step | Instruction (short) | Planned length | Instruction names a time? |
|---|---|---|---|
| Mix the poolish | Mix by hand for 2 to 3 minutes | 3 min | yes, 2 to 3 min |
| Add the flours | Add the Manitoba and 00 flour | 5 min | no |
| Add the salt water slowly | Pour it in a little at a time, mix after each part | 5 min | no |
| Mix the dough | Mix for 10 to 15 minutes | 15 min | yes, 10 to 15 min |
| Work the dough into a ball | Work it until no lumps are left | 10 min | no |
| Form a smooth ball | Slap, free and form a ball | 5 min | no |
| Cut into balls | Cut into balls of the weight shown | 10 min | no |

All seven hands-on steps are 2 minutes or longer, so under the owner's rule all seven offer a
timer.

## Clarifications

### Session 2026-12-02

- Q: For a step with a range ("Mix for 10 to 15 minutes", "2 to 3 minutes"), when does the timer
  ring? → A: At the step's planned length, the top of the range: 15 minutes for Mix the dough,
  3 minutes for Mix the poolish. The timer matches the schedule.
- Q: Does the timer come to the website as well as the Android app? → A: Android app only. The
  website stays as it is.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Set a timer while mixing the dough (Priority: P1)

The cook reaches **Mix the dough**. Under the instruction, the step screen offers **Set a timer for
15 minutes** (the step's planned length, the top of its 10 to 15 minute range). The cook taps it with a clean
finger and starts mixing. The screen shows a countdown like a rest's. When the time is up the phone
rings, also with the screen off or locked and the app in the background, and the alarm says
"Mixing time is up. Tap Done when the dough has come together." The cook stops the alarm, checks
the dough and taps **Done** on the step when it is ready, which starts the next step as today.

**Why this priority**: it is exactly what the owner asked for: the long mix, where the cook loses
track of time with dough on their hands, gets an alarm.

**Independent Test**: on a plan at Mix the dough, tap Set a timer, lock the phone, and move the
clock past the timer's end: the alarm shows over the lock screen with the words above; the step is
still Mix the dough, not done.

**Acceptance Scenarios**:

1. **Given** the cook is on Mix the dough with no timer running, **When** the step screen shows,
   **Then** it offers one button to set a timer, naming its length ("Set a timer for 15 minutes"),
   and nothing is counting down.
2. **Given** the cook taps Set a timer, **When** the timer starts, **Then** the screen shows the
   countdown and when it will ring, the phone shows a countdown on the lock screen as it does for a
   rest, and the button becomes **Stop timer**.
3. **Given** the timer is running, **When** its time is up, **Then** an alarm rings exactly as a
   rest's alarm does (sound, vibration, over the lock screen, ring cycle of spec 008 FR-023) with
   words naming what was being done and that the cook taps Done when the step is finished.
4. **Given** the alarm is ringing, **When** the cook stops it or opens the app, **Then** the step
   is still the current step, not done, and Done works as before.
5. **Given** the timer is running, **When** the cook taps Done on the step, **Then** the timer and
   its alarm are cancelled and the next step starts as today (a following rest starts by itself).
6. **Given** the timer is running, **When** the cook taps Stop timer, **Then** the countdown and
   the alarm are cancelled and the button offers Set a timer again.

---

### User Story 2 - Every long hands-on step offers it, and nothing starts by itself (Priority: P1)

Every hands-on step whose planned length is 2 minutes or more offers the same button, with the
step's own length and its own alarm words. The app never starts a hands-on timer without the tap.

**Why this priority**: the owner asked for "pretty much any section" of 1 or 2 minutes or more, and
a timer that starts by itself would ring at a cook who never asked for it.

**Independent Test**: walk through every step of a plan: each of the seven hands-on steps shows Set
a timer with its length; no rest shows it; arriving at a hands-on step never starts a countdown.

**Acceptance Scenarios**:

1. **Given** any hands-on step with a planned length of 2 minutes or more, **When** it is the
   current step, **Then** it offers Set a timer with that step's timer length.
2. **Given** a hands-on step shorter than 2 minutes (none in the poolish recipe today), **When** it
   is the current step, **Then** no timer is offered.
3. **Given** the cook marks the rest before a hands-on step Done (or its alarm's Done), **When**
   the hands-on step becomes current, **Then** no timer is running until the cook taps Set a timer.
4. **Given** a rest step, **When** it is current, **Then** it behaves exactly as in spec 008 (its
   timer started by itself; no Set a timer button).

---

### User Story 3 - The timer survives what a rest's alarm survives (Priority: P2)

A running hands-on timer behaves like a rest's alarm when the app is closed, swiped away or the
phone restarts: it still rings at its time, and opening the app shows the countdown.

**Why this priority**: the alarm must be trustworthy, but a hands-on timer is short, so a restart
during one is rare.

**Independent Test**: start a 10-minute timer on Work the dough into a ball, close the app, then
reopen it: the countdown continues from the right time; restart the phone: the alarm still rings.

**Acceptance Scenarios**:

1. **Given** a hands-on timer is running, **When** the cook closes or swipes away the app, **Then**
   the alarm still rings at its time and reopening shows the countdown at the right remaining time.
2. **Given** a hands-on timer is running, **When** the phone restarts before it ends, **Then** the
   alarm is set again for the same time without opening the app (as spec 008 Story 7).
3. **Given** the timer's time passed while the app was closed and the alarm was missed, **When** the
   cook opens the app, **Then** the step is still current and the screen says the timer has
   finished; the cook can set it again or tap Done.

---

### Edge Cases

- **Undo after Done**: Done cancels the timer. If the cook taps Undo (spec 008, within 60 seconds),
  the step comes back with no timer running; the cook can set it again.
- **Back one step**: going back to a hands-on step from the next one shows it with no timer
  running.
- **Alerts or exact alarms off**: the timer still counts down on screen; the step screen shows the
  same message as for rests (spec 008 Story 5) that the phone may not ring or may ring late. Set a
  timer never asks for a permission by itself.
- **New plan or Clear saved data** while a timer is running: the timer and its alarm are cancelled,
  as for rests.
- **Plan running late or early**: setting, stopping or ignoring a hands-on timer does not move the
  schedule or the estimated ready time; only Done times do (spec 008 FR-018).
- **Timer ends after the cook already tapped Done**: cannot ring; Done cancelled it.
- **Changing the answers** (size, count, time) while a timer is running: the current step keeps its
  timer; the plan follows the new answers as in spec 008.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: Every hands-on step whose planned length is 2 minutes or more MUST offer one control
  on its step screen to set a timer, naming the timer's length in minutes ("Set a timer for 15
  minutes"). Rests MUST NOT offer it.
- **FR-002**: A hands-on timer MUST start only when the cook taps that control. Arriving at a step,
  Done on the step before, an alarm's Done and restoring the app MUST NOT start it.
- **FR-003**: The timer length MUST come from the recipe data for each step and equal the step's
  planned length; for a step whose instruction gives a range, that is the top of the range (Mix the
  dough: 15 minutes; Mix the poolish: 3 minutes).
- **FR-004**: While a hands-on timer runs, the step screen MUST show its countdown and the time it
  will ring, and the control MUST become **Stop timer**, which cancels the countdown and the alarm.
- **FR-005**: When a hands-on timer ends, the app MUST ring an alarm with the same behaviour as a
  rest's alarm (sound and vibration, over the lock screen, lock-screen countdown while running, the
  ring cycle and missed notice of spec 008 FR-023), working with the app closed and after a phone
  restart.
- **FR-006**: A hands-on alarm's words MUST say what was being done and that the cook taps Done when
  the step is finished, e.g. "Mixing time is up. Tap Done when the dough has come together." The
  words for each step MUST be recipe data, written to the same rules as the rest alarm words (plain,
  short, one action).
- **FR-007**: A hands-on alarm MUST NOT mark the step done or start the next step. It MUST offer
  **Stop** and **Open** (Open shows the step screen), not Done.
- **FR-008**: Tapping Done on a step with a running timer MUST cancel the timer and its alarm, and
  then do what Done does today. The timer MUST never block, delay or change Done.
- **FR-009**: Setting, stopping or ignoring a hands-on timer MUST NOT change the schedule, the
  planned times or the estimated ready time.
- **FR-010**: A running hands-on timer MUST be saved with the cook's progress, so that it survives
  the app being closed or restarted, and MUST be cleared by Done, Stop timer, Undo, Back one step,
  New plan and Clear saved data.
- **FR-011**: The shared recipe engine MUST decide which steps offer a timer and how long it is,
  from recipe data, with unit tests; the app MUST NOT name step ids for this.
- **FR-012**: The control MUST meet the app's kitchen rules: a tap target of at least 48 points,
  readable at the largest text size, labelled for screen readers, and announced when the timer
  starts, stops and ends. Taps only; no voice (constitution VIII).
- **FR-013**: Rests, their automatic alarms and their rules (spec 008 FR-015 to FR-023) MUST be
  unchanged.
- **FR-014**: The Android app MUST still make no network request; the hands-on alarm is set with
  the phone's own alarm service like a rest's.
- **FR-015**: The feature is for the Android app only. The website's step screens MUST be unchanged
  (no Set a timer control), and its tests, budget and behaviour stay as they are.

### Key Entities

- **Hands-on timer (recipe data)**: for a hands-on step, the timer length in minutes and the alarm
  words (what is finished and when to tap Done). Present only on steps that offer a timer.
- **Running hands-on timer (saved state)**: the step it belongs to and the time it ends. At most one
  at a time; it exists only while that step is current.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: On a full plan, each of the 7 hands-on steps offers a timer with the right length, and
  none of the 7 rests does.
- **SC-002**: A cook can start a hands-on timer with one tap, and stop it, or move on with Done, with
  one tap.
- **SC-003**: A started hands-on timer rings within 1 minute of its time with the phone locked and
  the app closed, when exact alarms are allowed, in 100% of device test runs.
- **SC-004**: In 100% of test runs, no hands-on timer starts without the tap, and no hands-on alarm
  marks a step done.
- **SC-005**: Every plan's schedule and estimated ready time are identical whether or not hands-on
  timers were used (the golden plans and spec 008's ready estimates do not change).
- **SC-006**: In the closed test (spec 008 SC-010), testers who use a hands-on timer report that it
  rang when they expected and told them what to do next.

## Assumptions

- "About 2 minutes or more" is taken as a planned length of 2 minutes or more; every hands-on step
  in the poolish recipe qualifies (3 to 15 minutes).
- The timer is a reminder of time passing, not a judgment of the dough: the cook still decides when
  the step is finished, so the alarm never marks it done.
- The hands-on alarm uses the same alarm machinery, ring cycle, permissions and lock-screen
  countdown as rests (spec 008); the cook was already asked for permissions when starting the
  steps, so nothing new is requested.
- The alarm offers Stop and Open but no snooze or "add time"; the cook can tap Set a timer again
  after stopping it. (A one-tap "2 more minutes" could be a later addition.)
- The schedule's planned lengths stay as they are (spec 001 and 009); this feature adds no time to
  any plan.
- Alarm words for each hands-on step are new recipe copy, reviewed by the owner before release as
  the rest words were (spec 008 T008).
