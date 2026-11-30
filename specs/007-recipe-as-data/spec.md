# Feature Specification: Recipe as Data

**Feature Branch**: `007-recipe-as-data`

**Created**: 2026-11-30

**Status**: Draft

**Input**: User description: "Recipe as data: refactor the shared domain so a recipe is a data object
the domain functions take as input instead of module constants in src/domain/recipe.ts. Only
poolish exists; web app behaviour and output must stay identical; the domain must be packageable
for the Expo apps; saved state must still load."

## Context

Today the planner knows exactly one dough, the poolish recipe, and that knowledge is spread through
the planning rules: the ingredient list, the 14 steps, the ball weight for each pizza size, the
1,230 g reference batch, the fridge step's 16 to 24 hour range, the four "parts" of the schedule
screen, and several rules that recognise one step by its name (for example "the fridge step is the
one whose length varies"). Constitution v3.0.0 (principles III and XI) asks for one shared recipe
engine used by the web app and the coming Android and iOS apps, with a recipe as data the engine
takes as input, so new doughs, pizzas and toppings can later arrive as content rather than rewrites.

This feature changes no visible behaviour. Its users are the cook, who must notice nothing, and the
maintainer, who gains a recipe engine that can be shared with the apps and fed a second recipe
later.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - The cook notices nothing (Priority: P1)

A cook plans, views the schedule and follows the steps exactly as before. Every amount, time,
step title, instruction, part heading, warning, calendar file and reminder is the same as before
the change, for every pizza size, number of pizzas and bake time.

**Why this priority**: the change is only worth making if it is invisible. A wrong number ruins
food (principle III).

**Independent Test**: run the full existing unit and end-to-end suites unchanged against the new
build; all pass. Compare the plans produced before and after the change for every request the
wizard can make; they are identical.

**Acceptance Scenarios**:

1. **Given** any size (12, 14, 16 in), any number of pizzas (1 to 12) and any bake day and time the
   wizard offers, **When** the cook makes the plan, **Then** the amounts, step times, step text and
   schedule parts are identical to the current app's for the same request and clock.
2. **Given** a plan whose bake time is too soon or too early, **When** the plan is made, **Then**
   the earliest ready time, the too-early note and the reminder suggestion are identical to today's.
3. **Given** a plan, **When** the cook adds it to the calendar, **Then** the calendar file has the
   same events, times and wording as today.
4. **Given** the existing unit and end-to-end tests, **When** they run unchanged, **Then** they all
   pass.

---

### User Story 2 - Saved plans and shared links still open (Priority: P1)

A cook who made or started a plan before the update reopens the app and finds the same plan, at
the same step, with any running timer intact. A share link created before the update still opens
the same plan.

**Why this priority**: a bake in progress spans up to two days; losing it mid-bake breaks the
cook's dough.

**Independent Test**: load saved data and share links written by the current release into the new
build; each restores the same plan, progress and timers.

**Acceptance Scenarios**:

1. **Given** saved data from the current release (with no recipe named in it), **When** the app
   opens, **Then** it is read as the poolish recipe and restores the same plan, step and timers.
2. **Given** a share link from the current release, **When** it is opened, **Then** the same plan
   is offered as before.
3. **Given** saved data written by the new build, **When** an older release opens it (for example a
   cached copy before the update applies), **Then** it still loads, or is ignored exactly as any
   unreadable saved data is today, and never crashes the page.

---

### User Story 3 - One recipe engine for web and apps (Priority: P2)

The maintainer can take the recipe engine (the recipe data and every planning rule) and use it
unchanged in the Android and iOS apps, with its tests, without bringing anything that belongs to
the browser.

**Why this priority**: it is the reason for doing the change now, before the Android app is
specified and built, but the cook gets no value from it until the apps exist.

**Independent Test**: build and test the recipe engine on its own, outside the web app, with no
browser and no page; all its tests pass and it depends on nothing outside itself.

**Acceptance Scenarios**:

1. **Given** the recipe engine on its own, **When** its tests run with no browser environment,
   **Then** they all pass.
2. **Given** the recipe engine, **When** its dependencies are listed, **Then** it depends on
   nothing in the web app's screens, state or browser adapters.

---

### User Story 4 - A second recipe needs no code change (Priority: P3)

The maintainer can describe a different dough (other ingredients, a different number of steps,
a different long rest or none, different part headings) as data and have the engine plan it,
without changing any planning rule.

**Why this priority**: it proves principle XI, but no second recipe ships in this feature.

**Independent Test**: a test-only sample recipe that differs from poolish in its ingredients,
steps, step names, variable-length step and parts is planned by the engine and gives correct,
hand-checked amounts and times. The sample is never shown to cooks.

**Acceptance Scenarios**:

1. **Given** a test-only recipe with different step names and no step named like the poolish
   fridge step, **When** a plan is made from it, **Then** the engine uses that recipe's own
   variable-length step (or none) for the shortest, planned and longest preparation times.
2. **Given** a recipe whose data is inconsistent (a step uses an ingredient the recipe does not
   list, a range whose planned length lies outside it, a part that names a missing step, an empty
   step list), **When** the recipe is checked, **Then** the check reports what is wrong before
   any plan is made from it.

### Edge Cases

- Saved data with no recipe named is read as poolish. Saved data naming a recipe the app does not
  know is treated like any unreadable saved data today (ignored, with no crash and no error
  screen).
- A recipe with no variable-length step: shortest, planned and longest preparation are all equal.
- A recipe with more than one variable-length step: out of scope; the recipe check rejects it so
  the engine never has to guess (see Assumptions).
- Daylight-saving changes during a plan behave exactly as today (step lengths are absolute).
- The optional reminder service's copy of the step names must keep matching the recipe's steps, as
  the existing drift test already requires.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: A recipe MUST be a single data description holding: an identifier, its ingredients
  (each with an identifier, group, name and grams in the reference batch), the reference batch
  total, the ball weight for each pizza size, its ordered steps (each with identifier, title,
  instruction, active or waiting, planned length, optional allowed range, the ingredients it uses,
  and whether it shows the ball weight), which step (if any) is the variable-length long rest
  with its range, the schedule parts with their titles, notes and last steps, and the step-label
  names.
- **FR-002**: Every planning rule (amounts and scaling, ball weight, the back-timed schedule,
  earliest ready time and shortest, planned and longest preparation, the long-wait flag, schedule
  parts and step labels, rebuilding a plan from saved data, the running-late estimate, timer
  reminders and calendar events) MUST take the recipe as an input and MUST NOT name or look up
  any particular recipe's steps or ingredients by identifier.
- **FR-003**: The poolish recipe MUST be defined once, as data, with exactly today's values and
  wording.
- **FR-004**: For every request the wizard can make and any given clock, the plan, schedule,
  steps, warnings, calendar files and reminders MUST be identical to the current release's.
- **FR-005**: The existing unit and end-to-end tests MUST pass. Test changes are limited to how
  the recipe is passed in; no expected value, text or time may change.
- **FR-006**: Saved data and share links from the current release MUST load as the poolish
  recipe, restoring the same plan, step progress and timers.
- **FR-007**: New saved data MUST record which recipe the plan uses, in a way the current
  release still reads or safely ignores (FR-006 in reverse, User Story 2 scenario 3).
- **FR-008**: The recipe engine (recipe data plus planning rules) MUST be usable on its own: it
  MUST depend on nothing in the web app's screens, state, browser adapters or the page, so the
  Android and iOS apps can use it unchanged with its tests (principle III). The few shared
  helpers it needs today from outside (the instant-in-time type and the local calendar date of an
  instant) MUST move into the engine or be passed in.
- **FR-009**: A recipe check MUST report an inconsistent recipe (unknown ingredient used by a
  step, planned length outside its range, a part naming a missing step, steps out of part order,
  no steps, more than one variable-length step, a size with no ball weight) and MUST pass for
  poolish. The check MUST run in the tests for every recipe.
- **FR-010**: The engine MUST plan a test-only sample recipe that differs from poolish (User Story
  4) with correct, hand-checked amounts and times. The sample MUST NOT be offered to cooks.
- **FR-011**: The web app MUST stay within its current size budget and keep making no network
  request after the first load.
- **FR-012**: The cook-facing app MUST NOT gain a recipe choice, a new recipe, pizza styles or
  toppings in this feature (principle V).

### Key Entities

- **Recipe**: one dough the planner can schedule. Holds an identifier, ingredients, reference
  batch total, ball weights per size, ordered steps, the optional long rest, schedule parts and
  step-label names. Only poolish exists.
- **Recipe ingredient**: an ingredient of a recipe with its group (for poolish: "Poolish" and
  "Final dough") and its grams in the reference batch.
- **Recipe step**: one step of a recipe, active or waiting, with its planned length, optional
  range and the ingredients it uses.
- **Schedule part**: a named group of consecutive steps shown on the schedule screen (for poolish,
  Parts 1 to 4).
- **Plan** (existing): now also records which recipe it was made from. Saved plans without one are
  poolish.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: 100% of the existing unit and end-to-end tests pass with no change to any expected
  amount, time or text.
- **SC-002**: For every one of the 3 sizes × 12 pizza counts × every offered bake day and time,
  the new plan equals the current release's plan field for field.
- **SC-003**: Saved data and share links from the current release restore the same plan, step and
  timers in 100% of the test cases, including one mid-bake with a running timer.
- **SC-004**: The recipe engine's tests run and pass on their own with no browser environment, and
  the engine has zero dependencies on the rest of the web app.
- **SC-005**: A sample recipe with different steps is planned correctly with zero changes to the
  planning rules.
- **SC-006**: The web app's gzipped JavaScript grows by no more than 1 KB.

## Assumptions

- **Recipe identifier in saved data (decided without the user)**: the saved data keeps its current
  version and gains an optional recipe identifier; when it is missing the plan is poolish. This
  avoids a version bump that the current release would reject, so a cached older page never
  discards a bake in progress. Share links follow the same rule. *Open question for the user*:
  whether share links should carry the recipe at all while only poolish exists.
- **One variable-length step at most (decided without the user)**: the engine supports zero or one
  long rest with a range (poolish has the fridge rest; the final proof keeps its range only as
  planning information, as today). Supporting several is left to the spec that adds a recipe
  needing it. *Open question for the user*: whether any planned dough needs two variable rests.
- **Bake-time choices stay global (decided without the user)**: Lunch 12:30, Early dinner 18:00 and
  Dinner 19:30 are about the cook's meal, not the dough, so they stay outside the recipe.
- **Where the engine lives**: this feature makes the engine separable and self-contained; moving it
  into a shared package folder for the apps can happen here or in the Android app's plan, and is
  for `/speckit-plan` to decide.
- The calendar and reminder wording that names steps comes from the recipe's own step titles, as
  today.
- The optional reminder service's step list (`service/src/steps.json`) keeps being generated from
  the poolish recipe, and its drift test keeps passing.
- No visual, copy or accessibility change is in scope, so design tokens and screens are untouched.
