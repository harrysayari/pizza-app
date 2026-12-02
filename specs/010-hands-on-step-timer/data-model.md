# Data Model: Optional Timer for Hands-On Steps

Three layers, as spec 008 data-model.md: the shared engine (`packages/domain`), the app's saved
state (`apps/mobile`), and the native module's store (`dough-alarm`, `SharedPreferences`). Times
are `Instant` (ms since the epoch, UTC).

## 1. Recipe data (packages/domain)

### 1.1 `RecipeStep.timer` (new, optional)

```text
WorkTimerCopy {
  endText: string    # the alarm's first line: "Mixing time is up."
  doneText: string   # its second line: "Tap Done when the dough has come together."
}
```

Rules, enforced by `checkRecipe` (spec 007 FR-009):

| Step | `timer` |
|---|---|
| hands-on (`kind: 'active'`) and `minutes >= 2` | required, both texts non-empty |
| hands-on with `minutes < 2` | must be absent (it would never be offered) |
| rest (`kind: 'wait'`) | must be absent (rests have their own `rest` words) |

The poolish values are in contracts/work-timer-copy.md. The test-only sample recipes gain words
for their hands-on steps.

### 1.2 Engine functions (`work-timer.ts`, pure, no clock of its own)

| Function / constant | Returns |
|---|---|
| `WORK_TIMER_MIN_MINUTES` | `2` |
| `offersWorkTimer(step)` | `step.kind === 'active' && step.minutes >= 2` |
| `workTimerOffer(plan, index)` | `null` when the step at `index` offers no timer (rest, short, or past the end); otherwise `{ stepId, minutes, ms, label, title, body, countdownText, countdownBody }`: `minutes` the step's planned `minutes`, `label` "Set a timer for 15 minutes", `title` = `timer.endText`, `body` = `timer.doneText`, `countdownText` the step title, `countdownBody` "Timer for 15 minutes.". Throws when a step offers a timer but has no words (a recipe that fails `checkRecipe`). |
| `workTimerEnd(offer, startedAt)` | `startedAt + offer.ms` |
| `workTimerSentence(endAt, now, level)` | "I'll ring you in 15 minutes, at 7:55 pm." (`full`), "I'll send you an alert in 15 minutes, at 7:55 pm." (`alerts`), "Keep the app open: it rings at 7:55 pm." (`none`) |
| `workTimerAlarm(offer, startedAt)` | the module's `WorkTimerAlarm` (contracts/work-timer-module.md) |

The ready estimate (`estimateReadyWithAlarms`), the schedule and the golden plans do not read
any of this (FR-009, SC-005).

## 2. App saved state (apps/mobile)

`Progress` (spec 008 data-model.md §2) gains one optional field:

```text
Progress {
  ...spec 008 fields
  workTimer?: {
    stepId: string       # the hands-on step on screen
    startedAt: Instant   # the tap
    endAt: Instant       # startedAt + the step's planned minutes
    rangAt?: Instant     # set when it rang in the app, or when restored past its ring cycle
  }
}
```

Validation in `parseState`: kept only when `stepId` is the step at `progress.current`, the engine
offers a timer for that step, `startedAt` and `endAt` are finite and `endAt > startedAt`;
otherwise dropped (the step shows with no timer).

State transitions (on a step that offers a timer):

```text
no timer  --Set a timer-->  running: {startedAt: now, endAt}, scheduleWorkTimer
running   --Stop timer-->   no timer, cancelWorkTimer
running   --now >= endAt on screen--> rangAt = now, ringInApp
rang      --Stop timer-->   no timer, stopRing + cancelWorkTimer
over (no rangAt, past ring cycle) on open --> rangAt = endAt (shown as missed, no ring)
over      --Set a timer-->  running again (replaces it)
any       --Done / Undo / Back one step--> the step opened has no timer; stopRing if rang, cancelWorkTimer
any       --New plan / Clear saved data--> cancelAll (the module clears it too), state reset
```

## 3. Native module store (dough-alarm, SharedPreferences file `dough-alarm`)

One new key, `work_timer`, holding at most one record:

```text
WorkTimerState {
  stepId, startedAt, endAt (wall), bootCount,
  title, body, countdownText, countdownBody,
  phase: "waiting" | "ringing" | "repeat-wait" | "repeating" | "missed"   # spec 008 Phase
}
```

Rules: `scheduleWorkTimer` replaces it; `cancelWorkTimer`, Stop and Open on the alarm, and
`cancelAll` remove it; the work timer never writes the journal (research R3). The rest keys
(`rest`, `chain`, `reminders`, `journal`, `journalSeq`) are untouched.
