// Spec 011 Story 3 (FR-005 to FR-011; contracts/start-alarm-module.md, contracts/meal-copy.md): too
// early to start. The card's Set an alarm makes the plan and sets the start alarm with the engine's
// time, heads-up and words; the schedule says it is set, with Cancel alarm; without alerts the plan
// is still made and the note says the app can't ring; the alarm's Open shows step 1 with the plan
// the engine builds then. "It is too early to start. Start anyway?" (spec 008 FR-031) stays.
process.env.TZ = 'Australia/Sydney';

import { act, fireEvent, screen } from '@testing-library/react-native';
import { AppState as PhoneApp, type AppStateStatus } from 'react-native';
import { planId } from '@pizza/domain/ics';
import { DEFAULT_RECIPE } from '@pizza/domain/recipes';
import { buildPlan, type Request } from '@pizza/domain/schedule';
import { clearSavedData, startNewPlan } from '../src/actions';
import { openLink } from '../src/store/actions/journal';
import { startAlarmOf } from '../src/store/actions/start-alarm';
import { fakeClock } from '../src/platform/clock';
import { freshState, planOf, type AppState } from '../src/store/state';
import { createStore } from '../src/store/store';
import * as mock from './__mocks__/alarm';
import { renderApp } from './helpers';

jest.mock('../src/platform/back', () => ({ onBack: () => () => undefined }));

const MIN = 60_000;
const at = (d: number, h: number, m = 0) => new Date(2026, 10, d, h, m).getTime();
const MON_9 = at(16, 9); // Monday 16 Nov 2026, 9:00 am (the spec's example)
const TUE_DINNER: Request = { size: 14, pizzas: 4, day: '2026-11-17', time: 'dinner' };
const WED_LUNCH: Request = { ...TUE_DINNER, day: '2026-11-18', time: 'lunch' };
const START = at(16, 13, 37); // Tuesday dinner's suggested start: today at 1:37 pm
const TITLE = 'Time to start your pizza dough.';
const BODY = 'Open to begin: Mix the poolish.';
const HEADS_UP = 'Pizza dough: start in 30 minutes.';
const DINNER_TILE = 'Tomorrow dinner, 7:30 pm, start today at 1:37 pm';

function saved(request: Request, now: number, over: Partial<AppState> = {}): AppState {
  const p = buildPlan(DEFAULT_RECIPE, request, now);
  return {
    ...freshState(),
    plan: { recipe: p.recipe.id, request, bakeAt: p.bakeAt, longRestMinutes: p.longRestMinutes },
    screen: 'schedule',
    // The one-time explanation (Story 5) has been seen; its own test is below.
    permissionsExplained: true,
    ...over,
  };
}

const idOf = (request: Request, now: number) => planId(buildPlan(DEFAULT_RECIPE, request, now));
const button = (name: string) => screen.getByRole('button', { name });
const calls = (method: string) => mock.calls.filter((c) => c.method === method);
/** Lets the promises a tap started settle. */
const settle = () => act(async () => undefined);

/** The When question at `now`, with the explanation seen (unless told otherwise). */
async function when(now: number, over: Partial<AppState> = {}) {
  return renderApp(now, { ...freshState(), wizard: { slide: 3 }, permissionsExplained: true, ...over });
}

beforeEach(() => mock.reset());

