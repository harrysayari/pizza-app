import { alarmAt, restAlarmRule, restChain } from '@pizza/domain/alarm-timing';
import { alarmText } from '@pizza/domain/alarm-copy';
import { POOLISH } from '@pizza/domain/recipes';
import { buildPlan } from '@pizza/domain/schedule';
import {
  backOneStep,
  backQuestion,
  canUndo,
  confirmBack,
  done,
  markRang,
  moreMinutes,
  restOverEarly,
  snoozeOffered,
  startSteps,
  undo,
} from '../src/store/actions/steps';
import * as actions from '../src/store/actions/steps';
import { fakeClock } from '../src/platform/clock';
import { freshState, planOf, type AppState } from '../src/store/state';
import { createStore } from '../src/store/store';
import * as mock from './__mocks__/alarm';

// Spec 008 T035: Done, Undo, Back one step and Rest is over early (FR-008 to FR-014).
const MIN = 60_000;
const NOW = new Date(2026, 10, 19, 18, 0).getTime(); // Thu 19 Nov 2026, 6:00 pm
const request = { size: 14 as const, pizzas: 4, day: '2026-11-21', time: 'dinner' as const };
const built = buildPlan(POOLISH, request, NOW);
const idx = (id: string) => built.steps.findIndex((s) => s.id === id);

function setup(over: Partial<AppState> = {}) {
  mock.reset();
  const clock = fakeClock(NOW);
  const store = createStore({
    ...freshState(),
    plan: { recipe: 'poolish', request, bakeAt: built.bakeAt, longRestMinutes: built.longRestMinutes },
    screen: 'schedule',
    ...over,
  });
  const deps = { store, alarm: mock.alarm, clock };
  return { deps, store, clock, state: () => store.getState(), plan: () => planOf(store.getState(), clock.now())! };
}

const scheduled = () => mock.calls.filter((c) => c.method === 'scheduleRest');
const called = (m: string) => mock.calls.filter((c) => c.method === m).length;

describe('startSteps', () => {
  it('opens the first step, nothing done', () => {
    const { deps, state } = setup();
    startSteps(deps);
    expect(state().screen).toBe('steps');
    expect(state().progress).toEqual({ current: 0, doneAt: {} });
  });
});

describe('done', () => {
  it('on an active step followed by a rest: marks it, opens the rest running, sets one alarm', async () => {
    const { deps, state, plan } = setup();
    startSteps(deps);
    await done(deps);
    const p = plan();
    const i = idx('poolish-rest-open');
    const at = alarmAt(restAlarmRule(p, i), NOW);
    expect(state().progress).toEqual({
      current: i,
      doneAt: { 'poolish-mix': NOW },
      running: { stepId: 'poolish-rest-open', startedAt: NOW, alarmAt: at, snoozes: 0 },
      undo: { stepId: 'poolish-mix', until: NOW + 60_000 },
    });
    expect(at).toBe(NOW + 15 * MIN);
    expect(scheduled()).toHaveLength(1);
    const [rest, chain] = scheduled()[0]!.args as [Record<string, unknown>, Record<string, unknown>[]];
    expect(rest).toEqual({
      stepId: 'poolish-rest-open',
      startedAt: NOW,
      alarmAt: at,
      ...alarmText(p, i),
      countdownText: 'Next: seal it and rest 1 hour.',
      nextIsRest: true,
    });
    expect(chain.map((c) => c.stepId)).toEqual(restChain(p, i).map((c) => c.stepId));
    expect(chain[0]).toMatchObject({ title: 'Sealed rest is over.', countdownText: 'Next: put it in the fridge.', ranged: false });
  });

  it('gives a ranged rest its snooze limit', async () => {
    const i = idx('poolish-fridge');
    const { deps } = setup({ screen: 'steps', progress: { current: i - 1, doneAt: {} } });
    await done(deps);
    const [rest] = scheduled()[0]!.args as [Record<string, unknown>];
    expect(rest).toMatchObject({ stepId: 'poolish-fridge', snoozeMaxAt: NOW + 1440 * MIN });
  });

  it('on a rest: stops its alarm and opens the next active step with no alarm', async () => {
    const i = idx('poolish-warm');
    const running = { stepId: 'poolish-warm', startedAt: NOW - 60 * MIN, alarmAt: NOW, snoozes: 0, rangAt: NOW };
    const { deps, state } = setup({ screen: 'steps', progress: { current: i, doneAt: {}, running } });
    await done(deps);
    expect(state().progress).toEqual({
      current: i + 1,
      doneAt: { 'poolish-warm': NOW },
      undo: { stepId: 'poolish-warm', until: NOW + 60_000, restore: running },
    });
    expect(called('cancelRest')).toBe(1);
    expect(called('stopRing')).toBe(1);
    expect(scheduled()).toHaveLength(0);
  });

  it('on the last step: all done', async () => {
    const last = built.steps.length - 1;
    const running = { stepId: 'final-proof', startedAt: NOW - 90 * MIN, alarmAt: NOW, snoozes: 0 };
    const { deps, state } = setup({ screen: 'steps', progress: { current: last, doneAt: {}, running } });
    await done(deps);
    expect(state().progress!.current).toBe(built.steps.length);
    expect(state().progress!.running).toBeUndefined();
  });

  it('keeps only one rest running (FR-014)', async () => {
    const { deps, state } = setup();
    startSteps(deps);
    await done(deps); // mix → rest-open running
    deps.clock.advance(15 * MIN);
    await done(deps); // rest-open → sealed running
    expect(state().progress!.running!.stepId).toBe('poolish-rest-sealed');
    expect(called('cancelRest')).toBe(1);
    expect(scheduled()).toHaveLength(2);
  });

  it('Rest is over early does what Done does', () => {
    expect(restOverEarly).toBe(done);
  });

  it('has no pause action (FR-011)', () => {
    expect(Object.keys(actions).filter((k) => /pause/i.test(k))).toEqual([]);
  });
});

