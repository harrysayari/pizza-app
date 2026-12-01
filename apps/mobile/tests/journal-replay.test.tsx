import { act, render, screen, waitFor } from '@testing-library/react-native';
import { Linking } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { alarmAt, restAlarmRule } from '@pizza/domain/alarm-timing';
import { POOLISH } from '@pizza/domain/recipes';
import { buildPlan } from '@pizza/domain/schedule';
import { AppShell } from '../src/app';
import { fakeClock } from '../src/platform/clock';
import { drainJournal, markRangAfterJournal, openLink } from '../src/store/actions/journal';
import { done, markRang, moreMinutes } from '../src/store/actions/steps';
import { createPersistence } from '../src/store/persistence';
import { freshState, type AppState, type Running } from '../src/store/state';
import { createStore } from '../src/store/store';
import * as mock from './__mocks__/alarm';

// Spec 008 T046 (research R7, contracts/deep-links.md): what the alarm did while the app was closed
// (Done, 5 more minutes, rang, missed) is replayed through the same state the in-app actions make,
// then cleared; links from the alarm drain the journal first and open the right screen.
const MIN = 60_000;
const HOUR_MS = 60 * MIN;
const NOW = new Date(2026, 10, 19, 18, 0).getTime(); // Thu 19 Nov 2026, 6:00 pm
const request = { size: 14 as const, pizzas: 4, day: '2026-11-21', time: 'dinner' as const };
const built = buildPlan(POOLISH, request, NOW);
const idx = (id: string) => built.steps.findIndex((s) => s.id === id);

function setup(over: Partial<AppState> = {}) {
  const clock = fakeClock(NOW);
  const store = createStore({
    ...freshState(),
    plan: { recipe: 'poolish', request, bakeAt: built.bakeAt, longRestMinutes: built.longRestMinutes },
    screen: 'steps',
    ...over,
  });
  return { deps: { store, alarm: mock.alarm, clock }, store, clock, state: () => store.getState() };
}

const OPEN = idx('poolish-rest-open');
const openRunning: Running = { stepId: 'poolish-rest-open', startedAt: NOW, alarmAt: NOW + 15 * MIN, snoozes: 0 };
const onOpenRest = () => setup({ progress: { current: OPEN, doneAt: { 'poolish-mix': NOW }, running: openRunning } });
const called = (m: string) => mock.calls.filter((c) => c.method === m);

beforeEach(() => mock.reset());

