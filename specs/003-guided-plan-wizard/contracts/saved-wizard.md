# Contract: saved wizard field

Adds one optional member to the saved state `pdp:v1` (see `specs/001-pizza-dough-planner/contracts/saved-state.schema.json`). The version stays 1, because the schema already says unknown fields are ignored.

```json
"wizard": {
  "slide": 3,
  "size": 14,
  "pizzas": 6,
  "day": "2026-11-21",
  "time": "dinner"
}
```

## Rules

- `wizard` is optional. Absent means: slide 1 with the defaults, or, if a request exists, slide 1 with that request's answers.
- `slide`: integer 1, 2 or 3. Any other value reads as 1.
- `size`: 12, 14 or 16, else the default 14. `pizzas`: integer 1 to 12, else 4.
- `day`: `YYYY-MM-DD`, kept only if it is one of the days offered now, else dropped. `time`: `lunch`, `early` or `dinner`, else dropped.
- Written only while the plan screen is showing. When the screen is `schedule` or `steps`, the field is removed.
- Contains no personal data and is never sent anywhere.
- An older build ignores the field. A newer build given bad data in it behaves as if it were absent.

## Browser history (not stored)

`history.state` may hold `{ pdpSlide: 1 | 2 | 3 }` on entries the wizard pushed. It never appears in the address.
