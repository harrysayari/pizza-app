# Data Model: Kitchen Simplification

## Preferences (saved in `pdp:v1`)

| Field | Before | After |
|---|---|---|
| `muted` | boolean | removed (ignored on load) |
| `keepScreenOn` | boolean | removed (ignored on load) |
| `theme` | system / light / dark | removed (ignored on load) |
| `notify` | `'on'` or absent | unchanged; kept by Clear saved data |

The `version` stays 1. A save with only removed fields and no plan counts as empty and is deleted.

## Rest-end event (calendar file, not stored)

One per step with `kind === 'wait'` (7 in the standard plan):

| Field | Value |
|---|---|
| UID | `<planId>-<wait step id>@pizza-dough-planner` |
| DTSTART | wait step `endAt` (UTC) |
| DTEND | DTSTART + 5 min |
| SUMMARY | `Pizza dough: <next step title>`, or `Pizza dough: time to bake` for `final-proof` |
| DESCRIPTION | `Rest over. Next: <next step instruction>` plus the next step's amounts if any |
| TRANSP | TRANSPARENT |
| VALARM | DISPLAY, `TRIGGER;RELATED=START:PT0S`, text = SUMMARY without "Pizza dough: " |

## Step label (derived)

| Current step | Timer | Label |
|---|---|---|
| active, N active steps up to the next wait | any | `N steps until the rest` / `1 step until the rest` |
| wait (long: fridge) | (no timer) | `Resting until <weekday> <time>` |
| wait | idle | `Resting` |
| wait | running or paused | `Resting: <time> left` |
| wait | finished | `Rest over` |

## Planned preparation (derived)

`plannedPrepMinutes()` = 1433 today. Shown as `Math.round(1433 / 60)` = 24, giving "about 24 hours".
