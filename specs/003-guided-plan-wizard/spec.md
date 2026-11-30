# Feature Specification: Guided Plan Wizard

**Feature Branch**: `003-guided-plan-wizard`

**Created**: 2026-11-16

**Status**: Draft

> **Superseded in part by spec 006 (2026-11-20, constitution 2.0.0):** FR-020 and FR-021 (the typed sentence box is removed; answers are tapped only). See `specs/006-kitchen-simplification/spec.md`.

**Input**: User description: "A guided wizard for the Plan screen, shown like a slideshow of one question per slide. On first load: if the device has a saved session, go straight back to where the user was; if not, start at the first question instead of showing the whole plan form. Questions, one per slide: what size of pizza, how many, and when (day, then time of day). After the last question the plan is made and the schedule shown. Users can go back to change an earlier answer, see which question they are on, and the existing optional say-or-type sentence box keeps working. Replaces the single plan form for new users; reuses existing choices, defaults, too-soon handling, saved state and design system."

## Clarifications

### Session 2026-11-16

- Q: Does tapping a choice move to the next slide by itself? → A: No. Each slide has a clear Next button. Choices are preselected with the usual defaults (14", 4 pizzas), so a quick user taps Next twice. This avoids a wrong tap sending a floury finger onward, and works for screen readers.
- Q: Are day and time two slides or one? → A: One slide, "When do you want to eat?", with the day first and the time of day below it. That keeps the wizard at three questions.
- Q: When a cook part way through baking uses "Change choices" and makes the plan again, what happens to their progress? → A: Everything is kept: steps already done and running timers stay, the times of steps not yet done are recalculated, and ticked ingredients reset only if the size or count changed (the existing rule). No warning screen.
- Q: What counts as a "saved session"? → A: Either a plan already made (reopen on the schedule or the step the user was on, as today) or a wizard left half-answered (reopen on the slide they were on, answers kept).

## User Scenarios & Testing *(mandatory)*

### User Story 1 - First visit: answer three questions and get a plan (Priority: P1)

A home cook opens the page for the first time, with nothing saved on the device. Instead of a form with every choice at once, they see one large question: "What size of pizza are you making?" They tap a size, tap Next, set how many pizzas, tap Next, pick a day and a time of day, and tap "Make my plan". The schedule appears.

**Why this priority**: This is the front door of the product. It is the whole feature for a new user and can be shipped alone.

**Independent Test**: Open the page with empty storage. Complete the three slides using only taps. Confirm the schedule appears and matches what the same choices give on the existing plan form.

**Acceptance Scenarios**:

1. **Given** the device has nothing saved, **When** the page opens, **Then** it shows only the first question (size), not the whole form, with 14" preselected.
2. **Given** the size slide, **When** the user taps Next, **Then** the count slide shows with 4 preselected, as number tiles 1 to 6 with a "More" tile for 7 to 12.
3. **Given** the count slide, **When** the user taps Next, **Then** the "When" slide shows the day choices (Tomorrow and the next six days by weekday name) and the three times of day, with none preselected.
4. **Given** the "When" slide with no day or time chosen, **When** the user looks at the main button, **Then** it is disabled and says what is still missing (for example "Choose a day and a time").
5. **Given** a day and a time are chosen, **When** the user taps "Make my plan", **Then** the plan is made and the schedule screen is shown.
6. **Given** the day and time chosen leave less than the minimum lead time, **When** the user is on the "When" slide, **Then** the too-soon message from feature 001 appears on that slide with its one-tap "use the earliest time" action, and no error dead end.

---

### User Story 2 - Returning visit: go back to where I was (Priority: P1)

A cook who already made a plan reopens the page, perhaps with floury hands an hour later. They land exactly where they left off, with no questions.

**Why this priority**: Without this the wizard would get in the way of the main kitchen use, which is coming back mid-bake. It is as important as story 1.

**Independent Test**: Make a plan and open step 5. Close and reopen the page. Confirm step 5 is shown and the wizard is not.

**Acceptance Scenarios**:

1. **Given** a saved plan and the user was on the schedule, **When** the page opens, **Then** the schedule is shown.
2. **Given** a saved plan and the user was on a step, **When** the page opens, **Then** that step is shown with its timer state, as feature 001 FR-026 already requires.
3. **Given** the user left the wizard half answered (for example on the count slide with 6 pizzas set), **When** the page opens again, **Then** the same slide is shown with the answers so far kept.
4. **Given** saved data was cleared by the device or the browser is in a private window, **When** the page opens, **Then** it behaves as a first visit.

---

### User Story 3 - Move back and forth and know where I am (Priority: P2)

At any slide the user can see which question they are on and how many there are, go back to an earlier slide, change an answer, and move forward again without losing the other answers.

**Why this priority**: A wizard that cannot be corrected is worse than the form it replaces. This makes the single-question view safe to use.

**Independent Test**: Answer slides 1 and 2, go to slide 3, go back twice, change the size, go forward. Confirm the count is unchanged and the new size is used in the plan.

**Acceptance Scenarios**:

1. **Given** any slide, **When** it is shown, **Then** a progress indicator shows the position (for example "Question 2 of 3") in words and as a drawing, never by colour alone.
2. **Given** slide 2 or 3, **When** the user taps Back, **Then** the earlier slide shows with the answer it had.
3. **Given** the user went back and changed an answer, **When** they move forward, **Then** later answers are kept and not reset.
4. **Given** slide 1, **When** it is shown, **Then** there is no Back button, so no dead control is offered.
5. **Given** the user presses the phone's or browser's back button inside the wizard, **When** the previous slide existed, **Then** it moves to the previous slide instead of leaving the page.
6. **Given** a screen reader, **When** a slide changes, **Then** focus moves to the new question's heading and the change is announced.

---

### User Story 4 - Type it instead of answering each slide (Priority: P2)

The optional typed sentence box from feature 001 still works (voice input was removed on 2026-11-16). A user who types "four 14 inch pizzas Saturday dinner" fills the answers, sees them, and can correct any of them.

**Why this priority**: It is an existing optional feature that must not be lost, but most users will tap.

**Independent Test**: Type a sentence that sets all choices. Confirm the understood answers are shown and editable and the wizard lands on the last slide ready to make the plan.

**Acceptance Scenarios**:

1. **Given** slide 1, **When** it is shown, **Then** the optional typed sentence box is available under the question.
2. **Given** a sentence that sets size, count, day and time, **When** it is submitted, **Then** the answers are filled and the last slide shows them, one tap from "Make my plan".
3. **Given** a sentence that sets only some answers, **When** it is submitted, **Then** the filled answers are kept and the wizard moves to the first slide that still needs an answer.
4. **Given** a sentence the product cannot understand, **When** it is submitted, **Then** nothing changes and a plain message says so, with the tap choices still available.
5. **Given** answers filled from a sentence, **When** the user goes back to any slide, **Then** they can change the answer by tapping, as on any slide.

---

### User Story 5 - Change my choices later (Priority: P3)

After a plan exists, "Change choices" and "Start a new plan" reopen the wizard with the current answers filled in, so the user changes only what they need.

**Why this priority**: The existing menu actions need a defined meaning once the plan form is gone. It matters less than the first visit.

**Independent Test**: With a plan saved, tap "Change choices". Confirm slide 1 shows with the plan's size selected. Change the count and make the plan again.

**Acceptance Scenarios**:

1. **Given** a plan on the schedule, **When** the user taps "Change choices", **Then** the wizard opens on slide 1 with the plan's size, count, day and time already selected.
2. **Given** a plan with steps done and a timer running, **When** the user changes the bake time in the wizard and taps "Make my plan", **Then** the done steps and the running timer stay, and the remaining steps show new times.
3. **Given** the user starts a new plan, **When** they confirm as feature 001 FR-038 requires, **Then** the saved plan is cleared and the wizard starts as on a first visit.
4. **Given** the page is opened from a shared link that carries a size, count, day and time, **When** it opens, **Then** the wizard shows the last slide with those answers filled, one tap from "Make my plan".
5. **Given** a shared link that carries only some answers, **When** it opens, **Then** the filled answers are kept and the wizard starts at the first slide that still needs one.

---

### Edge Cases

- **Too-soon request**: shown on the "When" slide as in feature 001 FR-013, never as an error, and the plan is not made until the user accepts the earliest time or changes the choice.
- **A saved day is no longer offered** (for example it passed overnight): that answer is cleared, and the "When" slide asks for the day again. Other answers stay.
- **Page closed mid-wizard**: reopening shows the same slide with the answers so far (story 2, scenario 3).
- **Reduced motion**: slides change without a sliding animation. With motion allowed, the animation is short and never delays the user.
- **Landscape or a tablet**: a slide stays a single centred column and the tap targets are unchanged.
- **Offline**: the wizard works fully offline after the first load, as the rest of the product does.
- **Size or count changed after a plan exists**: ticked ingredients reset as feature 001 requires. The wizard does not change that rule.
- **Very small phones (360 px wide)**: the question, the choices and the Next button are all visible without scrolling on slides 1 and 2. Slide 3 may scroll, with the main button always reachable.

## Requirements *(mandatory)*

### Functional Requirements

**The slides**

- **FR-001**: On a first visit (nothing saved), the Plan screen MUST be a wizard that shows one question at a time, in this order: size, count, then when.
- **FR-002**: The size slide MUST offer 12", 14" and 16" as single-tap choices, with 14" preselected.
- **FR-003**: The count slide MUST offer the numbers 1 to 12 by taps, without typing, with 4 preselected, using the number tiles of feature 004 (FR-006): 1 to 6 shown, and a "More" tile for 7 to 12. It MUST NOT use plus and minus buttons.
- **FR-004**: The "When" slide MUST show the day choices first (Tomorrow and the next six days by weekday name) and the three times of day below them, all single-tap, with neither a day nor a time preselected. The product MUST NOT use a date picker.
- **FR-005**: Slides 1 and 2 MUST have a Next button that is always enabled. Slide 3 MUST have a main button that is disabled until both a day and a time are chosen, and that says what is missing while it is disabled.
- **FR-006**: Choosing an answer MUST NOT move to the next slide by itself.
- **FR-007**: Tapping "Make my plan" on slide 3 MUST build the plan from the three answers, exactly as the existing plan form does, and show the schedule screen.
- **FR-008**: The too-soon message and its one-tap earliest-time action from feature 001 (FR-013) MUST appear on the "When" slide, and the plan MUST NOT be made while the request is too soon.

**Resuming**

- **FR-009**: When the page opens and a plan is saved, the product MUST open the screen the user was last on (schedule or step), and MUST NOT show the wizard.
- **FR-010**: When the page opens and the user left the wizard before making a plan, the product MUST open the slide they were on with their answers so far kept.
- **FR-011**: The slide the user is on and their answers so far MUST be remembered on the device between visits, under the same rules as other saved state: no account, no personal data, and nothing sent anywhere.
- **FR-012**: When no saved data exists, or it cannot be read, the product MUST behave as a first visit.
- **FR-013**: A saved answer that is no longer valid (for example a day that is no longer offered) MUST be cleared, the other answers MUST be kept, and the user MUST be asked for the cleared answer again.

**Moving around**

- **FR-014**: Every slide MUST show a progress indicator that says the position in words (for example "Question 2 of 3") and shows it as a drawing. Meaning MUST NOT depend on colour alone.
- **FR-015**: Slides 2 and 3 MUST have a Back button that returns to the previous slide with its answer shown. Slide 1 MUST NOT have one.
- **FR-016**: Answers MUST be kept when the user moves back and forward. Changing an earlier answer MUST NOT reset later answers.
- **FR-017**: The browser's or phone's own back action inside the wizard MUST move to the previous slide when there is one, and MUST NOT leave the page.
- **FR-018**: When a slide changes, keyboard focus MUST move to the new question's heading, and the new question MUST be announced to screen readers.
- **FR-019**: Each new slide MUST start at the top of the page, as feature 001 FR-045 requires for new screens.

**Type it**

- **FR-020**: The optional typed sentence box from feature 001 FR-005 (no voice input) MUST be available on slide 1. The understood answers MUST be shown visibly, be editable, and MUST NOT replace the tap choices.
- **FR-021**: After a sentence is understood, the wizard MUST go to the first slide that still needs an answer, or to the last slide if all answers are set. A sentence that is not understood MUST change nothing and say so in plain words.

**Changing later**

- **FR-022**: "Change choices" on the schedule MUST open the wizard on slide 1 with the plan's current answers selected. Making the plan again MUST keep the steps already done and any running timers, MUST recalculate the times of the steps not yet done, and MUST reset ticked ingredients only if the size or the count changed (feature 001 FR-014). It MUST NOT ask for confirmation. While a plan exists, every slide MUST also offer "Back to my plan", which returns to the schedule with the plan, steps and timers unchanged and the unfinished edits dropped.
- **FR-023**: Starting a new plan (feature 001 FR-038) MUST clear the saved plan and return to the wizard as on a first visit.
- **FR-024**: A shared link (feature 001 FR-039) that carries all four answers MUST open the wizard on its last slide with those answers filled. A link that carries some MUST fill them and open the first slide that needs an answer.

**Quality**

- **FR-025**: The wizard MUST use the design system tokens and components as updated by feature 004 (tiles, icons, progress indicator, buttons, banner and text field), and MUST follow its minimalist rules: one question per slide, generous space, and decorative icons only. It MUST NOT introduce new colours or text sizes outside the tokens.
- **FR-026**: Every control MUST meet the tap size (48 px, 8 px apart), text size (16 px body), contrast and focus rules of feature 001 FR-030 to FR-033, in light and dark appearances.
- **FR-027**: The slide change MUST respect the reduced-motion setting by changing slides without sliding.
- **FR-028**: The wizard MUST work fully offline after the first load and MUST NOT send any request of its own, so the existing privacy rules (feature 001 FR-029) still hold.
- **FR-029**: The wizard MUST produce the same plan as the existing plan form for the same answers.

### Key Entities *(include if feature involves data)*

- **Wizard position**: Which of the three slides the user is on. Saved on the device with the answers so far.
- **Answers so far**: The size, count, day and time chosen so far. Any of them may be unset. This is the same set of choices the plan form already holds, and it becomes a request once all four are set.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: A first-time user who accepts the preselected size and count can get a plan in 5 taps or fewer (Next, Next, a day, a time, Make my plan).
- **SC-002**: A first-time user can get a plan in under 30 seconds on a phone, without help.
- **SC-003**: In 100% of cases where a plan is saved, reopening the page shows the screen the user was on, and the wizard is never shown first.
- **SC-004**: In 100% of back-and-forward moves, answers already given are kept.
- **SC-005**: For every combination of size, count, day and time, the wizard makes the same plan as the existing plan form.
- **SC-006**: Every slide passes the automated checks for tap size, text size, contrast and accessible names in both appearances, with no violations.
- **SC-007**: A user who reloads or closes the page on any slide returns to that slide with their answers, in 100% of cases where the device allows saving.
- **SC-008**: No request is made to any server by the wizard (the existing privacy test still passes).

## Assumptions

- This feature changes only how the choices are asked. The recipe, the amounts, the schedule, the steps, the timers, the calendar export and notifications are unchanged.
- "A saved session" means data saved on the same device and browser by the existing save mechanism. Nothing is stored in an account.
- The wizard replaces the single plan form for everyone, including returning users who tap "Change choices". The old form is removed rather than kept as an alternative.
- The size and count slides are not skipped for returning users who start a new plan: they see the wizard from slide 1 with the usual defaults.
- A preselected default (14", 4 pizzas) counts as an answer. So after a sentence or a shared link, "the first slide that still needs an answer" is the "When" slide unless a day and time are both already set, in which case it is the last slide, which is the same slide with its button enabled.
- Slide titles are written in the friendly, short, imperative voice of the design system's copy rules.
- Dependencies: feature 004 (the minimalist look, tiles and icons; build it first or together), feature 001 (choices, defaults, plan, too-soon rule, saved state, say-or-type, shared link, menu), feature 002 only for the unchanged notification prompt, the project design system, and constitution v1.2.1.
- Out of scope: more questions (for example dough style or hydration), a progress save across devices, and any change to the recipe.
