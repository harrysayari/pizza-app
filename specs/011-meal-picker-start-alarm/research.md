# Research: Meal Picker and Start Alarm

Decisions made while planning and building spec 011, in the format Decision / Rationale /
Alternatives. The owner was not asked; each choice follows the spec, its Clarifications and spec 008.

## R1. Where the rules live

**Decision**: two new engine modules. `packages/domain/src/meals.ts` lists the meals from `now`
(day, meal time, bake instant, status: too soon, fits or too early) and splits them into the first
list (the next three not too soon) and the Later list (the rest up to the end of the 5th day after
today). `packages/domain/src/start-alarm.ts` gives the start window, the suggested start time
(FR-006) and the start alarm's times and words. Both reuse `isTooSoon`, `isTooEarly` and
`minimumLeadMinutes` from `earliest.ts`, which is not edited.

**Rationale**: constitution III and IV put timing rules in the shared engine with an injected
clock; new files leave the web's modules and the golden plans untouched (FR-007, FR-014).

**Alternatives**: computing the lists in the app (rejected: untestable against the engine's
rules, and the iOS app would copy it); adding to `earliest.ts` (rejected: the web uses it and spec
010 may edit nearby files).

## R2. The start window and its numbers

**Decision**: the window for a bake at B is `[B − maximumLeadMinutes, B − minimumLeadMinutes]`.
`minimumLeadMinutes` (existing) is every step at its planned length with the long rest at the low
end of its range (1313 minutes, 21 hr 53 min). `maximumLeadMinutes` (new, in `start-alarm.ts`) is
the same with the long rest at the high end (1793 minutes, 29 hr 53 min). Both are sums over the
recipe's steps, so another recipe gets its own window (constitution XI).

**Rationale**: these are exactly the numbers of the spec's Background and of spec 009's too-early
start (29 hr 53 min); the final proof stays at its planned 1 hr 30 min, as buildPlan plans it.

**Alternatives**: `longestPrepMinutes` (1823, both ranged rests at their high end) is the
too-early limit, not the window: a plan never schedules a 2-hour proof.

## R3. The suggested start time (FR-006)

**Decision**: `suggestedStart(recipe, bakeAt, now, day = { from: 7:00, to: 22:00 })`:

1. `lower = max(windowStart, now rounded up to the whole minute)`, `upper = windowEnd`.
2. For each local calendar day from `lower`'s to `upper`'s, intersect `[day 07:00, day 22:00]`
   (built with the local calendar, so daylight saving moves nothing) with `[lower, upper]`; the
   start of the first non-empty intersection is the answer.
3. If none (the window lies in one night), the end of `[lower, upper]` closer to 07:00 to 22:00
   wins; a tie goes to the earlier end.
4. If `lower > upper` (the meal is too soon; never asked for a too-early meal) the answer is
   `upper`, so the function is total.

**Rationale**: "earliest" means the longest fridge rest, which spec 009 prefers. The poolish
table of FR-006 follows (lunch 7:00 am, early dinner 12:07 pm, dinner 1:37 pm, the day before).

**Alternatives**: the latest valid time (rejected: shorter fridge); the middle of the window
(rejected: no reason, and harder to explain).

## R4. Which meals are listed

**Decision**: meals are every meal time of today and the next five days (days 0 to 5) in time
order. Too-soon meals are dropped. The first list is the first three left; Later is every other
one up to the end of day 5. A saved choice is kept only when it is one of these (first or Later),
otherwise it is cleared (FR-013). Day labels: "Today", "Tomorrow", else the full weekday.

**Rationale**: Clarifications (three meals, then Later up to the end of the 5th day). Today is
always too soon with this recipe (21 hr 53 min) but the rule is general. FR-004 names "Today,
Tomorrow or the weekday", so tomorrow's meals say "Tomorrow" even though the spec's illustrative
list at Monday 9 am says "Tuesday"; the acceptance scenario and FR-004 decide. buildPlan accepts
days 1 to 7 ahead, so every listed meal can be planned.

**Alternatives**: a fixed count of days in Later (rejected by the Clarifications).

## R5. Saved wizard state

**Decision**: the chosen meal keeps the existing `wizard.day` and `wizard.time` fields, so state
saved by spec 008 still loads; a day and time that is not a listed meal at load or on screen is
cleared. `wizard.later` (boolean) says the Later list is open. The old `reminder` field is ignored
on load (dropped). `startAlarm: { planId, at }` is new and is kept only with a plan.

**Rationale**: no version bump, no migration code beyond ignoring one field; FR-013.

**Alternatives**: a `meal` id field (rejected: needs a migration and gives nothing more).

## R6. The result card and the main button

**Decision**: the card replaces the "Make my plan" button on the When question while a meal is
chosen; with no meal chosen, the disabled "Make my plan" stays, hinting "Choose a meal". Fits:
title "Start now", text "Your dough will be ready <day words> at <clock>.", button **Make my
plan**. Too early: title "Start <day words> at <clock>" (or "Start in 20 minutes" when under 30
minutes away), text "That's in <spoken duration>. Starting now would leave the dough resting too
long.", button **Set an alarm for <clock>**, then the secondary **Make my plan without an alarm**.
The card is a polite live region, so its change is announced. The too-soon banner and the
too-early line leave the When question (a too-soon meal cannot be chosen).

**Rationale**: FR-005 and the owner's "one result card with one main action". Spoken durations
follow spec 008 contracts/alarm-copy.md ("4 hours 37 minutes", not "4 hr 37 min").

## R7. Set an alarm, permissions and the schedule note

