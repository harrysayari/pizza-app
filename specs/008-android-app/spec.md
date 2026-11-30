# Feature Specification: Android App with Guided Steps and Alarms

**Feature Branch**: `008-android-app`

**Created**: 2026-11-30

**Status**: Draft

**Input**: User description: "The Android app, the first of the two mobile apps (iOS comes later in
its own spec), per constitution v3.0.0. Same plan flow as the web app (three tap questions: size,
how many, when; schedule; step-by-step), using the shared recipe engine of spec 007 (recipe as data;
poolish only). Core: the guided step flow of principle X: one step per screen; Done starts the next
rest timer and sets an alarm with the phone; the screen says what to do and when the alarm rings;
every alarm names the finished step and what is next, and opens on that step; a late Done moves the
later alarms, and the cook is told only if the ready time moves; one tap undoes an accidental Done
and cancels its alarm. Alarms ring with the app closed and the phone locked, over the lock screen,
following the phone's alarm rules for Do Not Disturb; a live countdown on the lock screen; alarm
actions (Done, and '5 more minutes' only where the recipe allows it). Permissions asked in context
with a plain sentence; the app works if they are declined. Too-early start becomes a scheduled
reminder. Offline, no account, no analytics, no server, taps only, no voice, one light theme from
the design tokens, kitchen-ready sizes, the system text size and TalkBack. A saved plan survives a
restart and a reboot, with alarms set again after a reboot. Out of scope: iOS, other doughs, pizzas
and toppings, sync."

## Context

The web app (specs 001 to 006) plans one poolish dough back from a bake time and walks the cook
through 14 steps. It cannot ring a locked phone reliably: its timer alert is guaranteed only while
the page is open, and its backups are calendar files and an optional reminder service. The Android
app keeps the same planning and the same words, and adds what the web cannot do: the cook never sets
a timer, and the phone rings like an alarm clock when each rest is over, even locked, with the app
closed, overnight.

The recipe has 7 active steps (the cook works) and 7 rests (the dough waits). Four rests come one
after another at the start (uncovered 15 min, sealed 1 hr, fridge 16 to 24 hr, out of the fridge
1 hr), and each of the later ones starts with a small action from the cook ("Seal it", "Into the
fridge", "Take it out"). Two rests have a range in the recipe: the fridge rest (16 to 24 hr,
planned 18 hr) and the final proof (1 to 2 hr, planned 1 hr 30 min). The others have a fixed length.

Since spec 009 (2026-11-30) a new plan's fridge rest is the longest the time to the bake allows, up
to 24 hours, so "planned" below means the fridge length in the cook's plan. The examples in this
spec assume a plan made 23 hr 53 min before the bake, whose fridge is 18 hours; a plan made earlier
has a longer fridge, which absorbs more lateness. The alarm rule (FR-015 to FR-017) is unchanged.

## Clarifications

### Session 2026-11-30

Decisions made while writing this spec (the owner was not asked; each is also listed under
Assumptions so `/speckit-clarify` can revisit it).

- Q: When the cook is late or early, how do the later alarms move while the ready time still holds?
  → A: Fixed rests always run their full length from the moment they start. The two ranged rests
  absorb the difference: the fridge rest aims at its planned end and the final proof aims at the
  bake time, each kept within its recipe range. Only when a ranged rest cannot absorb it does the
  ready time move, and only then is the cook told.
- Q: Does a rest that follows another rest start by itself when the first one ends? → A: No. Each
  of those rests begins with an action ("Seal it", "Into the fridge", "Take it out"), so it starts
  when the cook taps Done, on the alarm itself or in the app. Nothing starts without a tap.
- Q: How long can an accidental Done be undone? → A: One tap on **Undo** for 60 seconds after Done.
  After that, **Back one step** still works but asks first, because it stops a running rest.
- Q: Does the app keep "Add to calendar"? → A: No. The app's own alarms do the job the rest-end
  calendar events do in the web app, so exporting them would only double every alert. The
  too-early calendar file becomes a reminder that the app sets with the phone.
- Q: Does a rest have a pause button, as the web timer does? → A: No. Dough keeps resting whatever
  the screen says. The app offers "Rest is over early" (Done) on every rest, and "5 more minutes"
  only on the two ranged rests while it stays inside their range.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Done starts the next rest and sets the alarm (Priority: P1)

