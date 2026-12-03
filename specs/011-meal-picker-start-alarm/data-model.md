# Data Model: Meal Picker and Start Alarm

Times are `Instant` (ms since the epoch, UTC); local dates are `YYYY-MM-DD` on the phone's calendar.

## 1. Engine (packages/domain, pure)

### 1.1 MealOption (`meals.ts`, derived)

| Field | Type | Rule |
|---|---|---|
| `day` | string | Local date of the meal, today to 5 days after today. |
| `time` | TimeChoice | Lunch 12:30, Early dinner 18:00 or Dinner 19:30 (`TIME_CHOICES`). |
| `bakeAt` | Instant | The meal's local time on `day`. |
| `daysAhead` | number | Local calendar days from today (0 to 5). |
| `status` | `'tooSoon' \| 'fits' \| 'tooEarly'` | `isTooSoon` → tooSoon; else `isTooEarly` → tooEarly; else fits. |
| `startAt` | Instant \| null | fits: `now`; tooEarly: `suggestedStart(recipe, bakeAt, now)`; tooSoon: null. |

`mealOptions(recipe, now)`: every meal of days 0 to 5, in time order, with status.

`mealLists(recipe, now)`: `{ first, later }`: the options not too soon; `first` is the first three,
`later` the rest. `findMeal(lists, day, time)` returns the offered meal for a saved choice, or null.

`mealDayLabel(option, now)`: "Today", "Tomorrow" or the full weekday name.

### 1.2 Start window and suggestion (`start-alarm.ts`, derived)

| Function | Returns |
|---|---|
| `maximumLeadMinutes(recipe)` | Sum of step minutes with the long rest at its range's high end (poolish 1793). |
| `startWindow(recipe, bakeAt)` | `{ from: bakeAt − maximumLead, to: bakeAt − minimumLead }` |
| `suggestedStart(recipe, bakeAt, now, day?)` | FR-006 (research R3); `day` defaults to `{ from: 420, to: 1320 }` minutes of the local day. |
| `startAlarmPlan(at, now)` | `{ at, headsUpAt?: at − 30 min (only when after now) }` |
| `startAlarmText(recipe)` | `{ title: 'Time to start your pizza dough.', body: 'Open to begin: <first step title>.', headsUpText: 'Pizza dough: start in 30 minutes.' }` |

## 2. App saved state (apps/mobile, `AppState`, version 1 unchanged)

```text
AppState {
  wizard: { slide, size?, count?, day?, time?, later?: boolean }   # day + time = the chosen meal
  plan?: SavedPlan                                                 # unchanged
  startAlarm?: { planId: string, at: Instant, blocked?: true }     # NEW: set by Set an alarm;
                                                                   # blocked: asked, but alerts are off
  # reminder (spec 008 Story 6) is no longer written; an old one is dropped on load
  ...everything else unchanged
}
```

Validation:

- A `wizard.day`/`wizard.time` pair that is not an offered meal now (too soon, or past the Later
  range) is cleared when the When question shows and when a plan is made (FR-013); either half
  alone is also cleared.
- `startAlarm` needs a plan; `planId` must be a string and `at` an instant; otherwise dropped.
- `wizard.later` is kept only when `true`.

State transitions:

```text
When question --tap meal--> wizard.day/time set (card shows)
              --Later--> wizard.later = true ; --Fewer days or back--> wizard.later = false
card fits     --Make my plan--> plan made; any start alarm cancelled (research R12)
card too early --Make my plan without an alarm--> plan made; any start alarm cancelled
               --Set an alarm--> plan made; ask for alerts; granted: scheduleStartAlarm, startAlarm saved;
                                 denied: startAlarm saved as blocked (research R14)
schedule note --Cancel alarm--> cancelStartAlarm, startAlarm removed
               --Set an alarm--> as above, from the schedule
start alarm Open / doughplanner://start --> plan rebuilt at now (if no step started and not too soon),
               startAlarm removed, steps at step 1 (no too-early question)
Start step-by-step with startAlarm set --> cancelStartAlarm, startAlarm removed, steps as before
New plan / Clear saved data --> cancelAll (the module cancels the start alarm too), state reset
```

## 3. Native module store (dough-alarm SharedPreferences, file `dough-alarm`)

```text
start_alarm: {                       # one at most
  at: Instant, title, body,
  headsUpAt?: Instant, headsUpText?,
  phase: "waiting" | "ringing" | "repeat-wait" | "repeating" | "missed"
}
```

Written by `scheduleStartAlarm`, removed by `cancelStartAlarm`, `cancelAll`, Stop and Open on the
alarm. The boot receiver sets a waiting one again (or posts the missed notice when its time passed
while the phone was off).
