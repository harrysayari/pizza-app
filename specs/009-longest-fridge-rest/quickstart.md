# Quickstart: checking spec 009

Node 22, `npm install` done. All times are Sydney (the tests set `TZ`).

## Automated

```sh
npm run lint
npm run test:domain       # rule, edges, snapshot amendment and its proof
npm test                  # plus the web unit tests (too-early figure, come-back time)
E2E_PORT=4398 npm run test:e2e
npm run build             # budget still under 50 KB
```

Expected: everything passes; the snapshot test reports the 009 amendment covering 234 groups and
the 18 others unchanged.

Writing the amendment (once, during implementation, then review the diff):

```sh
GOLDEN_AMEND=009-longest-fridge-rest npx vitest run packages/domain/tests/golden-plans.test.ts
git diff --stat packages/domain/tests/fixtures/golden-plans.json   # only additions
```

## By hand (npm run dev, then change the clock with the browser's dev tools or test at these times)

| Clock | Choose | Expect |
|---|---|---|
| Sun 15 Nov 2026 10:00 | Mon, Lunch | First step 10:00 am, fridge 20 hr 37 min (was 12:37 pm and 18 hr) |
| Sun 15 Nov 2026 13:00 | Mon, Lunch | First step 1:00 pm, fridge 17 hr 37 min (unchanged) |
| Sun 15 Nov 2026 10:00 | Mon, Early dinner | Too early: "about 30 hours", "Come back on Sunday at 12:07 pm" (was 6:07 pm) |
| Sun 15 Nov 2026 12:00 | Mon, Early dinner | Not too early; first step 12:07 pm, fridge 24 hr |
| any | restore a plan saved before the change | same times as before |