The cook has just mixed the poolish. They tap **Done**. Without another tap, the next screen shows
the rest already running: "Leave it uncovered at room temperature. I'll ring you in 15 minutes, at
7:55 pm." The phone sets an alarm. The cook puts the phone down and walks away.

**Why this priority**: this is the reason for the app. Without it the app is the web app in a
store.

**Independent Test**: with a plan made and the steps started, tap Done on "Mix the poolish". The
"Rest uncovered" screen shows a running 15-minute countdown, the sentence naming what to do and the
ring time, and the phone shows an alarm set for that time. No other tap is needed.

**Acceptance Scenarios**:

1. **Given** an active step on screen, **When** the cook taps **Done**, **Then** the next step opens
   and, if it is a rest, its countdown is already running from that moment and an alarm is set with
   the phone for the rest's end.
2. **Given** a rest has just started, **When** its screen shows, **Then** it says in plain words
   what to do with the dough now and when the alarm will ring: the length ("in 15 minutes") and the
   clock time ("at 7:55 pm"), or for a rest over 2 hours, the day and time ("tomorrow at
   2:55 pm"; "today", "tomorrow", or the weekday beyond tomorrow).
3. **Given** a rest is running, **When** the cook looks at the screen, **Then** they see the time
   left (or the end day and time for a rest over 2 hours), what comes next, and a **Rest is over
   early** button.
4. **Given** the cook taps **Rest is over early**, **When** the next step is active, **Then** the
   alarm is cancelled and the next step opens; **when** the next step is a rest, **then** its
   countdown starts and its alarm is set, as in scenario 1.
5. **Given** a rest is running, **When** the cook taps **Done** on the active step before it by
   mistake and taps **Undo** within 60 seconds, **Then** the cook is back on that active step, it
   is not done, and the rest's countdown and alarm are cancelled.
6. **Given** more than 60 seconds have passed, **When** the cook taps **Back one step**, **Then**
   the app asks "Go back to <step title>? The rest timer will stop." with **Go back** and **Stay**,
   and **Go back** does what Undo does.

---

### User Story 2 - The alarm rings with the phone locked, and says what to do next (Priority: P1)

The phone is locked on the counter, the app closed. When the rest ends, the phone rings like an
alarm clock, over the lock screen: "Uncovered rest is over. Next: seal it and rest 1 hour." The
cook taps **Done** on the alarm. The 1-hour rest starts and its alarm is set without opening the
app. Later, the alarm for the end of the out-of-the-fridge rest reads "Poolish is ready. Next: add
the flours." and its button opens that step.

**Why this priority**: the alarm is what lets the cook leave the kitchen. It is equal first with
Story 1, and each is useless without the other.

**Independent Test**: start a 15-minute rest, lock the phone and swipe the app away. At the end
time, the phone rings and the alarm shows over the lock screen with the finished step, the next
step and its buttons. Tapping Done starts the next rest and sets its alarm.

**Acceptance Scenarios**:

1. **Given** a rest is running and the app is closed and the phone locked, **When** the rest ends,
   **Then** the phone rings at that time with an alarm shown over the lock screen.
2. **Given** an alarm, **When** it shows, **Then** it names the rest that has finished and says what
   to do next, in the recipe's words (for example "Uncovered rest is over. Next: seal it and rest
   1 hour."), and for the last rest "Your dough is ready to bake."
3. **Given** the alarm for a rest that is followed by another rest, **When** the cook taps
   **Done** on it, **Then** the next rest starts from that moment and its alarm is set, without
   the app opening.
4. **Given** the alarm for a rest that is followed by an active step, **When** the cook taps it,
   **Then** the app opens on that active step.
5. **Given** the alarm for one of the two ranged rests (fridge or final proof), **When** adding 5
   minutes keeps the rest within its longest length, **Then** the alarm offers **5 more minutes**,
   which rings again 5 minutes later; otherwise the alarm does not offer it.
6. **Given** nobody stops the alarm, **When** it has rung for 2 minutes, **Then** it stops, rings
   once more 5 minutes later, and then leaves a notification that shows the finished step, what to
   do next and how long ago the rest ended. Nothing starts by itself.
7. **Given** the phone is in Do Not Disturb or silent mode, **When** the alarm is due, **Then** it
   rings exactly when the phone's own clock alarms would ring under the same settings.
8. **Given** a rest is running, **When** the cook looks at the lock screen, **Then** an ongoing
   notification shows the step, what comes next and a live countdown (or the end day and time for
   a rest over 2 hours). Dismissing it does not cancel the alarm.

---

### User Story 3 - Running late moves the later alarms, and the cook hears about it only if dinner moves (Priority: P2)

The cook taps Done on "Mix the poolish" 25 minutes after the planned time. The two short rests run
their full length, so they end 25 minutes late. The fridge rest is then 25 minutes shorter than
planned, which is still inside 16 to 24 hours, so the dough is ready at the planned time and the
app says nothing about being late. Another day the cook is 3 hours late putting the poolish in the
fridge. The fridge rest can shrink only to 16 hours and the final proof only to 1 hour, which
absorb 2 hr 30 min, so the app says "Your dough will now be ready at 8:00 pm, 30 min later than
planned."

**Why this priority**: real cooks are late. Without this the alarms drift from the bake time, or
the app nags about lateness that does not matter. It builds on Stories 1 and 2.

**Independent Test**: with a fake clock, finish each step late or early by set amounts and check
each alarm time, the fridge and final-proof lengths and the ready time against the rule. The
ready-time message appears only when the ready time is 5 minutes or more from the planned bake time.

**Acceptance Scenarios**:

1. **Given** a fixed-length rest, **When** it starts, **Then** its alarm is set for its full recipe
   length after the moment it started.
2. **Given** the fridge rest starts, **When** its alarm is set, **Then** the alarm aims at the
   planned fridge end (the planned bake time minus the planned length of every step after the
   fridge), but never less than 16 hours or more than 24 hours after the moment it started.
3. **Given** the final proof starts, **When** its alarm is set, **Then** it aims at the planned
   bake time, but never less than 1 hour or more than 2 hours after the moment it started.
4. **Given** the estimated ready time is 5 minutes or more from the planned bake time, **When** any
   step screen shows, **Then** it says the new ready time and how much later or earlier it is;
   otherwise no lateness or earliness message shows.
5. **Given** the ready time has moved, **When** the cook taps **5 more minutes** on the final proof's
   alarm, **Then** the ready-time message updates to match.
6. **Given** the cook taps Done earlier than planned, **When** later rests are set, **Then** the same
   rule applies, and a ranged rest becomes longer within its range to hold the ready time.

---

### User Story 4 - Plan the dough exactly as on the web (Priority: P2)

A new cook opens the app and answers three questions by tapping: the size, how many, and when to
eat. They get the same amounts, schedule and four parts the web app gives, can tick ingredients off,
and start the steps from the schedule.

**Why this priority**: the plan is the input to everything else, but it already exists on the web
and is specified in specs 001, 003, 005 and 006. The app must match it, not redesign it.

**Independent Test**: for a fixed clock, make the same request in the web app and the Android app
(for example 14", 4 pizzas, Saturday, Dinner): amounts, step times, step titles and part headings
match exactly.

**Acceptance Scenarios**:

1. **Given** a first launch, **When** the app opens, **Then** it shows the size question (14"
   preselected), then the count (4 preselected, 1 to 12 by tiles), then when (Tomorrow and six named
   days, Lunch, Early dinner and Dinner, none preselected), each with Next or Back as in spec 003.
2. **Given** the three answers, **When** the cook taps **Make my plan**, **Then** the schedule shows
   the ball weight, total dough, ingredients in two groups that can be ticked off, the four parts
   (all closed), the total time and **Start step-by-step** above the parts, as in specs 001 and 006.
3. **Given** a bake time that is too soon, **When** the cook is on the "when" question, **Then**
   the earliest possible ready time shows with a one-tap way to use it, as in spec 001.
4. **Given** the "when" question or any later screen, **When** the cook uses the phone's back
   action, **Then** the app moves one question or one screen back, and does not close while a
   question can still go back.
5. **Given** any screen, **When** the cook scrolls to the bottom, **Then** they see **New plan** and
   **Clear saved data** with their confirmations, as in spec 006.

---

### User Story 5 - Allow alarms when they are needed, and still cook if not (Priority: P2)

The first time the cook taps **Start step-by-step**, the app explains in one sentence why it needs
to ring them, and asks the phone for the permissions it needs. A cook who says no can still follow
every step, and the app tells them plainly what they will miss and how to turn it on later.

**Why this priority**: without the permissions the alarms in Stories 1 to 3 cannot ring. Without a
fallback, a cook who declines would be stuck.

**Independent Test**: on a phone with nothing granted, tap Start step-by-step: one explanation
screen appears, then the phone's own prompts. Repeat with each permission declined and check the
words shown on the step screen and that every step can still be completed.

**Acceptance Scenarios**:

1. **Given** the alarm permissions have not been asked, **When** the cook first taps **Start
   step-by-step**, **Then** a screen says "To ring you when each rest is over, even with your phone
   locked, the app needs to send alerts and ring alarms." with **Allow** and **Not now**, before
   any of the phone's own prompts.
2. **Given** the cook taps **Allow**, **When** the phone asks, **Then** the app asks only for the
   permissions this phone needs, one after another, and opens the steps when done.
3. **Given** every permission is granted, **When** a rest is running, **Then** the step screen
   shows no permission message.
4. **Given** alerts are allowed but exact-time alarms are not, **When** a rest is running, **Then**
   the step screen says "Alerts may arrive a few minutes late and follow your phone's sound
   settings." with a **Turn on alarms** button that opens the right phone setting.
5. **Given** alerts are not allowed, **When** a rest is running, **Then** the step screen says "The
   app can only ring while it is open on your screen." with a **Turn on alerts** button, and the
   countdown still rings in the app when it is open.
6. **Given** the cook tapped **Not now**, **When** they start the steps again later, **Then** the
   app does not show the explanation screen again by itself; the message on the step screen is
   the way back.

---

### User Story 6 - Too early: the app reminds me when to start (Priority: P3)

A cook plans on Sunday for Saturday dinner. As in spec 005, the app says it is too early and when
to come back. Instead of a calendar file, it offers **Remind me**. The phone reminds them 30
minutes before and at the start time, and the reminder opens the app on the schedule.

**Why this priority**: it keeps the too-early behaviour of the web app and makes it simpler, but
most bakes are planned the day before.

**Independent Test**: at Sun 15 Nov 2026 10:00, plan Saturday dinner. The note says to come back on
Friday at 7:37 pm. Tap **Remind me**: reminders are set for Friday 7:07 pm and 7:37 pm, the note
reads "Reminder set", and moving the clock to those times shows them.

**Acceptance Scenarios**:

1. **Given** a plan whose bake time is more than 30 hr 23 min away, **When** the schedule shows,
   **Then** the "Too early to start" note of spec 006 FR-013 shows, ending "Do you want a
   reminder?" with a **Remind me** button.
2. **Given** the cook taps **Remind me**, **When** alerts are allowed (asking first if they have not
   been asked), **Then** two reminders are set: "Pizza dough: start in 30 minutes." 30 minutes
   before the come-back time, and "Time to start your pizza dough." at it. The note then reads
   "Reminder set. Come back on <weekday> at <time> to start your dough."
3. **Given** alerts are not allowed, **When** the cook taps **Remind me**, **Then** the note says
   "The app can't remind you without alerts. Come back on <weekday> at <time>." with a **Turn on
   alerts** button.
4. **Given** a reminder, **When** the cook taps it, **Then** the app opens on the schedule.
5. **Given** a reminder was set, **When** the cook makes a new plan or clears saved data, **Then**
   the reminder is cancelled.
6. **Given** it is too early and no step has started, **When** the cook taps **Start step-by-step**,
   **Then** the app asks "It is too early to start. Start anyway?" as in spec 005 FR-008a.

---

### User Story 7 - Close the app, restart the phone, come back to the same place (Priority: P3)

The bake takes a day. The cook closes the app, the phone restarts overnight, and the next morning
the fridge alarm still rings on time. Opening the app shows the same plan, the same step and the
same timer.

**Why this priority**: it makes the other stories dependable over a day-long bake.

**Independent Test**: with a fridge rest running, restart the phone. Without opening the app, the
alarm rings at its time. Open the app: the same step and countdown show.

**Acceptance Scenarios**:

1. **Given** a plan with progress, **When** the app is closed and opened again, **Then** it opens on
   the screen and step the cook was on, with ticked ingredients, done steps and the running
   countdown, as in spec 003 FR-009.
2. **Given** a rest is running, **When** the phone restarts, **Then** its alarm is set again
   without opening the app and rings at the same time.
3. **Given** a rest ended while the phone was off, **When** the phone starts again, **Then** a
   notification at once shows the finished step, what to do next and how long ago it ended.
4. **Given** the app is updated during a rest, **When** the update finishes, **Then** the alarm is
   still set for the same time.
5. **Given** the cook taps **New plan** or **Clear saved data** and confirms, **When** they had a
   rest running or a reminder set, **Then** every alarm, reminder and ongoing notification of the
   app is cancelled. The phone's permissions are not changed.

---

### Edge Cases

- **Two rests in a row while the cook is asleep or away**: nothing starts without a tap. When the
  cook taps Done later, that is the start time, and the rule in Story 3 absorbs the delay where it
  can.
- **The cook taps Done on an alarm for a rest followed by another rest, without doing the
  action**: the next rest starts anyway. Undo is on the next step's screen in the app for 60
  seconds, as after any Done.
- **Very late start**: the fridge rest cannot be shorter than 16 hours, so the ready time moves and
  the cook is told. The app never shortens a rest below the recipe's shortest length to save the
  bake time.
- **Very early start**: a ranged rest cannot be longer than its longest length. The dough is then
  ready early, and the message says how much earlier.
- **The final proof's "5 more minutes" at its 2-hour limit**: not offered once another 5 minutes
  would pass 2 hours.
- **Clock or time-zone change during a rest**: alarms ring after the same real elapsed time; the
  times shown follow the phone's new local time.
- **Daylight-saving change during the fridge rest**: same as above. The fridge length is real time.
- **The app is force-stopped from the phone's settings**: the phone cancels the app's alarms, and
  the app cannot prevent this. On the next opening, the app sets any alarms still due again and
  shows any rest that ended while it was stopped, as in Story 7 scenario 3.
- **A maker's battery saver delays alarms**: the alarm method chosen is the one phones exempt from
  battery saving. Testing on the main makers' phones is a release check (see Assumptions).
- **The cook revokes a permission during a rest**: the next time the app opens, the step screen
  shows the matching message from Story 5, and the countdown in the app still works.
- **The system text size is at its largest**: every screen, the alarm and the notifications still
  show all their words without clipping, with scrolling where needed.
- **The fridge rest overnight**: the alarm can ring at night if the bake is at lunch. That is the
  cook's plan; the alarm still rings.
- **Another alarm app or a phone call when the alarm is due**: the phone decides the order, as for
  its own clock alarms.
- **No network at all, from installation onwards**: everything in this spec works.

## Requirements *(mandatory)*

### Functional Requirements

**Planning (same as the web app)**

- **FR-001**: The app MUST plan with the shared recipe engine of spec 007, and MUST give the same
  amounts, step times, step titles, instructions, part headings and too-soon, too-early and
  earliest-ready results as the web app for the same request and clock.
- **FR-002**: The plan screen MUST be the three-question wizard of spec 003 (size, count, when) with
  the defaults, tiles, Next and Back, progress in words and drawing, and the "when" question's
  too-soon and too-early lines, without typed entry (spec 006 FR-001).
- **FR-003**: The schedule MUST show what spec 001 and spec 006 show: ball weight, total dough,
  ingredients in two groups that can be ticked off, the four parts (closed at first), the total
  time, **Start step-by-step** above the parts, and the large-batch note.
- **FR-004**: The phone's back action MUST move one question or one screen back, and MUST NOT
  close the app while there is somewhere to go back to.
- **FR-005**: Every screen MUST end with **New plan** and **Clear saved data** as in spec 006
  FR-008 to FR-010, followed by the copyright line and the app's version.
- **FR-006**: The app MUST NOT offer "Add to calendar", "Share this plan", typed entry or voice
  input. It MUST NOT open web share links.

**Guided steps (constitution principle X)**

- **FR-007**: The steps MUST show one step per screen with its title, instruction, scaled amounts
  and the progress label and dots of spec 006 FR-014 and FR-015.
- **FR-008**: Tapping **Done** on a step MUST mark it done at that moment and open the next step.
  If the next step is a rest, its countdown MUST start at that moment and its alarm MUST be set,
  with no further tap.
- **FR-009**: A rest's screen MUST say what to do with the dough now and when the alarm will ring,
  using the rest's length and clock time for rests of 2 hours or less ("I'll ring you in 15
  minutes, at 7:55 pm.") and the day and time for longer rests ("I'll ring you tomorrow at 2:55 pm.";
  "today", "tomorrow", or the weekday beyond tomorrow). The words for each rest MUST come from the recipe data.
- **FR-010**: A rest's screen MUST show the time left, updated at least every second for rests of
  2 hours or less, or the end weekday and time for longer rests, plus what comes next and a **Rest
  is over early** button that does what Done does.
- **FR-011**: A rest MUST NOT have a pause control. **5 more minutes** MUST be offered only on the
  fridge rest and the final proof, on their screen once the alarm has rung and on the alarm, and
  only while the extra time keeps the rest within its longest recipe length.
- **FR-012**: For 60 seconds after any Done, the next screen MUST show **Undo**. One tap MUST
  return to the previous step, mark it not done, and cancel the countdown, alarm and ongoing
  notification its Done started.
- **FR-013**: Every step after the first MUST offer **Back one step**. When no Undo is showing, it
  MUST ask "Go back to <step title>? The rest timer will stop." with **Go back** and **Stay** before
  doing what Undo does.
- **FR-014**: Only one rest MUST run at a time, and the app MUST hold at most one rest alarm at a
  time.

**Alarm timing (constitution principle X, late and early Done)**

- **FR-015**: A fixed-length rest's alarm MUST be set for its recipe length after the moment it
  started.
- **FR-016**: The fridge rest's alarm MUST be set for the planned fridge end (the planned bake time
  minus the planned lengths of all the steps after the fridge rest), limited to between 16 and 24
  hours after the moment it started.
