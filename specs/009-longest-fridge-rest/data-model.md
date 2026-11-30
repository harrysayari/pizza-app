# Data Model: Longest Fridge Rest the Bake Time Allows

No saved shape changes. Two things change meaning: how a new plan's long rest is chosen, and the
snapshot fixture gains an amendment list.

## 1. Plan (engine, derived)

| Field | Before | After |
|---|---|---|
| `longRestMinutes` | `max(low, min(planned, available − fixed))` | `max(low, min(high, available − fixed))` |
| `steps[0].startAt` | `bakeAt − (fixed + longRestMinutes)` | same formula |

- `available` = `floor((bakeAt − now) / 1 min)`; `fixed` = every non-long-rest step at its planned
  minutes (poolish 353); `low`, `high` = the long rest's range (poolish 960, 1440); `planned` = its
  `minutes` (1080).
- An explicit `longRestMinutes` option is used as given and must be an integer within the range,
  as today.
- Invariants: `low ≤ longRestMinutes ≤ high`; the last step ends at `bakeAt`; when
  `longRestMinutes < high`, `steps[0].startAt` is within one minute of `now` (or in the past for a
  too-soon request, as today).

Poolish by time to the bake (`available`):

| Available | Fridge | First step |
|---|---|---|
| under 1313 (21 hr 53 min) | 960 | in the past: too soon (unchanged) |
| 1313 to 1433 | `available − 353` | now (unchanged) |
| 1434 to 1793 | `available − 353` (1081 to 1440) | now (**was**: 1080, start later) |
| 1794 to 1823 | 1440 | up to 30 min after now (**was**: 1080) |
| over 1823 (too early) | 1440 | 29 hr 53 min before the bake (**was**: 23 hr 53 min) |

## 2. Plan preparation (derived, new helper)

`planPrepMinutes(plan) = (bakeAt − steps[0].startAt) / 1 min`. The too-early note's figure is
`round(planPrepMinutes(plan) / 60)` (poolish too-early plans: 1793 → 30).

## 3. Saved data (web, unchanged)

`version: 1`, `fridgeMinutes` restored as given. Plans saved before the change keep their times.

## 4. Snapshot fixture (`packages/domain/tests/fixtures/golden-plans.json`)

```text
{
  hashes:  { "<clock>/<size>/<day>/<time>": sha256 }   # original, never edited
  samples: { ... }                                     # original, never edited
  amendments: [
    { spec: "009-longest-fridge-rest", date: "2026-11-30",
      reason: "long rest uses the longest length that fits (spec 009 FR-001)",
      hashes:  { <changed groups only> },
      samples: { <changed samples only> } }
  ]
}
```

Rule: a group's expected hash is the last amendment's entry for it, else the original. The 009
amendment's keys must equal the groups with `available > 1433` (234 of 252).
