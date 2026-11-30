# Research: Recipe as Data

All Technical Context unknowns are resolved below. Each entry: decision, rationale, alternatives.

## R1. Where the engine lives in this feature

- **Decision**: keep the engine in `src/domain/`. Make it self-contained (no import that leaves
  `src/domain/`), enforce that with a lint rule, and run its tests in a Node environment. Moving it
  to `packages/domain/` as a workspace package is left to the Android app's plan (spec 008), which
  is the first feature with a second consumer.
- **Rationale**: principle V. A move now adds workspace, tsconfig and Vite changes with no consumer,
  and mixes a file move into a refactor whose acceptance test is "nothing changes". Once nothing
  in `src/domain/` imports outside it, the move is a mechanical `git mv` plus import rewrites.
- **Alternatives**: move to `packages/domain` now (rejected for the reason above); a separate repo
  (rejected: two repos for one product, and versioning overhead).

## R2. Breaking the domain's dependency on `platform/clock`

- **Decision**: move `Instant` and `localDateOf` into a new `src/domain/time.ts`.
  `src/platform/clock.ts` keeps `Clock` and `systemClock` and re-exports `Instant` and
  `localDateOf` from the domain, so UI and state imports keep working unchanged.
- **Rationale**: both are pure (a number type, and a date formatter on the runtime's local zone,
  which `formatClock` in the domain already relies on). The re-export direction (platform → domain)
  matches the allowed dependency direction in CLAUDE.md.
- **Alternatives**: inject `localDateOf` as a parameter (rejected: more call-site churn for a pure
  function); duplicate it (rejected: two copies drift).

## R3. Shape of the recipe and how rules receive it

- **Decision**: one `Recipe` object (data-model.md). Functions that build a plan from scratch take
  the recipe as their first argument (`buildPlan(recipe, request, now, opts)`,
  `earliestReady(recipe, …)`, `minimumLeadMinutes(recipe)`, `scaleIngredients(recipe, …)`,
  `ballGrams(recipe, size)`). A built `Plan` carries a reference to its recipe (`plan.recipe`),
  so functions that take a plan (`planParts`, `progressCrumbs`, calendar, reminders, estimate)
  read the recipe from it and keep their signatures.
- **Rationale**: explicit input where a plan is made; no extra parameter threading through the UI
  for plan-based helpers. A plan without its recipe cannot be interpreted, so carrying it is honest.
- **Alternatives**: a module-level "current recipe" (rejected: hidden global, violates FR-002); a
  registry lookup by `plan.recipeId` inside every helper (rejected: lookups that can fail in pure
  code, for no gain).

## R4. Identifying the variable-length long rest

