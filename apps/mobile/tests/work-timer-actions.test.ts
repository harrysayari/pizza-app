import { estimateReadyWithAlarms } from '@pizza/domain/alarm-timing';
import { POOLISH } from '@pizza/domain/recipes';
import { buildPlan } from '@pizza/domain/schedule';
import { workTimerAlarm, workTimerOffer } from '@pizza/domain/work-timer';
import { clearSavedData, startNewPlan } from '../src/actions';
import { fakeClock } from '../src/platform/clock';
import { restoreOnOpen } from '../src/store/actions/restore';
import { backOneStep, confirmBack, done, undo } from '../src/store/actions/steps';
import { markWorkRang, setWorkTimer, stopWorkTimer, workTimerOn } from '../src/store/actions/work-timer';
import { createPersistence } from '../src/store/persistence';
import { freshState, parseState, planOf, type AppState, type Progress } from '../src/store/state';
import { createStore } from '../src/store/store';
import { memoryKv } from './helpers';
import * as mock from './__mocks__/alarm';

// Spec 010 T009 and T019: Set a timer, Stop timer, the ring on screen, and everything that clears
// it (FR-002, FR-004, FR-008 to FR-010), with the engine's words and lengths (FR-003, FR-011).
const MIN = 60_000;
const NOW = new Date(2026, 10, 21, 13, 0).getTime(); // Sat 21 Nov 2026, 1:00 pm
const request = { size: 14 as const, pizzas: 4, day: '2026-11-21', time: 'dinner' as const };
const built = buildPlan(POOLISH, request, new Date(2026, 10, 19, 18, 0).getTime());
const idx = (id: string) => built.steps.findIndex((s) => s.id === id);
const MIX = idx('final-mix');
const doneBefore = (i: number) => Object.fromEntries(built.steps.slice(0, i).map((s) => [s.id, s.endAt]));

function setup(progress: Progress = { current: MIX, doneAt: doneBefore(MIX) }, over: Partial<AppState> = {}) {
  mock.reset();
  const clock = fakeClock(NOW);
  const store = createStore({
    ...freshState(),
    plan: { recipe: 'poolish', request, bakeAt: built.bakeAt, longRestMinutes: built.longRestMinutes },
    screen: 'steps',
    progress,
    ...over,
  });
  const deps = { store, alarm: mock.alarm, clock };
  return { deps, store, clock, state: () => store.getState(), plan: () => planOf(store.getState(), clock.now())! };
}

const calls = (m: string) => mock.calls.filter((c) => c.method === m);

describe('workTimerOn', () => {
  it('is the engine offer for the step on screen, and null on a rest or past the end', () => {
    const { state, plan } = setup();
    expect(workTimerOn(plan(), state())).toEqual(workTimerOffer(plan(), MIX));
    const rest = setup({ current: idx('final-bulk'), doneAt: {} });
    expect(workTimerOn(rest.plan(), rest.state())).toBeNull();
    const end = setup({ current: built.steps.length, doneAt: {} });
    expect(workTimerOn(end.plan(), end.state())).toBeNull();
  });
});

describe('setWorkTimer (Story 1)', () => {
  it('starts the planned length from the tap and sets the alarm with the engine words', async () => {
    const { deps, state, plan } = setup();
    await setWorkTimer(deps);
    expect(state().progress!.workTimer).toEqual({ stepId: 'final-mix', startedAt: NOW, endAt: NOW + 15 * MIN });
    expect(calls('scheduleWorkTimer')).toHaveLength(1);
    expect(calls('scheduleWorkTimer')[0]!.args).toEqual([workTimerAlarm(workTimerOffer(plan(), MIX)!, NOW)]);
    expect(calls('scheduleWorkTimer')[0]!.args[0]).toMatchObject({ title: 'Mixing time is up.', endAt: NOW + 15 * MIN });
  });

  it('does nothing on a rest (FR-001) and leaves the rest alarm alone', async () => {
    const running = { stepId: 'final-bulk', startedAt: NOW, alarmAt: NOW + 60 * MIN, snoozes: 0 };
    const { deps, state } = setup({ current: idx('final-bulk'), doneAt: {}, running });
    await setWorkTimer(deps);
    expect(state().progress!.workTimer).toBeUndefined();
    expect(mock.calls).toEqual([]);
  });

  it('sets it again from now when it already ran', async () => {
    const { deps, state, clock } = setup();
    await setWorkTimer(deps);
    clock.advance(20 * MIN);
    await setWorkTimer(deps);
    expect(state().progress!.workTimer).toEqual({ stepId: 'final-mix', startedAt: NOW + 20 * MIN, endAt: NOW + 35 * MIN });
    expect(calls('scheduleWorkTimer')).toHaveLength(2);
  });

  it('never moves the schedule or the ready estimate (FR-009)', async () => {
    const { deps, state, plan } = setup();
    const before = { plan: plan(), estimate: estimateReadyWithAlarms(plan(), state().progress!, NOW) };
    await setWorkTimer(deps);
    expect(plan()).toEqual(before.plan);
    expect(estimateReadyWithAlarms(plan(), state().progress!, NOW)).toEqual(before.estimate);
  });
});

