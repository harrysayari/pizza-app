# Contract: alarm, rest and permission copy (poolish)

The rest words are recipe data (data-model.md §1.1) added to the poolish recipe of spec 007; the
engine assembles them (`restScreenSentence`, `alarmText`). The texts quoted in the spec are kept
word for word; the others are new and follow `design/reference/copy.md` (short, plain, second
person). Clock times use the web app's `formatClock` ("7:55 pm"). Sentences use spoken forms, new
in the engine: `formatSpokenDuration` ("15 minutes", "1 hour", "1 hour 30 minutes"; never "min" or
"hr", which suit the schedule list but not a sentence or a screen reader) and `formatDayWords`
("today", "tomorrow", or "on Saturday" with the full weekday name beyond tomorrow).

**Approved by the owner on 2026-11-30** (T019), with the edits recorded under "Review decisions"
at the end of this file.

## Rests

| # | Step (id) | `rest.nowSentence` (rest screen) | `rest.endText` (alarm title) | Alarm body (next step's `nextText`) | Alarm actions |
|---|---|---|---|---|---|
| 2 | Rest uncovered (`poolish-rest-open`) | Leave it uncovered at room temperature. | Uncovered rest is over. | Next: seal it and rest 1 hour. | Done, Open |
| 3 | Seal it and rest (`poolish-rest-sealed`) | Seal the container and leave it at room temperature. | Sealed rest is over. | Next: put it in the fridge. | Done, Open |
| 4 | Into the fridge (`poolish-fridge`) | Put the sealed poolish in the fridge. | Fridge rest is over. | Next: take the poolish out of the fridge. | Done, 5 more minutes*, Open |
| 5 | Poolish out of the fridge (`poolish-warm`) | Leave the poolish on the counter to warm up. | Poolish is ready. | Next: add the flours. | Open |
| 10 | Oil the surface and rest (`final-oil-rest`) | Leave the dough uncovered on the oiled surface. | The dough has rested. | Next: form a smooth ball. | Open |
| 12 | Cover with a towel and rest (`final-bulk`) | Leave the bowl covered with the towel. | The dough has risen. | Next: cut into balls. | Open |
| 14 | Cover and rest (`final-proof`) | Leave the balls covered. | Your dough balls are ready. | Your dough is ready to bake. | 5 more minutes*, Open |

\* only while 5 more minutes keeps the rest within its longest length (FR-011).

`nextText` for active steps that follow a rest: "add the flours", "form a smooth ball", "cut into
balls". Steps that follow an active step need `nextText` only for the "what comes next" line on
the rest screen, and reuse the step title in lower case ("add the salt water slowly").

## Rest screen sentence

`<nowSentence> I'll ring you in <duration>, at <clock>.` for rests of 2 hours or less, for example
"Leave it uncovered at room temperature. I'll ring you in 15 minutes, at 7:55 pm."

`<nowSentence> I'll ring you <day words> at <clock>.` for longer rests, for example "Put the
sealed poolish in the fridge. I'll ring you tomorrow at 2:55 pm." Day words: "today", "tomorrow",
or "on <full weekday>" beyond tomorrow, measured on the phone's local calendar.

At alert level "alerts" the second sentence becomes "I'll send you an alert in <duration>, at
<clock>." (or "… an alert <day words> at <clock>." for longer rests). At level "none" it becomes
"Keep the app open: it rings at <clock>."

## Countdown notification (ongoing, lock screen)

Title: the step title ("Rest uncovered"). Text: "Next: seal it and rest 1 hour." plus the live
chronometer for rests of 2 hours or less, or "Ends <day words> at <clock>" for longer rests
("Ends tomorrow at 2:55 pm").

## Missed notification (after the repeat, or when the phone was off)

"<alarm title without its full stop> (<age> ago). <body>" for example "The dough has risen
(12 minutes ago). Next: cut into balls." The age uses `formatSpokenDuration` ("1 hour 20 minutes
ago"). Tapping opens the next step.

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

## Review decisions (T019, 2026-11-30)

1. Plain words instead of baker's terms in three alarm titles: "Surface rest is over." became
   "The dough has rested.", "Bulk rest is over." became "The dough has risen.", "Final proof is
   over." became "Your dough balls are ready."
2. The sealed rest's alarm no longer gives the fridge range ("for 16 to 24 hours"): the cook does
   not choose the fridge length, the plan does, and the rest screen says when it will ring. The
   owner also asked that the plan use the longest fridge rest the bake time allows (up to 24
   hours), shortening it only when there is less time, with the steps after the fridge counted in
   full. That is a planning change, tracked separately from this copy review.
3. The missed notice reuses the alarm title instead of the step title.
4. Long rests name the day as "today", "tomorrow", or the full weekday beyond tomorrow.
5. Sentences spell durations out ("15 minutes", "1 hour 30 minutes") and use full weekday names;
   the engine gains spoken formatters for this, and the schedule list keeps "15 min" and "Sat".
