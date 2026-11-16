Icons are our own small drawings (no icon library, no images): pizza slice, pizza, tomato, olive, basil, oil drop, sun high, sun low, moon, tick, back and more. They are drawn on a 24 by 24 grid with a 2px round stroke in the text colour, with an optional accent fill from a token.

**Use:** `icon(name, { size: 'sm' | 'md' | 'lg', label?, accent? })` from `src/ui/components/icons.ts`, at 24, 48 or 96px. The size tiles use `pizzaOfSize(inches)`.

**Rules**
- Beside a visible label an icon is decorative and hidden from screen readers. Alone as a control it gets a `label`.
- At most one larger illustration (96px) per screen. The dough ball stays the signature of progress and timing.
- No literal colours: the stroke is `currentColor`, the accent comes from `--icon-accent`.
- Emoji are not icons. They are decoration only, through `decor(name)` (see the emoji rule in the preview and `copy.md`).

**Regenerate the preview** after changing an icon: `npm run icons:preview`.