describe('stopWorkTimer', () => {
  it('cancels the alarm and clears the timer', async () => {
    const { deps, state } = setup();
    await setWorkTimer(deps);
    await stopWorkTimer(deps);
    expect(state().progress!.workTimer).toBeUndefined();
    expect(calls('cancelWorkTimer')).toHaveLength(1);
    expect(calls('stopRing')).toHaveLength(0);
  });

  it('also stops the ring when it rang in the app', async () => {
    const { deps, state, clock } = setup();
    await setWorkTimer(deps);
    clock.advance(15 * MIN);
    await markWorkRang(deps);
    await stopWorkTimer(deps);
    expect(calls('stopRing')).toHaveLength(1);
    expect(state().progress!.workTimer).toBeUndefined();
  });

  it('does nothing without a timer', async () => {
    const { deps } = setup();
    await stopWorkTimer(deps);
    expect(mock.calls).toEqual([]);
  });
});

describe('markWorkRang', () => {
  it('rings in the app once, at the end and not before', async () => {
    const { deps, state, clock } = setup();
    await setWorkTimer(deps);
    clock.advance(15 * MIN - 1000);
    await markWorkRang(deps);
    expect(calls('ringInApp')).toHaveLength(0);
    clock.advance(1000);
    await markWorkRang(deps);
    await markWorkRang(deps);
    expect(calls('ringInApp')).toHaveLength(1);
    expect(state().progress!.workTimer!.rangAt).toBe(NOW + 15 * MIN);
    expect(state().progress!.current).toBe(MIX); // never marks the step done (FR-007)
    expect(state().progress!.doneAt['final-mix']).toBeUndefined();
  });

  it('a timer that ended more than a few seconds ago was rung by the phone: marked quiet, no ring in the app', async () => {
    const { deps, state, clock } = setup();
    await setWorkTimer(deps);
    clock.advance(15 * MIN + 30_000);
    await markWorkRang(deps);
    expect(calls('ringInApp')).toHaveLength(0);
    expect(calls('cancelWorkTimer')).toHaveLength(1);
    expect(state().progress!.workTimer).toEqual(expect.objectContaining({ rangAt: NOW + 15 * MIN, quiet: true }));
  });
});

describe('Done with a timer running (FR-008)', () => {
  it('cancels the timer, then does what Done does: the next step, no timer', async () => {
    const { deps, state } = setup();
    await setWorkTimer(deps);
    await done(deps);
    expect(calls('cancelWorkTimer')).toHaveLength(1);
    const p = state().progress!;
    expect(p.current).toBe(MIX + 1);
    expect(p.doneAt['final-mix']).toBe(NOW);
    expect(p.workTimer).toBeUndefined();
  });

  it('then a following rest still starts by itself (FR-013)', async () => {
    const work = idx('final-work');
    const { deps, state } = setup({ current: work, doneAt: doneBefore(work) });
    await setWorkTimer(deps);
    await done(deps);
    const order = mock.calls.map((c) => c.method);
    expect(order.indexOf('cancelWorkTimer')).toBeLessThan(order.indexOf('scheduleRest'));
    expect(state().progress!.running?.stepId).toBe('final-oil-rest');
  });

  it('stops the ring first when it rang in the app', async () => {
    const { deps, clock } = setup();
    await setWorkTimer(deps);
    clock.advance(15 * MIN); // on screen as it ends: it rings in the app
    await markWorkRang(deps);
    await done(deps);
    expect(calls('stopRing')).toHaveLength(1);
    expect(calls('cancelWorkTimer')).toHaveLength(1);
  });

  it('Done without a timer does not touch the work timer', async () => {
    const { deps } = setup();
    await done(deps);
    expect(calls('cancelWorkTimer')).toHaveLength(0);
  });
});

