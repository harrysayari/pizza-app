# Tasks: Too Early to Start, with a Calendar Reminder

**Input**: Design documents from `specs/005-too-early-reminder/`

**Prerequisites**: plan.md, spec.md, research.md, data-model.md, contracts/ (ui-copy.md, start-reminder-ics.md, saved-state-reminder.md), quickstart.md

**Tests**: Required. Constitution IV says every acceptance scenario gets a test, written and seen failing before the code that makes it pass. Use the fake clock everywhere: `useFakeClock` in e2e, and pass instants in unit tests.

**Drafted code**: some code was written before this spec and is not committed: `src/domain/earliest.ts` (shortestPrepMinutes, longestPrepMinutes, isTooEarly), `src/domain/ics.ts` (buildStartReminderIcs), `src/ui/slots/too-early.ts`, the `renderTooEarly` call in `src/ui/screens/schedule.ts`, `tests/unit/too-early.test.ts` and `tests/e2e/too-early.spec.ts`. Tasks that touch it say "drafted". For each one, prove the test fails without the code (stash or comment out the code, run the test, see it fail, restore), then keep the code.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: can run in parallel (different files, no dependency on unfinished tasks)
- **[Story]**: US1, US2 or US3 from spec.md

---

## Phase 1: Setup

**Purpose**: a clean starting point for the drafted work.

- [X] T001 Create branch `005-too-early-reminder` from `main` (the working tree carries the drafted files and the spec folder). Run `npm run lint && npm test` and record that they pass.
- [X] T002 [P] Fix the drafted e2e file `tests/e2e/too-early.spec.ts`: import `expectNoAxeViolations` (not the non-existent `expectA11y`) from `./helpers`, and correct the second test's comment: Fri 20 Nov 10:00 with Tomorrow (Sat) Lunch 12:30 is 26 hr 30 min away, which is not too early.

---

## Phase 2: Foundational (blocking prerequisites)

**Purpose**: the pure domain functions every story uses (constitution III).