describe('Set an alarm on the card (FR-008)', () => {
  it('makes the plan, sets the start alarm and its heads-up with the engine’s words, and the schedule says so', async () => {
    const { store } = await when(MON_9);
    await fireEvent.press(screen.getByRole('radio', { name: DINNER_TILE }));
    await fireEvent.press(button('Set an alarm for 1:37 pm'));
    await settle();

    expect(planOf(store.getState(), MON_9)).toEqual(buildPlan(DEFAULT_RECIPE, TUE_DINNER, MON_9));
    expect(calls('scheduleStartAlarm').map((c) => c.args)).toEqual([
      [{ at: START, title: TITLE, body: BODY, headsUpAt: START - 30 * MIN, headsUpText: HEADS_UP }],
    ]);
    expect(store.getState().startAlarm).toEqual({ planId: idOf(TUE_DINNER, MON_9), at: START });
    expect(store.getState().screen).toBe('schedule');
    expect(screen.getByText('Start alarm set for today at 1:37 pm')).toBeTruthy();
    expect(screen.getByText('It rings even with your phone locked. Open it to begin: Mix the poolish.')).toBeTruthy();
    expect(button('Cancel alarm')).toBeTruthy();
    expect(screen.queryByText('Too early to start')).toBeNull();
  });

  it('the first time, the permissions explanation comes first, then the alarm is set (FR-011)', async () => {
    const { store } = await when(MON_9, { permissionsExplained: false });
    await fireEvent.press(screen.getByRole('radio', { name: DINNER_TILE }));
    await fireEvent.press(button('Set an alarm for 1:37 pm'));
    await settle();
    expect(store.getState().plan).toBeDefined();
    expect(store.getState().screen).toBe('permissions');
    expect(calls('scheduleStartAlarm')).toHaveLength(0);
    await fireEvent.press(button('Not now'));
    await settle();
    expect(store.getState().screen).toBe('schedule');
    expect(store.getState().permissionsExplained).toBe(true);
    expect(calls('scheduleStartAlarm')).toHaveLength(1);
    expect(screen.getByText('Start alarm set for today at 1:37 pm')).toBeTruthy();
  });

  it('asks the phone for alerts first when it has never asked', async () => {
    mock.setPermissions({ notifications: 'not-asked', exactAlarms: true, fullScreen: true });
    mock.answerRequest('granted');
    await when(MON_9);
    await fireEvent.press(screen.getByRole('radio', { name: DINNER_TILE }));
    await fireEvent.press(button('Set an alarm for 1:37 pm'));
    await settle();
    expect(calls('requestNotifications')).toHaveLength(1);
    expect(calls('scheduleStartAlarm')).toHaveLength(1);
  });

  it('without alerts the plan is still made and the schedule says the app can’t ring, with Turn on alerts', async () => {
    mock.setPermissions({ notifications: 'denied', exactAlarms: true, fullScreen: true });
    const { store } = await when(MON_9);
    await fireEvent.press(screen.getByRole('radio', { name: DINNER_TILE }));
    await fireEvent.press(button('Set an alarm for 1:37 pm'));
    await settle();

    expect(store.getState().plan).toBeDefined();
    expect(calls('scheduleStartAlarm')).toHaveLength(0);
    expect(store.getState().startAlarm).toEqual({ planId: idOf(TUE_DINNER, MON_9), at: START, blocked: true });
    expect(screen.getByText("The app can't ring without alerts. Come back today at 1:37 pm to start.")).toBeTruthy();
    await fireEvent.press(button('Turn on alerts'));
    expect(calls('openNotificationSettings')).toHaveLength(1);
  });

  it('back from the settings with alerts on, the alarm is set', async () => {
    const listeners: ((s: AppStateStatus) => void)[] = [];
    const original = PhoneApp.addEventListener;
    PhoneApp.addEventListener = ((_e: string, l: (s: AppStateStatus) => void) => {
      listeners.push(l);
      return { remove: () => undefined };
    }) as typeof PhoneApp.addEventListener;
    try {
      mock.setPermissions({ notifications: 'denied', exactAlarms: true, fullScreen: true });
      const { store } = await renderApp(MON_9, saved(TUE_DINNER, MON_9, { startAlarm: { planId: idOf(TUE_DINNER, MON_9), at: START, blocked: true } }));
      await fireEvent.press(button('Turn on alerts'));
      mock.setPermissions({ notifications: 'granted', exactAlarms: true, fullScreen: true });
      await act(async () => listeners.forEach((l) => l('active')));
      await settle();
      expect(calls('scheduleStartAlarm')).toHaveLength(1);
      expect(store.getState().startAlarm).toEqual({ planId: idOf(TUE_DINNER, MON_9), at: START });
      expect(screen.getByText('Start alarm set for today at 1:37 pm')).toBeTruthy();
    } finally {
      PhoneApp.addEventListener = original;
    }
  });

  it('has no heads-up when the start is less than 30 minutes away', () => {
    const plan = buildPlan(DEFAULT_RECIPE, TUE_DINNER, MON_9);
    expect(startAlarmOf(plan, START, START - 20 * MIN)).toEqual({ at: START, title: TITLE, body: BODY });
  });
});

