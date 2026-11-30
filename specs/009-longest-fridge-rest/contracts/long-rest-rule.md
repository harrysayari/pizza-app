# Contract: the long-rest rule and the too-early figure

## buildPlan (packages/domain/src/schedule.ts)

```ts
buildPlan(recipe: Recipe, request: Request, now: Instant, opts?: { longRestMinutes?: number }): Plan
```

Signature unchanged. Behaviour when `opts.longRestMinutes` is absent and the recipe has a long
rest with range `[low, high]`:

```text
longRestMinutes = max(low, min(high, available − fixed))
```

Guarantees:

1. `low ≤ plan.longRestMinutes ≤ high`, an integer.
2. If `available − fixed ≤ recipe's planned long rest`, the plan equals the plan before spec 009.
3. If `plan.longRestMinutes < high`, `plan.steps[0].startAt − now < 1 min` (or negative when too
   soon).
4. The last step ends at `plan.bakeAt`; every step but the long rest has its planned length.
5. With `opts.longRestMinutes` given, behaviour is as before (validated, used as given).
6. A recipe with no long rest: unchanged (`longRestMinutes: 0`).

## planPrepMinutes (packages/domain/src/earliest.ts, new)

```ts
planPrepMinutes(plan: Plan): number   // (plan.bakeAt − plan.steps[0].startAt) / 60_000
```

## Too-early note (src/ui/slots/too-early.ts)

Text unchanged except the figure: "This dough takes about <round(planPrepMinutes(plan) / 60)>
hours, so starting now would leave it resting too long. Come back on <weekday> at <time> to
start. Do you want a calendar reminder?" For poolish too-early plans: "about 30 hours", and the
come-back time is 29 hr 53 min before the bake.

## Unchanged

`isTooSoon`, `isTooEarly` (threshold `longestPrepMinutes` = 1823), `earliestReady`,
`minimumLeadMinutes`, `plannedPrepMinutes` (1433), `planFromSaved`, the share link, the calendar
files' shape, spec 008's alarm rule.
