# Contract: saved `reminderFor` field

Adds one optional member to the saved state `pdp:v1` (see `specs/001-pizza-dough-planner/contracts/saved-state.schema.json`). The version stays 1, because unknown fields are already ignored.

```json
"reminderFor": "1a2b3c4d5e6f7a8b"
```

## Rules

- Optional. Absent or invalid (not a string of 16 lowercase hex characters) reads as `null`, meaning not added.
- Written only when it is not null and a plan is saved (`request`, `bakeAt` and `fridgeMinutes` all present).
- It means "added" only while it equals `planId` of the current plan. A stale value is harmless, and the next save drops it.
- Never placed in a share link. `writeLink` carries only the request.
- Removed by Start a new plan and by Clear saved data, along with the rest of the plan.
- Contains no personal data and is never sent anywhere.
