# Feature Specification: Minimal Visual Refresh (Design System v2)

**Feature Branch**: `004-minimal-visual-refresh`

**Created**: 2026-11-16

**Status**: Draft

> **Superseded in part by spec 006 (2026-11-20, constitution 2.0.0):** FR-013 and SC-003 (there is no settings screen), FR-016 (the reference shows the light appearance only). Icons now take their own token colours (spec 006 FR-011). See `specs/006-kitchen-simplification/spec.md`.

**Input**: User description: "Make the design minimalist, modern, with lots of white space, and a little fun: emojis and small icons of pizza slices, tomatoes, olive oil and similar. Don't necessarily use plus and minus buttons. This is an update to the design system. It can be its own spec, and the guided wizard (spec 003) uses it."

## Clarifications

### Session 2026-11-16

- Q: Is this a change to the wizard spec or its own spec? → A: Its own spec. It changes the design system (tokens, components, icons, the reference page), which every screen uses. The wizard (feature 003) depends on it and no longer prescribes plus and minus buttons.
- Q: Does the refresh cover only the new wizard or the whole app? → A: The whole app takes the new look, in two steps: the design system and the wizard slides first (P1), then the schedule and step screens (P2). No behaviour changes on the schedule and step screens.
- Q: Emojis, drawn icons, or both? → A: Both, with different jobs. A small set of drawn icons (our own simple line drawings in the app's colours) carries the look and may label a choice. Emojis are decoration in friendly copy only, and are never the only way to understand something.
- Q: What replaces the plus and minus buttons for the number of pizzas? → A: Number tiles. The tiles 1 to 6 are shown, and one "More" tile opens 7 to 12. The size choice and time-of-day choice use the same tile style.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - A calmer, lighter look on the planning slides (Priority: P1)

A cook opens the planner and sees one question, plenty of empty space, a few large friendly tiles and one button. It feels light and modern, and a little playful (a small tomato, a pizza slice), not busy.

**Why this priority**: It is the first thing every user sees, and the wizard in feature 003 is built from it.

**Independent Test**: Open each wizard slide at 360 px and 430 px. Count what is on screen: one question, no more than one group of choices on slides 1 and 2, one primary button, and clear space around each. Compare with the old form.

**Acceptance Scenarios**:

1. **Given** the size slide, **When** it is shown, **Then** the three sizes are large tiles, each with a simple round drawing whose diameter grows with the size and the label (12", 14", 16") and the ball weight in small text, with a lot of empty space around them.
2. **Given** the count slide, **When** it is shown, **Then** the numbers 1 to 6 are tiles and one "More" tile reveals 7 to 12, with no plus or minus buttons, and the chosen number is clear without colour alone.
3. **Given** the "When" slide, **When** it is shown, **Then** each time of day (Lunch, Early dinner, Dinner) is a tile with a small drawing (sun high, sun low, moon), the days are a calm row of text tiles, and nothing else competes for attention.
4. **Given** any planning slide, **When** it is shown, **Then** there is at most one illustration larger than a tile (for example one tomato or one pizza slice) and it is decorative.

---

### User Story 2 - A set of small pizza drawings and a few friendly emojis (Priority: P1)

The design system gets a small icon set (pizza slice, whole pizza, tomato, olive, basil leaf, olive-oil drop or bottle, sun, sunset, moon, a tick, a back arrow) and rules for the occasional emoji, so the fun is consistent and never gets in the way.

**Why this priority**: The wizard and every later screen draw from it, so it has to exist first.

**Independent Test**: Open the design system reference page in light and dark. Every icon is shown at its sizes, with its name and the rule for when to use it, and the page passes the accessibility checks.

**Acceptance Scenarios**:

1. **Given** the reference page, **When** it is opened, **Then** each icon is shown at small (24 px), medium (48 px) and large (96 px), in the light and dark appearances.
2. **Given** an icon next to a visible text label, **When** a screen reader reads it, **Then** the icon is skipped, and the label is read once.
3. **Given** an icon used alone as a control, **When** a screen reader reads it, **Then** it has an accessible name.
4. **Given** an emoji in copy (for example "Let's make dough 🍕"), **When** a screen reader reads the page, **Then** the emoji is skipped and the sentence still makes full sense without it.
5. **Given** a phone whose emoji look different from another's, **When** the page is opened, **Then** nothing depends on how the emoji looks.

---

### User Story 3 - The same look on the schedule and step screens (Priority: P2)

The schedule, the step-by-step screens, the alert, the settings and the footer take the new, lighter look: more space, quieter borders, the same information in the same places.

**Why this priority**: A new front door with an old back room would feel like two apps. It matters less than the first screens, and no behaviour changes.

**Independent Test**: Run the existing tests for those screens unchanged. They must pass, and the screens must pass the accessibility checks in both appearances.

**Acceptance Scenarios**:

1. **Given** the schedule, **When** it is shown, **Then** it has the same content and actions as before with the new spacing, type and surfaces.
2. **Given** step-by-step mode, **When** it is shown, **Then** step text is still at least 18 px, countdown digits at least 48 px, and the timer, Done and other buttons are still reachable one-handed.
3. **Given** the alert banner and the too-soon banner, **When** they are shown, **Then** they stay clearly noticeable (they are the exceptions to "quiet"), and they never rely on colour alone.

---

### User Story 4 - A design system page that shows it all (Priority: P2)

The design system's reference page shows every token, icon and component of the new look, on a phone-width layout with a light and dark toggle, and the written rules explain the new minimalist principles so later features follow them.

**Why this priority**: It is the single source of truth for later builds, but it does not change what a user sees.

**Independent Test**: Open the reference page. Every new token and component appears, with all states (default, pressed, selected, disabled, focus), in both appearances.

**Acceptance Scenarios**:

1. **Given** the reference page, **When** it is opened, **Then** it shows the spacing and type scales, the surface and line styles, the tile (default, pressed, selected, disabled, focus), the icon set, the progress indicator and the buttons.
2. **Given** the written rules, **When** a later feature is designed, **Then** they state the maximum content per screen, the minimum spacing between groups, and the do and don't for icons and emojis.

---

### Edge Cases

- **Dark appearance**: the lighter look must stay readable in a dim kitchen: surfaces are not pure black and white, and icons keep enough contrast.
- **Large system text size**: tiles and slides must still work when the user enlarges the text, by growing or wrapping instead of clipping. Nothing may stick out of a tile or button, and the main button is never squeezed beside Back (tested at 260px, about 390px with text at 150%).
- **Reduced motion**: any small decorative motion (a slice that bobs, a tile that lifts) is removed. Colour and shape changes still show a selection.
- **Emoji not available**: a device with no emoji font shows nothing wrong, because emojis are never needed to read the page.
- **Windows or older Android emoji**: if an emoji is drawn very differently, no layout breaks, because emojis sit in text flow only and never in fixed boxes.
- **The 7 to 12 choice**: opening "More" must not move the user's place on the page, and a chosen number above 6 must stay visible and selected when the tiles are closed.
- **Tap size**: tiles stay at least 48 px high and 8 px apart even though the look is airy.
- **Small text**: a light, minimalist look tempts thin grey small text. The 16 px body text and AA contrast rules still apply. Only the short secondary captions (feature 001 FR-031) may be 14 px.

## Requirements *(mandatory)*

### Functional Requirements

**Look and space**

- **FR-001**: The design system MUST define a minimalist visual style: generous spacing, few lines and borders, soft surfaces, large clear type, and one accent colour for the main action. All values MUST be tokens in `design/tokens.json`, and nothing may use a literal colour.
- **FR-002**: Each planning slide MUST show one question, at most one group of choices (the "When" slide has two: the day row and the time-of-day tiles), and one primary button. The slide MUST NOT show any other control except Back, the sentence box on slide 1, the settings entry and the footer.
- **FR-003**: Space between groups on a planning slide MUST be at least the design system's `space-6` token, and the side margins on a 360 px phone MUST be at least `space-5`. The two tokens' values are set in the plan.
- **FR-004**: The page MUST remain readable and usable at 360 px to 430 px wide, and scale up to tablet and desktop with a single centred column, as the design system layout rules already require.

**Choices as tiles**

- **FR-005**: The size choice MUST be three tiles. Each shows a simple round drawing whose diameter increases with the size, the size in inches, and the ball weight in grams in small text.
- **FR-006**: The number of pizzas MUST be chosen with number tiles: 1 to 6 are always shown, and one "More" tile reveals 7 to 12. The product MUST NOT use plus and minus buttons for this choice and MUST NOT ask the user to type. Feature 001 FR-002 is amended to say so.
- **FR-007**: The time-of-day choice MUST be three tiles with a small drawing each (sun high for Lunch, sun low for Early dinner, moon for Dinner), the name and the clock time, shown as full-width rows so they fit any width and enlarged phone text (changed 2026-11-17 after the three-across layout overflowed on a phone). The day choice MUST remain tap tiles with text only.
- **FR-008**: Every tile MUST show its selected state by more than colour (for example a visible tick mark and a heavier outline), and MUST have default, pressed, selected, disabled and focus states.

**Icons and emojis**

- **FR-009**: The design system MUST include a drawn icon set with at least: pizza slice, whole pizza, tomato, olive, basil leaf, olive-oil drop, sun high, sun low, moon, tick, back arrow and a "more" mark. Icons MUST be our own drawings (no licensed imagery), use the design system colours through tokens, and work in both appearances.
- **FR-010**: Icons that sit next to a visible label MUST be hidden from screen readers. An icon used alone as a control MUST have an accessible name.
- **FR-011**: Emojis MAY be used as decoration in short friendly copy (a heading, an empty state, a confirmation), at most one per message. They MUST be hidden from screen readers, MUST NOT carry meaning that the words do not, and MUST NOT appear inside controls, times, amounts or step instructions.
- **FR-012**: Decorative illustrations larger than a tile MUST be hidden from screen readers and MUST be limited to one per screen.

**The whole app**

- **FR-013**: The schedule, step-by-step, alert, settings and footer MUST take the new tokens and surfaces without any change to their content, order or behaviour.
- **FR-014**: The existing quality rules MUST still hold on every screen in both appearances: tap targets at least 48 px and 8 px apart, body text at least 16 px (captions 14 px as feature 001 FR-031 allows), step text 18 px, countdown digits 48 px, WCAG AA contrast, visible focus, accessible names, no meaning by colour alone, and reduced motion honoured.
- **FR-015**: Decorative motion MUST be limited to a short transition on selection and slide change, and MUST be removed when the user asks for reduced motion.

**The design system itself**

- **FR-016**: The reference page in `design/reference/` MUST show every new token, icon and component in the light and dark appearances with all states, on a phone-width layout, and the written rules (`rules.md`, `layout.md`, `motion.md`, `copy.md`) MUST describe the minimalist principles, the icon and emoji rules and the tile.
- **FR-017**: The refresh MUST NOT add a runtime dependency, a font beyond the two already used, a network request, or more than 3 KB of gzipped JavaScript to the app.

### Key Entities *(include if feature involves data)*

- **Token**: A named design value (colour, space, radius, type, motion) with light and dark values where relevant.
- **Tile**: A large tappable choice with an optional drawing, a label and optional small text; has five states.
- **Icon**: A named drawing with a size and a role (decorative beside a label, or a control with a name).

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: On every planning slide at 360 px, the controls on screen are limited as FR-002 says (counted by a test). On slides 1 and 2 at 360 by 640 px, the question, the choices and the main button are all visible without scrolling (the footer may be below).
- **SC-002**: Every screen passes the automated accessibility, tap-size, text-size and contrast checks in both appearances, with no violations.
- **SC-003**: The existing tests for the schedule, steps, alert, settings and offline behaviour pass without changes to what they check.
- **SC-004**: The gzipped JavaScript grows by no more than 3 KB and stays under the 50 KB budget.
- **SC-005**: Ten people shown the old and the new Plan screen for five seconds each describe the new one as lighter or calmer (a post-launch check by the owner, not a build gate).
- **SC-006**: With emojis removed from the page, no information, label or instruction is lost (a test strips them and compares the text).

## Assumptions

- The two fonts already in use (Fraunces for headings, Atkinson Hyperlegible for body text) stay. The refresh changes size, weight, spacing and surfaces, not the fonts.
- The warm palette stays (cream background, tomato accent, basil for done, charcoal text), with softer surfaces and less outline; exact values are set in the plan.
- Icons are drawn as inline vector shapes, so they scale, need no downloads and work offline.
- Behaviour, copy of instructions, the recipe and all calculations are unchanged. Only the look and the number choice change.
- The wizard (feature 003) is the first consumer. Its spec is updated to point here instead of prescribing a stepper.
- Updating the published private Claude Design System page is a separate, optional step the owner can ask for. The source of truth stays the files in `design/`.
- Out of scope: new screens or features, photographs, animation beyond FR-015, new fonts, and a change to the recipe.
