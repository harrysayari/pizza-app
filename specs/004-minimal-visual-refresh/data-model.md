# Data Model: Minimal Visual Refresh

No saved data and no change to app state. The entities are design-system artefacts.

## Token

| Field | Rule |
|---|---|
| name | kebab-case, unique in `tokens.json` |
| value | a string, or `{ light, dark }` for colours and shadows |
| usage | one sentence saying where it is used |

New or changed in v2: `space-9`, `radius-xl`, `tile-md`, `tile-lg`, `icon-sm`, `icon-md`, `icon-lg`, type `question` and `eyebrow`, a lighter `shadow-raised`, and the gutter rule. No new colour.

## Tile

| Field | Rule |
|---|---|
| value | the choice's value (for example `14`, `lunch`, `2026-11-21`) |
| label | visible text, also its accessible name |
| caption | optional short text (ball weight, clock time); 16 px or more |
| icon | optional icon name from the registry, decorative beside the label |
| state | default, pressed, selected, disabled, focus (selected also shows a tick) |
| size | `md` (64 px) or `lg` (112 px) |

A group of tiles is a radio group: exactly one selected, arrow keys move within it.

## Icon

| Field | Rule |
|---|---|
| name | one of: pizza-slice, pizza, tomato, olive, basil, oil-drop, sun-high, sun-low, moon, tick, back, more |
| size | `sm` 24, `md` 48 or `lg` 96 |
| label | optional; present only when the icon is a control by itself |
| role | decorative (hidden from screen readers) unless a label is given |

## Emoji decoration

Created only by `decor(char)`: an `aria-hidden` span in running text. At most one per message; never in controls, times, amounts or instructions.
