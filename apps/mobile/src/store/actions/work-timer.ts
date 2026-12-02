// Spec 010: the optional timer of a hands-on step (FR-001 to FR-010). Which steps offer one, its
// length and its words come only from the engine (work-timer.ts); the phone is reached only through
// platform/alarm. It starts only on the cook's tap, never moves the plan, and never marks a step
// done. Done, Undo and Back one step cancel it through steps.ts (cancelWorkTimerOf); New plan and
// Clear saved data through cancelAll.
import { ringTimes } from '@pizza/domain/alarm-timing';
import type { Plan } from '@pizza/domain/schedule';
import { workTimerAlarm, workTimerOffer, type WorkTimerOffer } from '@pizza/domain/work-timer';
import type { DoughAlarm } from '../../../modules/dough-alarm';
import { planOf, type AppState, type Progress, type WorkTimerRun } from '../state';
import type { StepDeps } from './steps';

/** The timer the step on screen offers, or null (a rest, a short step, the end, no steps). */
export function workTimerOn(plan: Plan, state: AppState): WorkTimerOffer | null {
  const i = state.progress?.current;
  return i === undefined ? null : workTimerOffer(plan, i);
}

/** Stops its ring in the app if it rang, then cancels the alarm (Done, Undo, Back, Stop timer). */
export async function cancelWorkTimerOf(alarm: DoughAlarm, timer: WorkTimerRun | undefined): Promise<void> {
  if (timer === undefined) return;
  if (timer.rangAt !== undefined) await alarm.stopRing();
  await alarm.cancelWorkTimer();
}

function withTimer(s: AppState, current: number, timer: WorkTimerRun | undefined): AppState {
  if (s.progress === undefined || s.progress.current !== current) return s;
  const { workTimer: _old, ...rest } = s.progress;
  const progress: Progress = timer === undefined ? rest : { ...rest, workTimer: timer };
  return { ...s, progress };
}

/** Set a timer: the step's planned length from now, its alarm set with the engine's words (FR-002 to FR-004). */
export async function setWorkTimer(deps: StepDeps): Promise<void> {
  const state = deps.store.getState();
  const now = deps.clock.now();
  const plan = planOf(state, now);
  const progress = state.progress;
  if (plan === null || progress === undefined) return;
  const offer = workTimerOn(plan, state);
  if (offer === null) return;
  if (progress.workTimer?.rangAt !== undefined) await deps.alarm.stopRing();
  const alarm = workTimerAlarm(offer, now);
  await deps.alarm.scheduleWorkTimer(alarm);
  deps.store.dispatch((s) => withTimer(s, progress.current, { stepId: offer.stepId, startedAt: now, endAt: alarm.endAt }));
}

/** Stop timer: the countdown, the alarm and any ring in the app stop; Set a timer is offered again. */
export async function stopWorkTimer(deps: StepDeps): Promise<void> {
  const progress = deps.store.getState().progress;
  if (progress?.workTimer === undefined) return;
  await cancelWorkTimerOf(deps.alarm, progress.workTimer);
  deps.store.dispatch((s) => withTimer(s, progress.current, undefined));
}

/** Longer than this after the end, the app was not on screen when the time was up. */
export const ON_SCREEN_GRACE_MS = 5_000;

/**
 * The timer on screen has reached its end. Seen as it ends, it rings once in the app (as a rest,
 * spec 008 FR-025). Seen later (the app opened from the alarm, or by hand while the phone rang), the
 * phone's alarm has rung it: it is marked quiet, any ringing left is stopped, and Set a timer is
 * offered again, so the cook never hears it twice.
 */
export async function markWorkRang(deps: StepDeps): Promise<void> {
  const progress = deps.store.getState().progress;
  const timer = progress?.workTimer;
  const now = deps.clock.now();
  if (progress === undefined || timer === undefined || timer.rangAt !== undefined || now < timer.endAt) return;
  if (now - timer.endAt > ON_SCREEN_GRACE_MS) {
    deps.store.dispatch((s) => withTimer(s, progress.current, { ...timer, rangAt: timer.endAt, quiet: true }));
    await deps.alarm.cancelWorkTimer();
    return;
  }
  deps.store.dispatch((s) => withTimer(s, progress.current, { ...timer, rangAt: now }));
  await deps.alarm.ringInApp();
}

/**
 * On app start (Story 3): a timer still ahead is set again (a force-stop drops the phone's alarms;
 * setting it again is harmless otherwise); one past its ring cycle counts as rung at its end, so it
 * shows as finished and does not ring now. One that has just ended rings on screen (markWorkRang).
 */
export async function resetWorkTimer(deps: StepDeps): Promise<void> {
  const state = deps.store.getState();
  const now = deps.clock.now();
  const plan = planOf(state, now);
  const progress = state.progress;
  const timer = progress?.workTimer;
  if (plan === null || progress === undefined || timer === undefined || timer.rangAt !== undefined) return;
  if (timer.endAt > now) {
    const offer = workTimerOn(plan, state);
    if (offer !== null) await deps.alarm.scheduleWorkTimer({ ...workTimerAlarm(offer, timer.startedAt), endAt: timer.endAt });
    return;
  }
  if (now < ringTimes(timer.endAt).missedAt) return;
  deps.store.dispatch((s) => withTimer(s, progress.current, { ...timer, rangAt: timer.endAt }));
}