- **FR-017**: The final proof's alarm MUST be set for the planned bake time, limited to between 1
  and 2 hours after the moment it started.
- **FR-018**: The estimated ready time MUST be worked out from the actual Done times, the alarm
  rules in FR-015 to FR-017 and the planned lengths of the steps not yet started. When it is 5
  minutes or more from the planned bake time, every step screen MUST say "Your dough will now be
  ready at <time>, <difference> later than planned." (or "earlier"). Otherwise it MUST say nothing
  about lateness.
- **FR-019**: The alarm timing rules MUST be pure, tested functions in the shared recipe engine
  (constitution III and IV), tested with an injectable clock for late, early and on-time Dones on
  every step.

**Alarms and lock-screen countdown**

- **FR-020**: When the cook has granted the alarm permissions, a rest's alarm MUST ring at its time
  with the app closed and the phone locked, show over the lock screen and play a ringing sound and
  vibration, the same way the phone's own clock alarms do under Do Not Disturb and silent mode.
- **FR-021**: Every alarm MUST name the rest that has finished and what to do next, in the recipe's
  words ("<rest> is over. Next: <next step>."), and the last rest's alarm MUST say "Your dough is
  ready to bake."
- **FR-022**: An alarm for a rest followed by another rest MUST offer **Done**, which starts the
  next rest and sets its alarm without opening the app. An alarm for a rest followed by an active
  step MUST open the app on that step when tapped. Any alarm MAY be opened in the app.