- [X] T003 Confirm the failing-first rule for the drafted domain tests: temporarily remove `shortestPrepMinutes`, `longestPrepMinutes` and `isTooEarly` from `src/domain/earliest.ts`, run `npx vitest run tests/unit/too-early.test.ts`, see it fail, then restore them.
- [X] T004 Check `tests/unit/too-early.test.ts` (drafted) covers: shortest is exactly 1283; longest is exactly 1823; `shortest ≤ minimumLeadMinutes() (1313) ≤ 1433 ≤ longest`; `isTooEarly` is false at exactly 1823 min and true at 1824 min; and a daylight-saving case (bake Sun 29 Mar 2026 19:30 Europe/London, or the runner's local equivalent, where elapsed milliseconds still decide). Add any case that is missing.
- [X] T005 Check `shortestPrepMinutes` and `longestPrepMinutes` in `src/domain/earliest.ts` (drafted) derive from `STEPS` as "sum over `STEPS` of `range?.[0] ?? minutes`" and "sum over `STEPS` of `range?.[1] ?? minutes`", and that `isTooEarly(now, bakeAt)` is `bakeAt - now > longestPrepMinutes() * 60_000` (strictly more than).
- [X] T006 Add `comeBackAt(choices, now): number | null` to `src/state/actions/plan.ts`. It returns `buildPlan(request, now).steps[0].startAt` when the choices are complete and `isTooEarly(now, bakeAt)`; otherwise it returns `null`. Write its test first in `tests/unit/plan-actions.test.ts`: Sun 15 Nov 2026 10:00 with Sat 21 dinner gives Fri 20 Nov 19:37; with Mon 16 lunch it gives null; with incomplete choices it gives null.

**Checkpoint**: the domain functions are tested and the come-back time is known for any choice.

---

## Phase 3: User Story 1: told it is too early, and when to come back (P1) 🎯 MVP

**Goal**: the "when" question line, the schedule note, and the "Start anyway?" question.

**Independent test**: with the clock at Sun 15 Nov 2026 10:00, answer the wizard with Sat and Dinner. The line reads "come back on Friday at 7:37 pm". Make the plan: the schedule note shows the 21 hr 23 min to 30 hr 23 min range. Start step-by-step asks first.

### Tests for User Story 1 (write first, see them fail)

- [X] T007 [P] [US1] In `tests/e2e/too-early.spec.ts`, add a test for the wizard line: at Sun 15 Nov 10:00, choosing Sat and Dinner shows `Too early to start now: come back on Friday at 7:37 pm.` (exact text from `contracts/ui-copy.md`) under the time tiles, and "Make my plan" is enabled. Switching to Tomorrow and Lunch (26 hr 30 min away) removes the line. Switching to Tomorrow and Dinner (33 hr 30 min) shows "come back on Sunday at 7:37 pm".
- [X] T008 [P] [US1] In `tests/e2e/too-early.spec.ts`, adapt the drafted schedule test (acceptance 1, 3 and 6). The note sits directly after the "Ready to bake Sat 7:30 pm" paragraph, with the title "Too early to start" and the body text from `contracts/ui-copy.md`. The amounts, the timeline (14 items) and "Add to calendar" are present. With the clock at Fri 20 Nov 10:00 and Sat lunch, there is no note. Run `expectNoAxeViolations(page)` with the note showing.
- [X] T009 [P] [US1] In `tests/e2e/too-early.spec.ts`, add a test for the confirm question (acceptance 7 and 8, FR-008a):
  - Start step-by-step opens a dialog named "It is too early to start. Start anyway?", with focus on "Not yet".
  - Escape closes it, focus returns to Start step-by-step, and the screen is still the schedule.
  - Reopening it and using `page.goBack()` closes it, and the schedule stays.
  - "Start anyway" opens the steps on "Mix the poolish".
  - At Fri 20 Nov 13:07 with the Sat dinner plan (exactly 1823 min), Start step-by-step goes straight to the steps.
- [X] T010 [P] [US1] Add `tests/unit/confirm.test.ts` (jsdom) for `src/ui/components/confirm.ts`: it resolves to `'cancel'` on the Not yet click and on the `cancel` event, resolves to `'start'` on Start anyway, removes the dialog from the DOM after closing, and gives focus back to the element passed in. Stub `HTMLDialogElement.prototype.showModal` and `close` if jsdom lacks them.

### Implementation for User Story 1

- [X] T011 [US1] Add `renderTooEarlyLine(): string | Node` to `src/ui/slots/too-early.ts`. On the plan screen, it uses `currentChoices()` and `comeBackAt()` (T006) and returns a `<p class="wizard-note" role="status" data-slot="too-early-line">` with `Too early to start now: come back on <weekday> at <time>.`, where the weekday is the full name and the time comes from `formatClock`. Otherwise it returns `''`.
- [X] T012 [US1] In `src/ui/screens/plan.ts` slide 3, append `renderTooEarlyLine()` right after `renderTooSoon()`. Do not touch the "Make my plan" `disabled` logic.
- [X] T013 [US1] Change `renderTooEarly()` in `src/ui/slots/too-early.ts` (drafted) so this story renders the "not added" note from `contracts/ui-copy.md`. The reminder button and its states belong to US2 (T020), so this story stops at the note text. Keep the `renderTooEarly()` call directly after the "Ready to bake …" paragraph in `src/ui/screens/schedule.ts` (drafted).
- [X] T014 [P] [US1] Create `src/ui/components/confirm.ts` exporting `confirm(opts: { title: string; text: string; cancelLabel: string; confirmLabel: string; returnFocusTo: HTMLElement }): Promise<'start' | 'cancel'>`. It should:
  - build a `<dialog class="confirm" aria-labelledby>` holding an `h2` title, a `p` text and two `.btn` buttons (cancel `btn-secondary` first, confirm `btn-primary`);
  - append the dialog to `document.body` and open it with `showModal()`, with focus on the cancel button;
  - on open, push `history.pushState({ pdpConfirm: true }, '')`; on `popstate` while open, close as `'cancel'`; on a button or `cancel` event, call `history.back()` and settle when that `popstate` arrives;
  - fall back to settling at once if history throws;
  - on close, remove the dialog and focus `returnFocusTo` with `preventScroll`.
- [X] T015 [P] [US1] Add `.confirm` and `.confirm::backdrop` styles to `design/components.css` using tokens only: surface background, text colour, `--space-*` padding, a `--radius-*` corner, max width min(28rem, 100vw − 32px), and buttons stacked full width with the `tap-gap` gap. Check the dark theme. `npm run lint` must pass (no literal colours).
- [X] T016 [US1] In `src/ui/slots/schedule-actions.ts` `renderStartSteps()`: on click, if `isTooEarly(systemClock.now(), plan.bakeAt)` and `Object.keys(getState().doneAt).length === 0`, call `confirm()` with the copy from `contracts/ui-copy.md` (title "It is too early to start. Start anyway?", text "Come back on <weekday> at <time> for the best dough.", "Not yet", "Start anyway", returnFocusTo the button). Call `startSteps()` only on `'start'`. Otherwise call `startSteps()` straight away as before.
- [X] T017 [US1] Run `E2E_PORT=4395 npx playwright test tests/e2e/too-early.spec.ts` on both projects. Fix the drafted expectations that change with this story.

**Checkpoint**: US1 works alone. The cook sees the warning in the wizard and on the schedule, and is asked before starting.

---

## Phase 4: User Story 2: yes, add a calendar reminder (P2)

**Goal**: the "Yes, add a reminder" button hands over a one-event calendar file and confirms.

**Independent test**: in the US1 setup, tap "Yes, add a reminder". `pizza-dough-start-2026-11-20.ics` downloads with 1 VEVENT and an alarm at Fri 19:37 local, and the note reads "Reminder added to your calendar".

### Tests for User Story 2 (write first, see them fail)

- [X] T018 [P] [US2] Confirm the failing-first rule for the drafted `buildStartReminderIcs` tests in `tests/unit/too-early.test.ts` (remove the function, see the tests fail, restore it). Then extend the tests to the full `contracts/start-reminder-ics.md`:
  - exactly one `VEVENT`;
  - UID `<planId>-start@pizza-dough-planner`, which differs from every UID in `buildIcs(plan)`;
  - DTSTART equals `plan.steps[0].startAt`, and DTEND is 15 min later;
  - `SUMMARY:Pizza dough: time to start`;
  - `DESCRIPTION:Open Pizza Dough Planner and start with: Mix the poolish.`;
  - VALARM `TRIGGER;VALUE=DATE-TIME` at DTSTART;
  - no `TRANSP:TRANSPARENT`;
  - CRLF endings and every line at most 75 octets.
- [X] T019 [P] [US2] In `tests/e2e/too-early.spec.ts`, cover acceptance 1, 2 and 3:
  - tapping "Yes, add a reminder" downloads a file named `pizza-dough-start-2026-11-20.ics` with 1 VEVENT, and the `ok` note "Reminder added to your calendar" shows "Come back on Friday at 7:37 pm to start your dough." with no button;
  - with `URL.createObjectURL` throwing and `navigator.share` undefined (as in `calendar.spec.ts` scenario 3), the note says "Your device did not open the calendar file. Come back on Friday at 7:37 pm to start your dough." with a "Try again" button, and the timeline still has 14 items.

### Implementation for User Story 2

- [X] T020 [US2] Add `reminderFor: string | null` to `AppState` in `src/state/store.ts` (default `null` in `initialState()`). Create `src/state/actions/reminder.ts` with:
  - `markReminderAdded(plan, store)`, which sets `reminderFor = planId(plan)`;
  - `reminderAdded(plan, store): boolean`, which returns `getState().reminderFor === planId(plan)`.
  Write `tests/unit/reminder-actions.test.ts` first: added only for the matching plan, and false after `makePlan` with different choices.
- [X] T021 [US2] In `src/ui/slots/too-early.ts`, read "added" from `reminderAdded(plan)` and keep only the failed state in module memory, keyed by `planId`. Add the "Yes, add a reminder" / "Try again" action, which calls `deliver(buildStartReminderIcs(plan, now), 'pizza-dough-start-<YYYY-MM-DD of startAt>.ics')`. On success, call `markReminderAdded(plan)`, which redraws through the store. On `'failed'` or an exception, set failed and redraw. Use the three states and their copy from `contracts/ui-copy.md` exactly.
- [X] T022 [US2] Check that `buildStartReminderIcs` in `src/domain/ics.ts` (drafted) matches `contracts/start-reminder-ics.md` line for line, and that it reuses `utc`, `escapeText`, `fold` and `planId`.

**Checkpoint**: US1 and US2 work. The reminder is added and confirmed for the rest of the session.

---

## Phase 5: User Story 3: the note goes away when the time comes (P3)

**Goal**: "added" survives a reload, resets with a new plan, and the note disappears inside the window.

**Independent test**: add the reminder, reload, and it still says "Reminder added". Set the clock to Fri 20 Nov 13:07, reload, and there is no note.

### Tests for User Story 3 (write first, see them fail)

- [X] T023 [P] [US3] In `tests/unit/persistence.test.ts`, add cases from `contracts/saved-state-reminder.md`:
  - `reminderFor` is written when it is not null and a plan is saved, and read back;
  - it is not written with no plan;
  - a saved object without it loads as `null`;
  - a non-string, or a string that is not 16 lowercase hex characters, loads as `null`;
  - `clearPlan` and `clearAll` remove it.
- [X] T024 [P] [US3] In `tests/unit/share-link.test.ts`, add a check that `writeLink` output never contains the `reminderFor` value.
- [X] T025 [P] [US3] In `tests/e2e/too-early.spec.ts`, cover acceptance 1, 2 and 3:
  - after adding the reminder, `page.reload()` still shows "Reminder added to your calendar" with no button;
  - Change choices to Sun 22 Dinner and Make my plan, and the note asks again;
  - install the clock at Fri 20 Nov 13:07 with the Sat dinner plan saved, and there is no note.

### Implementation for User Story 3

- [X] T026 [US3] In `src/state/persistence.ts`:
  - `serialise`: write `out.reminderFor` only when `s.reminderFor !== null` and the plan inputs are written;
  - `parse`: read `reminderFor` only when `planOk` and it matches `/^[0-9a-f]{16}$/`, otherwise `null`;
  - add it to the `Loaded` type;
  - make sure `isEmpty` and the clear paths treat it as plan data.
- [X] T027 [US3] In `src/state/hydrate.ts`, put `saved.reminderFor` into the start-up patch alongside the plan. Make sure "Start a new plan", "Clear saved data" and the share-link choice "open the shared plan" set `reminderFor: null`.
- [X] T028 [US3] Update the saved-state schema `specs/001-pizza-dough-planner/contracts/saved-state.schema.json` with the optional `reminderFor` string (pattern `^[0-9a-f]{16}$`).

**Checkpoint**: all three stories work independently and together.

---

## Phase 6: Polish and cross-cutting

- [X] T029 [P] Add the too-early note and the open confirm dialog to the screens checked in `tests/e2e/a11y.spec.ts`, with `expectNoAxeViolations`, `expectTapTargets` and `expectTextSizes`, in light and dark themes and at 320 px reflow.
- [X] T030 [P] Check that `tests/e2e/privacy.spec.ts` still sees no network request when the reminder is added (add the Yes tap to its flow), and that `tests/e2e/offline.spec.ts` passes with the note showing.
- [X] T031 [P] Update `CLAUDE.md`: add spec `005-too-early-reminder` to the spec list, and note `components/confirm.ts` and the `too-early` slot in the Architecture section.
- [X] T032 [P] Correct the stale Notes in `specs/005-too-early-reminder/checklists/requirements.md`: the note now also shows in the wizard, and the reminder state is saved.
- [X] T033 Run the full check: `npm run lint && npm test && npm run build` (the JS budget stays under 50 KB) and `E2E_PORT=4396 npx playwright test`. Fix any existing spec broken by the new note or the confirm dialog. Those are likely specs that plan a bake six days ahead and then tap Start step-by-step, such as `steps.spec.ts`, `resume.spec.ts`, `scroll-top.spec.ts`, `alert.spec.ts` and `notify.spec.ts`: they need to click "Start anyway", or use a fake clock within 30 hr 23 min.
- [x] T034 Walk through `specs/005-too-early-reminder/quickstart.md` scenarios 1 to 11 in `npm run preview` on a phone-width window. *2026-12-03: Chromium at 390 px (Pixel 7), fake clock Sun 15 Nov 10:00, build 0e801df. Scenarios 1 to 9 walked by hand with screenshots, with spec 009's times (come back Friday 1:37 pm, about 30 hours; the .ics event at Fri 1:37 pm with two alerts). 10 and 11 by `too-early.spec.ts` (US3 within reach, US2 file refused); full e2e 300 passed, 38 skipped.*

---

## Dependencies and execution order

### Phase dependencies

- Setup (T001–T002), then Foundational (T003–T006), then US1, then US2, then US3, then Polish.
- US2 needs the US1 note to hang its button on (T013, then T021). US3 needs `reminderFor` from US2 (T020, then T026–T027).
- T033 must come last. It is likely to need edits to existing e2e specs because of the confirm question.

### Within each story

Tests first, seen failing, then state and actions, then UI, then the story's e2e run.

### Parallel opportunities

- T002 alongside T001.
- US1 tests T007, T008, T009 and T010 together. Then T014 (confirm) and T015 (CSS) alongside T011 to T013.
- US2 tests T018 and T019 together.
- US3 tests T023, T024 and T025 together.
- Polish T029 to T032 together.

## Parallel example: User Story 1

```text
Together: T007 wizard-line e2e · T008 schedule-note e2e · T009 confirm e2e · T010 confirm unit
Then together: T014 confirm.ts · T015 .confirm CSS   (T011 → T012 → T013 → T016 in order)
```

## Implementation strategy

### MVP first (User Story 1 only)

1. Phases 1 and 2.
2. Phase 3. The cook is warned in the wizard and on the schedule, and asked before starting. That stops the dough being ruined, which is the core value.
3. Stop and check with the US1 independent test.

### Incremental delivery

1. Add US2 (the calendar reminder) and check it with its independent test.
2. Add US3 (remembered across reloads, and the note vanishes in time).
3. Polish, then the full suite, then deploy only when the user asks.

## Notes

- Never edit `design/tokens.css` by hand. Run `npm run tokens` only if a token is added (none is planned).
- Keep every URL relative. The confirm dialog's `pushState` must not change the address.
- No emoji outside `src/ui/components/decor.ts`. No voice input.
- Commit after each phase, only when the user asks.
