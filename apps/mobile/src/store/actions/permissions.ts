// Spec 008 T068 (Story 5; FR-026 to FR-028): the explanation screen, shown once, before the first
// Start step-by-step or Set an alarm. Allow asks the phone only for what it lacks, one after another:
// the alert prompt, then (with alerts on) the exact-alarm setting. Not now asks nothing. Either way
// the cook goes on to what they tapped; nothing waits on a permission.
import type { Permissions } from '../../../modules/dough-alarm';
import type { Store } from '../store';
import { startSteps, type StepDeps } from './steps';

type Next = () => void | Promise<void>;

/** What to do after the explanation, per store, while the app runs (not saved). */
const pending = new WeakMap<Store, Next>();

/** Open the steps at the step the cook was on, or the first on a fresh plan. */
export function openStepsNow(deps: StepDeps): void {
  if (deps.store.getState().progress === undefined) startSteps(deps);
  else deps.store.dispatch((s) => ({ ...s, screen: 'steps' }));
}

/**
 * Runs `then` at once when the explanation was seen; otherwise shows it and runs `then` after
 * Allow or Not now. Start step-by-step and Set an alarm (spec 011) both go through here.
 */
export async function explainFirst(deps: StepDeps, then: Next): Promise<void> {
  if (deps.store.getState().permissionsExplained) {
    await then();
    return;
  }
  pending.set(deps.store, then);
  deps.store.dispatch((s) => ({ ...s, screen: 'permissions' }));
}

async function finish(deps: StepDeps): Promise<void> {
  const then = pending.get(deps.store);
  pending.delete(deps.store);
  deps.store.dispatch((s) => ({ ...s, permissionsExplained: true }));
  // Opened again from saved state, nothing is pending: Start step-by-step was the tap.
  if (then !== undefined) await then();
  else openStepsNow(deps);
}

/** Allow: the alert prompt if alerts are not on, then the exact-alarm setting if needed (R4). */
export async function allowPermissions(deps: StepDeps): Promise<void> {
  let p: Permissions = await deps.alarm.getPermissions();
  if (p.notifications !== 'granted') p = await deps.alarm.requestNotifications();
  // Exact alarms ring through notifications, so without alerts there is nothing to gain.
  if (p.notifications === 'granted' && !p.exactAlarms) await deps.alarm.openExactAlarmSettings();
  await finish(deps);
}

/** Not now: asks nothing; the step screen's message is the way back (Story 5 scenario 6). */
export async function notNow(deps: StepDeps): Promise<void> {
  await finish(deps);
}

/** Turn on alerts: the phone's prompt if it was never asked, otherwise the app's notification setting. */
export async function turnOnAlerts(deps: Pick<StepDeps, 'alarm'>, p: Permissions): Promise<Permissions> {
  if (p.notifications === 'not-asked') return deps.alarm.requestNotifications();
  await deps.alarm.openNotificationSettings();
  return p;
}

/** Turn on alarms: the exact-alarm setting ("Alarms & reminders"). */
export async function turnOnAlarms(deps: Pick<StepDeps, 'alarm'>): Promise<void> {
  await deps.alarm.openExactAlarmSettings();
}
