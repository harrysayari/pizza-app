# Research: Longest Fridge Rest the Bake Time Allows

Numbers are for poolish: fixed steps 353 min (5 hr 53 min), fridge range 960 to 1440 min,
planned fridge 1080 min, final proof planned 90 min (range 60 to 120).

## R1. The rule

**Decision**: in `buildPlan`, when no `longRestMinutes` is passed,
`longRest = max(low, min(high, available − fixed))`, where `available` is the whole minutes from
now to the bake and `fixed` is the sum of every other step's planned minutes. Today the middle
term is `min(rest.minutes, …)`; only that changes.

**Rationale**: it is the owner's rule word for word, it is generic (any recipe's long rest and
range), and it leaves every plan with `available − fixed ≤ planned` untouched, which is exactly
FR-003.

**Alternatives considered**: a new option or a per-recipe "prefer longest" flag. Rejected: one
recipe, one rule, and an option nobody sets is complexity (constitution V). The test-only sample
recipe with a long rest follows the same rule (its default becomes its range's top, 180).

## R2. Too-early plans

**Decision**: the same rule applies, so a too-early plan has the 24-hour fridge and its first
step is 29 hr 53 min before the bake. `comeBackAt` (the "when" line), `tooEarlyStart` (the note
and the Start anyway question) and the start reminder all read the plan's first step already, so
they follow with no code change. The note's hour figure becomes the plan's own preparation,
`round((bakeAt − firstStart) / 1 hr)`, which is 30 for every too-early poolish plan.

**Rationale**: the owner's answer to the spec's question (A). Reading the figure from the plan
keeps the note true for any future recipe and for plans whose rule differs.

**Alternatives considered**: keep `plannedPrepMinutes(recipe)` and change its meaning. Rejected:
that function still answers a real question (the recipe's planned length) used by tests and by
spec 006's history; a new `planPrepMinutes(plan)` says what it measures.

## R3. The 30-minute band (29 hr 53 min to 30 hr 23 min)

**Decision**: the fridge is 24 hours, the final proof stays at 90 minutes, and the first step
starts up to 30 minutes after now. Not too early (the threshold stays at the longest preparation,
30 hr 23 min).

**Rationale**: spec 007 settled that planning varies one long rest. The final proof's range is
for the Android app's alarms at run time (spec 008 FR-015 to FR-017).

**Alternatives considered**: stretch the final proof up to 2 hours to fill the band. Rejected:
a second variable rest in planning, for a 30-minute wait at most.

## R4. The pinned plan snapshot

**Decision**: the fixture's original `hashes` and `samples` stay byte for byte as written before
spec 007. It gains `amendments: [{ spec: "009-longest-fridge-rest", date, reason, hashes,
samples }]` holding the new hashes and samples for the changed groups only. The test:

1. expects, for every group, the latest amendment's hash if it has one, else the original;
2. checks that the groups in the 009 amendment are exactly those with more than 1433 minutes from
   the clock to the bake (computed in the test, not listed by hand);
3. proves each amended group is only a longer fridge: building it with `longRestMinutes: 1080`
   passed explicitly reproduces the original hash, and the default build's `longRestMinutes`
   equals `clamp(available − 353, 960, 1440)`;
4. writes the amendment only when run with `GOLDEN_AMEND=009-longest-fridge-rest`, and in that
   mode refuses (throws) if any group outside the predicted set changed.

**Rationale**: the project rule is "never regenerate the fixture to make a change pass". An
amendment that keeps the original, is limited to a predicted set and proves the only difference
is the fridge is a deliberate, reviewable change, not a regeneration. Point 3 is strong: the
whole snapshot (plan, parts, crumbs, rest labels, both calendar files) of every changed group is
shown equal to the pre-007 output with the old fridge length.

**Alternatives considered**: regenerate the fixture. Rejected by the project rule and because it
would lose the pre-007 proof. Drop the hashes for changed groups. Rejected: they would no longer
be pinned against future drift.

## R5. Saved plans and share links

**Decision**: no change. Saved data stores `fridgeMinutes` and restores it as given (FR-006). A
share link carries the request, not the fridge, and is rebuilt when opened, so it gets the new
rule at that moment, as any new plan does.

## R6. Recipe data

**Decision**: `poolish.ts` keeps `minutes: 1080` (the planned length) and its fridge instruction
("for 16 to 24 hours. Do not go past 24 hours."). `plannedPrepMinutes` keeps returning 1433.

**Rationale**: FR-008; the planned length is still the recipe's statement of a typical fridge
rest, and tests pin it.

## R7. Tests whose expectations change

| Where | Today | After |
|---|---|---|
| `packages/domain/tests/schedule.test.ts` "keeps the fridge at 1080 minutes when the bake is far away" | 1080 | 1440, renamed |
| `schedule.test.ts` planParts minutes for the default plan | 1080 in part 2 | the plan's long rest |
| `packages/domain/tests/earliest.test.ts` "keeps 1080 when the first step is not in the past" | 1080 | the clamp value for that clock |
| `packages/domain/tests/recipe-sample.test.ts` sample long rest default | 120 | 180 |
| `tests/unit/too-early.test.ts` the note figure | about 24 hours | about 30 hours (`plannedPrepMinutes` test stays at 1433) |
| `tests/unit/plan-actions.test.ts` `comeBackAt` | Fri 7:37 pm | Fri 1:37 pm |
| e2e at Sun 15 Nov 2026 10:00, Monday dinner (too early) | first step Sun 7:37 pm | Sun 1:37 pm |
| `tests/e2e/too-early.spec.ts` | Friday or Sunday at 7:37 pm; "about 24 hours" | 1:37 pm; "about 30 hours" |

Each test is edited to the new value with a comment citing spec 009; none is deleted.

## R8. Documents superseded

Spec 001's assumption "A planning default of 18 hours in the fridge is used unless the bake time
forces a value between 16 and 24 hours", spec 005's independent test times, and spec 006 FR-013's
"about 24 hours" each get a dated "superseded in part by spec 009" note, as earlier specs did.
CLAUDE.md's snapshot rule gains "or amend it through a recorded spec amendment". The constitution
needs no change.

## R9. Android app (spec 008)

**Decision**: no change to spec 008. Its fridge alarm rule aims for the bake minus the planned
steps after the fridge, kept within 16 to 24 hours of the actual start, so it already uses the
longest fridge the time allows at run time. The app's plans come from the same `buildPlan`.
