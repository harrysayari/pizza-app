# Implementation Plan: Too Early to Start, with a Calendar Reminder

**Branch**: `005-too-early-reminder` | **Date**: 2026-11-20 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `specs/005-too-early-reminder/spec.md`

## Summary

When the bake is more than the longest preparation time away (1823 min, 30 hr 23 min), starting now would over-rest the dough. The app then:

1. shows a short line on the "when" question;
2. shows a note on the schedule that says when to come back (the plan's first step, 23 hr 53 min before the bake) and offers a one-event calendar reminder;
3. asks before "Start step-by-step" starts the steps.

Whether the reminder was added is saved with the plan. Everything is computed on the phone with pure functions. The reminder is a calendar file handed over the way the existing export is. There is no network and no service.

## Technical Context

**Language/Version**: TypeScript (strict), Node 22 for tooling

**Primary Dependencies**: none at runtime. Vite, Vitest (jsdom), Playwright and axe-core for build and test. No new dependencies.

**Storage**: `localStorage` key `pdp:v1`, with one new optional field (`reminderFor`). The version stays 1. See [contracts/saved-state-reminder.md](./contracts/saved-state-reminder.md).

**Testing**: Vitest unit tests in `tests/unit/` and Playwright e2e in `tests/e2e/` (Chromium Pixel 7, WebKit iPhone 14, fake clock, axe)

**Target Platform**: phone browsers (iOS Safari 15.4+, Android Chrome), offline after the first load

**Project Type**: static single-page web app (plain DOM, no framework)

**Performance Goals**: the note appears in the same render as the schedule, with no extra delay. The checks are a few additions per render.

**Constraints**: gzipped JS stays under 50 KB (budget check). No network request after the first load (`privacy.spec.ts`). Tokens only, with no literal colours or emoji outside `decor.ts` (`check-style.mjs`). 48 px tap targets, AA contrast in both themes.

**Scale/Scope**: 1 domain addition, 1 calendar builder, 1 slot, 1 small dialog, 1 saved field, and 3 screens touched (plan, schedule, and the start of the steps).

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principle | Check | Status |
|---|---|---|
| I. Design tokens | The note reuses `banner`. The dialog uses existing tokens (`--space-*`, surface and text colours) through `design/components.css`. No literal colours. | Pass |
| II. Kitchen-ready | Buttons use `.btn` (48 px). The dialog is a native modal `<dialog>`, which traps focus and returns it to the button. The note has an icon and words, and announces through `role="status"`. | Pass |
| III. Correct dough math | Shortest and longest preparation and the too-early check are pure functions in `src/domain/earliest.ts`, unit-tested at the boundary (1823 / 1824 min). | Pass |
| IV. Tests first | Every acceptance scenario gets a unit or e2e test with a fake clock. Note: part of the domain and slot code was drafted before this spec. Tasks must run those tests against the code with the new logic reverted and see them fail before keeping it. | Pass, with a follow-up in tasks |
| V. Simplicity | No new dependency. One new UI piece (the confirm dialog), justified below. Reuses `deliver()`, `planId()`, `renderBanner()` and the ICS helpers. | Pass |
| VI. Zero friction | No account or install. The reminder is optional. | Pass |
| VII. Offline | Pure computation plus a local file. Covered by the existing privacy and offline specs. | Pass |
| VIII. Simple inputs, forgiving | The wizard line only informs and never blocks. "Start anyway" means the cook is never stopped. No date picker. | Pass |
| IX. No backend | Does not touch `service/`. The reminder is not a push notification. | Pass |

**Post-design re-check (after Phase 1)**: unchanged, all pass. The saved field holds only a hash of the plan's own choices, with no personal data, and it is never put in a share link.

## Project Structure

### Documentation (this feature)

```text
specs/005-too-early-reminder/
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── contracts/
│   ├── ui-copy.md                 # every string, where it shows, when
│   ├── start-reminder-ics.md      # the one-event calendar file
│   └── saved-state-reminder.md    # the new saved field
└── tasks.md                       # /speckit-tasks
```

### Source Code (repository root)

```text
src/domain/
├── earliest.ts        # + shortestPrepMinutes, longestPrepMinutes, isTooEarly (drafted)
└── ics.ts             # + buildStartReminderIcs (drafted)
src/state/
├── store.ts           # + reminderFor: string | null
├── persistence.ts     # read and write the optional reminderFor
├── hydrate.ts         # carry reminderFor from saved state
└── actions/
    ├── plan.ts        # + comeBackAt(choices, now) for the wizard line
    └── reminder.ts    # NEW: markReminderAdded(plan), reminderAdded(plan)
src/ui/
├── slots/too-early.ts        # schedule note (drafted; switch state to the store) + wizard line
├── components/confirm.ts     # NEW: native <dialog> with two buttons, history-aware
├── screens/plan.ts           # wizard line on slide 3
├── screens/schedule.ts       # note under "Ready to bake" (drafted)
└── slots/schedule-actions.ts # Start step-by-step asks first when too early
design/components.css         # .confirm dialog styles (tokens only)
tests/unit/
├── too-early.test.ts         # domain and ICS (drafted)
├── persistence.test.ts       # + reminderFor round trip and old saves
└── reminder-actions.test.ts  # NEW
tests/e2e/
└── too-early.spec.ts         # wizard line, note, reminder, confirm, reopen (drafted; fix expectA11y import)
```

**Structure Decision**: the existing four layers (`domain`, `platform`, `state`, `ui`). The domain stays pure and the UI reads state only through actions.

## Complexity Tracking

| Addition | Why needed | Simpler alternative rejected because |
|---|---|---|
| `components/confirm.ts` (a modal dialog) | FR-008a: ask before starting, with focus moving in and back, and the phone's back action closing it | `window.confirm()` cannot be styled to tokens, ignores the theme, is blocked in some in-app browsers and breaks the e2e fake clock flow. An inline banner would not stop the tap. |
