# Quickstart: validating Recipe as Data

Prerequisites: Node 22+, `npm install`.

## 1. Golden plans (SC-001, SC-002): do this before refactoring

```sh
npx vitest run tests/unit/golden-plans.test.ts   # first run writes the fixture, if missing
git add tests/unit/fixtures/golden-plans.json
```

After the refactor, the same command must pass without rewriting the fixture. The fixture covers
3 sizes × 12 counts × 7 days × 3 times at four clocks (research.md R9).

## 2. Everything else still passes

```sh
npm run lint        # includes the domain import rule (FR-008)
npm test            # all unit tests, unchanged expectations (FR-005)
E2E_PORT=4395 npm run test:e2e
```

## 3. The engine stands alone (SC-004)

```sh
npm run test:domain   # domain tests in a Node environment, no jsdom
```

Expected: pass. `npm run lint` fails if any file in `src/domain/` imports outside it.

## 4. Old saved data and links (SC-003)

`tests/unit/persistence.test.ts` and `tests/unit/hydrate-wizard.test.ts` gain cases for:
saved data with no `recipe` (current release, mid-bake with a running timer) → same plan, step and
timer; `recipe: "poolish"` → same; `recipe: "unknown"` → plan dropped, no throw. An existing share
link opens the same plan (`share-link` tests).

## 5. A second recipe plans with no rule change (SC-005, FR-009, FR-010)

`tests/unit/recipe-sample.test.ts` plans a test-only recipe (different ingredients, five steps,
no long rest, two parts) and checks hand-computed amounts and times; `checkRecipe` passes for it
and for `POOLISH`, and reports each FR-009 problem for a deliberately broken copy.

## 6. Budget and privacy (SC-006, FR-011)

```sh
npm run build   # check-budget: gzipped JS must be within 1 KB of 26.5 KB
E2E_PORT=4396 npx playwright test tests/e2e/privacy.spec.ts
```

## 7. Service step list

```sh
npm run steps && git diff --exit-code service/src/steps.json   # unchanged
```