describe('the schedule note (FR-010)', () => {
  it('a too-early plan without an alarm says why and when, and offers Set an alarm', async () => {
    await renderApp(MON_9, saved(TUE_DINNER, MON_9));
    expect(screen.getByText('Too early to start')).toBeTruthy();
    expect(
      screen.getByText('This dough takes about 30 hours, so starting now would leave it resting too long. Start today at 1:37 pm.'),
    ).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Remind me' })).toBeNull();
    await fireEvent.press(button('Set an alarm for 1:37 pm'));
    await settle();
    expect(calls('scheduleStartAlarm')).toHaveLength(1);
    expect(screen.getByText('Start alarm set for today at 1:37 pm')).toBeTruthy();
  });

  it('names the day when the start is not today', async () => {
    await renderApp(MON_9, saved(WED_LUNCH, MON_9, { startAlarm: { planId: idOf(WED_LUNCH, MON_9), at: at(17, 7) } }));
    expect(screen.getByText('Start alarm set for tomorrow at 7:00 am')).toBeTruthy();
  });

  it('is not shown when it is not too early', async () => {
    const tue = at(16, 14); // Tuesday dinner is 29 hr 30 min away
    await renderApp(tue, saved(TUE_DINNER, tue));
    expect(screen.queryByText('Too early to start')).toBeNull();
    expect(screen.queryByText(/Start alarm set/)).toBeNull();
  });

  it('Cancel alarm cancels it with the phone and offers Set an alarm again', async () => {
    const { store } = await renderApp(MON_9, saved(TUE_DINNER, MON_9, { startAlarm: { planId: idOf(TUE_DINNER, MON_9), at: START } }));
    await fireEvent.press(button('Cancel alarm'));
    await settle();
    expect(calls('cancelStartAlarm')).toHaveLength(1);
    expect(store.getState().startAlarm).toBeUndefined();
    expect(button('Set an alarm for 1:37 pm')).toBeTruthy();
  });
});