**Decision**: Set an alarm makes the plan (the schedule shows), then asks for alerts through the
existing permissions explanation (first time) or the phone's prompt (never asked), then sets the
start alarm and saves `startAlarm`. Without alerts the plan stays made and the schedule note says
"The app can't ring without alerts. Come back <day words> at <clock> to start." with **Turn on
alerts**; coming back from the settings with alerts on sets the alarm. With alerts but no exact
alarms the alarm is still set (inexact, as rests are) and the note says it is set.

The schedule note for a too-early plan (replacing Remind me): with the alarm set, "Start alarm set
for <day words> at <clock>" with **Cancel alarm**; without, "Too early to start" with the reason,
the suggested time and **Set an alarm for <clock>**. "Start anyway?" (spec 008 FR-031) stays.

**Rationale**: FR-008, FR-010, FR-011; spec 008 Story 5's single explanation.

## R8. Opening the start alarm (FR-007, FR-009)

**Decision**: the alarm's Open (and tapping its notification or the missed notice) opens
`doughplanner://start`. The app drains the journal, then, with a saved plan and no step started,
rebuilds the plan with the engine at the open time (`buildPlan(recipe, request, now)`, which gives
spec 009's fridge for that start) unless that would be too soon, clears `startAlarm`, and shows
step 1 without the too-early question. With steps under way it opens the steps; with no plan, the
first question. Starting from Start step-by-step while the start alarm is set also cancels it.

**Rationale**: FR-007 asks that a plan started at the suggested time is the plan the engine builds
then (Wednesday lunch from 7:00 am: fridge 23 hr 37 min, not 24 hr).

**Alternatives**: keeping the plan made days earlier and letting the fridge alarm's clamp absorb
the difference (rejected: the schedule would show a start time that never happened).

## R9. The native start alarm

**Decision**: new files `StartAlarm.kt` (store under `start_` keys in the module's
SharedPreferences, `setAlarmClock` at the start time with request code 4000, heads-up exact alarm
4001, ring-cycle steps 4002, pending intents 4003 to 4009), `StartAlarmReceiver.kt`,
`StartAlarmActivity.kt` (the alarm screen over the lock screen, reusing `activity_alarm.xml`: Open
as the main button, Stop, no Done or 5 more minutes) and `StartAlarmRecord.kt` (the Expo record).
It rings like a rest (the alarm channel, insistent, full-screen intent; 2 minutes, quiet 5, 2 more,
then the quiet missed notice, the engine's `ringTimes`), and the heads-up uses the existing
reminder channel. Shared files get one-line hooks: two functions in `DoughAlarmModule.kt`, one call
in `AlarmScheduler.cancelAll`, one in `BootReceiver.restore`, and two manifest entries.

The old Remind me notifications (`Reminders.kt`, `scheduleReminders`, `cancelReminders`) are no
longer called by the app but stay in the module and its interface until spec 010 is merged, to keep
the two branches' edits apart; removing them is a follow-up.

**Rationale**: the brief's merge guidance (spec 010 edits the same module); research R5 of spec
008 for how alarms ring.

## R10. Words

**Decision**: every new sentence is in `contracts/meal-copy.md`, marked "draft, owner to approve",
following spec 008 contracts/alarm-copy.md: short, second person, `formatClock`, spoken durations,
"today", "tomorrow" or "on <weekday>" in sentences. The alarm says "Time to start your pizza
dough." and "Open to begin: Mix the poolish." (the recipe's first step title); the heads-up keeps
spec 008's "Pizza dough: start in 30 minutes.".

## Decisions taken while building

### R11. The "fits" band and "Start in 20 minutes"

A meal between 29 hr 53 min and 30 hr 23 min away is not too early (spec 005's limit), so its tile
says "Start now", while buildPlan (spec 009) starts it up to 30 minutes later because the fridge is
already at 24 hours. This feature changes no rule (FR-007), so that stays. It follows that a too-early
meal's suggested start is always more than 30 minutes away with the poolish recipe, so the card's
"Start in 20 minutes" (spec edge case) cannot appear with it; the words are kept for other recipe
data and tested directly (`apps/mobile/tests/meal-words.test.tsx`), and the heads-up is skipped by
the engine whenever it would not be in the future.

### R12. What ends a start alarm

Every Make my plan from the When question (Make my plan, Make my plan without an alarm, the too-soon
banner's earliest tap) cancels a start alarm, whatever the meal; Set an alarm then sets a new one.
This is simpler than comparing plans and matches "Make my plan without an alarm" literally. Start
step-by-step (after Start anyway) cancels it too, since the cook has started. New plan and Clear
saved data cancel it through the module's `cancelAll`.

### R13. "How long until then" beyond a day

"That's in 99 hours 37 minutes" reads badly, so beyond 24 hours the card says "That's in about 4
days" (rounded to whole days); under a day it spells hours and minutes out (contracts/meal-copy.md).

### R14. Alerts off is remembered

When Set an alarm finds alerts off, `startAlarm` is saved with `blocked: true`: the schedule keeps
saying the app can't ring (with Turn on alerts) after the app is reopened, and coming back from the
settings with alerts on sets the alarm. A blocked alarm is never re-set on open and is never
cancelled with the module (nothing was set).

### R15. Later and the phone's back action

The Later list shows when `wizard.later` is true or the chosen meal is in it (so Back from the
schedule of a Later meal shows it chosen). Fewer days and the back action close it and keep the
choice only if it is in the first list (spec Story 2 scenario 3). `goBack` takes the clock for this.

### R16. CLAUDE.md

CLAUDE.md's one-line list of specs is not edited on this branch, to avoid a conflict with spec 010,
which edits the same line; the lead adds "011-meal-picker-start-alarm/ (the meal list on the When
question and the start alarm; Android only)" when merging. No command changed.
