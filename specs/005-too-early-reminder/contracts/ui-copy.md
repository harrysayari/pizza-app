# Contract: on-screen text

> **Changed by spec 006:** the schedule note's body and the look of the "when" line (now a warning with an icon). See `specs/006-kitchen-simplification/contracts/ui-copy.md`.

`<weekday>` is the full name (Friday). `<time>` uses `formatClock` (7:37 pm). `<shortest>` and `<longest>` use `formatDuration` (21 hr 23 min, 30 hr 23 min). Example values are for Sun 15 Nov 2026 10:00 with a Saturday dinner (19:30) bake.

## Wizard, "when" question (slide 3)

Shown under the time tiles once a day and a time are chosen and the plan they would give is too early. Plain paragraph, `role="status"`, no button. "Make my plan" stays enabled.

> Too early to start now: come back on Friday at 7:37 pm.

## Schedule note

Directly under "Ready to bake …", using the banner component (`role="status"`).

| State | Title | Body | Button |
|---|---|---|---|
| not added | Too early to start | This dough takes 21 hr 23 min to 30 hr 23 min, so starting now would over-rest it. Come back on Friday at 7:37 pm. Do you want a calendar reminder? | Yes, add a reminder |
| added (`ok` variant) | Reminder added to your calendar | Come back on Friday at 7:37 pm to start your dough. | none |
| failed | Too early to start | Your device did not open the calendar file. Come back on Friday at 7:37 pm to start your dough. | Try again |

## Confirm before starting

Modal dialog, opened by "Start step-by-step" while the plan is too early and no step is done.

- Heading (accessible name): **It is too early to start. Start anyway?**
- Text: Come back on Friday at 7:37 pm for the best dough.
- Buttons, in this order: **Not yet** (secondary, gets focus first), **Start anyway** (primary).
- Escape or the phone's back action means Not yet.
