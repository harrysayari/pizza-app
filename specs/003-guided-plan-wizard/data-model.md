# Data Model: Guided Plan Wizard

## Wizard (new, in app state, saved)

| Field | Type | Rule |
|---|---|---|
| `slide` | 1, 2 or 3 | 1 size, 2 count, 3 when. Anything else loads as 1. |
| `draft.size` | 12, 14 or 16 | Default 14. |
| `draft.pizzas` | integer 1 to 12 | Default 4. |
| `draft.day` | `YYYY-MM-DD` or null | Must be one of the offered days (tomorrow through six days after tomorrow). Otherwise cleared on load and when the day rolls over (FR-013). |
| `draft.time` | `lunch`, `early`, `dinner` or null | Null until chosen. |

The draft has the same shape as the existing `Choices`. It becomes a `RequestState` once `day` and `time` are set and "Make my plan" is tapped.

## State transitions

| From | Event | To |
|---|---|---|
| any slide | Next (slides 1 and 2) | slide + 1 |
| slide 2 or 3 | Back, or the phone's back action | slide - 1 (answers kept) |
| slide 3, day and time set, not too soon | Make my plan | wizard reset, request and plan set, screen = schedule |
| slide 1 | sentence understood | draft filled, slide = landing slide |
| schedule or steps | Change choices | screen = plan, slide 1, draft = the request |
| any | Start a new plan | slide 1, draft = defaults, plan cleared |
| first load, saved plan | none | screen as saved, wizard not shown |
| first load, no plan, saved wizard | none | the saved slide and draft |
| first load, nothing saved | none | slide 1, draft = defaults |

## Relationships

`wizard.draft` → (on Make my plan) → `request` → `buildPlan` → `plan`. The wizard never changes `plan`, `doneAt`, `timer` or `ticked` except through the existing `makePlan`.
