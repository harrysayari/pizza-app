---
description: "Tasks for 007 Recipe as Data"
---

# Tasks: Recipe as Data

**Input**: Design documents from `specs/007-recipe-as-data/`

**Prerequisites**: plan.md, spec.md, research.md, data-model.md, contracts/engine-api.md, quickstart.md

**Tests**: Required. Constitution IV (tests first) and spec FR-005/FR-009/FR-010/SC-001–SC-005.
Existing tests may change only in how the recipe is passed in; no expected amount, time or text
may change (FR-005).

**Organization**: grouped by user story (spec.md). The recipe threading is US1 because "the cook
notices nothing" is its acceptance test; US2–US4 build on it.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: can run in parallel (different files, no dependency on an incomplete task)
- **[Story]**: US1–US4 from spec.md

---

## Phase 1: Setup (freeze today's behaviour)

**Purpose**: capture the current output before any code moves (research R9).

- [X] T001 Write `tests/unit/golden-plans.test.ts`: for 3 sizes × pizzas 1–12 × the 7 offered days × the 3 `TIME_CHOICES`, at four fixed clocks (an ordinary Wednesday 09:00; a too-soon evening 21:00 the day before; the week of a daylight-saving change in the test's `TZ`; a too-early morning), build the plan and hash (SHA-256 via `node:crypto`) a stable, key-sorted JSON serialisation of `{ plan (without any `recipe` field, with `longRestMinutes` written as `fridgeMinutes` when present), planParts(plan), progressCrumbs(plan, i) for every step i, the calendar text from `src/domain/ics.ts` }`. Store hashes in `tests/unit/fixtures/golden-plans.json` keyed by case name, plus 4 full readable samples. If the fixture is missing, write it and fail with "fixture written, re-run"; otherwise compare. Set `TZ` explicitly in the test (e.g. `Australia/Sydney`) so DST cases are deterministic
- [X] T002 Run `npx vitest run tests/unit/golden-plans.test.ts` twice on the unchanged code (first writes, second passes) and keep `tests/unit/fixtures/golden-plans.json`. This fixture MUST NOT be regenerated for the rest of the feature

**Checkpoint**: the golden test passes against the current code.

---

## Phase 2: Foundational (blocking)

**Purpose**: domain-owned time and choices, and the recipe types and data, before rules change.

- [X] T003 Create `src/domain/time.ts` with `export type Instant = number` and `localDateOf` moved verbatim from `src/platform/clock.ts`; change `src/platform/clock.ts` to keep `Clock`/`systemClock` and `export { type Instant, localDateOf } from '../domain/time'`
- [X] T004 Repoint every `src/domain/*.ts` import of `../platform/clock` to `./time` (`ics.ts`, `alert.ts`, `timer.ts`, `estimate.ts`, `reminders.ts`, `earliest.ts`, `schedule.ts`, `saved.ts`)
- [X] T005 [P] Create `src/domain/choices.ts`: `PIZZA_SIZES = [12, 14, 16] as const`, `type PizzaSize`, `TIME_CHOICES`, `TimeChoice`, `TimeChoiceId` moved from `src/domain/recipe.ts`; update imports in `src/domain/wizard.ts` (use `PIZZA_SIZES` in place of its local `SIZES`), `src/domain/earliest.ts`, `src/domain/schedule.ts`, `src/state/share-link.ts`, `src/state/actions/plan.ts`, `src/ui/components/tile.ts`, `src/ui/slots/too-soon.ts`, `src/ui/screens/plan.ts`, `tests/unit/earliest.test.ts`, `tests/unit/schedule.test.ts`
- [X] T006 Rewrite `src/domain/recipe.ts` as types only: `RecipeIngredient { id; group: string; name; grams }`, `RecipeStep` (unchanged fields), `RecipePart { id; title; note; label; last }`, `Recipe { id; groups; ingredients; referenceTotalGrams; ballGrams: Readonly<Record<PizzaSize, number>>; steps; longRest: string | null; parts }`, plus `LONG_WAIT_OVER_MINUTES` and `isLongWait` (unchanged). `type StepKind` stays here
- [X] T007 Create `src/domain/recipes/poolish.ts` exporting `POOLISH: Recipe` with exactly today's values: `id: 'poolish'`, `groups: ['Poolish', 'Final dough']`, the 8 ingredients, `referenceTotalGrams: 1230`, `ballGrams: {12: 280, 14: 310, 16: 350}`, the 14 steps verbatim (fridge `minutes: 1080`, `range: [960, 1440]`; final proof `range: [60, 120]`), `longRest: 'poolish-fridge'`, and the 4 parts from `PART_DEFS` in `src/domain/schedule.ts` with labels from `LABELS` in `src/domain/progress.ts` (Poolish, Rest, Final dough, Final rest). Only `import type` lines, so Node type stripping can load it
- [X] T008 Create `src/domain/recipes/index.ts`: `RECIPES = [POOLISH]`, `DEFAULT_RECIPE = POOLISH`, `recipeById(id: string): Recipe | null`

**Checkpoint**: `npm run lint` passes once Phase 3 callers compile; types and data exist.

---

## Phase 3: User Story 1 - The cook notices nothing (Priority: P1) 🎯 MVP

**Goal**: every rule takes the recipe; no rule names a poolish step; output identical.

**Independent Test**: golden test (T001) plus the full unit and e2e suites pass unchanged.

- [X] T009 [US1] `src/domain/amounts.ts`: `ballGrams(recipe, size)` from `recipe.ballGrams`; `scaleIngredients(recipe, totalGrams)` from `recipe.ingredients` and `recipe.referenceTotalGrams`; `Ingredient.group` becomes `string`. Update `tests/unit/amounts.test.ts` to pass `POOLISH` and read `POOLISH.ingredients` instead of `INGREDIENTS`
- [X] T010 [US1] `src/domain/earliest.ts`: `minimumLeadMinutes`, `plannedPrepMinutes`, `shortestPrepMinutes`, `longestPrepMinutes`, `isTooEarly`, `isTooSoon`, `earliestReady` take `recipe` first; replace each `s.id === 'poolish-fridge'` with `s.id === recipe.longRest` and `FRIDGE_RANGE`/`FRIDGE_DEFAULT_MINUTES` with the long-rest step's `range`/`minutes` (zero variation when `longRest` is null). Update `tests/unit/earliest.test.ts` and `tests/unit/too-early.test.ts` arguments only
- [X] T011 [US1] `src/domain/schedule.ts`: `buildPlan(recipe, request, now, { longRestMinutes })`; validate size via `recipe.ballGrams`; long-rest validation from the recipe's range with message `longRestMinutes must be an integer from <min> to <max>`, and `RangeError` if `longRestMinutes` is given for a recipe with no long rest; iterate `recipe.steps`; `Plan` gains `recipe: Recipe` and renames `fridgeMinutes` → `longRestMinutes`; remove `stepMinutes`'s id check; `PartId` becomes `string`; `planParts` reads `plan.recipe.parts` and `PART_DEFS` is deleted. Update `tests/unit/schedule.test.ts` (use `POOLISH.steps`, `POOLISH.longRest`; existing expectations unchanged; adjust only error-message assertions if they quote `fridgeMinutes`, which is an argument-name change)
- [X] T012 [US1] `src/domain/saved.ts`: `SavedPlanInputs { recipe; request; bakeAt; longRestMinutes }`; `stepsFromSaved` iterates `saved.recipe.steps` using `saved.recipe.longRest`; `planFromSaved` sets `plan.recipe` and uses the recipe for `ballGrams`, `scaleIngredients`, `minimumLeadMinutes`, `earliestReady`
- [X] T013 [US1] `src/domain/progress.ts`: crumb `label` from `part.label`; delete `LABELS`; `Crumb.id` becomes `string`. Update `tests/unit/progress.test.ts` call sites only
- [X] T014 [P] [US1] Check `src/domain/ics.ts`, `reminders.ts`, `estimate.ts`, `alert.ts`, `timer.ts` for any use of recipe constants or poolish ids; change to `plan.recipe` where found; update `tests/unit/ics.test.ts`, `reminders.test.ts`, `alert.test.ts`, `estimate.test.ts`, `timer.test.ts` plan construction to `buildPlan(POOLISH, …)`
- [X] T015 [US1] State call sites: `src/state/actions/plan.ts` (`buildPlan(DEFAULT_RECIPE, …)`, `isTooSoon(DEFAULT_RECIPE, …)`, `longRestMinutes`), `src/state/store.ts` and `src/state/hydrate.ts` (`fridgeMinutes` → `longRestMinutes`, pass the recipe to `planFromSaved`), `src/state/share-link.ts` (size check via `PIZZA_SIZES`); update `tests/unit/plan-actions.test.ts`, `store.test.ts`, `share-link.test.ts`, `hydrate-wizard.test.ts` arguments only
- [X] T016 [US1] UI call sites: `src/ui/screens/schedule.ts` reads groups from `plan.recipe.groups` (delete the literal `['Poolish', 'Final dough']`) and keys `partOpen` by `string`; `src/ui/components/tile.ts` builds size tiles from `PIZZA_SIZES` with `DEFAULT_RECIPE.ballGrams[size]`; `src/ui/slots/too-soon.ts`, `src/ui/slots/too-early.ts`, `src/ui/screens/steps.ts` pass `DEFAULT_RECIPE` or `plan.recipe` where they call changed functions. Update `tests/unit/tile.test.ts` imports only
- [X] T017 [US1] `grep -rn "poolish-fridge\|FRIDGE_\|STEPS\b\|INGREDIENTS\|REFERENCE_TOTAL\|SIZES\b" src/` returns only `src/domain/recipes/poolish.ts`; fix any remainder
- [X] T018 [US1] Run `npx vitest run tests/unit/golden-plans.test.ts` (must pass with the fixture from T002, not regenerated), `npm run lint`, `npm test`, `E2E_PORT=4395 npm run test:e2e`

**Checkpoint**: US1 done; the web app is unchanged to the cook.

---

## Phase 4: User Story 2 - Saved plans and shared links still open (Priority: P1)

**Goal**: saved data from the current release loads; new saves name the recipe; older builds still read new saves.

**Independent Test**: persistence and hydrate tests below.

- [X] T019 [US2] Tests first in `tests/unit/persistence.test.ts`: (a) saved data with no `recipe` key loads as poolish with the same request, bake time and `fridgeMinutes`; (b) a plan saved by the new code writes `recipe: "poolish"` and keeps key `fridgeMinutes` and `version: 1`; (c) `recipe: "unknown"` drops the plan part exactly as a malformed plan does today and does not throw; (d) the object written by the new code passes the current reader's rule `version === 1` with every key it reads unchanged. Observe (b) and (c) fail
- [X] T020 [US2] `src/state/persistence.ts`: read optional `recipe` (`"Missing → 'poolish'. Unknown → the plan part is invalid (dropped, as a malformed plan is today)."`, data-model.md); write `out.recipe = s.recipe.id` with each saved plan; keep the stored key `fridgeMinutes` mapped to/from `longRestMinutes`; hold the resolved recipe in the saved shape so `src/state/hydrate.ts` passes it to `planFromSaved`
- [X] T021 [US2] Test in `tests/unit/hydrate-wizard.test.ts` (or a new `tests/unit/hydrate-recipe.test.ts`): current-release saved data mid-bake with a running timer and ticked steps restores the same step index, timer end and ticks (SC-003)
- [X] T022 [P] [US2] Test in `tests/unit/share-link.test.ts`: a link in today's format opens the same request (no recipe parameter is read or written; accepted spec decision 1)
- [X] T023 [P] [US2] Add the optional `"recipe": { "type": "string" }` property, with a description "missing means poolish", to `specs/001-pizza-dough-planner/contracts/saved-state.schema.json`

**Checkpoint**: US2 done.

---

## Phase 5: User Story 3 - One recipe engine for web and apps (Priority: P2)

**Goal**: `src/domain/` stands alone and its tests run without a browser.

**Independent Test**: `npm run test:domain` passes; lint fails on an outside import.

- [X] T024 [US3] `scripts/check-style.mjs`: for every file under `src/domain/`, each `import`/`export … from` specifier must start with `./` or `../` and resolve inside `src/domain/`; report file and line otherwise. Verify by temporarily adding `import '../platform/clock'` to a domain file and seeing lint fail, then remove it
- [X] T025 [US3] `vite.config.ts` and `package.json`: add a `test:domain` script running `vitest run --environment node` over the domain test files (`amounts`, `earliest`, `schedule`, `progress`, `ics`, `reminders`, `alert`, `estimate`, `timer`, `wizard`, `recipe`, `golden-plans`, `recipe-check`, `recipe-sample`), with the list kept in one exported constant in `vite.config.ts` (or a `tests/unit/domain-tests.json`) so it cannot drift
- [X] T026 [US3] Run `npm run test:domain`; fix any hidden DOM or `window` use in `src/domain/` it reveals

**Checkpoint**: US3 done.

---

## Phase 6: User Story 4 - A second recipe needs no code change (Priority: P3)

**Goal**: recipe check and a test-only sample recipe prove principle XI.

**Independent Test**: `tests/unit/recipe-check.test.ts` and `tests/unit/recipe-sample.test.ts` pass with no change to any rule file.

- [X] T027 [P] [US4] Tests first, `tests/unit/recipe-check.test.ts`: `checkRecipe(POOLISH)` is `[]`; a broken copy reports, one message each: step uses an unknown ingredient; `minutes` outside its `range`; part `last` names a missing step; part `last` steps out of step order or final part not ending on the last step; empty `steps`; `longRest` naming a step that is not a `wait` with a `range`; more than one long rest is impossible by type, so test `longRest` naming a missing step; a size in `PIZZA_SIZES` with no `ballGrams`; an ingredient `group` not in `groups`; duplicate step or ingredient ids. Every recipe in `RECIPES` passes
- [X] T028 [US4] Implement `src/domain/recipe-check.ts` `checkRecipe(recipe): string[]` until T027 passes; not imported by any file under `src/ui/` or `src/state/`
- [X] T029 [US4] Tests, `tests/unit/recipe-sample.test.ts` with a test-only `SAMPLE` recipe in `tests/unit/helpers/sample-recipe.ts`: two groups, 3 ingredients, 5 steps with different ids, `longRest: null`, two parts. Assert `checkRecipe(SAMPLE)` is `[]`; hand-computed amounts for 2 × 12 in; step start/end times back from a fixed bake time; `shortestPrepMinutes === plannedPrepMinutes === longestPrepMinutes` when no step has a range; `planParts` gives the two parts with their titles; `progressCrumbs` labels; passing `longRestMinutes` throws `RangeError`. Then a variant with `longRest` set to its own step id plans with that step's range. No rule file changes to make these pass (if one is needed, it is a FR-002 bug to fix in the rule)

**Checkpoint**: US4 done.

---

## Phase 7: Polish & cross-cutting

- [X] T030 [P] `scripts/export-step-ids.mjs`: import `src/domain/recipes/poolish.ts` and write `POOLISH.steps`; update its comment; `tests/unit/steps-drift.test.ts` reads `POOLISH.steps`. Run `npm run steps` and confirm `git diff --exit-code service/src/steps.json`
- [X] T031 [P] Update `tests/unit/recipe.test.ts` to test `POOLISH` (same assertions on today's values) and `isLongWait`
- [X] T032 [P] `CLAUDE.md`: in Architecture, say `src/domain/` imports nothing outside itself (lint-enforced), recipes are data in `src/domain/recipes/`, `npm run test:domain` exists (Commands table), and "constitution v3.0.0"
- [X] T033 `npm run build`: gzipped JavaScript within 1 KB of 26.5 KB (SC-006); `E2E_PORT=4396 npx playwright test tests/e2e/privacy.spec.ts` passes (FR-011)
- [X] T034 Run every step of `specs/007-recipe-as-data/quickstart.md`; confirm no `[ ]` task left and the golden fixture unchanged (`git diff --exit-code tests/unit/fixtures/golden-plans.json`)

---

## Dependencies & Execution Order

- Phase 1 (T001–T002) before everything: the fixture must come from untouched code.
- Phase 2 (T003–T008) blocks all stories. T003 → T004; T005, T006 can run after T003; T007 needs T006; T008 needs T007.
- US1 (T009–T018) is sequential along the rule chain: amounts → earliest → schedule → saved → progress → others → state → UI → sweep → gates. T014 can run alongside T013.
- US2 (T019–T023) needs US1. US3 (T024–T026) needs Phase 2 and is best run after US1 (the lint rule only passes once T004 is done). US4 (T027–T029) needs US1.
- US2, US3 and US4 can run in parallel with each other after US1.
- Polish after all stories.

## Parallel examples

- After T003: T005 and T006 together.
- After US1: US2 (T019–T023), US3 (T024–T026) and US4 (T027–T029) as three streams; inside US2, T022 and T023 together.
- Polish: T030, T031, T032 together.

## Implementation strategy

MVP is Phases 1–3: the golden test plus the threaded recipe give the whole benefit with zero
visible change. Then US2 (saved data, P1, must ship together with US1 in the same release, since
US1 renames in-memory fields that persistence maps), then US3 and US4. Ship as one release; the
cook sees nothing.
