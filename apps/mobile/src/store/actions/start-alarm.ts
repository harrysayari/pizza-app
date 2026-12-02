// Spec 011 Story 3 (FR-007 to FR-011; contracts/start-alarm-module.md): too early to start. The
// engine gives the suggested start time and the alarm's times and words; this file sets and cancels
// the start alarm with the phone and keeps `state.startAlarm` with the plan's id, so a different
// plan drops it. It replaces spec 008's Remind me (two notifications) for the app.
import { isTooEarly } from '@pizza/domain/earliest';
import { planId } from '@pizza/domain/ics';
import { buildPlan, formatClock, type Plan } from '@pizza/domain/schedule';
import { startAlarmPlan, startAlarmText, suggestedStart } from '@pizza/domain/start-alarm';
import type { Instant } from '@pizza/domain/time';
import type { Permissions, StartAlarm } from '../../../modules/dough-alarm';
import { planOf, type AppState, type StartAlarmState } from '../state';
import { explainFirst } from './permissions';
import { startSteps, type StepDeps } from './steps';

const DAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'] as const;

/** "Friday at 1:37 pm" (the Start anyway question, spec 008 FR-031). */
export function comeBackText(instant: Instant): string {
  return `${DAY_NAMES[new Date(instant).getDay()]} at ${formatClock(instant)}`;
}

/** A too-early plan's suggested start time (FR-006), else null. */
export function tooEarlyStart(plan: Plan | null, now: Instant): Instant | null {
  if (plan === null || !isTooEarly(plan.recipe, now, plan.bakeAt)) return null;
  return suggestedStart(plan.recipe, plan.bakeAt, now);
}

/** The start alarm saved for this plan (set or blocked), still ahead; null otherwise. */
export function startAlarmFor(state: AppState, plan: Plan, now: Instant): StartAlarmState | null {
  const a = state.startAlarm;
  return a !== undefined && a.planId === planId(plan) && a.at > now ? a : null;
}

/** What the module is given: the engine's times and words for a start at `at`. */
export function startAlarmOf(plan: Plan, at: Instant, now: Instant): StartAlarm {
  const times = startAlarmPlan(at, now);
  const text = startAlarmText(plan.recipe);
  const alarm: StartAlarm = { at, title: text.title, body: text.body };
  if (times.headsUpAt !== undefined) {
    alarm.headsUpAt = times.headsUpAt;
    alarm.headsUpText = text.headsUpText;
  }
  return alarm;
}

/** How Set an alarm gets alert permission. */
export type AskForAlerts = (deps: StepDeps) => Promise<Permissions>;

/** Ask the phone for alerts when it has never been asked. */
export const askForAlerts: AskForAlerts = async ({ alarm }) => {
  const p = await alarm.getPermissions();
  return p.notifications === 'not-asked' ? alarm.requestNotifications() : p;
};

/**
 * FR-011 (spec 008 FR-026): the first Set an alarm shows the permissions explanation and comes back
 * to the schedule. Allow has already asked the phone and Not now asks nothing, so afterwards the
 * permissions are only read; once it has been seen, Set an alarm asks as askForAlerts does.
 */
export const askThroughExplanation: AskForAlerts = (deps) =>
  new Promise<Permissions>((resolve, reject) => {
    const firstTime = !deps.store.getState().permissionsExplained;
    explainFirst(deps, async () => {
      deps.store.dispatch((s) => (s.screen === 'permissions' ? { ...s, screen: 'schedule' } : s));
      resolve(await (firstTime ? deps.alarm.getPermissions() : askForAlerts(deps)));
    }).catch(reject);
  });

export type SetResult = 'set' | 'no-alerts' | 'not-too-early';

/**
 * Set an alarm (FR-008, FR-011): for the saved too-early plan, with alerts allowed, the start alarm
 * at the suggested time (and the heads-up 30 minutes before), saved with the plan's id. Without
 * alerts nothing rings: the request is saved as blocked, so the schedule says so.
 */
export async function setStartAlarm(deps: StepDeps, ask: AskForAlerts = askThroughExplanation): Promise<SetResult> {
  const now = deps.clock.now();
  const plan = planOf(deps.store.getState(), now);
  const at = tooEarlyStart(plan, now);
  if (plan === null || at === null) return 'not-too-early';
  const id = planId(plan);
  const perms = await ask(deps);
  if (perms.notifications !== 'granted') {
    // An alarm set for another plan must not ring for this one.
    const before = deps.store.getState().startAlarm;
    if (before !== undefined && before.blocked === undefined) await deps.alarm.cancelStartAlarm();
    deps.store.dispatch((s) => ({ ...s, startAlarm: { planId: id, at, blocked: true } }));
    return 'no-alerts';
  }
  await deps.alarm.scheduleStartAlarm(startAlarmOf(plan, at, deps.clock.now()));
  deps.store.dispatch((s) => ({ ...s, startAlarm: { planId: id, at } }));
  return 'set';
}

function withoutStartAlarm(s: AppState): AppState {
  const { startAlarm: _gone, ...rest } = s;
  return rest;
}

/** Cancel alarm (FR-010), and every other way the start alarm ends. */
export async function cancelStartAlarm(deps: Pick<StepDeps, 'store' | 'alarm'>): Promise<void> {
  const had = deps.store.getState().startAlarm;
  if (had === undefined) return;
  if (had.blocked === undefined) await deps.alarm.cancelStartAlarm();
  deps.store.dispatch(withoutStartAlarm);
}

/** FR-033 on open: a start alarm still ahead is set again (the phone drops alarms on a force-stop). */
export async function resetStartAlarm(deps: StepDeps): Promise<void> {
  const s = deps.store.getState();
  const now = deps.clock.now();
  const plan = planOf(s, now);
  const a = s.startAlarm;
  if (plan === null || a === undefined || a.blocked !== undefined || a.planId !== planId(plan) || a.at <= now) return;
  await deps.alarm.scheduleStartAlarm(startAlarmOf(plan, a.at, now));
}

/**
 * `doughplanner://start` (the start alarm's Open; contracts/start-alarm-module.md), after the journal
 * is drained. With a plan and no step started: the plan the engine builds for this start (FR-007,
 * unless that would be too soon), the start alarm forgotten, and step 1 with no too-early question.
 */
export async function openStartRoute(deps: StepDeps): Promise<void> {
  const s = deps.store.getState();
  const now = deps.clock.now();
  const saved = planOf(s, now);
  if (saved === null) {
    deps.store.dispatch((x) => ({ ...x, screen: 'wizard', wizard: { ...x.wizard, slide: 1 } }));
    return;
  }
  if (s.progress !== undefined) {
    deps.store.dispatch((x) => ({ ...x, screen: 'steps' }));
    return;
  }
  let fresh: Plan | null = null;
  try {
    const p = buildPlan(saved.recipe, saved.request, now);
    if (p.status === 'ok') fresh = p;
  } catch {
    fresh = null; // the day is out of buildPlan's range: keep the saved plan
  }
  if (s.startAlarm !== undefined && s.startAlarm.blocked === undefined) await deps.alarm.cancelStartAlarm();
  deps.store.dispatch((x) => {
    const next = withoutStartAlarm(x);
    if (fresh === null) return next;
    return { ...next, plan: { recipe: fresh.recipe.id, request: fresh.request, bakeAt: fresh.bakeAt, longRestMinutes: fresh.longRestMinutes } };
  });
  startSteps(deps);
}
