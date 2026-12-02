// Spec 008 T031: the only way the app reaches the dough-alarm module. Every method the native side
// does not have yet (or a build without the module) resolves quietly: no permissions, nothing set,
// an empty journal. Tests replace this file with tests/__mocks__/alarm.ts.
import native, { type DoughAlarm, type JournalEntry, type Permissions } from '../../modules/dough-alarm';

const NONE: Permissions = { notifications: 'not-asked', exactAlarms: false, fullScreen: false };

type Method = keyof DoughAlarm;

function call<M extends Method>(method: M, fallback: Awaited<ReturnType<DoughAlarm[M]>>) {
  return (...args: Parameters<DoughAlarm[M]>): Promise<Awaited<ReturnType<DoughAlarm[M]>>> => {
    const fn = native?.[method];
    if (typeof fn !== 'function') return Promise.resolve(fallback);
    return (fn as (...a: unknown[]) => Promise<Awaited<ReturnType<DoughAlarm[M]>>>)(...args);
  };
}

export const alarm: DoughAlarm = {
  getPermissions: call('getPermissions', NONE),
  requestNotifications: call('requestNotifications', NONE),
  openExactAlarmSettings: call('openExactAlarmSettings', undefined),
  openFullScreenSettings: call('openFullScreenSettings', undefined),
  openNotificationSettings: call('openNotificationSettings', undefined),
  scheduleRest: call('scheduleRest', undefined),
  snooze: call('snooze', 0),
  cancelRest: call('cancelRest', undefined),
  ringInApp: call('ringInApp', undefined),
  stopRing: call('stopRing', undefined),
  scheduleReminders: call('scheduleReminders', undefined),
  cancelReminders: call('cancelReminders', undefined),
  scheduleStartAlarm: call('scheduleStartAlarm', undefined),
  cancelStartAlarm: call('cancelStartAlarm', undefined),
  cancelAll: call('cancelAll', undefined),
  scheduleWorkTimer: call('scheduleWorkTimer', undefined), // spec 010
  cancelWorkTimer: call('cancelWorkTimer', undefined),
  readJournal: call('readJournal', []),
  clearJournal: call('clearJournal', undefined),
  // The module sends each new journal entry as its "onJournal" event (T052).
  addJournalListener(cb) {
    const emitter = native as { addListener?: (event: string, l: (e: JournalEntry) => void) => { remove(): void } } | null;
    if (typeof emitter?.addListener !== 'function') return { remove() {} };
    return emitter.addListener('onJournal', cb);
  },
};
