# Data Model: Too Early to Start

## Preparation range (derived, not stored)

| Field | Type | Value today | Rule |
|---|---|---|---|
| shortest | minutes | 1283 | sum over `STEPS` of `range?.[0] ?? minutes` |
| longest | minutes | 1823 | sum over `STEPS` of `range?.[1] ?? minutes` |

Invariant: `shortest ≤ minimumLeadMinutes() (1313) ≤ planned (1433) ≤ longest`.

## Too-early status (derived, not stored)

`tooEarly = bakeAt − now > longest × 60 000 ms`. It is computed on each render from the current plan (or, in the wizard, from the plan the choices would give) and the current time. It never coexists with `tooSoon`.

## Come-back time (derived, not stored)

`comeBackAt = plan.steps[0].startAt`, which is `bakeAt − 1433 min` whenever `tooEarly` is true.

## Start reminder (a file, not stored)

| Field | Value |
|---|---|
| UID | `<planId(plan)>-start@pizza-dough-planner` |
| DTSTART | `comeBackAt` (UTC) |
| DTEND | `comeBackAt + 15 min` |
| SUMMARY | `Pizza dough: time to start` |
| DESCRIPTION | `Open Pizza Dough Planner and start with: <first step title>.` |
| VALARM 1 | DISPLAY, `TRIGGER;RELATED=START:-PT30M`, text `Pizza dough: start in 30 minutes.` |
| VALARM 2 | DISPLAY, `TRIGGER;RELATED=START:PT0S`, text `Time to start your pizza dough.` |

Full format: [contracts/start-reminder-ics.md](./contracts/start-reminder-ics.md).

## Reminder state

| Field | Where | Type | Lifetime |
|---|---|---|---|
| `reminderFor` | `AppState`, saved in `pdp:v1` | `string \| null` (a `planId`) | until it no longer matches the current plan's `planId` |
| failed | module state in `slots/too-early.ts` | keyed by `planId` | this session only |

Transitions for the plan on screen:

```text
not added ──Yes, hand-over ok──▶ added (reminderFor = planId)
not added ──Yes, hand-over fails──▶ failed ──Try again ok──▶ added
added ──new plan / share link / Start a new plan──▶ not added (planId no longer matches)
failed ──reopen app──▶ not added
```

## Confirm question (UI state, not stored)

`closed → open → closed(start | cancel)`. It opens only when `tooEarly` is true and no step has a `doneAt`. `start` calls `startSteps()`. `cancel` changes nothing.
