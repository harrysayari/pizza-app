# Research: Minimal Visual Refresh

## R1. One Tile instead of Chip and Stepper

- **Decision**: a single `Tile` component built as a radio group (like the Chip) with variants: text only (days), number (1 to 12), and with a drawing and caption (size, time of day).
- **Rationale**: the look is the same for every single-choice question, fewer components means less CSS, and a radio group already gives keyboard, screen-reader and "one selected" behaviour for free.
- **Alternatives**: keep Chip for days and add Tile for the rest (two near-identical components); a slider or dial for the count (hard to hit, not accessible enough).

## R2. The number choice (1 to 12)

- **Decision**: tiles 1 to 6 and a "More" tile in a 4-column grid. "More" is a button with `aria-expanded` that reveals 7 to 12 as radios in the same group. The region stays open whenever the chosen number is above 6, so a chosen 9 is always visible and selected.
- **Rationale**: 12 tiles at once is not minimal; 6 across does not fit 48 px at 312 px wide; a hidden choice must never look unselected.
- **Alternatives**: a horizontal scroller (hidden items, awkward for screen readers); a dropdown (small target, breaks the tap-choice principle).

## R3. Selected state without colour alone

- **Decision**: selected tiles get a 2 px `tomato` edge, a `tomato-soft` fill and a small tick drawn in the corner. The drawn icons inside a tile keep their own colour.
- **Rationale**: spec FR-008 and the existing rule "not by colour alone". A tick is already how the Chip does it.

## R4. Keeping control edges in a flat look

- **Decision**: keep a thin (1.5 px) `border-strong` edge on tiles and fields instead of removing edges.
- **Rationale**: it keeps the 3:1 non-text contrast the rules require and still looks light. Removing edges and relying on fill alone would fail the check (white on cream is about 1.06:1).
- **Alternatives**: a stronger fill tint (adds a new colour); shadows only (fails in dark).

## R5. Icons

- **Decision**: 12 icons drawn on a 24 by 24 grid with a 2 px round stroke in `currentColor`, with optional accent via a CSS class using tokens (tomato, basil). Exposed as `icon(name, { size, label })`, returning an inline SVG with `aria-hidden="true"` unless a `label` is given. List: pizza-slice, pizza, tomato, olive, basil, oil-drop, sun-high, sun-low, moon, tick, back, more.
- **Rationale**: scalable, no downloads, works offline, uses the palette, and our own drawings avoid licensing. About 1 KB gzipped.
- **Alternatives**: an icon font or library (a new dependency and a rules amendment); emoji as icons (look differs by phone, cannot be coloured, not sizeable); images (extra requests, offline caching).

## R6. Emoji

- **Decision**: emojis exist in source only through `decor('🍕')`, which returns `<span aria-hidden="true" class="emoji">`. The style check rejects emoji characters anywhere else under `src/`. A test removes every `.emoji` element and checks that no emoji remains and no instruction text changed.
- **Rationale**: spec FR-011 and SC-006. One entry point makes the rule testable.
- **Alternatives**: allow emoji freely and review by eye (not enforceable).

## R7. Design-rule amendments

- **Decision**: edit `design/reference/copy.md`, `README.md` and `rules.md` so "no emoji" becomes "emoji only as decoration, per FR-011", and "the dough ball is the one decorative motif" becomes "the dough ball is the signature of progress; drawn icons are supporting marks, at most one larger illustration per screen". The version in `tokens.json` goes to 2.0.0.
- **Rationale**: the rules and the spec must not disagree.

## R8. Restyling the other screens

- **Decision**: do it through tokens and the shared `.btn`, `.banner`, `.screen` rules, not screen by screen. Markup does not change.
- **Rationale**: spec FR-013 says content, order and behaviour stay; the existing e2e suites then prove nothing broke. Visible exceptions (alert, too-soon, done) keep their stronger colour and icon.
- **Risk**: a lighter look can lower contrast of small text. The token build already checks every text pair, and the axe run covers both appearances.

## R9. Fit at 360 by 640 px

- **Decision**: slide 1 and 2 layout (eyebrow 24, progress 32, question 80 at two lines, tiles 112 or 136, button 56, gaps 3 × 32) totals about 520 px, so the main button is visible without scrolling, with the footer below. Slide 3 may scroll.
- **Rationale**: spec SC-001. A test at 360 by 640 asserts the button is inside the viewport.
