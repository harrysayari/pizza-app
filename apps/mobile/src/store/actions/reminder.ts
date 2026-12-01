// Spec 008 T073 (FR-029 to FR-031; specs 005, 006 and 009): too early to start. The rule and the
// come-back time come from the engine, as on the web (src/ui/slots/too-early.ts); instead of a
// calendar file, Remind me sets two reminders with the phone (contracts/alarm-copy.md, word for word)
// and saves them as `state.reminder` with the plan's id, so a different plan drops them.
import { startReminderTimes } from '@pizza/domain/alarm-timing';
import { isTooEarly } from '@pizza/domain/earliest';
import { planId } from '@pizza/domain/ics';
import { formatClock, type Plan } from '@pizza/domain/schedule';
import type { Instant } from '@pizza/domain/time';
import type { DoughAlarm, Permissions, ReminderItem } from '../../../modules/dough-alarm';
import { planOf, type AppState } from '../state';
import type { StepDeps } from './steps';
import { explainFirst } from './permissions';

const DAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'] as const;

export const REMINDER_SOON_TEXT = 'Pizza dough: start in 30 minutes.';
export const REMINDER_NOW_TEXT = 'Time to start your pizza dough.';

/** "Friday at 1:37 pm" */
export function comeBackText(instant: Instant): string {
  return `${DAY_NAMES[new Date(instant).getDay()]} at ${formatClock(instant)}`;
}

/** The plan is too early to start: its first step's start (the come-back time), else null. */
export function tooEarlyStart(plan: Plan | null, now: Instant): Instant | null {
  const first = plan?.steps[0];
  return plan && first && isTooEarly(plan.recipe, now, plan.bakeAt) ? first.startAt : null;
}

/** The saved plan's come-back time, or null when it is not too early. */
export function savedComeBackAt(state: AppState, now: Instant): Instant | null {
  return tooEarlyStart(planOf(state, now), now);
}

/** Remind me was tapped for this plan and its reminders are set. */
export function reminderSet(state: AppState, plan: Plan): boolean {
  return state.reminder?.planId === planId(plan);
}

/** The two reminders for a come-back time: 30 minutes before, and at it. */
export function reminderItems(comeBack: Instant): ReminderItem[] {
  const [soon, at] = startReminderTimes(comeBack);
  return [
    { id: 'start-soon', at: soon, text: REMINDER_SOON_TEXT },
    { id: 'start-now', at, text: REMINDER_NOW_TEXT },
  ];
}

/** How Remind me gets alert permission. */
export type AskForAlerts = (deps: StepDeps) => Promise<Permissions>;

/** Ask the phone for alerts when it has never been asked. */
export const askForAlerts: AskForAlerts = async ({ alarm }) => {
  const p = await alarm.getPermissions();
  return p.notifications === 'not-asked' ? alarm.requestNotifications() : p;
};

/**
 * FR-026: the first Remind me shows the permissions explanation (Story 5) and comes back to the
 * schedule. Allow has already asked the phone and Not now asks nothing, so after the explanation
 * the permissions are only read; once it has been seen, Remind me asks as askForAlerts does.
 */
export const askThroughExplanation: AskForAlerts = (deps) =>
  new Promise<Permissions>((resolve, reject) => {
    const firstTime = !deps.store.getState().permissionsExplained;
    explainFirst(deps, async () => {
      deps.store.dispatch((s) => (s.screen === 'permissions' ? { ...s, screen: 'schedule' } : s));
      resolve(await (firstTime ? deps.alarm.getPermissions() : askForAlerts(deps)));
    }).catch(reject);
  });

export type RemindResult = 'set' | 'no-alerts' | 'not-too-early';

/** Remind me (FR-030): with alerts allowed, both reminders set and saved with the plan. */
export async function remindMe(deps: StepDeps, ask: AskForAlerts = askThroughExplanation): Promise<RemindResult> {
  const now = deps.clock.now();
  const plan = planOf(deps.store.getState(), now);
  const comeBack = tooEarlyStart(plan, now);
  if (plan === null || comeBack === null) return 'not-too-early';
  const perms = await ask(deps);
  if (perms.notifications !== 'granted') return 'no-alerts';
  await deps.alarm.scheduleReminders(reminderItems(comeBack));
  const id = planId(plan);
  deps.store.dispatch((s) => ({ ...s, reminder: { planId: id, at: startReminderTimes(comeBack) } }));
  return 'set';
}

/** Turn on alerts: the phone's notification settings for the app. */
export function turnOnAlerts({ alarm }: { alarm: DoughAlarm }): Promise<void> {
  return alarm.openNotificationSettings();
}

/** A plan that is not the reminded one (made again with other answers): its reminders go. */
export async function dropStaleReminder(deps: Pick<StepDeps, 'store' | 'alarm' | 'clock'>): Promise<void> {
  const s = deps.store.getState();
  if (s.reminder === undefined) return;
  const plan = planOf(s, deps.clock.now());
  if (plan !== null && planId(plan) === s.reminder.planId) return;
  await deps.alarm.cancelReminders();
  deps.store.dispatch((x) => {
    const { reminder: _gone, ...rest } = x;
    return rest;
  });
}
