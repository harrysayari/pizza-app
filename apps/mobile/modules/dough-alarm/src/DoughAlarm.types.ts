// Spec 008 contracts/alarm-module.md: the JavaScript interface of the dough-alarm native module.
export type Instant = number; // ms since epoch, UTC

export interface RestAlarm {
  stepId: string;
  startedAt: Instant;
  alarmAt: Instant;
  /** Alarm first line, e.g. "Uncovered rest is over." */
  title: string;
  /** "Next: seal it and rest 1 hour." or "Your dough is ready to bake." */
  body: string;
  /** The countdown notification's title: the step's title, e.g. "Rest uncovered". */
  countdownText: string;
  /** True: the alarm offers Done, which starts chain[0]. */
  nextIsRest: boolean;
  /** Ranged rests only: 5 more minutes is offered while alarmAt + 5 min <= this. */
  snoozeMaxAt?: Instant;
}

export interface ChainedRest {
  stepId: string;
  /** Ranged rest: its planned end; absent for fixed rests. */
  target?: Instant;
  /** Fixed rest: minMs === maxMs === its length. */
  minMs: number;
  maxMs: number;
  title: string;
  body: string;
  countdownText: string;
  nextIsRest: boolean;
  /** The module sets snoozeMaxAt = startedAt + maxMs when true. */
  ranged: boolean;
}

export interface Permissions {
  notifications: 'granted' | 'denied' | 'not-asked';
  /** canScheduleExactAlarms(); always true below API 31. */
  exactAlarms: boolean;
  /** canUseFullScreenIntent(); always true below API 34. */
  fullScreen: boolean;
}

export type JournalEntry =
  | { seq: number; type: 'done'; stepId: string; at: Instant }
  | { seq: number; type: 'snooze'; stepId: string; at: Instant; alarmAt: Instant }
  | { seq: number; type: 'rang'; stepId: string; at: Instant }
  | { seq: number; type: 'missed'; stepId: string; at: Instant };

export interface ReminderItem {
  id: string;
  at: Instant;
  text: string;
}

/** Spec 010 contracts/work-timer-module.md: a hands-on step's optional timer (the engine's workTimerAlarm). */
export interface WorkTimerAlarm {
  stepId: string;
  startedAt: Instant;
  endAt: Instant;
  /** Alarm first line, e.g. "Mixing time is up." */
  title: string;
  /** "Tap Done when the dough has come together." */
  body: string;
  /** The countdown notification's title: the step's title, e.g. "Mix the dough". */
  countdownText: string;
  /** Its text: "Timer for 15 minutes." */
  countdownBody: string;
}

/** Spec 011 contracts/start-alarm-module.md: the alarm at the suggested start time. */
export interface StartAlarm {
  at: Instant;
  /** "Time to start your pizza dough." */
  title: string;
  /** "Open to begin: Mix the poolish." */
  body: string;
  /** 30 minutes before `at`; absent when that is not in the future. */
  headsUpAt?: Instant;
  /** "Pizza dough: start in 30 minutes." */
  headsUpText?: string;
}

export interface DoughAlarm {
  // Permissions (FR-026, FR-027)
  getPermissions(): Promise<Permissions>;
  requestNotifications(): Promise<Permissions>;
  openExactAlarmSettings(): Promise<void>;
  openFullScreenSettings(): Promise<void>;
  openNotificationSettings(): Promise<void>;

  // Rest alarm (FR-008, FR-014, FR-020 to FR-024)
  scheduleRest(rest: RestAlarm, chain: ChainedRest[]): Promise<void>;
  snooze(stepId: string): Promise<Instant>;
  cancelRest(): Promise<void>;

  // In-app ring while on screen (FR-025)
  ringInApp(): Promise<void>;
  stopRing(): Promise<void>;

  // Too-early reminders (FR-030)
  scheduleReminders(items: ReminderItem[]): Promise<void>;
  cancelReminders(): Promise<void>;

  // Spec 011: the start alarm for a too-early plan (replaces the reminders above for the app)
  scheduleStartAlarm(alarm: StartAlarm): Promise<void>;
  cancelStartAlarm(): Promise<void>;

  // New plan / Clear saved data (FR-035)
  cancelAll(): Promise<void>;

  // Spec 010: the hands-on step timer (replaces any previous one; cancel clears alarm, ring and countdown)
  scheduleWorkTimer(timer: WorkTimerAlarm): Promise<void>;
  cancelWorkTimer(): Promise<void>;

  // What happened while the app was closed (research R7)
  readJournal(afterSeq: number): Promise<JournalEntry[]>;
  clearJournal(uptoSeq: number): Promise<void>;
  addJournalListener(cb: (e: JournalEntry) => void): { remove(): void };
}

/** Rejection codes. */
export const ALARM_ERRORS = { noRest: 'E_NO_REST', snoozeLimit: 'E_SNOOZE_LIMIT', invalid: 'E_INVALID' } as const;
