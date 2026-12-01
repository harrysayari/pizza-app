// Spec 008 T031: the only way the app reaches the dough-alarm module. Every method the native side
// does not have yet (or a build without the module) resolves quietly: no permissions, nothing set,
// an empty journal. Tests replace this file with tests/__mocks__/alarm.ts.
import native, { type DoughAlarm, type Permissions } from '../../modules/dough-alarm';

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
  cancelAll: call('cancelAll', undefined),
  readJournal: call('readJournal', []),
  clearJournal: call('clearJournal', undefined),
  addJournalListener(cb) {
    const fn = native?.addJournalListener;
    if (typeof fn !== 'function') return { remove() {} };
    return (fn as DoughAlarm['addJournalListener'])(cb);
  },
};