describe('undo', () => {
  it('within 60 s: back to the step, not done, rest and alarm cancelled', async () => {
    const { deps, state, clock } = setup();
    startSteps(deps);
    await done(deps);
    clock.advance(59_000);
    expect(canUndo(state(), clock.now())).toBe(true);
    await undo(deps);
    expect(state().progress).toEqual({ current: 0, doneAt: {} });
    expect(called('cancelRest')).toBe(1);
  });

  it('after 60 s there is no undo', async () => {
    const { deps, state, clock } = setup();
    startSteps(deps);
    await done(deps);
    clock.advance(61_000);
    expect(canUndo(state(), clock.now())).toBe(false);
    await undo(deps);
    expect(state().progress!.current).toBe(1);
  });

  it('back to a rest restores its timer and alarm as they were', async () => {
    const i = idx('poolish-warm');
    const running = { stepId: 'poolish-warm', startedAt: NOW - 30 * MIN, alarmAt: NOW + 30 * MIN, snoozes: 0 };
    const { deps, state } = setup({ screen: 'steps', progress: { current: i, doneAt: {}, running } });
    await done(deps);
    await undo(deps);
    expect(state().progress).toEqual({ current: i, doneAt: {}, running });
    expect(scheduled()).toHaveLength(1);
    expect((scheduled()[0]!.args[0] as { alarmAt: number }).alarmAt).toBe(NOW + 30 * MIN);
  });
});

describe('back one step', () => {
  it('while Undo shows, it is Undo', async () => {
    const { deps, state } = setup();
    startSteps(deps);
    await done(deps);
    expect(await backOneStep(deps)).toBe('went-back');
    expect(state().progress!.current).toBe(0);
  });

  it('otherwise asks first, naming the step', async () => {
    const { deps, state, clock, plan } = setup();
    startSteps(deps);
    await done(deps);
    clock.advance(2 * MIN);
    expect(await backOneStep(deps)).toBe('ask');
    expect(backQuestion(plan(), state())).toBe('Go back to Mix the poolish? The rest timer will stop.');
    expect(state().progress!.current).toBe(1);
    await confirmBack(deps);
    expect(state().progress).toEqual({ current: 0, doneAt: {} });
    expect(called('cancelRest')).toBe(1);
  });

  it('back to a rest starts it again from now', async () => {
    const i = idx('final-flours');
    const { deps, state } = setup({ screen: 'steps', progress: { current: i, doneAt: { 'poolish-warm': NOW - 5 * MIN } } });
    await confirmBack(deps);
    expect(state().progress!.current).toBe(i - 1);
    expect(state().progress!.doneAt).toEqual({});
    expect(state().progress!.running).toMatchObject({ stepId: 'poolish-warm', startedAt: NOW, alarmAt: NOW + 60 * MIN });
    expect(scheduled()).toHaveLength(1);
  });

  it('is not offered on the first step', async () => {
    const { deps, state } = setup();
    startSteps(deps);
    expect(await backOneStep(deps)).toBe('none');
    expect(state().progress!.current).toBe(0);
  });
});

describe('ringing on screen and 5 more minutes', () => {
  it('marks the rest as rung once and rings in the app', async () => {
    const i = idx('final-proof');
    const running = { stepId: 'final-proof', startedAt: NOW - 90 * MIN, alarmAt: NOW, snoozes: 0 };
    const { deps, state } = setup({ screen: 'steps', progress: { current: i, doneAt: {}, running } });
    await markRang(deps);
    await markRang(deps);
    expect(state().progress!.running!.rangAt).toBe(NOW);
    expect(called('ringInApp')).toBe(1);
  });

  it('offers 5 more minutes only on a ranged rest that rang, within its longest length', async () => {
    const i = idx('final-proof');
    const running = { stepId: 'final-proof', startedAt: NOW - 110 * MIN, alarmAt: NOW, snoozes: 0, rangAt: NOW };
    const { deps, state, plan } = setup({ screen: 'steps', progress: { current: i, doneAt: {}, running } });
    expect(snoozeOffered(plan(), state())).toBe(true);
    await moreMinutes(deps);
    expect(state().progress!.running).toEqual({ ...running, alarmAt: NOW + 5 * MIN, snoozes: 1, rangAt: undefined });
    expect(called('stopRing')).toBe(1);
    expect((scheduled()[0]!.args[0] as { alarmAt: number }).alarmAt).toBe(NOW + 5 * MIN);
    // 115 of 120 minutes used and not rung again: no more.
    expect(snoozeOffered(plan(), state())).toBe(false);
  });

  it('never offers it on a fixed rest or before the rest rang', () => {
    const open = { stepId: 'poolish-rest-open', startedAt: NOW - 15 * MIN, alarmAt: NOW, snoozes: 0, rangAt: NOW };
    const a = setup({ screen: 'steps', progress: { current: idx('poolish-rest-open'), doneAt: {}, running: open } });
    expect(snoozeOffered(a.plan(), a.state())).toBe(false);
    const proof = { stepId: 'final-proof', startedAt: NOW - 60 * MIN, alarmAt: NOW + 30 * MIN, snoozes: 0 };
    const b = setup({ screen: 'steps', progress: { current: idx('final-proof'), doneAt: {}, running: proof } });
    expect(snoozeOffered(b.plan(), b.state())).toBe(false);
  });
});
