# Contract: the start alarm in the `dough-alarm` module

Additions to spec 008 `contracts/alarm-module.md`. Every time and word is computed by the shared
engine (`packages/domain/src/start-alarm.ts`); the module only stores, sets and shows them.

```ts
interface StartAlarm {
  at: Instant;            // the suggested start time: rings then
  title: string;          // "Time to start your pizza dough."
  body: string;           // "Open to begin: Mix the poolish."
  headsUpAt?: Instant;    // at − 30 min; absent when that is not in the future
  headsUpText?: string;   // "Pizza dough: start in 30 minutes."
}

interface DoughAlarm {
  // ...spec 008 methods unchanged...
  scheduleStartAlarm(alarm: StartAlarm): Promise<void>; // replaces any earlier start alarm
  cancelStartAlarm(): Promise<void>;                     // alarm, heads-up, ringing and notices
}
```

## Behaviour guarantees

1. `scheduleStartAlarm` uses `setAlarmClock` at `at` when exact alarms are allowed (shown like a
   clock alarm; its show-intent opens `doughplanner://start`), otherwise `setAndAllowWhileIdle`.
   With `headsUpAt` it also sets an exact-while-idle alarm (inexact without exact alarms) for the
   heads-up. Times already past are stored but not set.
2. The heads-up posts `headsUpText` on the reminder channel; tapping it opens
   `doughplanner://schedule`.
3. At `at` it rings like a rest (spec 008 guarantee 2): insistent alarm-category notification on
   the alarm channel (the alert channel without exact alarms) with a full-screen intent to the start
   alarm screen; 2 minutes, quiet, again from 7 to 9 minutes, then the quiet missed notice
   "Time to start your pizza dough (12 minutes ago). Open to begin: Mix the poolish.", which opens
   `doughplanner://start`. The notification offers **Open** and **Stop**.
4. The start alarm screen (over the lock screen) shows the title and body with **Open** (main) and
   **Stop**. Open stops the ringing, forgets the start alarm and opens `doughplanner://start`; Stop
   stops the ringing and forgets it. Neither starts JavaScript.
5. `cancelStartAlarm` and `cancelAll` remove the alarm, the heads-up, any ringing or notice and the
   stored start alarm.
6. After boot or an update a waiting start alarm still ahead is set again (with its heads-up when
   that is still ahead); one whose time passed while the phone was off posts the missed notice; a
   ring cut short by a restart posts the missed notice. After `TIME_SET` a waiting one is set again
   at its wall-clock time (it rings at once when the new time is past it), as rests do.
7. Pending-intent request codes 4000 to 4099; SharedPreferences key `start_alarm` in the module's
   `dough-alarm` file; notification ids 4001 (alarm and missed) and 4002 (heads-up).

## Deep link

| Link | Sent by | App behaviour |
|---|---|---|
| `doughplanner://start` | start alarm Open, its notification, its missed notice, the clock-alarm icon | Drain the journal; with a plan and no step started: rebuild the plan at now (unless too soon), forget the start alarm, open step 1 with no too-early question; with steps under way: the steps; no plan: the first question. |