- **FR-023**: An alarm nobody stops MUST ring for 2 minutes, ring once more 5 minutes later for
  2 minutes, and then leave a notification that names the finished step, what is next and how long
  ago the rest ended, and that opens the app on the next step.
- **FR-024**: While a rest runs, the app MUST show an ongoing notification on the lock screen with
  the step, what comes next and a live countdown (or the end weekday and time for a rest over 2
  hours). The cook MAY dismiss it, and dismissing it MUST NOT cancel the alarm. It MUST be removed
  when the rest ends or is cancelled.
- **FR-025**: When the app is open and on screen as a rest ends, it MUST show the finished state
  ("Time is up", what is next) and ring in the app, whatever permissions are granted.

**Permissions and fallbacks (constitution principle VI)**

- **FR-026**: The app MUST ask for alert and alarm permissions only when the cook first taps
  **Start step-by-step** or **Remind me**, after one explanation screen with **Allow** and **Not
  now**, and MUST ask only for the permissions the phone needs.
- **FR-027**: The app MUST work in three alert levels and say which one applies in plain words on
  the step screen while a rest runs, with one button to the right phone setting:
  full (alarm at the exact time, over the lock screen: no message); alerts only (a notification
  that may come a few minutes late and follows the phone's sound settings); none (rings only while
  the app is open on screen). It MUST check the level each time a step screen opens.
