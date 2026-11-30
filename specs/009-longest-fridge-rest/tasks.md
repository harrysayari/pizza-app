# Tasks: Longest Fridge Rest the Bake Time Allows

**Input**: Design documents from `specs/009-longest-fridge-rest/`

**Prerequisites**: plan.md, spec.md, research.md, data-model.md, contracts/long-rest-rule.md,
quickstart.md

**Tests**: required. Constitution III and IV ask for unit tests before the rule changes, and
FR-009 asks for a test of the snapshot amendment.

**Organization**: one engine rule serves all three stories. US1 and US3 come from the same change
in `buildPlan` and ship together; US2 proves nothing else moved.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: can run in parallel (different files, no dependency on an unfinished task)
- **[Story]**: US1 start now with a day or more to go, US2 nothing changes when time is short,
  US3 too early to start

## Phase 1: Setup

- [X] T001 Run the baseline gates on branch `009-longest-fridge-rest` before any change and note the counts in this file's Notes: `npm run lint`, `npm test`, `npm run test:domain`, `E2E_PORT=4398 npm run test:e2e`, `npm run build` (expected today: 341 unit tests, 176 domain tests, e2e 300 passed / 38 skipped, 26.8 KB)

---

## Phase 2: Foundational (blocks every story)

**Purpose**: let the pinned snapshot take a recorded amendment before the rule changes, so the
rule change can land with a proof instead of a regeneration (research R4).

- [X] T002 Extend `packages/domain/tests/golden-plans.test.ts` to read an optional `amendments` list from the fixture (`{ spec, date, reason, hashes, samples }`; data-model.md §4): a group's expected hash is the last amendment's entry for it, else the original `hashes` entry; the same for `samples`. The original `hashes` and `samples` are never written to. With no amendments the test behaves exactly as today and passes. Update the header comment: the fixture is never regenerated; it may only be amended by a spec, through `GOLDEN_AMEND`
- [X] T003 In the same file add the amend mode: when `process.env.GOLDEN_AMEND` is set to a spec name, compute every group, collect the ones whose hash differs from the current expected hash, throw if any of them is outside the spec's predicted set (for `009-longest-fridge-rest`: groups whose `floor((bakeAt − now) / 60000) > 1433`, computed from the clock, day and meal time; never a hand-written list), otherwise append (or replace) that spec's amendment with today's date, the reason "long rest uses the longest length that fits (spec 009 FR-001)", the changed hashes and the changed samples, write the fixture with `JSON.stringify(…, null, 1)` and a final newline, and fail with "amendment written, re-run". Without `GOLDEN_AMEND` the test never writes
- [X] T004 Run `npm run test:domain`: the snapshot test still passes with no amendment, and `git diff packages/domain/tests/fixtures/golden-plans.json` is empty

**Checkpoint**: the snapshot can take an amendment; nothing visible has changed.

---

## Phase 3: User Story 1 - Start now when there is a day or more to go (Priority: P1) 🎯 MVP

**Goal**: with 23 hr 53 min to 29 hr 53 min to the bake, the first step starts now and the fridge
is the time to the bake minus 5 hr 53 min; from 29 hr 53 min to 30 hr 23 min the fridge is
24 hours and the start is at most 30 minutes later.

**Independent Test**: at Sun 15 Nov 2026 10:00 (Sydney), Mon lunch: first step 10:00 am, fridge
1237 min (20 hr 37 min); before this change 12:37 pm and 1080.

### Tests for User Story 1 (write first, they must fail)