describe('drainJournal', () => {
  it('replays Done on the alarm exactly as Done in the app, then clears the journal', async () => {
    const tap = NOW + 22 * MIN;
    const inApp = onOpenRest();
    inApp.clock.set(tap);
    await done(inApp.deps);
    mock.reset();

    const replay = onOpenRest();
    mock.emitJournal({ seq: 1, type: 'done', stepId: 'poolish-rest-open', at: tap });
    replay.clock.set(tap + 3 * HOUR_MS);
    await drainJournal(replay.deps);

    expect(replay.state().progress).toEqual(inApp.state().progress);
    expect(replay.state().progress!.running).toEqual({
      stepId: 'poolish-rest-sealed',
      startedAt: tap,
      alarmAt: alarmAt(restAlarmRule(built, idx('poolish-rest-sealed')), tap),
      snoozes: 0,
    });
    expect(replay.state().journalSeq).toBe(1);
    expect(called('readJournal')[0]!.args).toEqual([0]);
    expect(called('clearJournal').map((c) => c.args)).toEqual([[1]]);
    // The native side already set the next alarm; the replay sets nothing.
    expect(called('scheduleRest')).toHaveLength(0);
  });

  it('replays a chain of Dones in order', async () => {
    const { deps, state } = onOpenRest();
    mock.emitJournal({ seq: 4, type: 'done', stepId: 'poolish-rest-open', at: NOW + 15 * MIN });
    mock.emitJournal({ seq: 5, type: 'done', stepId: 'poolish-rest-sealed', at: NOW + 75 * MIN });
    await drainJournal(deps);
    expect(state().progress!.current).toBe(idx('poolish-fridge'));
    expect(state().progress!.doneAt).toEqual({
      'poolish-mix': NOW,
      'poolish-rest-open': NOW + 15 * MIN,
      'poolish-rest-sealed': NOW + 75 * MIN,
    });
    expect(state().progress!.running!.startedAt).toBe(NOW + 75 * MIN);
    expect(state().journalSeq).toBe(5);
  });

  it('replays 5 more minutes exactly as 5 more minutes in the app', async () => {
    const i = idx('final-proof');
    const running: Running = { stepId: 'final-proof', startedAt: NOW - 60 * MIN, alarmAt: NOW, snoozes: 0, rangAt: NOW };
    const inApp = setup({ progress: { current: i, doneAt: {}, running } });
    await moreMinutes(inApp.deps);

    const replay = setup({ progress: { current: i, doneAt: {}, running } });
    mock.emitJournal({ seq: 1, type: 'snooze', stepId: 'final-proof', at: NOW + MIN, alarmAt: NOW + 5 * MIN });
    await drainJournal(replay.deps);
    expect(replay.state().progress).toEqual(inApp.state().progress);
  });

  it('replays rang and missed as the rest having rung, as on screen', async () => {
    const inApp = onOpenRest();
    inApp.clock.set(NOW + 15 * MIN);
    await markRang(inApp.deps);

    for (const type of ['rang', 'missed'] as const) {
      mock.reset();
      const replay = onOpenRest();
      mock.emitJournal({ seq: 1, type, stepId: 'poolish-rest-open', at: NOW + 15 * MIN });
      await drainJournal(replay.deps);
      expect(replay.state().progress).toEqual(inApp.state().progress);
      expect(called('ringInApp')).toHaveLength(0);
    }
  });

  it('ignores entries already applied and entries for a rest that is not running', async () => {
    const { deps, state } = onOpenRest();
    deps.store.dispatch((s) => ({ ...s, journalSeq: 3 }));
    mock.emitJournal({ seq: 3, type: 'done', stepId: 'poolish-rest-open', at: NOW + 15 * MIN });
    mock.emitJournal({ seq: 4, type: 'rang', stepId: 'final-proof', at: NOW + 15 * MIN });
    mock.emitJournal({ seq: 5, type: 'done', stepId: 'poolish-fridge', at: NOW + 15 * MIN });
    await drainJournal(deps);
    expect(state().progress!.current).toBe(OPEN);
    expect(state().progress!.running).toEqual(openRunning);
    expect(state().journalSeq).toBe(5);
    expect(called('clearJournal').map((c) => c.args)).toEqual([[5]]);
  });

  it('with nothing new, changes nothing', async () => {
    const { deps, state } = onOpenRest();
    const before = state();
    await drainJournal(deps);
    expect(state()).toBe(before);
    expect(called('clearJournal')).toHaveLength(0);
  });
});

describe('ringing on screen after the alarm rang', () => {
  it('does not ring again in the app when the alarm already rang', async () => {
    const { deps, state, clock } = onOpenRest();
    mock.emitJournal({ seq: 1, type: 'rang', stepId: 'poolish-rest-open', at: NOW + 15 * MIN });
    clock.set(NOW + 16 * MIN);
    await markRangAfterJournal(deps);
    expect(state().progress!.running!.rangAt).toBe(NOW + 15 * MIN);
    expect(called('ringInApp')).toHaveLength(0);
  });

  it('rings in the app when nothing rang yet', async () => {
    const { deps, state, clock } = onOpenRest();
    clock.set(NOW + 15 * MIN);
    await markRangAfterJournal(deps);
    expect(state().progress!.running!.rangAt).toBe(NOW + 15 * MIN);
    expect(called('ringInApp')).toHaveLength(1);
  });
});

