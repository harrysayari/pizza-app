# Contract: saved preferences (spec 006)

Changes `preferences` in `pdp:v1` (`specs/001-pizza-dough-planner/contracts/saved-state.schema.json`). The version stays 1.

```json
"preferences": { "notify": "on" }
```

## Rules

- `preferences` is an object. Its only member is the optional `notify: "on"`. An empty object is valid.
- `muted`, `keepScreenOn` and `theme` from older saves are read and ignored. They are not written again.
- A save that used to be rejected for missing `muted`, `keepScreenOn` or `theme` now loads.
- Clear saved data writes `{ "version": 1, "preferences": { "notify": "on" } }` when notifications were on. Otherwise it removes the key.
- The schema file is updated: `required` drops the three fields, and their properties are removed.