- [X] T005 [P] [US1] Add to `packages/domain/tests/schedule.test.ts` a `describe('long rest takes the longest length that fits (spec 009)')`: at Sun 15 Nov 2026 10:00, Mon lunch gives `longRestMinutes` 1237 and `steps[0].startAt` 10:00; available exactly 1433 gives 1080 (unchanged); 1434 gives 1081; exactly 1793 gives 1440 with the start at now; Sun 12:00 to Mon early dinner (1800) gives 1440 with the start at 12:07 pm, 7 minutes after now; for every available from 1313 to 1823 in steps of 1, `960 ≤ longRestMinutes ≤ 1440`, an integer, the last step ends at `bakeAt`, every other step has its planned length, and when `longRestMinutes < 1440` the start is less than 1 minute after now (contracts/long-rest-rule.md guarantees 1, 3, 4)
- [X] T006 [P] [US1] Add to `packages/domain/tests/recipe-sample.test.ts`: `SAMPLE_WITH_LONG_REST` far from the bake gets its range's top, 180 (was 120), and an explicit `longRestMinutes` is still used as given (guarantee 5); the sample recipe with no long rest still gives 0 (guarantee 6)
- [X] T007 [US1] Add to `packages/domain/tests/golden-plans.test.ts` the amendment proof (research R4 point 3): for every group in the `009-longest-fridge-rest` amendment, building each of its 12 plans with `{ longRestMinutes: 1080 }` passed explicitly reproduces the original hash; the default build's `longRestMinutes` equals `max(960, min(1440, available − 353))`; and the amendment's keys equal the predicted set exactly (234 of 252 groups). The test is skipped only while no 009 amendment exists, with a message that says so

### Implementation for User Story 1

- [X] T008 [US1] In `packages/domain/src/schedule.ts` `buildPlan`, change the long-rest default to `Math.max(low, Math.min(high, available - fixedMinutes))` with `[low, high]` the long rest's range (`rest.range ?? [rest.minutes, rest.minutes]`), and rewrite the comment above it: the long rest takes the longest length in its range that fits the time to the bake (spec 009 FR-001); an explicit `longRestMinutes` is used as given. Name no step id (constitution XI). T005 and T006 pass
- [X] T009 [US1] Write the amendment: `GOLDEN_AMEND=009-longest-fridge-rest npx vitest run packages/domain/tests/golden-plans.test.ts`, then re-run without it. Check with `git diff --stat` that the fixture only gained lines, that the original `hashes` and `samples` are byte for byte unchanged, and that the amendment lists 234 groups. T007 now runs and passes
- [X] T010 [P] [US1] Update `packages/domain/tests/schedule.test.ts`: "keeps the fridge at 1080 minutes when the bake is far away" becomes "uses 24 hours in the fridge when the bake is far away" expecting 1440; the planParts minutes and the per-step lengths that assume 1080 for the default plan use the plan's own `longRestMinutes`; each edit carries a `// spec 009` comment. No test is deleted
- [X] T011 [P] [US1] Update `packages/domain/tests/earliest.test.ts` "keeps 1080 when the first step is not in the past" to the value the new rule gives for that clock (`at(19, 10)` is Thu 19 Nov 10:00, 3450 min before Sat dinner, too early, so 1440) and rename it "uses the 24-hour fridge when the bake is far away"; the 960 and 1057 cases stay as they are (they are 1433 or less)
- [X] T012 [US1] Run `npm run test:domain`: all pass

**Checkpoint**: the engine plans the longest fridge rest; the snapshot is amended with its proof.

---

## Phase 4: User Story 2 - Nothing changes when time is short (Priority: P1)

**Goal**: plans with 23 hr 53 min or less to the bake, too-soon requests and saved plans are
exactly as before.

**Independent Test**: at Sun 15 Nov 2026 13:00, Mon lunch: fridge 1057 (17 hr 37 min), first
step 1:00 pm, as before.

- [X] T013 [P] [US2] Add to `packages/domain/tests/schedule.test.ts`: at Sun 15 Nov 2026 13:00, Mon lunch gives `longRestMinutes` 1057 and the start at 1:00 pm; for every available from 1313 to 1433, the plan equals `buildPlan(…, { longRestMinutes: max(960, min(1080, available − 353)) })` (guarantee 2)
- [X] T014 [P] [US2] Add to `packages/domain/tests/earliest.test.ts`: `isTooSoon`, `isTooEarly` (false at exactly 1823, true at 1824) and `earliestReady` give the same results as before for the existing cases (FR-004); no expectation in this file other than T011's changes
- [X] T015 [P] [US2] Add to `tests/unit/hydrate-recipe.test.ts` (or `tests/unit/persistence.test.ts` if the saved-plan cases live there): a plan saved with `fridgeMinutes: 1080` and a bake 28 hours away restores with fridge 1080 and its saved step times, not the 1440 or clamp value a new plan would get (FR-006, SC-005)
- [X] T016 [US2] Run `npm test`: the 18 unamended snapshot groups and the new US2 tests pass