- **FR-028**: Declining any permission MUST NOT block planning, the schedule or any step.

**Too early (spec 005, as a phone reminder)**

- **FR-029**: The too-early rule, its come-back time, its line on the "when" question and its note
  on the schedule MUST behave as in specs 005 and 006, except that the note MUST end "Do you want a
  reminder?" and offer **Remind me** instead of a calendar file.
- **FR-030**: **Remind me** MUST set two reminders with the phone, 30 minutes before the come-back
  time ("Pizza dough: start in 30 minutes.") and at it ("Time to start your pizza dough."), each
  opening the app on the schedule. The note MUST then read "Reminder set. Come back on <weekday> at
  <time> to start your dough." The reminder state MUST be saved with the plan, reset by a new plan,
  and cancelled by New plan or Clear saved data. Without alert permission the note MUST say so, as
  in Story 6 scenario 3.
- **FR-031**: "It is too early to start. Start anyway?" MUST guard the first **Start step-by-step**
  as in spec 005 FR-008a.

**Saving, restart and reboot**

- **FR-032**: The app MUST save the wizard answers, the plan, ticked ingredients, done steps with
  their Done times, the current screen and step, the running rest and the reminder state on the
  phone, and MUST reopen where the cook left off.
- **FR-033**: After the phone restarts, after the app is updated and whenever the app opens, every
  alarm and reminder still due MUST be set again for the same time, without the cook opening the
  app in the first two cases.
