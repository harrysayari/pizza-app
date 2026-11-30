# Research: Kitchen Simplification

## R1. Removing the dark theme cleanly

- **Decision**:
  - Amend the constitution first.
  - Then drop the `dark` entry from `themes` and every `dark` value in `design/tokens.json`.
  - `build-tokens.mjs` writes only `:root`: no `@media (prefers-color-scheme: dark)`, no `[data-theme]` blocks, and contrast checks for light only.
  - Add `<meta name="color-scheme" content="light">` and `color-scheme: light` on `:root`, so the browser never auto-darkens form controls or scrollbars.
- **Rationale**: tokens stay the single source (principle I). `color-scheme: light` stops Android Chrome and Safari from darkening native controls when the phone is in dark mode.
- **Alternatives**: keeping the dark values unused leaves dead data that `check-budget` and the token tests would still read.

## R2. The footer (New plan, Clear saved data)

- **Decision**:
  - A slot `footer.ts`, rendered by the shell at the end of every screen in place of `renderMenu()`'s Settings button.
  - Its confirmations reuse the existing inline "Start a new plan?" and "Clear saved data?" pattern from `settings.ts`, moved into the footer.
  - New plan is `disabled` with `aria-describedby` pointing to a visually hidden "No saved plan yet" when `state.request === null`.
- **Rationale**: same wording and behaviour as today, in a new place.
- **Alternatives**: the spec 005 `confirm()` dialog was rejected, because the inline confirmations are already tested and accessible.

## R3. Clear saved data keeps notifications

- **Decision**: `clearSavedData` no longer calls `forgetReminders()`, and after clearing it keeps `preferences.notify` if it was `'on'`. The reminder service keeps the device's subscription. Once there is no plan, the next sync sends an empty set of timer ends, so nothing fires.
- **Rationale**: FR-006. The page can't revoke a notification permission anyway. What used to turn notifications off was the unsubscribe and the reset of `notify`.

## R4. "About 24 hours"

- **Decision**: `plannedPrepMinutes()` is the sum of `STEPS` minutes with the default fridge (1433). The note shows `Math.round(1433 / 60)` = 24 hours.
- **Rationale**: computed from the recipe (constitution III), so a recipe change updates the text.

## R5. Step label and rest dots

- **Decision**: `restLabel(plan, index, timer)` in `domain/progress.ts`:
  - active step: count `kind === 'active'` steps from `index` up to the next `wait`, giving "N steps until the rest";
  - wait step: "Resting: <formatDuration(ceil(remaining))> left" while running or paused, "Resting" while idle, "Rest over" when finished.
  
  Dots: `step-card.ts` adds `is-rest` to the dots of wait steps. CSS makes them 18 px (12 px today) and colours them with a rest token.
- **Rationale**: one pure function, unit-tested over all 14 steps (SC-004). Size carries the meaning without colour.

## R6. Icon colours

- **Decision**: icons keep `stroke="currentColor"`. Each icon's wrapper gets a class mapping it to a token colour (for example tomato for timer and bake, basil for done, semolina-text for warning, dough for rest). These go through new `--icon-*` custom properties set from tokens in `components.css`.
- **Rationale**: no literal colours, and each icon's colour is chosen in one place.

## R7. Rest-end calendar file

- **Decision**:
  - `buildIcs(plan)` emits one VEVENT per `wait` step.
  - DTSTART is the step's `endAt` and DTEND is 5 min later. `TRANSP:TRANSPARENT` stays, so the events don't block the day.
  - SUMMARY is "Pizza dough: <next step title>", or "Pizza dough: time to bake" for the last step.
  - DESCRIPTION: "Rest over. Next: <next instruction>" plus amounts.
  - One VALARM `TRIGGER;RELATED=START:PT0S`.
  - UID `<planId>-<wait step id>@pizza-dough-planner`.
- **Rationale**: FR-016 to FR-018. Relative triggers as in spec 005. Re-adding the file updates the same events.
- **Note**: UIDs of the removed active-step events simply stop being re-sent. Calendars keep any copies imported earlier, and the cook can delete them.
