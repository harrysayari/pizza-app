# Contract: Recipe engine API

The public surface of `src/domain/` after this feature: the interface the web app uses now and
the Android and iOS apps will use (spec 008). Every function is pure; time comes in as `now`.

## Imports allowed

Files under `src/domain/` import only relative paths inside `src/domain/`. Enforced by
`scripts/check-style.mjs`.

## Signature changes

| Before | After |
|---|---|
| `ballGrams(size)` | `ballGrams(recipe, size)` |
| `scaleIngredients(totalGrams)` | `scaleIngredients(recipe, totalGrams)` |
| `minimumLeadMinutes()` | `minimumLeadMinutes(recipe)` |
| `plannedPrepMinutes()`, `shortestPrepMinutes()`, `longestPrepMinutes()` | same names, `(recipe)` |
| `isTooEarly(now, bakeAt)`, `isTooSoon(now, day, time)` | `(recipe, …)` first |
| `earliestReady(now, today)` | `earliestReady(recipe, now, today)` |
| `buildPlan(request, now, { fridgeMinutes })` | `buildPlan(recipe, request, now, { longRestMinutes })` |
| `stepsFromSaved({ request, bakeAt, fridgeMinutes })` | `stepsFromSaved({ recipe, request, bakeAt, longRestMinutes })` |
| `planFromSaved(saved, now, started)` | unchanged signature; `saved` gains `recipe` |
| `isLongWait(step)` | unchanged |
| `planParts(plan)`, `progressCrumbs(plan, i)`, calendar, reminders, estimate, timer, alert | unchanged signatures; read `plan.recipe` where they need recipe data |

## Errors

`buildPlan` keeps its `RangeError`s. The long-rest check uses the recipe's own range:
`longRestMinutes must be an integer from <min> to <max>`; poolish's message text is therefore
identical to today's. Passing `longRestMinutes` to a recipe with no long rest is a `RangeError`.

## New exports

`Recipe`, `RecipeIngredient`, `RecipeStep`, `RecipePart` (types); `POOLISH`, `RECIPES`,
`DEFAULT_RECIPE`, `recipeById` (registry); `checkRecipe` (test use); `Instant`, `localDateOf`
(`time.ts`); `PIZZA_SIZES`, `TIME_CHOICES` and their types (`choices.ts`).

## Removed exports

`STEPS`, `INGREDIENTS`, `SIZES`, `REFERENCE_TOTAL_GRAMS`, `FRIDGE_RANGE`,
`FRIDGE_DEFAULT_MINUTES` (all now fields of `POOLISH`), and the `PartId` and `IngredientGroup`
unions (now `string`).
