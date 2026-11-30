# Contract: alarm, rest and permission copy (poolish)

The rest words are recipe data (data-model.md §1.1) added to the poolish recipe of spec 007; the
engine assembles them (`restScreenSentence`, `alarmText`). The texts quoted in the spec are kept
word for word; the others are new and follow `design/reference/copy.md` (short, plain, second
person). Times use the web app's `formatClock`, `formatWeekday` and `formatDuration`.

## Rests

| # | Step (id) | `rest.nowSentence` (rest screen) | `rest.endText` (alarm title) | Alarm body (next step's `nextText`) | Alarm actions |
|---|---|---|---|---|---|
| 2 | Rest uncovered (`poolish-rest-open`) | Leave it uncovered at room temperature. | Uncovered rest is over. | Next: seal it and rest 1 hour. | Done, Open |
| 3 | Seal it and rest (`poolish-rest-sealed`) | Seal the container and leave it at room temperature. | Sealed rest is over. | Next: put it in the fridge for 16 to 24 hours. | Done, Open |
| 4 | Into the fridge (`poolish-fridge`) | Put the sealed poolish in the fridge. | Fridge rest is over. | Next: take the poolish out of the fridge. | Done, 5 more minutes*, Open |
| 5 | Poolish out of the fridge (`poolish-warm`) | Leave the poolish on the counter to warm up. | Poolish is ready. | Next: add the flours. | Open |
| 10 | Oil the surface and rest (`final-oil-rest`) | Leave the dough uncovered on the oiled surface. | Surface rest is over. | Next: form a smooth ball. | Open |
| 12 | Cover with a towel and rest (`final-bulk`) | Leave the bowl covered with the towel. | Bulk rest is over. | Next: cut into balls. | Open |
| 14 | Cover and rest (`final-proof`) | Leave the balls covered. | Final proof is over. | Your dough is ready to bake. | 5 more minutes*, Open |

\* only while 5 more minutes keeps the rest within its longest length (FR-011).

`nextText` for active steps that follow a rest: "add the flours", "form a smooth ball", "cut into
balls". Steps that follow an active step need `nextText` only for the "what comes next" line on
the rest screen, and reuse the step title in lower case ("add the salt water slowly").

## Rest screen sentence

`<nowSentence> I'll ring you in <duration>, at <clock>.` for rests of 2 hours or less, for example
"Leave it uncovered at room temperature. I'll ring you in 15 minutes, at 7:55 pm."

`<nowSentence> I'll ring you on <weekday> at <clock>.` for longer rests, for example "Put the
sealed poolish in the fridge. I'll ring you on Saturday at 2:55 pm."

At alert level "alerts" the second sentence becomes "I'll send you an alert in <duration>, at
<clock>." At level "none" it becomes "Keep the app open: it rings at <clock>."

## Countdown notification (ongoing, lock screen)

Title: the step title ("Rest uncovered"). Text: "Next: seal it and rest 1 hour." plus the live
chronometer for rests of 2 hours or less, or "Ends Saturday at 2:55 pm" for longer rests.

## Missed notification (after the repeat, or when the phone was off)

"<step title> ended <n> min ago. <body>" for example "Cover with a towel and rest ended 12 min
ago. Next: cut into balls." Over 59 minutes the age uses `formatDuration` ("1 hr 20 min ago").
Tapping opens the next step.

## Ready-time message

"Your dough will now be ready at <clock>, <difference> later than planned." or "… earlier than
planned." Shown only when the difference is 5 minutes or more (FR-018).

## Permissions (Story 5, kept word for word from the spec)

| Where | Text | Buttons |
|---|---|---|
| Explanation screen | To ring you when each rest is over, even with your phone locked, the app needs to send alerts and ring alarms. | Allow, Not now |
| Step screen, level "alerts" | Alerts may arrive a few minutes late and follow your phone's sound settings. | Turn on alarms |
| Step screen, level "none" | The app can only ring while it is open on your screen. | Turn on alerts |

## Undo and back

Undo button: "Undo" (60 seconds after any Done). Question: "Go back to <step title>? The rest
timer will stop." with **Go back** and **Stay**.

## Too-early reminders (Story 6, word for word)

Reminder 1 (30 minutes before): "Pizza dough: start in 30 minutes." Reminder 2: "Time to start
your pizza dough." Note after setting: "Reminder set. Come back on <weekday> at <time> to start
your dough." Without alerts: "The app can't remind you without alerts. Come back on <weekday> at
<time>." with **Turn on alerts**.
