# Contract: words of the meal picker and the start alarm

**Status: draft, owner to approve.** Written by the rules of spec 008 `contracts/alarm-copy.md`:
short, plain, second person; clock times with `formatClock` ("1:37 pm"); in sentences, durations
spoken ("4 hours 37 minutes") and days as "today", "tomorrow" or "on Wednesday"
(`formatDayWords`; after "for" the day is said without "on": "set for Friday at 1:37 pm"); on tiles, short forms. Words quoted in the spec are kept word for word.

Examples are at Monday 9:00 am.

## Meal tiles (FR-004, FR-012)

| Part | Words | Example |
|---|---|---|
| Name | `<Today \| Tomorrow \| weekday> <meal in lower case>` | "Tomorrow lunch", "Wednesday early dinner" |
| Time | `formatClock` | "12:30 pm" |
| Start words, fits | Start now | "Start now" |
| Start words, too early | `Start <today \| tomorrow \| weekday> <clock>` | "Start today 1:37 pm", "Start tomorrow 7:00 am" |
| Screen reader (one sentence) | `<Name>, <time>, start now` or `<Name>, <time>, start <day words> at <clock>` | "Tomorrow dinner, 7:30 pm, start today at 1:37 pm" |

Later tile: **Later** with the second line "More days". Fewer days: **Fewer days**. Day headings in
the Later list: "Tomorrow" or the full weekday.

With no meal chosen, the disabled **Make my plan** button and its hint: "Choose a meal".

## Result card (FR-005)

| Case | Title | Text | Buttons |
|---|---|---|---|
| Fits | Start now | Your dough will be ready `<day words>` at `<clock>`. | **Make my plan** |
| Too early, 30 minutes or more away | Start `<day words>` at `<clock>` | That's in `<spoken duration>` (under a day) or "about `<n>` days". Starting now would leave the dough resting too long. | **Set an alarm for `<clock>`**, **Make my plan without an alarm** |
| Too early, under 30 minutes away | Start in `<spoken duration>` | Starting now would leave the dough resting too long. | as above |

Example: "Start today at 1:37 pm" / "That's in 4 hours 37 minutes. Starting now would leave the
dough resting too long." / "Set an alarm for 1:37 pm".

## Schedule note for a too-early plan (FR-010, FR-011)

| Case | Title | Text | Button |
|---|---|---|---|
| Start alarm set | Start alarm set for `<today \| tomorrow \| weekday>` at `<clock>` | It rings even with your phone locked. Open it to begin: `<first step title>`. | **Cancel alarm** |
| No alarm | Too early to start | This dough takes about `<hours>` hours, so starting now would leave it resting too long. Start `<day words>` at `<clock>`. | **Set an alarm for `<clock>`** |
| Alerts off after Set an alarm | Too early to start | The app can't ring without alerts. Come back `<day words>` at `<clock>` to start. | **Turn on alerts** |

"Start anyway?" (spec 008 FR-031) is unchanged: "It is too early to start. Start anyway?" with
"Come back on `<weekday>` at `<clock>` for the best dough.", now using the suggested start time.

## Start alarm (FR-009)

| Where | Words |
|---|---|
| Alarm title | Time to start your pizza dough. |
| Alarm body | Open to begin: `<first step title>`. ("Open to begin: Mix the poolish.") |
| Alarm actions (screen and notification) | **Open**, **Stop** |
| Heads-up, 30 minutes before | Pizza dough: start in 30 minutes. |
| Missed notice | Time to start your pizza dough (`<age>` ago). Open to begin: Mix the poolish. |
