// Spec 008 T031: a stand-in for src/platform/alarm.ts that records every call. Use with
// jest.mock('../src/platform/alarm', () => require('./__mocks__/alarm')).
import type { DoughAlarm, JournalEntry, Permissions } from '../../modules/dough-alarm/src/DoughAlarm.types';

export interface Call {
  method: keyof DoughAlarm;
  args: unknown[];
}

export const calls: Call[] = [];
export let permissions: Permissions = { notifications: 'granted', exactAlarms: true, fullScreen: true };
export let journal: JournalEntry[] = [];
/** What the phone's prompt answers when requestNotifications runs (null: nothing changes). */
let requestAnswer: Permissions['notifications'] | null = null;
const listeners = new Set<(e: JournalEntry) => void>();

export function reset(): void {
  calls.length = 0;
  permissions = { notifications: 'granted', exactAlarms: true, fullScreen: true };
  journal = [];
  requestAnswer = null;
  listeners.clear();
}

/** The cook's answer to the phone's notification prompt (Story 5). */
export function answerRequest(answer: Permissions['notifications']): void {
  requestAnswer = answer;
}

export function setPermissions(p: Permissions): void {
  permissions = p;
}

/** As if the native side appended an entry while the app was open. */
export function emitJournal(e: JournalEntry): void {
  journal.push(e);
  for (const l of listeners) l(e);
}

function record<M extends keyof DoughAlarm>(method: M, result: () => unknown) {
  return (...args: unknown[]) => {
    calls.push({ method, args });
    return Promise.resolve(result());
  };
}

export const alarm = {
  getPermissions: record('getPermissions', () => permissions),
  requestNotifications: record('requestNotifications', () => {
    if (requestAnswer !== null) permissions = { ...permissions, notifications: requestAnswer };
    return permissions;
  }),
  openExactAlarmSettings: record('openExactAlarmSettings', () => undefined),
  openFullScreenSettings: record('openFullScreenSettings', () => undefined),
  openNotificationSettings: record('openNotificationSettings', () => undefined),
  scheduleRest: record('scheduleRest', () => undefined),
  snooze: record('snooze', () => 0),
  cancelRest: record('cancelRest', () => undefined),
  ringInApp: record('ringInApp', () => undefined),
  stopRing: record('stopRing', () => undefined),
  scheduleReminders: record('scheduleReminders', () => undefined),
  cancelReminders: record('cancelReminders', () => undefined),
  scheduleStartAlarm: record('scheduleStartAlarm', () => undefined),
  cancelStartAlarm: record('cancelStartAlarm', () => undefined),
  cancelAll: record('cancelAll', () => undefined),
  scheduleWorkTimer: record('scheduleWorkTimer', () => undefined), // spec 010
  cancelWorkTimer: record('cancelWorkTimer', () => undefined),
  readJournal: (...args: unknown[]) => {
    calls.push({ method: 'readJournal', args });
    return Promise.resolve(journal.filter((e) => e.seq > (args[0] as number)));
  },
  clearJournal: (...args: unknown[]) => {
    calls.push({ method: 'clearJournal', args });
    journal = journal.filter((e) => e.seq > (args[0] as number));
    return Promise.resolve();
  },
  addJournalListener(cb: (e: JournalEntry) => void) {
    calls.push({ method: 'addJournalListener', args: [] });
    listeners.add(cb);
    return { remove: () => listeners.delete(cb) };
  },
} as unknown as DoughAlarm;
