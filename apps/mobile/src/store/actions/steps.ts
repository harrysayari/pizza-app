// Spec 008 T039: the step actions (FR-008 to FR-014). Times and words come only from the engine;
// the phone is reached only through platform/alarm. A rest runs only because the step before it
// was marked Done (or the cook came back to it), so there is no start and no pause action.
import { alarmText } from '@pizza/domain/alarm-copy';
import { ALARM_SNOOZE_MS, alarmAt, restAlarmRule, restChain, snoozeAllowed } from '@pizza/domain/alarm-timing';
import type { Plan } from '@pizza/domain/schedule';
import type { Instant } from '@pizza/domain/time';
import type { ChainedRest, DoughAlarm, RestAlarm } from '../../../modules/dough-alarm';
import type { Clock } from '../../platform/clock';
import { planOf, type AppState, type Progress, type Running } from '../state';
import type { Store } from '../store';
import { cancelWorkTimerOf } from './work-timer';

export interface StepDeps {
  store: Store;
  alarm: DoughAlarm;
  clock: Clock;
}

export const UNDO_MS = 60_000;

/** What the alarm and the countdown notification say for the rest at `index`. The countdown's
 * line is the step's title (contracts/alarm-copy.md: title the step, text what is next). */
export function restAlarmFor(plan: Plan, index: number, running: Running): { rest: RestAlarm; chain: ChainedRest[] } {
  const rule = restAlarmRule(plan, index);
  const text = alarmText(plan, index);
  const nextIsRest = plan.steps[index + 1]?.kind === 'wait';
  const rest: RestAlarm = {
    stepId: running.stepId,
    startedAt: running.startedAt,
    alarmAt: running.alarmAt,
    ...text,
    countdownText: plan.steps[index]!.title,
    nextIsRest,
  };
  if (rule.ranged) rest.snoozeMaxAt = running.startedAt + rule.maxMs;
  const chain: ChainedRest[] = restChain(plan, index).map(({ title, body, nextIsRest: n, ...r }) => ({
    ...r,
    title,
    body,
    countdownText: plan.steps.find((s) => s.id === r.stepId)!.title,
    nextIsRest: n,
  }));
  return { rest, chain };
}

function current(deps: StepDeps): { state: AppState; plan: Plan; progress: Progress; now: Instant } | null {
  const state = deps.store.getState();
  const now = deps.clock.now();
  const plan = planOf(state, now);
  if (plan === null || state.progress === undefined) return null;
  return { state, plan, progress: state.progress, now };
}

/** Opens step `index`: a rest there runs (restored, or started now) and its alarm is set. */
async function open(deps: StepDeps, plan: Plan, progress: Progress, index: number, restore?: Running): Promise<Progress> {
  const next: Progress = { current: index, doneAt: progress.doneAt };
  if (plan.steps[index]?.kind === 'wait') {
    const now = deps.clock.now();
    const running = restore ?? {
      stepId: plan.steps[index]!.id,
      startedAt: now,
      alarmAt: alarmAt(restAlarmRule(plan, index), now),
      snoozes: 0,
    };
    next.running = running;
    const { rest, chain } = restAlarmFor(plan, index, running);
    await deps.alarm.scheduleRest(rest, chain);
  }
  return next;
}

async function stopRunning(deps: StepDeps, progress: Progress): Promise<void> {
  await cancelWorkTimerOf(deps.alarm, progress.workTimer); // spec 010 FR-008, FR-010
  if (progress.running === undefined) return;
  if (progress.running.rangAt !== undefined) await deps.alarm.stopRing();
  await deps.alarm.cancelRest();
}

/** Start step-by-step: the first step, nothing done. */
export function startSteps({ store }: StepDeps): void {
  store.dispatch((s) => ({ ...s, screen: 'steps', progress: { current: 0, doneAt: {} } }));
}

