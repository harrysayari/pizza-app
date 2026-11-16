Pizza Dough Planner helps a home cook plan and make Neapolitan-style dough on a phone in the kitchen: tap a size, a count and a bake time, get a back-timed schedule, then follow one step per screen. Everything here is built for one hand, floury fingers and dim light.

## Visual foundations

- **Ground and ink.** Put every screen on `surface-ground`. Cards, fields and secondary buttons sit on `surface-raised`; wells, the plan summary and disabled controls sit on `surface-sunken`. Body text is `ink`; secondary text is `ink-muted`, never for instructions or amounts.
- **Action colour.** `tomato` is the only action colour: primary buttons, selected chips, the running timer ring. Text on it is `on-tomato`. Use at most one primary button per screen.
- **Done colour.** `basil` means finished: done markers, ticked ingredients, the finished timer. Always pair it with a check mark or the word `Done`.
- **Heads-up colour.** `semolina-soft` with `semolina-text` is for the too-soon note and nothing else. It is a notice, not an error.
- **Signature.** The dough ball (`dough`, `dough-ball`) is the signature of progress and timing. It marks timeline steps, the question dots and grows inside the countdown ring. Our own drawn icons (pizza slice, tomato, olive, basil, oil drop, sun, moon) are supporting marks: beside a label, or one larger illustration per screen. No photos.
- **Type.** Set headings and big numbers in Fraunces (`display`, `h1` to `h3`). Set everything else in Atkinson Hyperlegible: `body` 16px, `body-lg` 18px for step instructions, `label` for controls, `caption` 14px for helper text only. Clock times, amounts and the timer use tabular figures.
- **Shape (v2).** Tiles use `radius-xl`; buttons, toggles and rings use `radius-pill`; banners use `radius-lg`. Everything is flat: no key edges. Tiles keep a thin `border-strong` edge. Pressing scales a control down slightly. Only banners use the light `shadow-raised`.
- **Space (v2).** Minimal and airy: one question per planning slide, `space-6` (32px) between groups, `space-9` (96px) headroom where a screen needs it.
- **Spacing.** Gaps come from `space-1` to `space-8`. Every tappable control is at least `tap-min` (48px), defaults to `tap-comfort` (56px), and stays `tap-gap` (8px) from its neighbours. The page gutter is `space-5` (24px) on phones and `space-6` (32px) from 431px.
- **Themes.** Use `light` by default and `dark` for dim kitchens. `dark` is warm charcoal with bright accents and is designed to stay readable at low screen brightness. Pick the theme from the system setting and offer a manual switch.
- **Focus.** Keep the 3px `focus-ring` outline with 3px offset on every control.

## Content fundamentals

- Say what to do, in the second person, in short sentences: `Mix by hand for 2 to 3 minutes.`
- Write amounts as a number, a space and `g`: `302 g`. Use metric only. Times are 12-hour with am/pm: `7:25 pm`.
- Name days as `Tomorrow`, `Sat`, `Sun`. Never show a calendar date picker.
- No exclamation marks or jokes in instructions. Emoji only as decoration, as `copy.md` says.

## Components

Button, Tile, Progress, Icons, TextField, Toggle, TimelineItem, IngredientRow, StepCard, CountdownTimer and Banner cover the screens (design system v2; Tile replaced Chip and Stepper, which are removed). Their classes live in `components/bundle.css` and are plain CSS with no script required. Use only these components and tokens. If a screen needs a new one, add it here first.
