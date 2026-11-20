# Research: Too Early to Start

There were no open questions in Technical Context. Each section records one design decision.

## R1. Where the preparation figures come from

- **Decision**: derive them from `STEPS` in `src/domain/recipe.ts`. Shortest is the sum of each step's `range[0]` or `minutes`; longest is the sum of each step's `range[1]` or `minutes`. Today that gives 1283 and 1823.
- **Rationale**: one source of truth (constitution III). A recipe change moves both figures, and a unit test pins today's values.
- **Alternatives**: constants (`MAX_PREP = 1823`) could silently drift from the recipe. Using instruction ranges such as "mix 10 to 15 minutes" was rejected because those steps have no `range` field, and the spec says to use their planned length.

## R2. The too-early test

- **Decision**: `isTooEarly(now, bakeAt)` returns `bakeAt - now > longestPrepMinutes() * 60_000`, using real elapsed milliseconds.
- **Rationale**: this matches FR-002 exactly (strictly more than), and it is safe across daylight-saving changes because `buildPlan` already adds durations as absolute milliseconds.
- **Alternatives**: comparing by wall-clock hours would be off by an hour across a daylight-saving change.

## R3. The come-back time

- **Decision**: `plan.steps[0].startAt`. In the wizard, before a plan exists, use `buildPlan(choices, now).steps[0].startAt`. That is the same function the schedule uses, so the wizard line and the schedule note always agree.
- **Rationale**: clarification Q1. When the bake is far away, `buildPlan` uses the 1080 min fridge, so the first step is 1433 min before the bake.

## R4. Saving "reminder added"

- **Decision**: store `reminderFor: string | null`, the `planId(plan)` the reminder was added for. A reminder counts as added only when `reminderFor === planId(currentPlan)`.
- **Rationale**: this resets on any plan change (a new plan, Change choices, a share link or Start a new plan) without every path having to clear it. `planId` already exists, is stable and holds no personal data.
- **Alternatives**: a boolean reset in `makePlan` would be missed by the share-link and hydrate paths. Keeping the failed state in memory only follows FR-009.

## R5. Asking before "Start step-by-step"

- **Decision**: a small `confirm()` component built on a native `<dialog>` opened with `showModal()`, appended to `document.body` (outside the screen root, so screen redraws do not destroy it). It resolves to `'start' | 'cancel'`.
  - **Focus**: `showModal()` moves focus to the first button ("Not yet", the safe default). On close, focus returns to the "Start step-by-step" button by its `data-key`.
  - **Escape**: the native `cancel` event resolves to `'cancel'`.
  - **Phone back action**: on open, push a history entry `{ pdpConfirm: true }` with no address change, as the wizard does. A `popstate` while the dialog is open closes it as `'cancel'`. Closing by a button calls `history.back()` to consume that entry, and the result is applied on the resulting `popstate`. This way the back action never leaves the schedule.
  - **Styles**: `.confirm` in `design/components.css`, tokens only. `::backdrop` uses the existing overlay or surface token at reduced opacity.
- **Rationale**: native modal semantics give focus trapping and `aria-modal` with no library. iOS Safari supports `<dialog>` from 15.4.
- **Alternatives**: `window.confirm()` (see the plan's Complexity Tracking); a full-screen route (too heavy for one question).
- **Skip rule**: ask only when `isTooEarly(now, plan.bakeAt)` and `Object.keys(doneAt).length === 0`.

## R6. The calendar file

- **Decision**: `buildStartReminderIcs(plan, exportedAt)` in `ics.ts`, reusing `utc`, `escapeText`, `fold` and `planId`. The UID is `<planId>-start@pizza-dough-planner`. The filename is `pizza-dough-start-<YYYY-MM-DD of start>.ics`. Delivery goes through the existing `deliver()` (download, then the share sheet).
- **Rationale**: same pipeline and behaviour as the existing export, with no new platform code. The distinct UID suffix keeps it apart from the per-step events (FR-006).

## R7. Keeping the note true while the app sits open

- **Decision**: the note is recomputed on every render. No extra timer is added: the spec allows "next redraw" (FR-010), and the schedule already redraws on any state change and on reopen.
- **Alternatives**: a one-shot `setTimeout` to the boundary was rejected for now as unneeded (constitution V). Revisit if testers find it confusing.
