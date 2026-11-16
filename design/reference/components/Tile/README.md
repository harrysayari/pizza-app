Tile is the one single-choice control in design system v2: pizza size, number of pizzas, day and time of day. It replaces Chip and Stepper, which were removed from the code and this reference in v2.

**Markup:** a `<fieldset class="tileset">` with a `<legend>`, a grid (`tiles-3` for size, `tiles-stack` full-width rows for time of day, `tiles-4` for numbers, `tiles-row` for days) of `label.tile > input[type=radio] + .tile-face`. Inside the face: an optional decorative drawing, `.tile-main`, an optional `.tile-sub`, and `.tile-check`. Sizes: `tile-md` (64px tall) and `tile-lg` (112px tall). Built by `renderTileGroup` and `renderNumberTiles` in `src/ui/components/tile.ts`.

**You provide:** the legend (visually hidden when a heading already asks the question), the options, one selected value, and the size.

**Rules**
- Selected = 2px tomato edge, tomato-soft fill and the tick. Never colour alone.
- Every tile is at least 48px each way with an 8px gap. Text inside is 16px or more.
- Edges stay: a thin 1.5px `border-strong` edge keeps the 3:1 control contrast in a flat look.
- Numbers: 1 to 6 and a "More" button (`aria-expanded`) for 7 to 12. "More" stays open while a number above 6 is chosen. No plus or minus buttons, no typing.
- Drawings beside a label are hidden from screen readers. Press scales the tile to 0.97; reduced motion removes it.
- Text wraps inside the tile and never sticks out; with enlarged phone text, rows (`tiles-stack`) are used where three across would not fit.
