# Research: Guided Plan Wizard

## R1. Where the draft lives

- **Decision**: a `wizard: { slide: 1 | 2 | 3; draft: { size, pizzas, day|null, time|null } }` field in the app state, always present. `currentChoices()` returns the draft while the plan screen is showing.
- **Rationale**: today the draft is a module variable (`pending`) that is lost on reload and that rebuilds the plan the moment all four choices are set. The spec needs the slide and answers to survive a reload (FR-010, FR-011) and needs the plan to be rebuilt only on "Make my plan" (FR-022). Putting the draft in the store gives both, and the sentence box and the too-soon banner keep working because they already read `currentChoices()`.
- **Alternatives**: keep `pending` and persist it (two sources of truth); a separate storage key (second write path, can drift from the plan).

## R2. Making the plan again keeps progress

- **Decision**: `makePlan()` already keeps `doneAt`, `timer` and `snoozes` and only resets ticks through `ticksFor`. The wizard calls it unchanged. The old live rebuild on every chip tap is removed on the plan screen.
- **Rationale**: this is clarification A in the spec, and it is today's behaviour on "Make my plan". A test with a done step and a running timer proves it.
- **Risk**: `buildPlan` back-times every step, so done steps can show recalculated planned times. Done is tracked by step id and the done state is kept; the test asserts that, not the displayed time of a done step.

## R3. Saving the wizard

- **Decision**: one optional `wizard` object in `pdp:v1` (`slide`, and any of `size`, `pizzas`, `day`, `time`), read with the same defensive validators as the other fields. The version stays 1.
- **Rationale**: the schema already says unknown fields are ignored and invalid parts count as empty, so older builds still load and new builds ignore a bad field.
- **Alternatives**: bump to version 2 (older tabs would drop everything).

## R4. The phone's back action

- **Decision**: moving forward calls `history.pushState({ pdpSlide: n }, '')` with no URL change. A `popstate` event sets the slide from that state. The Back button calls `history.back()` when the stack holds the previous slide, and sets the slide directly otherwise (for example after a restore). On load the current entry is marked with `replaceState`.
- **Rationale**: without entries, the phone's back leaves the page and loses the user's place (FR-017). No URL change means no route table and nothing that breaks under the `/pizza/` sub-path.
- **Alternatives**: hash routes (change the address and the share link); ignore the back action (fails FR-017).

## R5. Landing slide after a sentence or a shared link

- **Decision**: a pure `landingSlide(draft)` returns slide 3 when a day or time is missing, and slide 3 when all are set (the button is then enabled). Size and count always have defaults, which count as answers (spec Assumptions).
- **Rationale**: the only questions that can lack an answer are day and time.

## R6. Focus and announcements

- **Decision**: when the slide number changes, focus the new slide's `h2` (given `tabindex="-1"`) once, after the render. Re-renders from other taps keep the existing `preserveFocus()` behaviour. The progress text is plain text in the heading area, so it is read with the heading.
- **Rationale**: screen readers announce a focused heading. A live region would repeat on every redraw, because the shell rebuilds the whole screen on each state change.

## R7. Slide animation and reduced motion

- **Decision**: a short fade and slide-in using the existing `motion-fast` token, applied only inside `@media (prefers-reduced-motion: no-preference)`; direction from a `data-direction` attribute (forward or back).
- **Alternatives**: a carousel with all slides in the DOM (heavier, and off-screen controls stay focusable unless hidden).

## R8. Existing tests that open the plan form

- **Decision**: the e2e specs that tap chips on the Plan screen (about ten files, 20 calls to "Make my plan") get one helper, `answerWizard(page, { size, pizzas, day, time })`, so the tests keep checking their own subject.
- **Rationale**: the form is gone by design (spec Assumptions), so these tests must walk the slides. Test intent stays the same.

## R9. Too-soon guard

- **Decision**: reuse `renderTooSoon()` on slide 3 unchanged. It builds a plan from `currentChoices()` and, when `status` is `tooSoon`, shows the banner with "Use <earliest>", which calls `setRequest` then `makePlan`. The main button on slide 3 is also disabled while the draft is too soon (a small addition), so the plan cannot be made around the banner (spec FR-008).
