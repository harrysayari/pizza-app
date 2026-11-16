# Implementation Plan: Guided Plan Wizard

**Branch**: `003-guided-plan-wizard` | **Date**: 2026-11-16 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `/specs/003-guided-plan-wizard/spec.md`

## Summary

Replace the one-page Plan form with a three-slide wizard (size, how many, when) that reuses the sentence box, too-soon banner, `buildPlan` and saved state. The answers so far and the slide the user is on become a small `wizard` part of app state, saved with the rest, so a reload returns to the same slide, and a saved plan still reopens on its schedule or step. While the wizard is open, answers edit a draft; the plan is built only when the user taps "Make my plan", which keeps done steps and running timers (spec FR-022). The look (tiles instead of chips and the plus and minus stepper, drawn icons, more space) comes from feature 004, which is built first or together. No new dependency, no network, no new colours.

## Technical Context

**Language/Version**: TypeScript (strict), Vite, Node 22 (as in feature 001)

**Primary Dependencies**: none new (no runtime dependencies, constitution V and IX)

**Storage**: the existing `localStorage` key `pdp:v1`, with one new optional field `wizard` (additive, so the version stays 1; see `contracts/saved-wizard.md`)

**Testing**: Vitest for the pure wizard rules and the saved field; Playwright (Chromium Pixel 7 and WebKit iPhone 14, fake clock, axe) for the slides, resume, back button, sentence box, too-soon rule and reduced motion

**Target Platform**: mobile Safari 16.4+ and Chrome on Android, as feature 001

**Project Type**: static single-page web app (client only)

**Performance Goals**: a slide change shows in one frame of the existing render path; JavaScript stays under the 50 KB gzipped budget (now 26.3 KB)

**Constraints**: offline after first load, no request of its own, 48 px targets, 16 px text, AA contrast in both themes, reduced motion honoured, relative URLs only

**Scale/Scope**: 3 slides, 1 new screen file replacing `screens/plan.ts`, 1 new pure domain file, 1 small component, one persisted field

## Constitution Check

*GATE: passes before research and again after design (v1.2.1).*

| Principle | Result |
|---|---|
| I Design tokens | Pass. New styles use tokens only; `check-style.mjs` still runs. |
| II Kitchen-ready | Pass. Single question per slide helps one-handed use; Next and Back are 48 px and 8 px apart; progress text plus drawing; reduced motion respected. |
| III Dough math | Unchanged. The wizard calls the existing `buildPlan`; a test proves wizard and old form give the same plan (SC-005). |
| IV Test the behaviour | Pass. Each acceptance scenario gets a test, written failing first. |
| V Simplicity | Pass. One draft, three slides, no router, no dependency. History uses `pushState` only to make the phone's back action move one slide. |
| VI Zero friction | Pass. Nothing to install or sign in to. |
| VII Offline | Pass. No request. |
| VIII Simple inputs | Pass. Tap choices, no date picker, too-soon is a banner with a one-tap fix, sentence box fills the same visible choices. |
| IX No backend | Pass. Nothing is sent. |

No violations, so the Complexity Tracking table is empty.

## Project Structure

### Documentation (this feature)

```text
specs/003-guided-plan-wizard/
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── contracts/
│   └── saved-wizard.md   # the one new optional field in pdp:v1
└── tasks.md              # next step (/speckit-tasks)
```

### Source code (changes only)

```text
src/
├── domain/
│   └── wizard.ts              # NEW pure rules: slides, draft, titles, can-advance, landing slide, stale-day clean-up
├── state/
│   ├── store.ts               # + `wizard` in AppState and initialState
│   ├── persistence.ts         # + read and write the optional `wizard` field
│   ├── hydrate.ts             # start, restore, link, startNewPlan and clearSavedData fill the wizard
│   └── actions/
│       ├── plan.ts            # setRequest edits the draft while on the plan screen; makePlan builds from it;
│       │                      # changeChoices fills the draft from the plan; new next/back/goTo slide actions
│       └── wizard-history.ts  # NEW the phone's back action (pushState and popstate)
├── ui/
│   ├── screens/plan.ts        # REWRITTEN: renders the current slide with feature 004's tiles
│   ├── components/wizard-progress.ts  # NEW "Question 2 of 3" and the three dough-ball dots
│   ├── slots/sentence.ts      # after a sentence is understood, move to the landing slide
│   └── app.ts                 # new-view key includes the slide, so each slide starts at the top
├── styles/app.css             # slide layout and the short slide animation (inside prefers-reduced-motion: no-preference)
design/components.css          # .wizard-progress, .wizard-actions (tokens only)

tests/
├── unit/wizard.test.ts        # NEW rules; persistence of the new field
└── e2e/wizard.spec.ts         # NEW scenarios 1 to 5; existing specs get a one-line helper to answer the wizard
```

**Structure Decision**: keep the four layers. The wizard rules are pure and live in `domain/`; the draft lives in the store; the screen only draws.

## Complexity Tracking

None.
