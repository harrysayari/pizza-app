# Contract: what notifications and alarms open

The app registers the URL scheme `doughplanner` (set in `app.json`). Only the app's own
notifications and alarms use these links; the app opens no web share links (FR-006). Links are
read with React Native's `Linking` (initial URL and while running).

| Link | Sent by | App behaviour |
|---|---|---|
| `doughplanner://step/<stepId>` | Alarm **Open**, missed notification, countdown notification | Drain the journal, then open the steps screen on `<stepId>`; when that step is already done, open the current step instead. |
| `doughplanner://schedule` | Both too-early reminders | Open the schedule of the saved plan. |
| (no link) launcher icon | — | Open where the cook left off (FR-032). |

A link naming a step that is not in the saved plan, or arriving with no saved plan, opens the
first wizard question.