- **FR-034**: A rest that ended while its alarm could not ring (phone off, app force-stopped) MUST
  be shown as soon as the app or phone can, with how long ago it ended and what is next.
- **FR-035**: **New plan** and **Clear saved data** MUST cancel every alarm, reminder and
  notification the app has set, and MUST NOT change the phone's permissions. Clear saved data MUST
  remove everything the app saved, including whether the explanation screen was shown.

**Privacy, offline and access (constitution VI, VII and IX)**

- **FR-036**: Everything in this spec MUST work with no network connection from installation
  onwards, with no account or sign-in.
- **FR-037**: The app MUST NOT send any data anywhere: no analytics, no crash reporting, no
  reminder service. The only allowed request is the optional app-code update check of constitution
  IX, which sends no plan data, and the app MUST work fully when it fails.

**Look and accessibility (constitution I and II)**

- **FR-038**: Colours, type, spacing, motion and tap sizes MUST come from `design/tokens.json`
  through the generated app theme, in the one light theme, whatever the phone's dark-mode setting.
- **FR-039**: Every control MUST be at least 48 by 48 density-independent pixels and 8 apart, body
  text at least 16, step text at least 18 and countdown digits at least 48 (in the phone's
  scalable text unit), with WCAG AA contrast and no state shown by colour alone.
