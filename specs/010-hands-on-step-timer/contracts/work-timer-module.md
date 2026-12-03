# Contract: the work timer in the `dough-alarm` module

Additions to spec 008 contracts/alarm-module.md. Everything there is unchanged. The app reaches
these through `src/platform/alarm.ts`; tests replace it with `tests/__mocks__/alarm.ts`. Every
value is computed by the shared engine (`workTimerAlarm`, data-model.md §1.2).

```ts
interface WorkTimerAlarm {
  stepId: string;         // the hands-on step, e.g. "final-mix"
  startedAt: Instant;     // the tap on Set a timer
  endAt: Instant;         // startedAt + the step's planned minutes
  title: string;          // alarm first line: "Mixing time is up."
  body: string;           // "Tap Done when the dough has come together."
  countdownText: string;  // countdown notification title: the step title, "Mix the dough"
  countdownBody: string;  // countdown notification text: "Timer for 15 minutes."
}

interface DoughAlarm {
  // ...spec 008 methods...

  // Hands-on step timer (spec 010 FR-004 to FR-008)
  scheduleWorkTimer(timer: WorkTimerAlarm): Promise<void>; // replaces any previous work timer
  cancelWorkTimer(): Promise<void>;                        // alarm, ringing, countdown, record
}
```

## Behaviour guarantees

1. `scheduleWorkTimer` sets one alarm at `endAt`: `setAlarmClock` (show intent: the app on the
   step) when exact alarms are allowed, otherwise `setAndAllowWhileIdle`. It posts the countdown
   notification (title `countdownText`, text `countdownBody`, a counting-down chronometer) when
   notifications are allowed. It never asks for a permission. It does not touch the rest alarm,
   its chain, the reminders or the journal.
2. At `endAt` the module rings exactly like a rest (spec 008 guarantee 2, research R5): the
   insistent alarm-category notification with a full-screen intent to `WorkAlarmActivity` on the
   `rest-alarm` channel (or a plain alert on `rest-alert` without exact alarms), for 2 minutes;
   quiet; again from 7 to 9 minutes; then the quiet missed notice "<title without its full stop>
   (<n> minutes ago). <body>". It writes no journal entry (research R3).
3. The alarm and its notification offer **Stop** and **Open**, never Done or 5 more minutes.
   Stop stops the ringing and removes the timer. Open does the same and opens
   `doughplanner://step/<stepId>` (spec 008 contracts/deep-links.md). Neither marks the step done.
4. While the app rings on screen (`ringInApp`), the work alarm's notification is quiet; ringing
   in the app quiets one already ringing.
5. After boot or an update, a waiting work timer is set again at `endAt`, or posts the missed
   notice at once if `endAt` passed while the phone was off; a ring cut short by the restart is
   missed too. After a clock change a past timer is set anyway, so it rings now.
6. `cancelAll()` also cancels the work timer.
7. Native identifiers: SharedPreferences key `work_timer` in the module's `dough-alarm` file;
   PendingIntent request codes 3000 to 3099; notification ids 3001 (alarm and missed notice) and
   3002 (countdown).

## Errors

`scheduleWorkTimer` rejects with `E_INVALID` when `endAt <= startedAt`. `cancelWorkTimer` never
rejects; with no timer it does nothing.
