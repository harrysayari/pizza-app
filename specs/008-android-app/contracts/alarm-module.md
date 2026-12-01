# Contract: `dough-alarm` native module (JavaScript interface)

The only bridge between the app and Android's alarm, notification and permission services.
Implemented in Kotlin now (`apps/mobile/modules/dough-alarm/android`); the iOS spec adds a Swift
implementation of the same interface. The app wraps it in `src/platform/alarm.ts`, and tests mock
that wrapper. Every value it receives is computed by the shared engine (data-model.md §1); the
module evaluates only `clamp` for chained rests (research R7).

```ts
type Instant = number; // ms since epoch, UTC

interface RestAlarm {
  stepId: string;
  startedAt: Instant;
  alarmAt: Instant;
  title: string;          // alarm first line, e.g. "Uncovered rest is over."
  body: string;           // "Next: seal it and rest 1 hour." or "Your dough is ready to bake."
  countdownText: string;  // countdown notification title: the step title, e.g. "Rest uncovered"
  nextIsRest: boolean;    // true → alarm offers Done, which starts chain[0]
  snoozeMaxAt?: Instant;  // set only for ranged rests; 5 more minutes offered while alarmAt + 5 min ≤ this
}

interface ChainedRest {
  stepId: string;
  target?: Instant;       // ranged rest: planned end; absent for fixed rests
  minMs: number;          // fixed rest: minMs === maxMs === its length
  maxMs: number;
  title: string; body: string; countdownText: string;
  nextIsRest: boolean;
  ranged: boolean;        // module sets snoozeMaxAt = startedAt + maxMs when true
}

interface Permissions {
  notifications: 'granted' | 'denied' | 'not-asked';
  exactAlarms: boolean;   // canScheduleExactAlarms(); always true below API 31
  fullScreen: boolean;    // canUseFullScreenIntent(); always true below API 34
}

type JournalEntry =
  | { seq: number; type: 'done'; stepId: string; at: Instant }     // Done on an alarm
  | { seq: number; type: 'snooze'; stepId: string; at: Instant; alarmAt: Instant }
  | { seq: number; type: 'rang'; stepId: string; at: Instant }
  | { seq: number; type: 'missed'; stepId: string; at: Instant };  // ended while it could not ring

interface DoughAlarm {
  // Permissions (FR-026, FR-027)
  getPermissions(): Promise<Permissions>;
  requestNotifications(): Promise<Permissions>;   // POST_NOTIFICATIONS on API 33+, else resolves
  openExactAlarmSettings(): Promise<void>;        // ACTION_REQUEST_SCHEDULE_EXACT_ALARM
  openFullScreenSettings(): Promise<void>;        // ACTION_MANAGE_APP_USE_FULL_SCREEN_INTENT
  openNotificationSettings(): Promise<void>;      // ACTION_APP_NOTIFICATION_SETTINGS

  // Rest alarm (FR-008, FR-014, FR-020 to FR-024)
  scheduleRest(rest: RestAlarm, chain: ChainedRest[]): Promise<void>; // replaces any previous one
  snooze(stepId: string): Promise<Instant>;       // +5 min within snoozeMaxAt; rejects otherwise
  cancelRest(): Promise<void>;                    // alarm, ringing, countdown, chain

  // In-app ring while on screen, whatever the permissions (FR-025)
  ringInApp(): Promise<void>;
  stopRing(): Promise<void>;

  // Too-early reminders (FR-030)
  scheduleReminders(items: { id: string; at: Instant; text: string }[]): Promise<void>;
  cancelReminders(): Promise<void>;

  // New plan / Clear saved data (FR-035)
  cancelAll(): Promise<void>;

  // What happened while the app was closed (research R7)
  readJournal(afterSeq: number): Promise<JournalEntry[]>;
  clearJournal(uptoSeq: number): Promise<void>;
  addJournalListener(cb: (e: JournalEntry) => void): { remove(): void }; // while running
}
```

## Behaviour guarantees

1. `scheduleRest` uses `setAlarmClock` when `exactAlarms` is true, otherwise
   `setAndAllowWhileIdle` and the plain `rest-alert` channel (research R4). It always posts the
   countdown notification when notifications are granted (research R11).
2. At `alarmAt` the module rings (research R5): 2 minutes, silence, 2 more minutes starting 5
   minutes after the first stop, then a quiet notification "<alarm title> (<n> minutes ago). <body>" (contracts/alarm-copy.md). Each
   phase change appends `rang` or `missed` to the journal.
3. **Done** on an alarm with `nextIsRest`: stops ringing, starts `chain[0]` at the tap time with
   `alarmAt = clamp(target ?? now + minMs, now + minMs, now + maxMs)`, shifts the chain, appends
   `done` for the finished rest. Without `nextIsRest`, the alarm has **Open** instead (deep link to
   the next step).
4. **5 more minutes** is shown only while `alarmAt + 5 min ≤ snoozeMaxAt`; it appends `snooze`.
5. After boot, update or `TIME_SET`, the stored alarm and reminders are set again (research R8);
   one already past posts the missed notification immediately and appends `missed`.
6. The module never sends anything over the network and stores nothing outside the app's
   private storage.

## Errors

Methods reject with `E_NO_REST` (snooze with no rest), `E_SNOOZE_LIMIT`, or `E_INVALID` (bad
times: `alarmAt` before `startedAt`, `minMs > maxMs`). Scheduling never throws because a
permission is missing; it falls back as in guarantee 1.
