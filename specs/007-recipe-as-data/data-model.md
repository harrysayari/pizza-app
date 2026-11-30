# Data Model: Recipe as Data

Types live in `src/domain/`. Field names are the contract; wording and values for poolish are
exactly today's (FR-003).

## Recipe (`src/domain/recipe.ts`, type; `src/domain/recipes/poolish.ts`, data)

| Field | Type | Rule |
|---|---|---|
| `id` | `string` | Unique, kebab-case. Poolish: `'poolish'`. Stored in saved data. |
| `groups` | `readonly string[]` | Ingredient groups in display order. Poolish: `['Poolish', 'Final dough']`. |
| `ingredients` | `readonly RecipeIngredient[]` | Non-empty; ids unique; each `group` is in `groups`. |
| `referenceTotalGrams` | `number` | > 0. Poolish: 1230. |
| `ballGrams` | `Readonly<Record<PizzaSize, number>>` | A positive weight for every size in `PIZZA_SIZES`. Poolish: 12→280, 14→310, 16→350. |
| `steps` | `readonly RecipeStep[]` | Non-empty, in order; ids unique. |
| `longRest` | `string \| null` | Id of the one variable-length step, or null. That step MUST be a `wait` with a `range`. Poolish: `'poolish-fridge'`. |
| `parts` | `readonly RecipePart[]` | Non-empty; each `last` names a step; `last` steps appear in increasing step order; the final part's `last` is the final step. |

## RecipeIngredient

| Field | Type | Rule |
|---|---|---|
| `id` | `string` | Unique within the recipe. |
| `group` | `string` | One of `recipe.groups`. |
| `name` | `string` | Display name. |
| `grams` | `number` | > 0, grams in the reference batch. |

## RecipeStep (unchanged fields)

`id`, `title`, `instruction`, `kind: 'active' | 'wait'`, `minutes` (planned length; for the long
rest, the default), optional `range: [min, max]` with `min ≤ minutes ≤ max`, `uses` (ingredient ids,
each in `ingredients`), optional `usesBallWeight`.

## RecipePart (replaces `PART_DEFS` and progress `LABELS`)

| Field | Type | Poolish example |
|---|---|---|
| `id` | `string` | `'rest-poolish'` |
| `title` | `string` | `'Part 2: Rest'` |
| `note` | `string` | `'On the counter, in the fridge, then out for 1 hr.'` |
| `label` | `string` | `'Rest'` (step-screen breadcrumb) |
| `last` | `string` | `'poolish-warm'` |

## Choices (`src/domain/choices.ts`), not part of a recipe

`PIZZA_SIZES = [12, 14, 16]`, `type PizzaSize`, `TIME_CHOICES` (Lunch 12:30, Early dinner 18:00,
Dinner 19:30), `type TimeChoice`, `type TimeChoiceId`.

## Plan (changed)

| Change | Detail |
|---|---|
| added `recipe: Recipe` | The recipe the plan was built from. Not persisted (only its id is). |
| `fridgeMinutes` → `longRestMinutes` | Minutes given to `recipe.longRest`; equals the sum's variable part. For a recipe with no long rest it is 0. |

`Request`, `Step` and all other fields are unchanged.

## Saved data (`state/persistence.ts`; schema in spec 001 contracts)

| Key | Change |
|---|---|
| `version` | Stays `1`. |
| `recipe` | New, optional string. Written with every saved plan. Missing → `'poolish'`. Unknown → the plan part is invalid (dropped, as a malformed plan is today). |
| `fridgeMinutes` | Key unchanged; holds `longRestMinutes`. The web store keeps this name and gains `recipeId`. |

## Registry (`src/domain/recipes/index.ts`)

`RECIPES: readonly Recipe[]` (poolish only), `DEFAULT_RECIPE = POOLISH`,
`recipeById(id: string): Recipe | null`. Used only at the edges (making a plan, hydrate, share link).

## Recipe check (`src/domain/recipe-check.ts`)

`checkRecipe(recipe): string[]`, an empty list when valid. One message per problem listed in
FR-009. Used by tests for every recipe in `RECIPES` and the test-only sample; not imported by
any screen.
