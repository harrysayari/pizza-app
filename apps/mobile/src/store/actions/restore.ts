// Spec 008 T078 (Story 7, FR-033, FR-034, research R8): what the app does when it opens. A force-stop
// makes the phone drop the app's alarms, and nothing tells the app, so on every start it first replays
// the alarm's journal (Done, 5 more minutes, rang, missed) and then:
// - a running rest whose alarm is still ahead has it set again, with the chain the engine gives
//   (setting it again replaces the one the module holds, so this is safe when nothing was dropped);
// - a running rest whose alarm time passed with no `rang` entry never rang. Once its ring would have
//   ended (the engine's ringTimes: 9 minutes) it is shown as missed: rung at its alarm time, with how
//   long ago it ended and what is next (the steps screen, missedTitle). Before that, the steps screen
//   rings it in the app as if it had ended on screen (FR-025).
// A start alarm still ahead is set again on open too (spec 011, actions/start-alarm.ts); the boot
// receiver sets it after a restart or update.
//
// Change choices while a rest runs (spec 003 FR-022 keeps a running rest): the running rest keeps its
// alarm time, which the cook was told, and the alarm's chain is set again from the new plan, so a Done
// on the alarm starts the next rest towards the new bake time.
import { ringTimes } from '@pizza/domain/alarm-timing';
import { planOf } from '../state';
import { drainJournal } from './journal';
import { makePlan } from './plan';
import { resetStartAlarm, setStartAlarm, type AskForAlerts, type SetResult } from './start-alarm';
import { restAlarmFor, type StepDeps } from './steps';
import { resetWorkTimer } from './work-timer';

/** On app start: the journal first, then the running rest's alarm (FR-033, FR-034). */
export async function restoreOnOpen(deps: StepDeps): Promise<void> {
  await drainJournal(deps);
  await resetRunningRest(deps);
  await resetWorkTimer(deps); // spec 010 Story 3
  await resetStartAlarm(deps);
}

/** The running rest's alarm set again while it is ahead; shown as missed once its ring would have ended. */
export async function resetRunningRest(deps: StepDeps): Promise<void> {
  const state = deps.store.getState();
  const now = deps.clock.now();
  const plan = planOf(state, now);
  const progress = state.progress;
  const running = progress?.running;
  if (plan === null || progress === undefined || running === undefined || running.rangAt !== undefined) return;
  if (running.alarmAt > now) {
    const { rest, chain } = restAlarmFor(plan, progress.current, running);
    await deps.alarm.scheduleRest(rest, chain);
    return;
  }
  if (now < ringTimes(running.alarmAt).missedAt) return;
  deps.store.dispatch((s) => {
    const r = s.progress?.running;
    if (r === undefined || r.stepId !== running.stepId || r.rangAt !== undefined) return s;
    return { ...s, progress: { ...s.progress!, running: { ...r, rangAt: r.alarmAt } } };
  });
}

/** Make my plan (or the too-soon banner's earliest choice), then the running rest's chain from the new plan. */
export async function remakePlan(deps: StepDeps, make: (deps: StepDeps) => void = makePlan): Promise<void> {
  const before = deps.store.getState().plan;
  make(deps);
  if (deps.store.getState().plan !== before) await resetRunningRest(deps);
}

/**
 * Spec 011 Set an alarm (FR-008): Make my plan, then the start alarm for it. The plan is made even
 * when alerts are off (FR-011); the result says whether the alarm was set.
 */
export async function remakePlanWithAlarm(deps: StepDeps, ask?: AskForAlerts): Promise<SetResult | null> {
  const before = deps.store.getState().plan;
  makePlan(deps);
  if (deps.store.getState().plan === before) return null;
  await resetRunningRest(deps);
  return setStartAlarm(deps, ask);
}
