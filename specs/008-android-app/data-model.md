# Data Model: Android App with Guided Steps and Alarms

Three layers hold data: the shared engine (pure, `packages/domain`), the app's saved state
(`apps/mobile`, `expo-sqlite` key-value store), and the native module's store (`dough-alarm`,
`SharedPreferences`). Times are `Instant` (milliseconds since the epoch, UTC), as in the web app.

## 1. Shared engine additions (packages/domain)

### 1.1 Recipe step: rest copy (added to spec 007's recipe data)

Each waiting step of a recipe gains a `rest` block, and every step gains `nextText`. These are
data (constitution XI); the poolish values are in contracts/alarm-copy.md.

| Field | Type | Rule |
|---|---|---|
| `rest.nowSentence` | string | What to do with the dough now, shown when the rest starts ("Leave it uncovered at room temperature."). Required on every waiting step. |
| `rest.endText` | string | First sentence of the alarm ("Uncovered rest is over."). Required on every waiting step. |
| `nextText` | string | How this step is named when it comes next ("seal it and rest 1 hour"). Required on every step after the first. |

The recipe check of spec 007 (FR-009) gains: every waiting step has `rest`, and every step after
the first has `nextText`. A recipe may end on an active step (007's test-only sample does): "Your
dough is ready to bake." is used only for a rest that is the recipe's last step (poolish's final
proof); any other rest's alarm says "Next: <nextText>.".

The step's existing `range` (fridge 960 to 1440 min, final proof 60 to 120 min) is what makes a
rest *ranged* for alarm timing. This is separate from spec 007's single variable-length long rest
used by planning.

### 1.2 RestAlarmRule (derived, not saved)

Computed by `restAlarmRule(plan, stepIndex)`.

| Field | Type | Rule |
|---|---|---|
| `stepId` | string | The rest. |
| `target` | Instant | Fixed rest: none used. Ranged rest: its planned end in the plan (fridge: bake time minus the planned lengths of the steps after it; final proof: the bake time). |
| `minMs`, `maxMs` | number | Fixed rest: both equal its recipe length. Ranged rest: its range in ms. |

`alarmAt(rule, startedAt) = clamp(target ?? startedAt + minMs, startedAt + minMs, startedAt + maxMs)`
(FR-015 to FR-017).

### 1.3 RestChain (derived, not saved)

`restChain(plan, fromIndex)`: the rules and copy of the rests that follow `fromIndex` directly,
stopping before the next active step. Passed to the native module so Done on an alarm can start
the next rest with the app closed (research R7).

### 1.4 ReadyEstimate (derived, not saved)

`estimateReadyWithAlarms(plan, progress, now)`: the ready time from the actual Done times, the
running rest's `alarmAt` (plus snoozes), the alarm rule applied to each rest not yet started
assuming each active step takes its planned length from the previous end, and planned lengths for
active steps. `readyMessage(estimate, plan)` returns null when `|readyAt − bakeAt| < 5 min`,
otherwise "Your dough will now be ready at <time>, <difference> later than planned." (or
"earlier"). The web app's existing `estimateReady` is unchanged.

### 1.5 Other pure helpers

| Function | Returns |
|---|---|
| `snoozeAllowed(rule, startedAt, alarmAt)` | true when the rest is ranged and `alarmAt + 5 min ≤ startedAt + maxMs` |
| `ringTimes(alarmAt)` | `{ first: [alarmAt, +2 min], repeat: [+7 min, +9 min], missedAt: +9 min }` |
| `restScreenSentence(step, alarmAt, now)` | nowSentence + " I'll ring you in 15 minutes, at 7:55 pm." or " I'll ring you tomorrow at 2:55 pm." (over 2 hours: "today", "tomorrow" or "on Saturday"), using `formatClock`, `formatSpokenDuration`, `formatDayWords` |
| `alarmText(plan, stepIndex)` | `{ title: endText, body: "Next: " + nextText of the next step + "." }`, or `{ title: endText, body: "Your dough is ready to bake." }` when the rest is the recipe's last step |
| `startReminderTimes(comeBackAt)` | `[comeBackAt − 30 min, comeBackAt]` |
| `alertLevel(perms)` | `"full"` when notifications and exact alarms are allowed; `"alerts"` when notifications only; `"none"` otherwise (full-screen permission does not lower the level; research R6) |

## 2. App saved state (apps/mobile)

One JSON document under the key `dough-planner/state`, written after every action. It reuses the
web app's saved-plan inputs (spec 007 `SavedPlanInputs`: recipe, request, bake instant and long-rest
minutes, with the recipe stored by its id under the key `recipe`, as in the web app's saved data) so
the plan is rebuilt by the engine with `planFromSaved`, not stored.

```text
AppState {
  version: 1
  wizard: { slide, size?, count?, day?, time? }
  plan?: {                          # spec 007 SavedPlanInputs, with the recipe by id
    recipe?: string                 # recipe id; absent = poolish; unknown = plan dropped
    request: { size, pizzas, day, time }
    bakeAt: Instant
    longRestMinutes: number         # within the recipe's long-rest range
  }
  screen: "wizard" | "schedule" | "steps" | "permissions"
  ticked: string[]                  # ingredient ids
  progress?: {
    current: number                 # step index on screen
    doneAt: Record<stepId, Instant>
    undo?: { stepId, until: Instant, restore?: Running }  # until = Done time + 60 s; restore = the
                                   # rest's timer when the step undone was a running rest (T039)
    running?: {
      stepId, startedAt: Instant, alarmAt: Instant,
      snoozes: number, rangAt?: Instant
    }
  }
  reminder?: { planId, at: [Instant, Instant] }    # set by Remind me
  permissionsExplained: boolean                    # explanation screen shown once
  journalSeq: number                               # last native journal entry applied
}
```

Validation: unknown version or unparsable JSON starts fresh (as the web app does); `running`
must name a waiting step at `progress.current`; `undo.until` in the past is dropped on load.

State transitions (steps):

```text
active step --Done--> next step
   next is rest  -> running = {startedAt: now, alarmAt: alarmAt(rule, now)}, alarm set, undo set
   next is active -> undo set
rest running --alarm rang--> rangAt set (screen shows "Time is up"; 5 more minutes if allowed)
rest running/rang --Done or Rest is over early--> as active step Done
rest rang --5 more minutes--> alarmAt += 5 min, snoozes += 1, alarm set again
any --Undo (before until) or Back one step + Go back--> previous step, doneAt removed,
   running cleared, alarm and countdown cancelled
any --New plan / Clear saved data--> cancelAll() in the module, state reset
```

## 3. Native module store (dough-alarm, SharedPreferences)

Readable by receivers without JavaScript. The app is the owner; the module writes only the
journal and the fields that Done or 5 more minutes on an alarm change.

```text
ScheduledRest {
  stepId, startedAt, alarmAt (wall), alarmElapsed, bootCount,
  title, body, countdownText, nextIsRest: bool, snoozeMaxAt?: Instant,
  phase: "waiting" | "ringing" | "repeat-wait" | "repeating" | "missed"
}
Chain: [{ stepId, target?, minMs, maxMs, title, body, countdownText, nextIsRest, snoozeMax? }]
Reminders: [{ id, at, text }]           # the two too-early reminders
Journal: [{ seq, type: "done" | "snooze" | "rang" | "missed", stepId, at }]
```

Rules: at most one `ScheduledRest` (FR-014); `cancelAll()` clears everything except the journal,
which the app clears after reading; the journal is capped at 50 entries.