describe('Undo and Back one step (edge cases)', () => {
  it('Undo brings the step back with no timer running', async () => {
    const { deps, state } = setup();
    await setWorkTimer(deps);
    await done(deps);
    await undo(deps);
    expect(state().progress!.current).toBe(MIX);
    expect(state().progress!.workTimer).toBeUndefined();
  });

  it('Back one step from a step with a timer cancels it', async () => {
    const work = idx('final-work');
    const { deps, state, clock } = setup({ current: work, doneAt: doneBefore(work) });
    await setWorkTimer(deps);
    clock.advance(2 * MIN);
    expect(await backOneStep(deps)).toBe('ask');
    await confirmBack(deps);
    expect(calls('cancelWorkTimer')).toHaveLength(1);
    expect(state().progress!.current).toBe(MIX);
    expect(state().progress!.workTimer).toBeUndefined();
  });
});

describe('New plan and Clear saved data', () => {
  it('cancel everything in the module, the timer included', async () => {
    for (const action of [startNewPlan, clearSavedData]) {
      const { deps, state } = setup();
      await setWorkTimer(deps);
      await action({ store: deps.store, alarm: deps.alarm, persistence: createPersistence(memoryKv()) });
      expect(calls('cancelAll')).toHaveLength(1);
      expect(state().progress).toBeUndefined();
    }
  });
});

describe('saved and restored (Story 3, T019)', () => {
  const plan = { recipe: 'poolish', request, bakeAt: built.bakeAt, longRestMinutes: built.longRestMinutes };
  const saved = (progress: unknown) => JSON.stringify({ ...freshState(), plan, screen: 'steps', progress });
  const timer = { stepId: 'final-mix', startedAt: NOW, endAt: NOW + 15 * MIN };

  it('parseState keeps a valid timer, with rangAt', () => {
    const p = parseState(saved({ current: MIX, doneAt: {}, workTimer: { ...timer, rangAt: NOW + 15 * MIN } }), NOW);
    expect(p.progress!.workTimer).toEqual({ ...timer, rangAt: NOW + 15 * MIN });
  });

  it.each([
    ['on another step', { ...timer, stepId: 'final-work' }],
    ['with an end before its start', { ...timer, endAt: NOW - 1 }],
    ['with a missing time', { stepId: 'final-mix', startedAt: NOW }],
    ['that is not an object', 'soon'],
  ])('parseState drops a timer %s', (_name, workTimer) => {
    const p = parseState(saved({ current: MIX, doneAt: {}, workTimer }), NOW);
    expect(p.progress!.current).toBe(MIX);
    expect(p.progress!.workTimer).toBeUndefined();
  });

  it('parseState drops a timer on a rest', () => {
    const bulk = idx('final-bulk');
    const p = parseState(saved({ current: bulk, doneAt: {}, workTimer: { ...timer, stepId: 'final-bulk' } }), NOW);
    expect(p.progress!.workTimer).toBeUndefined();
  });

  it('on open, a timer still ahead is set again with the same end', async () => {
    const { deps, state, clock } = setup({ current: MIX, doneAt: {}, workTimer: timer });
    clock.advance(5 * MIN);
    await restoreOnOpen(deps);
    expect(calls('scheduleWorkTimer')).toHaveLength(1);
    expect(calls('scheduleWorkTimer')[0]!.args[0]).toMatchObject({ stepId: 'final-mix', startedAt: NOW, endAt: NOW + 15 * MIN });
    expect(state().progress!.workTimer).toEqual(timer);
  });

  it('on open, one past its ring cycle counts as rung at its end and is not set again', async () => {
    const { deps, state, clock } = setup({ current: MIX, doneAt: {}, workTimer: timer });
    clock.advance(40 * MIN);
    await restoreOnOpen(deps);
    expect(calls('scheduleWorkTimer')).toHaveLength(0);
    expect(state().progress!.workTimer!.rangAt).toBe(NOW + 15 * MIN);
  });

  it('on open, one that just ended is left to ring on screen', async () => {
    const { deps, state, clock } = setup({ current: MIX, doneAt: {}, workTimer: timer });
    clock.advance(16 * MIN);
    await restoreOnOpen(deps);
    expect(calls('scheduleWorkTimer')).toHaveLength(0);
    expect(state().progress!.workTimer!.rangAt).toBeUndefined();
  });
});