/** Done (and Rest is over early): mark the step now, open the next one (FR-008). */
export async function done(deps: StepDeps): Promise<void> {
  const c = current(deps);
  if (c === null || c.progress.current >= c.plan.steps.length) return;
  const { plan, progress, now } = c;
  const step = plan.steps[progress.current]!;
  await stopRunning(deps, progress);
  const doneAt = { ...progress.doneAt, [step.id]: now };
  const next = await open(deps, plan, { ...progress, doneAt }, progress.current + 1);
  next.undo = { stepId: step.id, until: now + UNDO_MS };
  if (progress.running !== undefined) next.undo.restore = progress.running;
  deps.store.dispatch((s) => ({ ...s, progress: next }));
}

/** FR-010: Rest is over early does exactly what Done does. */
export const restOverEarly = done;

export function canUndo(state: AppState, now: Instant): boolean {
  const u = state.progress?.undo;
  return u !== undefined && now <= u.until;
}

/** FR-012: back to the step just done, not done, its rest restored if it was one. */
export async function undo(deps: StepDeps): Promise<void> {
  const c = current(deps);
  if (c === null || !canUndo(c.state, c.now)) return;
  const u = c.progress.undo!;
  const index = c.plan.steps.findIndex((s) => s.id === u.stepId);
  await goTo(deps, c.plan, c.progress, index, u.restore);
}

async function goTo(deps: StepDeps, plan: Plan, progress: Progress, index: number, restore?: Running): Promise<void> {
  await stopRunning(deps, progress);
  const doneAt = { ...progress.doneAt };
  delete doneAt[plan.steps[index]!.id];
  const next = await open(deps, plan, { current: index, doneAt }, index, restore);
  deps.store.dispatch((s) => ({ ...s, progress: next }));
}

/**
 * FR-013: Back one step. While Undo shows it is Undo ("went-back"); otherwise the screen must ask
 * first ("ask", then confirmBack); on the first step there is nothing to go back to ("none").
 */
export async function backOneStep(deps: StepDeps): Promise<'went-back' | 'ask' | 'none'> {
  const c = current(deps);
  if (c === null || c.progress.current === 0) return 'none';
  if (canUndo(c.state, c.now)) {
    await undo(deps);
    return 'went-back';
  }
  return 'ask';
}

export function backQuestion(plan: Plan, state: AppState): string {
  const previous = plan.steps[(state.progress?.current ?? 1) - 1];
  return `Go back to ${previous?.title ?? 'the last step'}? The rest timer will stop.`;
}

/** After "Go back": the previous step, not done; a rest there starts again from now. */
export async function confirmBack(deps: StepDeps): Promise<void> {
  const c = current(deps);
  if (c === null || c.progress.current === 0) return;
  await goTo(deps, c.plan, c.progress, c.progress.current - 1);
}

/** FR-025: the rest on screen has reached its alarm time. Rings once in the app. */
export async function markRang(deps: StepDeps): Promise<void> {
  const r = deps.store.getState().progress?.running;
  const now = deps.clock.now();
  // The journal replayed first may have started the next rest, which has not ended (Story 7).
  if (r === undefined || r.rangAt !== undefined || now < r.alarmAt) return;
  deps.store.dispatch((s) => ({ ...s, progress: { ...s.progress!, running: { ...r, rangAt: now } } }));
  await deps.alarm.ringInApp();
}

/** FR-011: 5 more minutes, only on a ranged rest that rang, within its longest length. */
export function snoozeOffered(plan: Plan, state: AppState): boolean {
  const p = state.progress;
  const r = p?.running;
  if (p === undefined || r === undefined || r.rangAt === undefined) return false;
  return snoozeAllowed(restAlarmRule(plan, p.current), r.startedAt, r.alarmAt);
}

export async function moreMinutes(deps: StepDeps): Promise<void> {
  const c = current(deps);
  if (c === null || !snoozeOffered(c.plan, c.state)) return;
  const r = c.progress.running!;
  const running: Running = { stepId: r.stepId, startedAt: r.startedAt, alarmAt: r.alarmAt + ALARM_SNOOZE_MS, snoozes: r.snoozes + 1 };
  await deps.alarm.stopRing();
  const { rest, chain } = restAlarmFor(c.plan, c.progress.current, running);
  await deps.alarm.scheduleRest(rest, chain);
  deps.store.dispatch((s) => ({ ...s, progress: { ...s.progress!, running } }));
}
