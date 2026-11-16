# Quickstart: Guided Plan Wizard

Run: `npm run lint && npm test`, then `E2E_PORT=<free port> npx playwright test tests/e2e/wizard.spec.ts`, then the whole suite and `npm run build`.

| # | Scenario | Steps | Expected | Covers |
|---|---|---|---|---|
| 1 | First visit | Empty storage, open the page | Only "What size…?" with 14" selected, "Question 1 of 3", no Back | FR-001, FR-002, FR-014, FR-015 |
| 2 | Quick path | Next, Next, tap a day and a time, Make my plan | Schedule shows; 5 taps | FR-003 to FR-007, SC-001 |
| 3 | Button waits | On slide 3 with nothing chosen | Main button disabled and says what is missing | FR-005 |
| 4 | Same plan as before | Same answers through the wizard and through `buildPlan` | Identical plan | FR-029, SC-005 |
| 5 | Too soon | Choose a day and time too soon | Banner with the earliest time; button disabled; one tap on "Use…" makes the plan | FR-008 |
| 6 | Back keeps answers | Answer slides 1 and 2, go to 3, Back twice, change size, Next, Next | Count unchanged, new size used | FR-015, FR-016 |
| 7 | Phone back action | On slide 3, trigger the browser back | Slide 2 shows; the page is not left | FR-017 |
| 8 | Focus and announcement | Move to slide 2 with the keyboard | Focus is on the new heading | FR-018 |
| 9 | Resume a plan | Make a plan, open a step, reload | The same step shows, no wizard | FR-009 |
| 10 | Resume mid-wizard | Set 6 pizzas on slide 2, reload | Slide 2 with 6 | FR-010, FR-011 |
| 11 | Stale day | Save a day, advance the fake clock two days, reload | Day cleared, slide 3 asks again, size and count kept | FR-013 |
| 12 | Sentence | Type "four 14 inch pizzas Saturday dinner" | Answers shown and editable, slide 3 with the button enabled | FR-020, FR-021 |
| 13 | Sentence not understood | Type nonsense | Nothing changes; plain message | FR-021 |
| 14 | Change choices keeps progress | With a done step and a running timer, Change choices, change the time, Make my plan | Done step and timer stay; later times change | FR-022 |
| 15 | New plan | Start a new plan | Wizard from slide 1 with defaults | FR-023 |
| 16 | Shared link | Open `?s=14&n=4&d=<day>&t=dinner` with no plan | Slide 3 with the answers and the button enabled | FR-024 |
| 17 | Scroll to top | Scroll on slide 3, go Back | The page starts at the top | FR-019 |
| 18 | Reduced motion | Emulate reduced motion, change slide | No sliding animation | FR-027 |
| 19 | Quality | axe in light and dark, tap sizes, text sizes on every slide at 360 px | No violations | FR-025, FR-026, SC-006 |
| 20 | Privacy and offline | The privacy and offline specs | Still pass; no request from the wizard | FR-028, SC-008 |

## Real-device checks (owner's phones, over HTTPS)

- W1: first visit at 360 px: question, choices and Next visible without scrolling on slides 1 and 2.
- W2: the phone's back gesture moves one slide, on iPhone Safari and on Android Chrome.
- W3: close and reopen mid-wizard; the same slide returns.
