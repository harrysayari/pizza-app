import { fireEvent, screen, waitFor } from '@testing-library/react-native';
import { alarmAt, restAlarmRule } from '@pizza/domain/alarm-timing';
import { POOLISH } from '@pizza/domain/recipes';
import { buildPlan } from '@pizza/domain/schedule';
import { remakePlan, restoreOnOpen } from '../src/store/actions/restore';
import { restAlarmFor } from '../src/store/actions/steps';
import { fakeClock } from '../src/platform/clock';
import { freshState, planOf, type AppState, type Running } from '../src/store/state';
import { createStore } from '../src/store/store';
import * as mock from './__mocks__/alarm';
import { renderApp } from './helpers';

// Spec 008 T076 (Story 7): the app reopens where the cook left it (FR-032); on open a running rest's
// alarm is set again, since a force-stop drops it (FR-033); a rest whose alarm time passed with no
// `rang` in the journal is shown as missed, with how long ago and what is next (FR-034); New plan and
// Clear saved data cancel everything, and only Clear forgets the explanation screen (FR-035, SC-008).
const MIN = 60_000;
const HOUR_MS = 60 * MIN;
const NOW = new Date(2026, 10, 19, 18, 0).getTime(); // Thu 19 Nov 2026, 6:00 pm
const request = { size: 14 as const, pizzas: 4, day: '2026-11-21', time: 'dinner' as const };
const built = buildPlan(POOLISH, request, NOW);
const idx = (id: string) => built.steps.findIndex((s) => s.id === id);
const OPEN = idx('poolish-rest-open');
const FRIDGE = idx('poolish-fridge');

const openRunning: Running = { stepId: 'poolish-rest-open', startedAt: NOW, alarmAt: NOW + 15 * MIN, snoozes: 0 };

const saved = (over: Partial<AppState> = {}): AppState => ({
  ...freshState(),
  wizard: { slide: 1 },
  plan: { recipe: 'poolish', request, bakeAt: built.bakeAt, longRestMinutes: built.longRestMinutes },
  screen: 'steps',
  ticked: ['p-water', 'p-honey'],
  progress: { current: OPEN, doneAt: { 'poolish-mix': NOW }, running: openRunning },
  permissionsExplained: true,
  ...over,
});

const called = (m: string) => mock.calls.filter((c) => c.method === m);

beforeEach(() => mock.reset());