**Checkpoint**: proof that only plans with more than 23 hr 53 min to go changed.

---

## Phase 5: User Story 3 - Too early to start (Priority: P2)

**Goal**: a too-early plan uses the 24-hour fridge: come back 29 hr 53 min before the bake; the
note says "about 30 hours".

**Independent Test**: at Sun 15 Nov 2026 10:00, Mon early dinner (18:00): too early; the note says
"This dough takes about 30 hours, … Come back on Sunday at 12:07 pm to start." (was "about 24
hours" and 6:07 pm).

### Tests for User Story 3 (write first)

- [X] T017 [P] [US3] Add to `packages/domain/tests/earliest.test.ts`: `planPrepMinutes(plan)` is `(bakeAt − steps[0].startAt) / 60000`: 1793 for a too-early poolish plan, 1590 for Mon lunch from Sun 10:00, 1433 for a plan with exactly 1433 available
- [X] T018 [P] [US3] Update `tests/unit/too-early.test.ts`: keep "plannedPrepMinutes is 1433" (the recipe's planned preparation, research R6) but change the note test to "the note's figure is the plan's preparation, about 30 hours" using `planPrepMinutes`; update the "planned" assertion in the ordering test to the plan's 1793 with a `// spec 009` comment
- [X] T019 [P] [US3] Update `tests/unit/plan-actions.test.ts` `comeBackAt`: Fri 7:37 pm becomes Fri 1:37 pm (`new Date(2026, 10, 20, 13, 37)`), with a `// spec 009` comment

### Implementation for User Story 3

- [X] T020 [US3] Add `planPrepMinutes(plan: Plan): number` to `packages/domain/src/earliest.ts` (contracts/long-rest-rule.md), exported through `packages/domain/src/index.ts`; update the comments in that file that say the planned fridge is used ("1080", "about 24 hours") to describe the new rule
- [X] T021 [US3] In `src/ui/slots/too-early.ts` compute the note's hours as `Math.round(planPrepMinutes(plan) / 60)` instead of `plannedPrepMinutes(plan.recipe)`, and change the comment to cite spec 009 FR-005. The note's text is otherwise unchanged. T017 to T019 pass
- [X] T022 [P] [US3] Update `tests/e2e/too-early.spec.ts`: every "7:37 pm" becomes "1:37 pm" (Friday and Sunday come-back times, the Start anyway question, the reminder note and the calendar failure note) and "about 24 hours" becomes "about 30 hours"; update the header comment ("its plan starts Fri 1:37 pm")
- [X] T023 [P] [US3] Update the shared clock comments and the first-step times in `tests/e2e/steps-helpers.ts`, `tests/e2e/plan.spec.ts`, `tests/e2e/steps.spec.ts`, `tests/e2e/a11y.spec.ts` and `tests/e2e/resume.spec.ts`: Monday dinner from Sunday 10:00 now starts Sunday 1:37 pm, so "7:37 pm" becomes "1:37 pm". Check each test that waits for or advances the fake clock past the first step and adjust the times it uses by the same 6 hours; do not change what any test checks
- [X] T024 [US3] Run `npm test` and `E2E_PORT=4398 npm run test:e2e`: all pass with the same skipped count as T001

**Checkpoint**: all three stories work; the web app shows the new plans.

---

## Phase 6: Polish & Cross-Cutting Concerns

- [X] T025 [P] Add a dated note "Superseded in part by spec 009 (2026-11-30): …" to `specs/001-pizza-dough-planner/spec.md` (the assumption "A planning default of 18 hours in the fridge …"), `specs/005-too-early-reminder/spec.md` (the independent test's "Come back on Friday at 7:37 pm" is now 1:37 pm) and `specs/006-kitchen-simplification/spec.md` (FR-013's "about 24 hours" is now the plan's preparation, about 30 hours), in the form those files already use for earlier supersessions
- [X] T026 [P] Update `CLAUDE.md`: the snapshot sentence becomes "pins every plan to its pre-007 output, plus amendments recorded by a spec (009): never regenerate its fixture to make a change pass; amend it only with `GOLDEN_AMEND=<spec>`"; the spec 009 entry in the specs list loses "planned"
- [X] T027 [P] Check `specs/008-android-app/` for any text that assumes an 18-hour fridge in a new plan (spec.md, data-model.md, contracts/alarm-copy.md); spec 008's alarm rule needs no change (FR-010), but fix any example that would now be wrong and note it here
- [X] T028 Run every gate again: `npm run lint`, `npm test`, `npm run test:domain`, `npm run steps` (service/src/steps.json unchanged), `npm run build` (still under 50 KB), `E2E_PORT=4398 npm run test:e2e`; walk through quickstart.md's by-hand table with `npm run dev`; record the counts in Notes and compare with T001

---

## Dependencies & Execution Order

- **Setup (T001)** first.
- **Foundational (T002 to T004)** before any story: the snapshot must accept an amendment before
  the rule changes.
- **US1 (T005 to T012)**: tests T005 and T006 fail first; T008 makes them pass; T009 needs T008
  and T003; T007 runs once T009 has written the amendment.
- **US2 (T013 to T016)**: needs T008 (it proves T008 left short-time plans alone). Can run in
  parallel with US3.
- **US3 (T017 to T024)**: needs T008. T008 breaks the too-early unit and e2e expectations, so US1
  and US3 must be merged together: the web app is only consistent once T024 passes.
- **Polish (T025 to T028)** last.

### Parallel opportunities

- T005 and T006 (different test files).
- T010 and T011 after T008.
- US2 tests T013 to T015, and US3 tests T017 to T019, all in different files.
- T022 and T023 (different e2e files).
- T025, T026 and T027 (different documents).

### Parallel example: User Story 3

```text
Task: "T017 planPrepMinutes tests in packages/domain/tests/earliest.test.ts"
Task: "T018 too-early figure tests in tests/unit/too-early.test.ts"
Task: "T019 comeBackAt in tests/unit/plan-actions.test.ts"
```

## Implementation Strategy

- **MVP**: Phases 1 to 3 plus Phase 5. The rule change (US1) also moves too-early plans (US3),
  so they cannot ship apart; US2 is the safety net and should land in the same merge.
- **Order inside the merge**: snapshot machinery, failing tests, the one-line rule, the
  amendment, then the too-early figure and the e2e times.
- **Release**: the web app changes for bakes more than 23 hr 53 min away. Deploy only when the
  owner asks (`npm run deploy`).

## Notes

- Never edit the original `hashes` or `samples` in the fixture; only the amendment may change, and
  only through `GOLDEN_AMEND`.
- Always set `E2E_PORT`.
- Baseline (T001, before any change): lint ok; `npm test` 341 tests in 32 files; `npm run test:domain` 176
  tests in 14 files; build 26.8 KB, check-budget ok; e2e 300 passed, 38 skipped.
- After (T028): lint ok; `npm test` 356 passed, 1 skipped (the placeholder that runs only while no 009
  amendment exists); `npm run test:domain` 189 passed, 1 skipped; `npm run steps` leaves
  service/src/steps.json unchanged; build 26.8 KB, check-budget ok; e2e 300 passed, 38 skipped.
- T009: the amendment covers 234 groups and 3 of the 4 samples (the too-soon sample is unchanged); the
  fixture's original `hashes` and `samples` parse identically, and the only line removed is the closing
  brace that gained a comma.
- T023: besides the planned "7:37 pm" and the 9 hr 37 min fast-forwards (now 3 hr 37 min), three more e2e
  expectations moved with the rule: Saturday lunch from Sunday starts Fri 6:37 am (was 12:37 pm); Part 2
  is 26 hr 15 min and the total 29 hr 53 min (was 20 hr 15 min and 23 hr 53 min); the too-soon fallback
  "Use Saturday 6:00 pm" from Friday 6:00 pm now starts within the minute (6:00 or 6:01 pm, was 6:07 pm).
- T027: spec 008's ranged-rest examples assume an 18-hour fridge; a dated note now says they describe a
  plan made 23 hr 53 min before the bake. No requirement changed.
- T028: quickstart's by-hand table is covered by the engine and e2e tests (Monday lunch from Sunday 10:00
  and 13:00, the 24-hour cap from Sunday 12:00, too-early times); it was not walked in a browser.