describe('what ends the start alarm (FR-010)', () => {
  const withAlarm = () => saved(TUE_DINNER, MON_9, { startAlarm: { planId: idOf(TUE_DINNER, MON_9), at: START } });

  it('a new plan with another meal', async () => {
    const { store } = await renderApp(MON_9, withAlarm());
    await fireEvent.press(button('Change choices'));
    await fireEvent.press(button('Next'));
    await fireEvent.press(button('Next'));
    await fireEvent.press(screen.getByRole('radio', { name: 'Tomorrow lunch, 12:30 pm, start now' }));
    await fireEvent.press(button('Make my plan'));
    await settle();
    expect(calls('cancelStartAlarm')).toHaveLength(1);
    expect(store.getState().startAlarm).toBeUndefined();
  });

  it('the same meal made again without an alarm', async () => {
    const { store } = await renderApp(MON_9, withAlarm());
    await fireEvent.press(button('Change choices'));
    await fireEvent.press(button('Next'));
    await fireEvent.press(button('Next'));
    await fireEvent.press(button('Make my plan without an alarm'));
    await settle();
    expect(calls('cancelStartAlarm')).toHaveLength(1);
    expect(store.getState().startAlarm).toBeUndefined();
  });

  it('Set an alarm for another meal replaces it', async () => {
    const { store } = await renderApp(MON_9, withAlarm());
    await fireEvent.press(button('Change choices'));
    await fireEvent.press(button('Next'));
    await fireEvent.press(button('Next'));
    await fireEvent.press(button('Later'));
    await fireEvent.press(screen.getByRole('radio', { name: 'Wednesday lunch, 12:30 pm, start tomorrow at 7:00 am' }));
    await fireEvent.press(button('Set an alarm for 7:00 am'));
    await settle();
    expect(calls('scheduleStartAlarm').at(-1)!.args[0]).toMatchObject({ at: at(17, 7) });
    expect(store.getState().startAlarm).toEqual({ planId: idOf(WED_LUNCH, MON_9), at: at(17, 7) });
  });

  const noSaving = { load: freshState, save: () => undefined, clear: () => undefined };

  it('New plan', async () => {
    const { store } = await renderApp(MON_9, withAlarm());
    await act(() => startNewPlan({ store, persistence: noSaving, alarm: mock.alarm }));
    expect(calls('cancelAll')).toHaveLength(1);
    expect(store.getState().startAlarm).toBeUndefined();
  });

  it('Clear saved data', async () => {
    const { store } = await renderApp(MON_9, withAlarm());
    await act(() => clearSavedData({ store, persistence: noSaving, alarm: mock.alarm }));
    expect(calls('cancelAll')).toHaveLength(1);
    expect(store.getState().startAlarm).toBeUndefined();
  });

  it('Start step-by-step (after Start anyway)', async () => {
    const { store } = await renderApp(MON_9, withAlarm());
    await fireEvent.press(button('Start step-by-step'));
    await fireEvent.press(button('Start anyway'));
    await settle();
    expect(store.getState().screen).toBe('steps');
    expect(calls('cancelStartAlarm')).toHaveLength(1);
    expect(store.getState().startAlarm).toBeUndefined();
  });
});

describe('Start anyway (spec 008 FR-031, kept)', () => {
  it('asks first while it is too early and no step has started, with the suggested start; Not yet changes nothing', async () => {
    const { store } = await renderApp(MON_9, saved(TUE_DINNER, MON_9));
    await fireEvent.press(button('Start step-by-step'));
    expect(screen.getByText('It is too early to start. Start anyway?')).toBeTruthy();
    expect(screen.getByText('Come back on Monday at 1:37 pm for the best dough.')).toBeTruthy();
    await fireEvent.press(button('Not yet'));
    expect(store.getState().screen).toBe('schedule');
    expect(store.getState().progress).toBeUndefined();
  });

  it('Start anyway starts the steps', async () => {
    const { store } = await renderApp(MON_9, saved(TUE_DINNER, MON_9));
    await fireEvent.press(button('Start step-by-step'));
    await fireEvent.press(button('Start anyway'));
    expect(store.getState().screen).toBe('steps');
    expect(store.getState().progress).toEqual({ current: 0, doneAt: {} });
  });

  it('the phone’s back action means Not yet', async () => {
    const { store } = await renderApp(MON_9, saved(TUE_DINNER, MON_9));
    await fireEvent.press(button('Start step-by-step'));
    const sheets = screen.getAllByTestId('confirm-sheet').filter((s) => s.props.visible);
    await fireEvent(sheets[0]!, 'requestClose');
    expect(store.getState().screen).toBe('schedule');
  });

  it('only guards the first start: with a step under way it opens the steps', async () => {
    const plan = buildPlan(DEFAULT_RECIPE, TUE_DINNER, MON_9);
    const { store } = await renderApp(MON_9, saved(TUE_DINNER, MON_9, { progress: { current: 1, doneAt: { [plan.steps[0]!.id]: MON_9 } } }));
    await fireEvent.press(button('Start step-by-step'));
    expect(screen.queryByText('It is too early to start. Start anyway?')).toBeNull();
    expect(store.getState().screen).toBe('steps');
  });
});

