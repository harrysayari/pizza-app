# Quickstart: validating Kitchen Simplification

## Automated

```bash
npm run tokens && npm run lint && npm test && npm run build   # light-only tokens; JS ≤ 29.5 KB gzip
E2E_PORT=4396 npx playwright test                             # full suite, light theme only
```

## Scenarios (fake clock Sun 15 Nov 2026 10:00 unless noted)

| # | Steps | Expected |
|---|---|---|
| 1 | Open the app | No "Or type it" box. The footer shows New plan (disabled) and Clear saved data. No Settings button. |
| 2 | Emulate dark mode (`colorScheme: 'dark'`) | Every screen is still light |
| 3 | Answer Sat and Dinner | The too-early line has a warning icon and warning colours, and a screen reader reads "Warning: Too early …" |
| 4 | Make my plan | The note reads "This dough takes about 24 hours, …". New plan is enabled. |
| 5 | Add to calendar | The file has 7 VEVENTs, each with one `TRIGGER;RELATED=START:PT0S`. The first is at Fri 7:55 pm (mixing 7:37–7:40, then the 15 min open rest) and titled "Pizza dough: Seal it and rest". |
| 6 | Start step-by-step, then Start anyway | Label "1 step until the rest". No Mute and no Keep screen on. Wait-step dots are larger. |
| 7 | Done, next step | Label "Resting". Start the timer: "Resting: 15 min left". |
| 8 | Turn timer notifications on, then Clear saved data and confirm | Back on the first question, and notifications are still on (the switch on the steps screen shows on after making a plan) |
| 9 | New plan and confirm | Back on the first question, and New plan is disabled |
| 10 | Load an old save with `preferences: {muted:true, keepScreenOn:false, theme:'dark'}` | The app opens normally, in light |