- **FR-040**: Every screen, the alarm and the notifications MUST follow the phone's text-size
  setting without clipping, up to its largest setting.
- **FR-041**: Every control MUST have a name that TalkBack reads, focus MUST be visible, a new step
  or a finished rest MUST be announced, and animation MUST follow the phone's reduced-motion
  (remove animations) setting.
- **FR-042**: The primary flow MUST work one-handed on a phone-width screen.

### Key Entities

- **Plan**: as in spec 001 (size, count, bake day and time, ball weight, total dough, steps), made
  by the shared recipe engine from the poolish recipe of spec 007.
- **Step progress**: for each step, whether it is done and its actual Done time; the current step;
  whether Undo is still offered and until when.
- **Running rest**: the rest step, the moment it started, its alarm time under FR-015 to FR-017,
  any "5 more minutes" added, and whether its alarm has rung.
- **Alarm**: one alarm set with the phone for the running rest: its time, the finished step's words,
  the next step's words, and its actions (Done, open, 5 more minutes).
- **Start reminder**: the two too-early reminders for a plan, their times and whether they are set.
- **Alert level**: full, alerts only or none, worked out from the phone's permissions each time a
  step screen opens. It is not saved.
- **Estimated ready time**: derived from the step progress and the alarm rules. It is not saved.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Across all 14 steps, the cook never sets a timer: every rest's countdown and alarm
  are running after exactly one tap (Done on the step before it, in the app or on the alarm).
