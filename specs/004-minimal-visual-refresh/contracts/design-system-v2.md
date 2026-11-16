# Contract: Design System v2

The interface between the design files and the app. Values live in `design/tokens.json`; this page says what the app may rely on.

## Tile markup

```html
<fieldset class="tileset">
  <legend>What size?</legend>
  <div class="tiles tiles-3">
    <label class="tile tile-lg">
      <input type="radio" name="size" value="14" checked>
      <span class="tile-face">
        <svg class="icon" aria-hidden="true">…</svg>
        <span class="tile-main">14"</span>
        <span class="tile-sub">310 g ball</span>
        <span class="tile-check" aria-hidden="true"></span>
      </span>
    </label>
  </div>
</fieldset>
```

- The radio input is the control (visually hidden, covering the tile). The face is drawn by CSS from tokens.
- State classes mirror the pseudo-states for the reference page: `is-pressed`, `is-selected`, `is-disabled`, `is-focus`.
- Columns: `tiles-3` (size, time), `tiles-4` (numbers), `tiles-row` (days, wraps).
- "More" for the count is a `<button class="tile tile-md" aria-expanded>` in the same grid, not a radio.

## Icon API

```ts
icon(name: IconName, options?: { size?: 'sm' | 'md' | 'lg'; label?: string; accent?: 'tomato' | 'basil' }): string  // inline SVG
```

- No `label`: output has `aria-hidden="true"` and `focusable="false"`.
- With `label`: output has `role="img"` and `aria-label`.
- Drawn on a 24 by 24 grid, stroke 2, round caps and joins, `currentColor`. Accent only through the `--icon-accent` custom property set from a token.

## Emoji API

```ts
decor(name: DecorName): string  // decor('pizza') → '<span class="emoji" aria-hidden="true">🍕</span>'
```

Callers pass a name (`pizza`, `tomato`, `olive`, `basil`, `oil`, `flour`, `fire`), so the emoji characters themselves live only in `src/ui/components/decor.ts`, the one file under `src/` allowed to contain them. `scripts/check-style.mjs` fails the build on one anywhere else.

## Progress

```html
<div class="progress" role="group" aria-label="Question 2 of 3">
  <span class="progress-text">Question 2 of 3</span>
  <span class="progress-dots" aria-hidden="true"><i class="is-done"></i><i class="is-current"></i><i></i></span>
</div>
```

Position is always in words; the dots (dough balls) repeat it and are never the only signal.

## Guarantees the app may rely on

- Every tile and button is at least 48 px high and wide, with at least 8 px between neighbours.
- Text in tiles is at least 16 px; only secondary captions on other components may be 14 px.
- Selected tiles show a tick as well as colour.
- Under `prefers-reduced-motion: reduce`, tile press, slide-in and selection transitions are removed.
