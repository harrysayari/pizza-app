# Implementation Plan: Longest Fridge Rest the Bake Time Allows

**Branch**: `009-longest-fridge-rest` | **Date**: 2026-11-30 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `specs/009-longest-fridge-rest/spec.md`

## Summary

`buildPlan` picks the recipe's long rest (poolish: the fridge) as the longest length within its
range that fits the time to the bake, instead of the recipe's planned length. In code this is one
term: `min(rest.minutes, …)` becomes `min(rangeHigh, …)` in `packages/domain/src/schedule.ts`.
Everything else that shows times (the schedule, the too-early line and note, the start reminder,
the calendar files, the step screens) already derives from the plan, so it follows. The
too-early note's hour figure switches from the recipe's planned preparation to the plan's own
preparation. The pinned plan snapshot gains a recorded spec 009 amendment for the plans that
change, and a test proves each changed plan is the old plan with only the fridge longer (research
R4).

## Technical Context

**Language/Version**: TypeScript (strict), Node 22.

**Primary Dependencies**: none new. The engine (`@pizza/domain`) and the web app as they are.

**Storage**: unchanged. Saved plans keep `fridgeMinutes`; no new field, no version bump.

**Testing**: Vitest (`domain` project in Node, `web` project in jsdom); Playwright e2e with its fake
clock. Several e2e tests use Sunday 15 Nov 2026 10:00 with a bake on Monday dinner or later, which
is too early to start, so their pinned "7:37 pm" times move to "1:37 pm" (research R7).

**Target Platform**: the live web app now; the Android app (spec 008) gets the same rule through
the shared engine when it is built.

**Project Type**: engine rule change in an npm-workspaces monorepo (web app at the root,
`packages/domain`).

**Performance Goals**: none new; the rule is constant-time.

**Constraints**: plans with 23 hr 53 min or less to the bake must be unchanged (FR-003); the
too-soon rule and the 30 hr 23 min too-early threshold stay (FR-004); no step id in the rule
(constitution XI).

**Scale/Scope**: about 10 lines of engine and UI code; about 15 test files touched; 234 of the
252 pinned plan groups change (78 per pizza size: 76 too early, 2 in the 23 hr 53 min to
30 hr 23 min band), 18 stay identical.

## Constitution Check

*GATE: checked before Phase 0 and again after Phase 1 (constitution v3.0.0).*

| Principle | How this plan complies | Status |
|---|---|---|
| I. Design tokens | No visual change. | Pass |
| II. Kitchen-ready | No layout change; only times and one hour figure change. | Pass |
| III. Correct dough math | The rule stays a pure engine function with the clock passed in, shared by web and Android. The fridge never leaves the recipe's 16 to 24 hour range. Unit tests cover both ends of the range and the boundaries at 23 hr 53 min, 29 hr 53 min and 30 hr 23 min. | Pass |
| IV. Tests first | New engine tests for FR-001, FR-002 and the edges are written first and fail; the snapshot amendment has its own proof test (R4). | Pass |
| V. Simplicity | One term changes in `buildPlan`; no new option, no new state. | Pass |
| VI. Zero friction | The cook waits less before starting. | Pass |
| VII. Offline first | No change. | Pass |
| VIII. Simple inputs | No new input. | Pass |
| IX. No backend | No change; the reminder service only learns end times from the page. | Pass |
| X. Steps start their own timers | No change; spec 008's alarm rule is unchanged (FR-010). | Pass |
| XI. Recipes are data | The rule reads `recipe.longRest` and that step's `range`; it names no step. The poolish data does not change. | Pass |

Post-design re-check: no violations. No complexity tracking needed.

## Project Structure

### Documentation (this feature)

```text
specs/009-longest-fridge-rest/
├── plan.md              # This file
├── research.md          # Decisions R1 to R9
├── data-model.md        # The long-rest rule and the snapshot amendment
├── quickstart.md        # How to check the change
├── contracts/
│   └── long-rest-rule.md  # buildPlan's long-rest rule and the too-early figure
└── tasks.md             # /speckit-tasks, not created here
```

### Source Code (repository root)

```text
packages/domain/src/schedule.ts           # buildPlan: long rest = clamp(available − fixed, low, high)
packages/domain/src/earliest.ts           # new: planPrepMinutes(plan); comments updated
packages/domain/tests/schedule.test.ts    # new rule tests; "keeps 1080 far away" becomes 1440
packages/domain/tests/earliest.test.ts    # "keeps 1080 when …" cases updated
packages/domain/tests/recipe-sample.test.ts  # SAMPLE_WITH_LONG_REST default 120 → 180
packages/domain/tests/golden-plans.test.ts   # amendment section and its proof (R4)
packages/domain/tests/fixtures/golden-plans.json  # original part untouched; adds "amendments"
src/ui/slots/too-early.ts                 # hour figure from the plan, not the recipe
tests/unit/too-early.test.ts, tests/unit/plan-actions.test.ts  # 30 hours, 1:37 pm
tests/e2e/{too-early,plan,steps,a11y,resume}.spec.ts, tests/e2e/steps-helpers.ts  # times
specs/001, 005, 006 spec.md               # "superseded in part by spec 009" notes
CLAUDE.md                                 # the snapshot rule mentions recorded amendments
```

**Structure Decision**: no new files in the code; the change stays inside the engine's existing
`buildPlan` and one UI slot.
