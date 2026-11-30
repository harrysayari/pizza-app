# Implementation Plan: Recipe as Data

**Branch**: `007-recipe-as-data` | **Date**: 2026-11-30 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `specs/007-recipe-as-data/spec.md`

## Summary

Turn the poolish recipe from module constants into one `Recipe` data object that every planning
rule takes as input, with no visible change to the web app. Approach: freeze today's output in a
golden test first; introduce `Recipe`, `RecipePart`, a poolish data file, a registry and a recipe
check; thread the recipe through amounts, earliest, schedule and saved (plans then carry
`plan.recipe`, so plan-based helpers keep their signatures); remove every lookup of a poolish step
id from the rules; move `Instant` and `localDateOf` into the domain so `src/domain/` imports
nothing outside itself; add an optional `recipe` key to saved data. The engine stays in
`src/domain/`; the Android plan (spec 008) moves it to `packages/domain/`.

## Technical Context

**Language/Version**: TypeScript 7 (strict), Node 22+

**Primary Dependencies**: none at runtime; Vite 8, Vitest 5, Playwright (existing, build/test only)

**Storage**: `localStorage` saved data, `version: 1`, gains optional `recipe` key

**Testing**: Vitest (jsdom for state/ui, Node for the domain via `npm run test:domain`), Playwright
e2e unchanged, new golden-plan test

**Target Platform**: the existing static web app (phone browsers); the domain must also run in
React Native later (no DOM, no Node-only APIs)

**Project Type**: single web project (refactor of its pure domain layer)

**Performance Goals**: no measurable change; plan building stays well under one frame

**Constraints**: identical output for every request (SC-002); gzipped JS growth ≤ 1 KB; no network
after first load; saved data readable by the current release

**Scale/Scope**: about 12 domain files, 6 state/ui call sites, about 10 unit test files touched for
how the recipe is passed in; one recipe

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principle | Check | Status |
|---|---|---|
| I. Tokens | No style or colour change. | Pass |
| II. Kitchen-ready | No UI change; a11y e2e suite stays green. | Pass |
| III. Dough math | Rules stay pure; one shared engine; golden test plus unit tests for every rule and the sample recipe; no rounding change. | Pass |
| IV. Tests first | Golden test written and committed before refactoring; new tests (recipe check, sample recipe, saved `recipe` key) written failing first. Clock stays injected. | Pass |
| V. Simplicity | No new dependency, no package move (R1), registry holds one recipe, no recipe choice for cooks. | Pass |
| VI. Access | Unchanged. | Pass |
| VII. Offline | Unchanged; privacy e2e stays green. | Pass |
| VIII. Taps only | No input change. | Pass |
| IX. No backend | Service step list regenerated from the same data, unchanged. | Pass |
| X. Steps start timers | Not affected (web app behaviour frozen by this feature). | N/A |
| XI. Recipes are data | This feature's purpose: rules take a recipe; adding one needs no rule change (sample recipe test). | Pass |

Post-design re-check (after data-model.md and contracts/): all rows still pass; no violations, so
Complexity Tracking is empty.

## Project Structure

### Documentation (this feature)

```text
specs/007-recipe-as-data/
├── plan.md              # This file
├── research.md          # Phase 0: decisions R1–R12
├── data-model.md        # Phase 1: Recipe, RecipePart, Plan and saved-data changes
├── quickstart.md        # Phase 1: how to validate
├── contracts/
│   └── engine-api.md    # Phase 1: the engine's public functions, before and after
└── tasks.md             # Phase 2 (/speckit-tasks)
```

### Source Code (repository root)

```text
src/domain/
├── recipe.ts            # types only: Recipe, RecipeIngredient, RecipeStep, RecipePart, isLongWait
├── recipes/
│   ├── poolish.ts       # POOLISH data (type imports only, so Node can load it for npm run steps)
│   └── index.ts         # RECIPES, DEFAULT_RECIPE, recipeById
├── recipe-check.ts      # checkRecipe (tests only)
├── choices.ts           # PIZZA_SIZES, TIME_CHOICES and their types
├── time.ts              # Instant, localDateOf (moved from platform/clock)
├── amounts.ts           # (recipe, …)
├── earliest.ts          # (recipe, …)
├── schedule.ts          # buildPlan(recipe, …); planParts from plan.recipe.parts
├── saved.ts             # stepsFromSaved/planFromSaved with recipe and longRestMinutes
├── progress.ts          # crumb labels from parts
└── ics.ts, reminders.ts, estimate.ts, alert.ts, timer.ts, wizard.ts   # import time.ts/choices.ts

src/platform/clock.ts    # keeps Clock/systemClock; re-exports Instant, localDateOf
src/state/               # persistence.ts (recipe key), hydrate.ts, share-link.ts, actions/plan.ts, store.ts
src/ui/                  # screens/schedule.ts (groups), components/tile.ts, slots/too-soon.ts

scripts/check-style.mjs       # + domain import rule
scripts/export-step-ids.mjs   # reads recipes/poolish.ts
vite.config.ts                # domain test group for test:domain
package.json                  # + test:domain

tests/unit/
├── golden-plans.test.ts      # new, first
├── fixtures/golden-plans.json
├── recipe-check.test.ts      # new
├── recipe-sample.test.ts     # new (test-only sample recipe)
└── existing files            # recipe passed in; no expectation changes
```

**Structure Decision**: single project; the engine stays in `src/domain/` and becomes
self-contained (research R1). Spec 008 moves it to `packages/domain/`.

## Implementation order (for /speckit-tasks)

1. Golden test and fixture from the current code (must pass before anything changes).
2. `time.ts` and `choices.ts`; repoint imports; domain import lint rule; `test:domain`.
3. `Recipe` types, `POOLISH` data, registry, `checkRecipe` and its tests.
4. Thread the recipe: amounts → earliest → schedule (`plan.recipe`, `longRestMinutes`) → saved →
   progress/parts; remove `poolish-fridge` lookups; update tests for the new arguments only.
5. State and UI call sites; persistence `recipe` key and its cases; schedule screen groups.
6. Sample recipe test; `npm run steps` and the drift test; update the spec 001 saved-state schema
   with the optional `recipe` property; update CLAUDE.md's architecture note for the domain.
7. Full gates: lint, unit, domain-only, e2e, build budget.

## Complexity Tracking

No constitution violations.
