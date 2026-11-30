# Implementation Plan: Kitchen Simplification

**Branch**: `006-kitchen-simplification` | **Date**: 2026-11-20 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `specs/006-kitchen-simplification/spec.md`

## Summary

Mostly removals, in an order that keeps the build green:

- **Removed:** typed entry, the Settings page, Share this plan, Mute and Keep screen on. The dark theme goes after the constitution is amended to v2.0.0.
- **Bottom of every screen:** a footer with **New plan** (disabled with no saved plan) and **Clear saved data**. Clearing keeps timer notifications.
- **Look:** icons get token colours, the too-early line becomes a warning, and the too-early note reads "about 24 hours".
- **Step-by-step screen:** shows "N steps until the rest" or "Resting …", with larger rest dots in a rest colour.
- **Calendar:** "Add to calendar" exports one event per rest end, each with one relative alert.

## Technical Context

**Language/Version**: TypeScript (strict), Node 22 for tooling

**Primary Dependencies**: none at runtime. Vite, Vitest (jsdom), Playwright and axe-core. No new dependencies.

**Storage**: `localStorage` `pdp:v1`. `preferences` loses `muted`, `keepScreenOn` and `theme`. Old saves still load (see [contracts/saved-preferences.md](./contracts/saved-preferences.md)).

**Testing**: Vitest unit tests and Playwright e2e (Chromium Pixel 7, WebKit iPhone 14), with a fake clock and axe. The suites that run in both themes drop to the light theme only.

**Target Platform**: phone browsers, offline after the first load

**Project Type**: static single-page web app, plain DOM

**Performance Goals**: gzipped JavaScript at or below today's 29.5 KB (SC-006)

**Constraints**: tokens only (`check-style.mjs`); `tokens.css` is generated; 48 px tap targets and 8 px gaps; AA contrast; no network after the first load; relative URLs only.

**Scale/Scope**: about 25 source files touched, 6 removed (`slots/sentence.ts`, `domain/request.ts`, `screens/settings.ts`, `slots/menu.ts` (Settings button part), `platform/wake-lock.ts`, plus their tests), 1 slot added (`slots/footer.ts`).

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principle | Check | Status |
|---|---|---|
| I. Design tokens, **both themes** | Item 5 removes the dark theme, which violates I as written. | **Fail until amended.** The first task is `/speckit-constitution`: v2.0.0, light theme only, and principle II's "AA in both themes" becomes "AA". Once amended: pass. |
| II. Kitchen-ready | Footer buttons use `.btn` (48 px). The warning line has an icon plus the word "Warning" for screen readers, never colour alone. Rest dots differ by size, not just colour. | Pass |
| III. Correct dough math | The rest-end events, the "N steps until the rest" label and "about 24 hours" are pure functions with unit tests. | Pass |
| IV. Tests first | Each requirement gets a test that fails first. Removals are proved by tests asserting the control is absent. | Pass |
| V. Simplicity | Net removal of code. One new slot (the footer) replaces the menu and Settings. | Pass |
| VI. Zero friction | Unchanged | Pass |
| VII. Offline | Unchanged. Privacy and offline specs stay. | Pass |
| VIII. Simple inputs | Taps only. The principle allows optional typed entry but doesn't require it, so removing it is fine. | Pass |
| IX. No backend | The reminder service stays as in spec 002. Clear saved data no longer calls it. | Pass |
| Constraints: calendar alarms at the end of each wait | Story 3 does exactly that, and drops the others. | Pass |

**Post-design re-check**: passes once T001 (the amendment) is done.

## Project Structure

### Documentation (this feature)

```text
specs/006-kitchen-simplification/
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── contracts/
│   ├── ui-copy.md             # footer, warning line, note, step label
│   ├── rest-end-ics.md        # the new Add to calendar file
│   └── saved-preferences.md   # what preferences hold now
└── tasks.md
```

### Source Code (repository root)

```text
.specify/memory/constitution.md     # v2.0.0 (light theme only)
design/tokens.json                  # drop the dark theme values; add rest and warning tokens if needed
design/components.css               # footer, .warning-line, .dot.is-rest; icon colours
scripts/build-tokens.mjs            # stop writing the dark media query and [data-theme] blocks
src/domain/
├── request.ts                      # REMOVE (sentence parser)
├── ics.ts                          # buildIcs → rest-end events only
├── progress.ts                     # + restLabel(plan, index, timer)
└── earliest.ts / schedule.ts       # + plannedPrepHours() (rounded, for "about 24 hours")
src/platform/
├── wake-lock.ts                    # REMOVE
└── audio.ts                        # drop the mute gate
src/state/
├── store.ts, persistence.ts, hydrate.ts   # preferences shrink; Clear keeps notify
└── actions/timer.ts                # drop setMuted and keep-screen-on
src/ui/
├── app.ts                          # no settings route, no data-theme; render footer on every screen
├── screens/settings.ts             # REMOVE
├── screens/plan.ts, steps.ts       # no sentence slots; no mute or keep-on
├── slots/sentence.ts               # REMOVE
├── slots/menu.ts                   # keep only renderShareChoice; Settings button removed
├── slots/footer.ts                 # NEW: New plan + Clear saved data with their confirmations
├── slots/too-early.ts              # warning line; note copy
└── components/icons.ts, step-card.ts      # icon colours; label and rest dots
tests/unit, tests/e2e               # remove sentence, settings and theme cases; add new ones
```

**Structure Decision**: the existing four layers, unchanged.

## Complexity Tracking

| Item | Why | Simpler alternative rejected because |
|---|---|---|
| Constitution amendment (I, II) | The user asked for light only | Keeping a dark theme nobody can choose contradicts the request |
