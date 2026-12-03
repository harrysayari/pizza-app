# Feature Specification: Meal Picker and Start Alarm

**Feature Branch**: `011-meal-picker-start-alarm`

**Created**: 2026-12-02

**Status**: Draft

**Input**: User description: "Make the page have a first list of the possible meals from now. For
example, if they open the app at 9 am Monday, the first button would be Tuesday lunch, the next
Tuesday dinner, and the last button 'Later'. When they tap Later they can see the meals for the
future days, 4 or 5 days at most. If they tap an option that is more than 30 hr 23 min away, the
app tells them and offers to set an alarm for a time that gives the dough enough time. The
suggested time should be smart: within the valid range, and between 7 am and 10 pm."

Earlier in the same conversation the owner agreed to: tiles that show what each choice means
before it is tapped ("Start now", "Start 1:37 pm"), one result card with one main action, and a
**real alarm** (ringing like a rest's alarm) for the start time instead of the two notifications of
spec 008 FR-030.

## Background: the rules this page applies (poolish, unchanged)

All numbers come from the recipe engine and do not change in this feature (specs 001, 005, 009).

- **Too soon**: a bake less than **21 hr 53 min** from now cannot be made, even with the shortest
  fridge rest (16 hours; the final proof is kept at 1 hr 30 min).
- **Fits**: a bake between 21 hr 53 min and **30 hr 23 min** away starts now; the fridge takes the
  slack (spec 009).
- **Too early**: a bake more than 30 hr 23 min away would over-rest the dough if started now.
- **Start window** for a bake at time B: the plan can start any time from **B − 29 hr 53 min**
  (fridge 24 hours, the longest; final proof 1 hr 30 min) to **B − 21 hr 53 min** (fridge 16 hours).

The meal times are Lunch 12:30, Early dinner 6:00 pm and Dinner 7:30 pm.

Today the "When" question is two rows of tiles: a day (Tomorrow and the next six days) and then a
time of day. Tiles that are too soon say "Too soon"; a too-early choice shows one warning line with
no button, and **Remind me** (two notifications) appears only later, on the schedule.

## Clarifications

### Session 2026-12-02

- Q: The first list in the owner's example is "Tuesday lunch, Tuesday dinner, Later". Are there
  three meal times (Lunch 12:30, Early dinner 6:00 pm, Dinner 7:30 pm) or two, and how many meals
  does the first list show? → A: Keep all three meal times; the first list shows the next
  **three** meals that are not too soon, then Later.
- Q: "4 or 5 days at most" for Later. → A: Later shows every meal from the first list's last meal
  up to the end of the **5th day after today** (at 9 am Monday: up to Saturday dinner). Owner's
  choice, 2026-12-03.
- Q: The website? → A: Android app only, as for spec 010; the website keeps its current "When"
  question.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Pick a meal from a short list (Priority: P1)

The cook opens the "When" question at 9 am on Monday. Instead of a day row and a time row, they see
one short list of the next meals the dough can be ready for, each a single tile with its day, meal,
clock time and what it means:

```
  Tuesday lunch          12:30 pm   Start now
  Tuesday early dinner    6:00 pm   Start today 12:07 pm
  Tuesday dinner          7:30 pm   Start today 1:37 pm
  Later…
```

Meals that are too soon (all of Monday) are not listed. One tap picks a meal; the main button then
makes the plan as today.

**Why this priority**: it is the new page; everything else builds on it.

**Independent Test**: set the clock to Monday 9:00 am, open the "When" question: the first tile is
Tuesday lunch with "Start now", the meals follow in time order with their start words, the last
tile is Later, and no Monday meal is shown.

**Acceptance Scenarios**:

1. **Given** it is Monday 9:00 am, **When** the "When" question opens, **Then** it lists the next
   three meals that are not too soon, in time order (Tuesday lunch, Tuesday early dinner, Tuesday
   dinner), and a last tile **Later**.
2. **Given** a listed meal, **When** it is shown, **Then** its tile shows the day (Today, Tomorrow
   or the weekday), the meal name, its clock time, and either **Start now** (it fits) or **Start**
   with the suggested start time (too early, User Story 3). Nothing is shown by colour alone.
3. **Given** the cook taps a meal that fits, **When** they tap the main button, **Then** the plan
   is made for that bake time exactly as today (same schedule, same fridge rule of spec 009).
4. **Given** no meal is chosen, **When** the page shows, **Then** none is preselected and the main
   button says what is missing, as today (spec 003 FR-005).
5. **Given** the cook leaves the wizard and comes back later, **When** their saved meal is now too
   soon or no longer offered, **Then** the choice is cleared and they are asked again (spec 003
   FR-013).

---

### User Story 2 - See more days with Later (Priority: P1)

The cook wants to bake later in the week. They tap **Later** and see the meals of the following days
grouped by day, up to 5 days after today, each with the same day, meal, time and start words.

**Why this priority**: without it the cook can only bake within the first few meals.

**Independent Test**: at Monday 9:00 am tap Later: meals from the end of the first list up to
Saturday dinner are shown, grouped under day headings, in time order; tapping one selects it.

**Acceptance Scenarios**:

1. **Given** the first list, **When** the cook taps Later, **Then** the page shows the meals after
   the first list up to the end of the 5th day after today, grouped by day, each as a tile like the
   first list's.
2. **Given** the longer list is open, **When** the cook taps a meal, **Then** it is selected and
   the result card (User Story 3) shows for it.
3. **Given** the longer list is open, **When** the cook uses the phone's back action or a **Fewer
   days** control, **Then** the page returns to the first list with the selection kept if it is in
   that list.

---

### User Story 3 - Too early: suggested start time and a start alarm (Priority: P1)

The cook picks a meal more than 30 hr 23 min away. Under the tiles, a result card explains it in
plain words and offers to set an alarm for the suggested start time:

```
  Start today at 1:37 pm
  That's in 4 hr 37 min. Starting now would leave the dough
  resting too long.
  [ Set an alarm for 1:37 pm ]
    Make my plan without an alarm
```

Tapping **Set an alarm** makes the plan, sets an alarm with the phone for that time and shows the
schedule with "Start alarm set for today at 1:37 pm". At 1:37 pm the alarm rings like a rest's
alarm ("Time to start your pizza dough. Open to begin: Mix the poolish."); opening it shows step 1.

**Why this priority**: it is the owner's main ask: the cook should not have to work out when to
come back.

**Independent Test**: at Monday 9:00 am pick Tuesday dinner: the card says "Start today at 1:37 pm";
Set an alarm; move the clock to 1:37 pm with the phone locked: the alarm rings over the lock screen;
Open shows Mix the poolish as the current step, with no "too early" question.

**Acceptance Scenarios**:

1. **Given** the cook picks a meal that is too early, **When** the card shows, **Then** it gives the
   suggested start time (FR-006) as a day and clock time, how long until then, and why, and offers
   **Set an alarm for <time>** as the main action and **Make my plan without an alarm** as a
   smaller one.
2. **Given** the cook taps Set an alarm, **When** alerts are allowed, **Then** the plan is made, an
   alarm is set for the suggested start time, a heads-up notification is set 30 minutes before it
   (when that is still in the future), and the schedule says the start alarm is set, with the time
   and **Cancel alarm**.
3. **Given** the start alarm rings, **When** the cook taps Open (or Start on the alarm), **Then**
   the app opens the plan at step 1 with no "too early" question, and the steps run as today.
4. **Given** alerts are not allowed, **When** the cook taps Set an alarm, **Then** the app asks
   once through the permissions explanation (spec 008 Story 5); if alerts stay off, the plan is
   still made and the card says the app can't ring and when to come back, with **Turn on alerts**.
5. **Given** a start alarm is set, **When** the cook makes a new plan, changes the meal, taps New
   plan or Clear saved data, **Then** the start alarm is cancelled (and set again for the new
   suggested time only if the cook taps Set an alarm again).
6. **Given** a start alarm is set, **When** the phone restarts, **Then** the alarm is set again for
   the same time without opening the app (spec 008 Story 7).

---

### Edge Cases

- **Suggested time before 7 am**: Wednesday lunch picked at Monday 9 am has the window Tuesday
  6:37 am to 2:37 pm; the suggestion is **Tuesday 7:00 am** (fridge 23 hr 37 min), not 6:37 am.
- **Suggested time after 10 pm**: never needed for the poolish meal times (every window overlaps
  7 am to 10 pm, see FR-006 table), but the rule MUST still hold for any recipe data.
- **Window entirely outside 7 am to 10 pm** (not possible with today's recipe): suggest the time in
  the window closest to that range.
- **The suggested time is less than 30 minutes away**: the card says "Start in 20 minutes"; only
  the alarm is set (no heads-up).
- **The suggested time passes while the cook is still on the page**: the meal now fits; its tile
  and card change to Start now.
- **A meal that fits is picked late at night** (for example at 11 pm): the plan starts now as
  today; the 7 am to 10 pm rule applies only to suggested start times.
- **Daylight-saving change** between now and the bake: all limits use real elapsed time, as today.
- **Start anyway**: a too-early plan made without an alarm keeps today's guard ("It is too early to
  start. Start anyway?", spec 008 FR-031).

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: The "When" question MUST show one list of meals (a day and a meal time each) in time
  order, starting at the first meal that is not too soon, followed by a **Later** tile. It MUST NOT
  show the separate day and time rows of spec 003 FR-004, a date picker or typed entry.
- **FR-002**: The first list MUST show exactly the next **three** meals that are not too soon, using
  the three meal times (Lunch 12:30 pm, Early dinner 6:00 pm, Dinner 7:30 pm).
- **FR-003**: **Later** MUST show the meals after the first list up to the end of the 5th day after
  today, grouped under day headings, with the same tiles. A way back to the first list MUST be
  offered, and the phone's back action MUST do the same.
- **FR-004**: Each meal tile MUST show its day (Today, Tomorrow or the weekday name), meal name,
  clock time, and **Start now** when it fits or **Start <day> <time>** with the suggested start
  time when it is too early. Too-soon meals MUST NOT be listed.
- **FR-005**: After a meal is chosen, one result card MUST show under the tiles: for a meal that
  fits, the ready time and **Make my plan**; for a too-early meal, the suggested start time, how
  long until then, a plain reason, **Set an alarm for <time>** and **Make my plan without an
  alarm**.
- **FR-006**: The suggested start time for a bake at B MUST be the **earliest** time that is (a) in
  the start window from B − (longest preparation with the planned final proof; 29 hr 53 min) to
  B − (shortest preparation with the planned final proof; 21 hr 53 min), (b) between 7:00 am and
  10:00 pm local time, and (c) not before now. If no time meets (a) and (b), it MUST be the time in
  the window closest to 7:00 am to 10:00 pm. Earliest means the longest fridge rest, as spec 009
  prefers. It MUST be a pure, tested function in the shared recipe engine, from recipe data. With
  the poolish recipe:

  | Bake | Start window | Suggested start |
  |---|---|---|
  | Lunch 12:30 pm | day before, 6:37 am to 2:37 pm | day before, **7:00 am** |
  | Early dinner 6:00 pm | day before, 12:07 pm to 8:07 pm | day before, **12:07 pm** |
  | Dinner 7:30 pm | day before, 1:37 pm to 9:37 pm | day before, **1:37 pm** |

  A too-early meal is more than 30 hr 23 min away, so "now" is always before its window and (c)
  never moves the suggestion today; (c) guards other recipe data.
- **FR-007**: A plan started at the suggested time MUST be the plan the engine builds for that
  bake when started then (spec 009's fridge rule); this feature MUST NOT change any schedule rule,
  the too-soon or too-early limits, or the golden plans.
- **FR-008**: **Set an alarm** MUST make the plan, set an alarm with the phone at the suggested
  start time that rings like a rest's alarm (sound, vibration, over the lock screen, the ring cycle
  of spec 008 FR-023), and set a heads-up notification 30 minutes before it when that is in the
  future. It replaces the two notifications of spec 008 FR-030 (Remind me) for this case.
- **FR-009**: The start alarm's words MUST say it is time to start and what the first step is
  ("Time to start your pizza dough. Open to begin: Mix the poolish."), and it MUST offer **Open**,
  which shows step 1 of the saved plan without the "too early" question, and **Stop**.
- **FR-010**: The schedule MUST show a set start alarm with its day and time and **Cancel alarm**.
  The start alarm MUST be cancelled by Cancel alarm, a new plan, changed answers, New plan and Clear
  saved data, and MUST be set again after a phone restart.
- **FR-011**: Without alert permission, Set an alarm MUST go through the permissions explanation
  once (spec 008 Story 5); if alerts stay off, the plan MUST still be made and the page MUST say
  the app can't ring and when to come back, with **Turn on alerts**. Nothing blocks making a plan.
- **FR-012**: The tiles, the Later list and the result card MUST meet the kitchen rules: tap
  targets of at least 48 points and 8 points apart, readable at the largest text size, nothing by
  colour alone, each tile read by screen readers as one sentence ("Tuesday dinner, 7:30 pm, start
  today at 1:37 pm"), and the card announced when it changes. Taps only (constitution VIII).
- **FR-013**: The saved wizard state MUST keep the chosen meal (day and meal time); a saved choice
  that is now too soon or past the Later range MUST be cleared and asked again (spec 003 FR-013).
- **FR-014**: Android app only. The website's "When" question, rules and tests MUST be unchanged;
  the Android app MUST still make no network request.

### Key Entities

- **Meal option**: a day and a meal time, its bake time, and its status: too soon (not listed),
  fits (start now) or too early (with a suggested start time).
- **Suggested start time**: the start time chosen by FR-006 for a too-early meal.
- **Start alarm (saved state)**: the plan it belongs to and the time it rings; replaces the saved
  reminder of spec 008 for the too-early case.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: A cook can choose a bake time with **one tap** for any of the first-list meals, and
  with two taps (Later, then the meal) for any meal up to 5 days ahead.
- **SC-002**: For every meal time on every day in the Later range, at reference clocks every 30
  minutes across a week, the suggested start time is inside the start window, between 7 am and
  10 pm, not in the past, and the earliest such time (100% of cases in the unit tests).
- **SC-003**: A start alarm rings within 1 minute of its time with the phone locked and the app
  closed, with exact alarms allowed, in 100% of device test runs, and opening it shows step 1.
- **SC-004**: No schedule changes: for every meal that fits, the plan equals the plan made today
  for the same bake time; the golden plans are unchanged.
- **SC-005**: In the closed test, testers can say, without help, when they need to start for a
  meal they picked, and those who set a start alarm report it rang when expected.

## Assumptions

- The rules and numbers (21 hr 53 min, 30 hr 23 min, 29 hr 53 min) stay as specs 005 and 009 set
  them; this feature only changes how they are shown and adds the suggestion and the alarm.
- "Between 7 am and 10 pm" means a start at 7:00 am or later and 10:00 pm or earlier, local time.
- The suggestion prefers the earliest valid time (longest fridge rest), because spec 009 made the
  longest fridge the owner's choice; a cook who wants a different time can come back whenever they
  like within the window and the plan adjusts by spec 009's rule.
- The start alarm reuses the alarm machinery, permissions, ring cycle and restart behaviour of
  spec 008; Remind me's two notifications are replaced by this alarm plus one heads-up.
- Today, Tomorrow and weekday names are used, never dates, as spec 003 requires.
- Spec 010 (hands-on timers) is independent of this feature; either can ship first.