- **SC-002**: With full permissions, on the test phones, every rest alarm rings within 5 seconds of
  its time with the app closed and the phone locked, including after a restart of the phone during
  the rest.
- **SC-003**: Every one of the 7 rest alarms names the finished rest and the next step, checked for
  the standard plan, and tapping it reaches the next step in at most one more tap.
- **SC-004**: For late and early Dones of up to 8 hours on every step (fake clock), every alarm time
  follows FR-015 to FR-017, no rest is ever shorter or longer than its recipe range, and the
  ready-time message appears exactly when the ready time is 5 minutes or more from the plan.
- **SC-005**: For every request the wizard can make, the app's plan matches the web app's for the
  same clock: same amounts, times and words.
- **SC-006**: With every permission declined, a cook can still plan and complete all 14 steps, and
  the step screen always says which alert level applies.
- **SC-007**: From installation onwards, with the network off, planning, the steps, every alarm and
  the reminder work, and a traffic capture shows no request other than the optional update check
  (none in the first release, which has no update check).
- **SC-008**: An accidental Done is undone with one tap within 60 seconds, and afterwards no alarm
  or notification from it remains.
- **SC-009**: Every screen passes the automated accessibility checks for tap size, contrast and
  TalkBack names, and shows every word at the largest system text size.
- **SC-010** (after release, from testers): at least 9 of the 12 closed-test testers complete a bake
  without missing a rest end, and say the app told them what to do at each step.

## Assumptions

- **Accepted by the owner on 2026-11-30** (first decided without the owner): ranged rests absorb lateness and
  fixed rests run in full (Story 3); a rest after a rest starts only on a tap; Undo for 60 seconds,
  then Back one step with a question; no "Add to calendar" in the app; no pause on rests; "5 more
  minutes" only on the two ranged rests; an unstopped alarm rings 2 minutes, once more 5 minutes
  later, then leaves a notification; the ready-time message threshold is 5 minutes.
- No alarm rings during active steps, because the cook is there. The start of the bake is covered
  by the too-early reminder or by the cook opening the app.
- The fridge rest overnight or early in the morning is the cook's choice of bake time; the app does
  not move it to avoid night alarms.
- The app does not share plans with the web app and does not read web share links. A cook can use
  both, separately.
- The app's words reuse the web app's copy (`design/reference/copy.md` and the specs' UI copy)
  except where this spec gives new text. New rest sentences ("Leave it uncovered at room
  temperature", "Seal it", "Into the fridge") come from the recipe data of spec 007.
- The Android minimum version is set in the plan (constitution). The spec assumes phones where some
  of the permissions are granted automatically, and the app asks only for what is missing.
- The stack is set by the constitution: React Native with Expo in TypeScript, the shared recipe
  engine, and small native modules for the alarm, the lock-screen countdown and the notifications.

### Dependencies

- Spec 007 (recipe as data) must be done first: this app uses its recipe engine and adds the alarm
  timing rules (FR-015 to FR-019) to it.
- Constitution v3.0.0, principles I to XI.
- Google Play: a developer account; for a new personal account, a closed test with at least 12
  testers for 14 days before the app can be published; the store's declarations for exact-time
  alarms and for full-screen alarms over the lock screen, which the store reviews; and a privacy
  listing that says no data is collected.
- Test phones: at least one recent Pixel and one Samsung phone (a maker with an aggressive battery
  saver) for the alarm checks in SC-002.

### Out of scope

- iOS (its own spec later, with AlarmKit and a Live Activity).
- Other doughs, pizza styles and toppings (constitution XI: not until a spec adds them).
- Sync between phones or with the web app, accounts, sharing plans, calendar export.
- Wear OS watches, tablets laid out differently, home-screen widgets.
