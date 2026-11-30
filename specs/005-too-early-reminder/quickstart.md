# Quickstart: validating Too Early to Start

## Prerequisites

Node 22, `npm install` done once. No service, no `.env` needed.

## Automated checks

```bash
npx vitest run tests/unit/too-early.test.ts tests/unit/persistence.test.ts tests/unit/reminder-actions.test.ts
E2E_PORT=4395 npx playwright test tests/e2e/too-early.spec.ts
npm run lint && npm test && npm run build      # budget, style, all units
E2E_PORT=4396 npx playwright test              # full suite: too-soon, calendar, a11y, privacy, offline still pass
```

## Scenarios (fake clock: Sun 15 Nov 2026 10:00 local)

| # | Steps | Expected |
|---|---|---|
| 1 | Answer the wizard: 14", 4 pizzas, Sat, Dinner | Under the time tiles: "Too early to start now: come back on Friday at 7:37 pm." Make my plan is enabled. |
| 2 | Change to Tomorrow (Mon), Dinner, then Tomorrow, Lunch | Mon 19:30 is 33 hr 30 min away: the line stays ("come back on Sunday at 7:37 pm"). Mon 12:30 is 26 hr 30 min away: the line is gone. |
| 3 | Back to Sat Dinner, Make my plan | Under "Ready to bake Sat 7:30 pm": the "Too early to start" note with the 21 hr 23 min to 30 hr 23 min range and Friday 7:37 pm |
| 4 | Tap "Yes, add a reminder" | `pizza-dough-start-2026-11-20.ics` downloads with 1 VEVENT and two alerts (30 min before and at the start: Fri 19:07 and 19:37 local). The note becomes "Reminder added to your calendar". |
| 5 | Reload the page | Still "Reminder added", with no button |
| 6 | Tap Start step-by-step | The dialog "It is too early to start. Start anyway?" opens with focus on Not yet. Escape closes it, and focus is back on Start step-by-step. |
| 7 | Open the dialog again and use the browser Back | The dialog closes and the schedule stays |
| 8 | Open the dialog again and tap Start anyway | The steps screen opens on Mix the poolish |
| 9 | Change choices to Sun 22 Dinner and Make my plan | The note asks again (new plan) |
| 10 | Set the clock to Fri 20 Nov 13:07 and reload with the Sat dinner plan | No note, and Start step-by-step opens with no question |
| 11 | Block downloads (see `calendar.spec.ts` scenario 3) and tap Yes | "Your device did not open the calendar file." plus Try again, and the plan is unchanged |

Boundary checks (unit): a bake 1823 min away is not too early, and 1824 min is too early.