describe('the start alarm opens step 1 (FR-007, FR-009; doughplanner://start)', () => {
  it('rebuilds the plan for the start time, forgets the alarm and opens step 1 with no too-early question', async () => {
    const tue7 = at(17, 7);
    const clock = fakeClock(tue7);
    const store = createStore(saved(WED_LUNCH, MON_9, { screen: 'wizard', startAlarm: { planId: idOf(WED_LUNCH, MON_9), at: tue7 } }));
    expect(store.getState().plan!.longRestMinutes).toBe(1440);
    await act(() => openLink({ store, clock, alarm: mock.alarm }, 'doughplanner://start'));

    const s = store.getState();
    expect(s.screen).toBe('steps');
    expect(s.progress).toEqual({ current: 0, doneAt: {} });
    expect(planOf(s, tue7)).toEqual(buildPlan(DEFAULT_RECIPE, WED_LUNCH, tue7));
    expect(s.plan!.longRestMinutes).toBe(23 * 60 + 37);
    expect(s.startAlarm).toBeUndefined();
    expect(calls('cancelStartAlarm')).toHaveLength(1);
  });

  it('with steps under way opens the steps; with no plan, the first question', async () => {
    const plan = buildPlan(DEFAULT_RECIPE, TUE_DINNER, MON_9);
    const progress = { current: 1, doneAt: { [plan.steps[0]!.id]: MON_9 } };
    const store = createStore(saved(TUE_DINNER, MON_9, { progress }));
    await act(() => openLink({ store, clock: fakeClock(START), alarm: mock.alarm }, 'doughplanner://start'));
    expect(store.getState().screen).toBe('steps');
    expect(store.getState().progress).toEqual(progress);

    const empty = createStore({ ...freshState(), wizard: { slide: 2 } });
    await act(() => openLink({ store: empty, clock: fakeClock(START), alarm: mock.alarm }, 'doughplanner://start'));
    expect(empty.getState().screen).toBe('wizard');
    expect(empty.getState().wizard.slide).toBe(1);
  });

  it('opened late enough to be too soon keeps the saved plan and still opens step 1', async () => {
    const late = at(17, 0); // Tuesday 12:00 am: Tuesday dinner is 19 hr 30 min away
    const store = createStore(saved(TUE_DINNER, MON_9, { startAlarm: { planId: idOf(TUE_DINNER, MON_9), at: START } }));
    const before = store.getState().plan;
    await act(() => openLink({ store, clock: fakeClock(late), alarm: mock.alarm }, 'doughplanner://start'));
    expect(store.getState().plan).toEqual(before);
    expect(store.getState().screen).toBe('steps');
  });
});

describe('on open (spec 008 FR-033)', () => {
  it('a start alarm still ahead is set again', async () => {
    await renderApp(MON_9 + 10 * MIN, saved(TUE_DINNER, MON_9, { startAlarm: { planId: idOf(TUE_DINNER, MON_9), at: START } }));
    await settle();
    expect(calls('scheduleStartAlarm').map((c) => c.args[0])).toEqual([
      { at: START, title: TITLE, body: BODY, headsUpAt: START - 30 * MIN, headsUpText: HEADS_UP },
    ]);
  });

  it('a blocked, past or stale one is not', async () => {
    const id = idOf(TUE_DINNER, MON_9);
    for (const startAlarm of [
      { planId: id, at: START, blocked: true as const },
      { planId: id, at: MON_9 - MIN },
      { planId: 'another', at: START },
    ]) {
      mock.reset();
      await renderApp(MON_9, saved(TUE_DINNER, MON_9, { startAlarm }));
      await settle();
      expect(calls('scheduleStartAlarm')).toHaveLength(0);
    }
  });
});