describe('openLink', () => {
  it('drains the journal first, then opens the current step when the linked one is done', async () => {
    const { deps, state } = onOpenRest();
    deps.store.dispatch((s) => ({ ...s, screen: 'schedule' }));
    mock.emitJournal({ seq: 1, type: 'done', stepId: 'poolish-rest-open', at: NOW + 15 * MIN });
    await openLink(deps, 'doughplanner://step/poolish-rest-open');
    expect(state().screen).toBe('steps');
    expect(state().progress!.current).toBe(idx('poolish-rest-sealed'));
  });

  it('opens the steps screen on the linked step when it is the current one', async () => {
    const { deps, state } = onOpenRest();
    deps.store.dispatch((s) => ({ ...s, screen: 'schedule' }));
    await openLink(deps, 'doughplanner://step/poolish-rest-open');
    expect(state().screen).toBe('steps');
    expect(state().progress!.current).toBe(OPEN);
  });

  it('opens the first wizard question for an unknown step or with no plan', async () => {
    const a = onOpenRest();
    await openLink(a.deps, 'doughplanner://step/no-such-step');
    expect(a.state().screen).toBe('wizard');
    expect(a.state().wizard.slide).toBe(1);

    const b = setup({ plan: undefined, screen: 'wizard', wizard: { slide: 3, size: 14 } });
    await openLink(b.deps, 'doughplanner://step/poolish-rest-open');
    expect(b.state().screen).toBe('wizard');
    expect(b.state().wizard.slide).toBe(1);
  });

  it('opens the schedule for the reminders link', async () => {
    const { deps, state } = setup({ screen: 'wizard' });
    await openLink(deps, 'doughplanner://schedule');
    expect(state().screen).toBe('schedule');
  });

  it('ignores links that are not the app’s own', async () => {
    const { deps, state } = onOpenRest();
    const before = state();
    await openLink(deps, 'https://example.com/step/poolish-rest-open');
    expect(state()).toBe(before);
  });
});

describe('the app', () => {
  const METRICS = { frame: { x: 0, y: 0, width: 390, height: 844 }, insets: { top: 0, left: 0, right: 0, bottom: 0 } };
  const memory = () => {
    const data: Record<string, string> = {};
    return createPersistence({
      getItemSync: (k) => data[k] ?? null,
      setItemSync: (k, v) => void (data[k] = v),
      removeItemSync: (k) => delete data[k],
    });
  };

  async function start(initial: AppState, clockAt = NOW) {
    const persistence = memory();
    const clock = fakeClock(clockAt);
    const store = createStore(initial, persistence);
    await render(
      <SafeAreaProvider initialMetrics={METRICS}>
        <AppShell deps={{ store, persistence, alarm: mock.alarm }} clock={clock} />
      </SafeAreaProvider>,
    );
    return store;
  }

  const base = (): AppState => ({
    ...freshState(),
    plan: { recipe: 'poolish', request, bakeAt: built.bakeAt, longRestMinutes: built.longRestMinutes },
    screen: 'steps',
    progress: { current: OPEN, doneAt: { 'poolish-mix': NOW }, running: openRunning },
  });

  it('replays the journal when it opens', async () => {
    mock.emitJournal({ seq: 1, type: 'done', stepId: 'poolish-rest-open', at: NOW + 15 * MIN });
    const store = await start(base(), NOW + 20 * MIN);
    await waitFor(() => expect(store.getState().journalSeq).toBe(1));
    expect(screen.getByRole('header', { name: 'Seal it and rest' })).toBeTruthy();
  });

  it('replays what the alarm does while it is open', async () => {
    const store = await start(base(), NOW + 16 * MIN);
    await act(async () => {
      mock.emitJournal({ seq: 1, type: 'done', stepId: 'poolish-rest-open', at: NOW + 16 * MIN });
    });
    await waitFor(() => expect(store.getState().progress!.current).toBe(idx('poolish-rest-sealed')));
    expect(screen.getByRole('header', { name: 'Seal it and rest' })).toBeTruthy();
  });

  it('opens the step an alarm link names', async () => {
    (Linking.getInitialURL as jest.Mock).mockResolvedValueOnce('doughplanner://step/poolish-rest-open');
    const store = await start({ ...base(), screen: 'schedule' });
    await waitFor(() => expect(store.getState().screen).toBe('steps'));
    expect(screen.getByRole('header', { name: 'Rest uncovered' })).toBeTruthy();
  });
});
