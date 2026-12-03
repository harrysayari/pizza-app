# Contract: hands-on timer copy (poolish)

**Status: approved by the owner as drafted, 2026-12-03** (as spec 008 T019 did for the rest words). The alarm words
are recipe data (`RecipeStep.timer`, data-model.md §1.1); the screen sentences and labels are
assembled by the engine (`work-timer.ts`). They follow spec 008 contracts/alarm-copy.md and
`design/reference/copy.md`: short, plain, second person, one action. Durations are spoken
("15 minutes"), clock times use `formatClock` ("7:55 pm").

## Alarm words (one per hands-on step)

Pattern: the first line says what time is up; the second tells the cook to tap Done when the
step is finished, with the sign to look for, taken from the step's instruction. The alarm never
says the step is finished: the cook decides.

| # | Step (id) | Timer | `timer.endText` (alarm title) | `timer.doneText` (alarm body) | Alarm actions |
|---|---|---|---|---|---|
| 1 | Mix the poolish (`poolish-mix`) | 3 minutes | Mixing time is up. | Tap Done when no dry flour is left. | Stop, Open |
| 6 | Add the flours (`final-flours`) | 5 minutes | Time to check the flours. | Tap Done when both flours are in. | Stop, Open |
| 7 | Add the salt water slowly (`final-water`) | 5 minutes | Time to check the salt water. | Tap Done when all the salt water is mixed in. | Stop, Open |
| 8 | Mix the dough (`final-mix`) | 15 minutes | Mixing time is up. | Tap Done when the dough has come together. | Stop, Open |
| 9 | Work the dough into a ball (`final-work`) | 10 minutes | Working time is up. | Tap Done when no lumps are left. | Stop, Open |
| 11 | Form a smooth ball (`final-form`) | 5 minutes | Shaping time is up. | Tap Done when the ball is smooth and oiled. | Stop, Open |
| 13 | Cut into balls (`final-portion`) | 10 minutes | Cutting time is up. | Tap Done when every ball is cut. | Stop, Open |

Mix the dough's words are the spec's, word for word. Rests (steps 2 to 5, 10, 12, 14) offer no
timer and keep their spec 008 words.

## Step screen

| Where | Text |
|---|---|
| Button, no timer running | Set a timer for <duration> ("Set a timer for 15 minutes") |
| Sentence while running, alert level "full" | I'll ring you in <duration>, at <clock>. |
| … level "alerts" | I'll send you an alert in <duration>, at <clock>. |
| … level "none" | Keep the app open: it rings at <clock>. |
| Button while running or ringing | Stop timer |
| When it is over | the alarm title, then the alarm body |
| Over, past the ring cycle | <title without its full stop> (<age> ago). then the body |
| Alert-level line while running | spec 008 Story 5 words, unchanged |

Announcements (TalkBack): "Timer set for 15 minutes." on Set a timer, "Timer stopped." on Stop
timer, the alarm title when it ends on screen.

## Countdown notification (lock screen)

Title: the step title ("Mix the dough"). Text: "Timer for <duration>." with the chronometer
counting down.

## Missed notice

"<title without its full stop> (<age> ago). <body>", for example "Mixing time is up (9 minutes
ago). Tap Done when the dough has come together." Tapping opens the step.

## Alarm screen buttons

**Stop** (primary) and **Open**. No Done, no 5 more minutes.