- **Decision**: the recipe names it: `longRest: string | null` (a step id). That step's `minutes`
  is the planned default and its `range` the allowed range. Other steps may still have a `range`
  (poolish's final proof) used only for shortest and longest preparation, as today.
- **Rationale**: removes every `id === 'poolish-fridge'` test (schedule.ts, saved.ts, earliest.ts)
  without guessing from data shape; a range alone cannot identify it because the final proof also
  has one. At most one long rest (accepted spec decision 2).
- **Alternatives**: "the step with the largest range" (rejected: implicit and fragile).

## R5. Names that say "fridge"

- **Decision**: in the recipe engine, `fridgeMinutes` becomes `longRestMinutes` (`Plan`,
  `BuildOptions`, `SavedPlanInputs`). The saved-data key stays `fridgeMinutes` so the current release
  still reads new saves (FR-007), and the web app's store and `Loaded` keep that name too, since they
  mirror the saved data (changed during implementation: it avoided about 20 test edits with no gain).
  The store gains `recipeId`. `hydrate.ts` and `actions/plan.ts` map between the two names.
- **Rationale**: generic rules should not carry one recipe's vocabulary; the stored format is a
  contract with older cached builds and must not change.
- **Alternatives**: keep `fridgeMinutes` everywhere (rejected: misleading for other recipes);
  rename the stored key (rejected: breaks User Story 2 scenario 3).

## R6. Things that are not the recipe

- **Decision**: a new `src/domain/choices.ts` holds the wizard's recipe-independent choices:
  `PIZZA_SIZES` (12, 14, 16), `PizzaSize`, `TIME_CHOICES`, `TimeChoice`, `TimeChoiceId`. The long
  wait threshold (`LONG_WAIT_OVER_MINUTES = 120`) stays a global display rule in the engine.
- **Rationale**: accepted spec decision 3 (meal times are about the cook). Pizza sizes are a
  wizard choice; each recipe must give a ball weight for every size (recipe check).
- **Alternatives**: put sizes in the recipe (rejected for now: the wizard always offers all three;
  a future recipe that limits sizes can add that in its own spec).

## R7. Ingredient groups and schedule parts

- **Decision**: the recipe lists its ingredient groups in display order (`groups`) and its parts
  (`parts`: id, title, note, crumb label, last step id). `IngredientGroup` and `PartId` become
  `string`. `screens/schedule.ts` reads `plan.recipe.groups` instead of its hard-coded
  `['Poolish', 'Final dough']`; `progress.ts` reads `part.label` instead of its `LABELS` table.
- **Rationale**: both are poolish-specific today and would block a second recipe (FR-001, US4).

## R8. Saved data and share links

- **Decision**: saved data keeps `version: 1` and gains an optional `recipe` string, written
  whenever a plan is saved. Reading: missing means `poolish`; an id the app does not know makes
  the plan part invalid, the same path a malformed plan takes today (the plan is dropped, nothing
  crashes). Share links carry no recipe (accepted spec decision 1) and always mean poolish.
- **Rationale**: the current reader checks `version === 1` and ignores unknown keys (schema has
  `additionalProperties: true`), so an older cached build keeps reading new saves.
- **Alternatives**: bump to `version: 2` (rejected: an older build would discard a bake in
  progress).

## R9. Proving "identical" (SC-002)

- **Decision**: before any refactor, add a golden test that builds every request (3 sizes × 12
  counts × 7 days × 3 times) at four fixed clocks (an ordinary day, a too-soon evening, a day
  before a daylight-saving change, a too-early morning) and records a SHA-256 of a stable
  serialisation of the plan, its parts, its crumbs and its calendar text. A handful of full plans
  are kept as readable fixtures. The fixture is generated once from the current code, committed,
  and must still match after the refactor. The serialiser leaves out `plan.recipe` and maps
  `longRestMinutes` back to `fridgeMinutes`.
- **Rationale**: 2,268 plans per clock is too many to store whole; hashes catch any field change,
  and the readable samples make a failure easy to diagnose.
- **Alternatives**: comparing against `git show` of the old files at test time (rejected: brittle
  tooling); relying only on existing tests (rejected: they do not cover every request).

## R10. Running the engine's tests without a browser (SC-004)

- **Decision**: add `npm run test:domain`: `vitest run --environment node` over the domain test
  files (listed in `vite.config.ts` as a named group so the list cannot drift). Add a rule to
  `scripts/check-style.mjs`: every import in `src/domain/**` must be relative and stay inside
  `src/domain/`.
- **Rationale**: the lint rule proves zero dependencies (SC-004), and the Node run proves no
  hidden DOM use.

## R11. The reminder service step list

- **Decision**: `scripts/export-step-ids.mjs` imports `src/domain/recipes/poolish.ts` and writes
  `POOLISH.steps`. That file has only type imports, so Node's type stripping still loads it.
  The drift test reads the same list.

## R12. Size budget

- **Decision**: no new dependency. The recipe check is excluded from the page bundle (it is only
  used by tests), keeping growth well under the 1 KB budget (SC-006). `check-budget.mjs` is
  unchanged.