describe('reopening the app', () => {
  it('opens on the same step with the plan, ticks, done steps and the running countdown (FR-032)', async () => {
    const state = saved({ wizard: { slide: 2, size: 16 } });
    const { store } = await renderApp(NOW + 5 * MIN, state);
    expect(store.getState().plan).toEqual(state.plan);
    expect(store.getState().ticked).toEqual(['p-water', 'p-honey']);
    expect(store.getState().wizard).toEqual({ slide: 2, size: 16 });
    expect(store.getState().progress).toEqual(state.progress);
    expect(screen.getByRole('header', { name: 'Rest uncovered' })).toBeTruthy();
    expect(screen.getByText('10:00')).toBeTruthy();
  });

  it('sets the running rest’s alarm again, with its chain, when it is still ahead (FR-033)', async () => {
    await renderApp(NOW + 5 * MIN, saved());
    await waitFor(() => expect(called('scheduleRest')).toHaveLength(1));
    const { rest, chain } = restAlarmFor(built, OPEN, openRunning);
    expect(called('scheduleRest')[0]!.args).toEqual([rest, chain]);
    // The journal is read first, so a Done on the alarm is applied before anything is set.
    const order = mock.calls.map((c) => c.method).filter((m) => m === 'readJournal' || m === 'scheduleRest');
    expect(order[0]).toBe('readJournal');
  });

  it('sets the rest the alarm’s Done started, not the one the app saved', async () => {
    const tap = NOW + 16 * MIN;
    mock.emitJournal({ seq: 1, type: 'done', stepId: 'poolish-rest-open', at: tap });
    const { store } = await renderApp(NOW + 20 * MIN, saved());
    await waitFor(() => expect(called('scheduleRest')).toHaveLength(1));
    const running = store.getState().progress!.running!;
    expect(running.stepId).toBe('poolish-rest-sealed');
    expect(called('scheduleRest')[0]!.args[0]).toMatchObject({ stepId: 'poolish-rest-sealed', alarmAt: running.alarmAt });
  });

  it('shows a rest whose alarm passed with no ring (force-stopped) as missed: how long ago and what is next (FR-034)', async () => {
    const { store } = await renderApp(NOW + 27 * MIN, saved());
    await waitFor(() => expect(store.getState().progress!.running!.rangAt).toBe(NOW + 15 * MIN));
    expect(called('scheduleRest')).toHaveLength(0);
    expect(called('ringInApp')).toHaveLength(0);
    expect(await screen.findByText('Uncovered rest is over (12 minutes ago).')).toBeTruthy();
    expect(screen.getByText('Next: seal it and rest 1 hour.')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Done' })).toBeTruthy();
  });

  it('takes the time the alarm rang from the journal, and sets nothing', async () => {
    mock.emitJournal({ seq: 1, type: 'rang', stepId: 'poolish-rest-open', at: NOW + 15 * MIN });
    mock.emitJournal({ seq: 2, type: 'missed', stepId: 'poolish-rest-open', at: NOW + 24 * MIN });
    const { store } = await renderApp(NOW + 40 * MIN, saved());
    await waitFor(() => expect(store.getState().journalSeq).toBe(2));
    expect(store.getState().progress!.running!.rangAt).toBe(NOW + 15 * MIN);
    expect(called('scheduleRest')).toHaveLength(0);
    expect(called('ringInApp')).toHaveLength(0);
    expect(screen.getByText('Uncovered rest is over (25 minutes ago).')).toBeTruthy();
  });

  it('rings in the app a rest that ended moments ago, as if it ended on screen (FR-025)', async () => {
    const { store } = await renderApp(NOW + 16 * MIN, saved());
    await waitFor(() => expect(called('ringInApp')).toHaveLength(1));
    expect(store.getState().progress!.running!.rangAt).toBe(NOW + 16 * MIN);
    expect(called('scheduleRest')).toHaveLength(0);
    expect(screen.getByText('Uncovered rest is over.')).toBeTruthy();
  });

  it('leaves a rest that already rang alone', async () => {
    const rang = { ...openRunning, rangAt: NOW + 15 * MIN };
    await renderApp(NOW + 17 * MIN, saved({ progress: { current: OPEN, doneAt: { 'poolish-mix': NOW }, running: rang } }));
    await waitFor(() => expect(called('readJournal').length).toBeGreaterThan(0));
    expect(called('scheduleRest')).toHaveLength(0);
    expect(called('ringInApp')).toHaveLength(0);
  });

  it('sets nothing without a running rest', async () => {
    await renderApp(NOW, saved({ progress: { current: 0, doneAt: {} } }));
    await waitFor(() => expect(called('readJournal').length).toBeGreaterThan(0));
    expect(called('scheduleRest')).toHaveLength(0);
  });
});

describe('Change choices while a rest runs', () => {
  // Decision (tasks.md T078): the running rest keeps its alarm time, which the cook was told; the
  // rests after it follow the new plan, so the alarm's chain is set again from the new plan.
  it('keeps the running fridge alarm and sets the chain from the new plan', async () => {
    const startedAt = NOW + 2 * HOUR_MS;
    const fridge: Running = {
      stepId: 'poolish-fridge',
      startedAt,
      alarmAt: alarmAt(restAlarmRule(built, FRIDGE), startedAt),
      snoozes: 0,
    };
    const doneAt = Object.fromEntries(built.steps.slice(0, FRIDGE).map((s) => [s.id, NOW]));
    const clock = fakeClock(startedAt + HOUR_MS);
    const store = createStore(saved({ progress: { current: FRIDGE, doneAt, running: fridge } }));
    const deps = { store, alarm: mock.alarm, clock };
    store.dispatch((s) => ({ ...s, screen: 'wizard', wizard: { slide: 3, size: 14, count: 4, day: '2026-11-21', time: 'lunch' } }));

    await remakePlan(deps);

    const s = store.getState();
    expect(s.plan!.request.time).toBe('lunch');
    expect(s.progress!.running).toEqual(fridge);
    const { rest, chain } = restAlarmFor(planOf(s, clock.now())!, FRIDGE, fridge);
    expect(called('scheduleRest').map((c) => c.args)).toEqual([[rest, chain]]);
    expect(rest.alarmAt).toBe(fridge.alarmAt);
  });

  it('sets nothing when no rest runs', async () => {
    const clock = fakeClock(NOW);
    const store = createStore({ ...freshState(), wizard: { slide: 3, size: 14, count: 4, day: '2026-11-21', time: 'dinner' } });
    await remakePlan({ store, alarm: mock.alarm, clock });
    expect(store.getState().plan).toBeDefined();
    expect(called('scheduleRest')).toHaveLength(0);
  });
});

describe('restoreOnOpen', () => {
  it('can run with no plan at all', async () => {
    const store = createStore(freshState());
    await restoreOnOpen({ store, alarm: mock.alarm, clock: fakeClock(NOW) });
    expect(called('scheduleRest')).toHaveLength(0);
  });
});

describe('New plan and Clear saved data (FR-035)', () => {
  const withReminder = () => saved({ reminder: { planId: 'p1', at: [NOW + 30 * HOUR_MS, NOW + 31 * HOUR_MS] } });

  it('New plan cancels every alarm and reminder and keeps the explanation seen', async () => {
    const { store } = await renderApp(NOW + 5 * MIN, withReminder());
    await fireEvent.press(screen.getByRole('button', { name: 'New plan' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Start a new plan' }));
    expect(called('cancelAll')).toHaveLength(1);
    expect(store.getState().reminder).toBeUndefined();
    expect(store.getState().progress).toBeUndefined();
    expect(store.getState().permissionsExplained).toBe(true);
  });

  it('Clear saved data cancels everything and forgets the explanation, so it shows again', async () => {
    const { store, kv } = await renderApp(NOW + 5 * MIN, withReminder());
    await fireEvent.press(screen.getByRole('button', { name: 'Clear saved data' }));
    await fireEvent.press(screen.getAllByRole('button', { name: 'Clear saved data' }).at(-1)!);
    expect(called('cancelAll')).toHaveLength(1);
    expect(kv.data).toEqual({});
    expect(store.getState().reminder).toBeUndefined();
    expect(store.getState().permissionsExplained).toBe(false);
  });
});
