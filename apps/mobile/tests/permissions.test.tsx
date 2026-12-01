// Spec 008 T065 (Story 5; FR-026 to FR-028, SC-006): one explanation screen on the first Start
// step-by-step (or Remind me), asking the phone only for what it needs; the step screen states the
// alert level while a rest runs, with one button to the right setting; nothing is ever blocked.
process.env.TZ = 'Australia/Sydney';

import { act, fireEvent, screen } from '@testing-library/react-native';
import { AppState as RNAppState, type AppStateStatus } from 'react-native';
import { restScreenSentence } from '@pizza/domain/alarm-copy';
import { DEFAULT_RECIPE } from '@pizza/domain/recipes';
import { buildPlan, type Request } from '@pizza/domain/schedule';
import { explainFirst } from '../src/store/actions/permissions';
import { freshState, type AppState } from '../src/store/state';
import * as mock from './__mocks__/alarm';
import { renderApp } from './helpers';

jest.mock('../src/platform/back', () => ({ onBack: () => () => undefined }));

const MIN = 60_000;
const NOW = new Date(2026, 10, 19, 19, 40).getTime(); // Thu 19 Nov 2026, 7:40 pm
const SAT_DINNER: Request = { size: 14, pizzas: 4, day: '2026-11-21', time: 'dinner' };
const plan = buildPlan(DEFAULT_RECIPE, SAT_DINNER, NOW);
const idx = (id: string) => plan.steps.findIndex((s) => s.id === id);

const EXPLAIN = 'To ring you when each rest is over, even with your phone locked, the app needs to send alerts and ring alarms.';
const ALERTS = "Alerts may arrive a few minutes late and follow your phone's sound settings.";
const NONE = 'The app can only ring while it is open on your screen.';

const FULL = { notifications: 'granted', exactAlarms: true, fullScreen: true } as const;
const ALERTS_ONLY = { notifications: 'granted', exactAlarms: false, fullScreen: true } as const;
const NOT_ASKED = { notifications: 'not-asked', exactAlarms: false, fullScreen: true } as const;
const DENIED = { notifications: 'denied', exactAlarms: false, fullScreen: true } as const;

function saved(over: Partial<AppState> = {}): AppState {
  return {
    ...freshState(),
    plan: { recipe: plan.recipe.id, request: SAT_DINNER, bakeAt: plan.bakeAt, longRestMinutes: plan.longRestMinutes },
    screen: 'schedule',
    ...over,
  };
}

/** On the uncovered rest, started now, ringing in 15 minutes. */
function onRest(over: Partial<AppState> = {}): AppState {
  const stepId = 'poolish-rest-open';
  return saved({
    permissionsExplained: true,
    screen: 'steps',
    progress: {
      current: idx(stepId),
      doneAt: { 'poolish-mix': NOW },
      running: { stepId, startedAt: NOW, alarmAt: NOW + 15 * MIN, snoozes: 0 },
    },
    ...over,
  });
}

const button = (name: string) => screen.getByRole('button', { name });
/** Start step-by-step, answering Story 6's "Start anyway?" when the plan is too early at this clock. */
async function pressStart(): Promise<void> {
  await fireEvent.press(button('Start step-by-step'));
  const anyway = screen.queryByRole('button', { name: 'Start anyway' });
  if (anyway !== null) await fireEvent.press(anyway);
}
const queryButton = (name: string) => screen.queryByRole('button', { name });
const methods = () => mock.calls.map((c) => c.method);
const settle = () => act(async () => undefined);

let appStateHandlers: ((s: AppStateStatus) => void)[] = [];

beforeEach(() => {
  mock.reset();
  appStateHandlers = [];
  jest.spyOn(RNAppState, 'addEventListener').mockImplementation((_type, handler) => {
    appStateHandlers.push(handler as (s: AppStateStatus) => void);
    return { remove: () => undefined } as ReturnType<typeof RNAppState.addEventListener>;
  });
});

afterEach(() => jest.restoreAllMocks());

describe('the explanation screen (FR-026)', () => {
  it('appears on the first Start step-by-step, before any of the phone’s prompts', async () => {
    mock.setPermissions(NOT_ASKED);
    const { store } = await renderApp(NOW, saved());
    await pressStart();
    expect(store.getState().screen).toBe('permissions');
    expect(screen.getByText(EXPLAIN)).toBeTruthy();
    expect(button('Allow')).toBeTruthy();
    expect(button('Not now')).toBeTruthy();
    expect(methods()).not.toContain('requestNotifications');
    expect(methods()).not.toContain('openExactAlarmSettings');
  });

  it('Not now opens the steps, asks the phone nothing, and is saved', async () => {
    mock.setPermissions(NOT_ASKED);
    const { store, kv } = await renderApp(NOW, saved());
    await pressStart();
    await fireEvent.press(button('Not now'));
    await settle();
    expect(store.getState().screen).toBe('steps');
    expect(store.getState().progress).toEqual({ current: 0, doneAt: {} });
    expect(screen.getByRole('header', { name: 'Mix the poolish' })).toBeTruthy();
    expect(store.getState().permissionsExplained).toBe(true);
    expect(Object.values(kv.data).join()).toContain('"permissionsExplained":true');
    expect(methods()).not.toContain('requestNotifications');
    expect(methods()).not.toContain('openExactAlarmSettings');
  });

  it('Allow asks for alerts, then opens the exact-alarm setting, then opens the steps', async () => {
    mock.setPermissions(NOT_ASKED);
    mock.answerRequest('granted');
    const { store } = await renderApp(NOW, saved());
    await pressStart();
    await fireEvent.press(button('Allow'));
    await settle();
    const asked = methods().filter((m) => m === 'requestNotifications' || m === 'openExactAlarmSettings');
    expect(asked).toEqual(['requestNotifications', 'openExactAlarmSettings']);
    expect(methods()).not.toContain('openFullScreenSettings');
    expect(store.getState().screen).toBe('steps');
    expect(store.getState().permissionsExplained).toBe(true);
  });

  it('Allow asks only for what this phone needs', async () => {
    mock.setPermissions(FULL);
    const { store } = await renderApp(NOW, saved());
    await pressStart();
    await fireEvent.press(button('Allow'));
    await settle();
    expect(methods()).not.toContain('requestNotifications');
    expect(methods()).not.toContain('openExactAlarmSettings');
    expect(store.getState().screen).toBe('steps');
  });

  it('Allow with alerts already on opens only the exact-alarm setting', async () => {
    mock.setPermissions(ALERTS_ONLY);
    await renderApp(NOW, saved());
    await pressStart();
    await fireEvent.press(button('Allow'));
    await settle();
    expect(methods()).not.toContain('requestNotifications');
    expect(methods()).toContain('openExactAlarmSettings');
  });

  it('when the phone’s prompt is declined, the steps still open and no setting is pushed', async () => {
    mock.setPermissions(NOT_ASKED);
    mock.answerRequest('denied');
    const { store } = await renderApp(NOW, saved());
    await pressStart();
    await fireEvent.press(button('Allow'));
    await settle();
    expect(methods()).toContain('requestNotifications');
    expect(methods()).not.toContain('openExactAlarmSettings');
    expect(store.getState().screen).toBe('steps');
    expect(screen.getByRole('header', { name: 'Mix the poolish' })).toBeTruthy();
  });

  it('is not shown again by itself once seen', async () => {
    mock.setPermissions(DENIED);
    const { store } = await renderApp(NOW, saved({ permissionsExplained: true }));
    await pressStart();
    expect(store.getState().screen).toBe('steps');
    expect(screen.queryByText(EXPLAIN)).toBeNull();
  });

  it('runs any next action after it, for Remind me (Story 6)', async () => {
    mock.setPermissions(NOT_ASKED);
    const { store, clock } = await renderApp(NOW, saved());
    const then = jest.fn();
    await act(async () => explainFirst({ store, alarm: mock.alarm, clock }, then));
    expect(then).not.toHaveBeenCalled();
    expect(screen.getByText(EXPLAIN)).toBeTruthy();
    await fireEvent.press(button('Not now'));
    await settle();
    expect(then).toHaveBeenCalledTimes(1);
  });

  it('runs the next action at once when already explained', async () => {
    const { store, clock } = await renderApp(NOW, saved({ permissionsExplained: true }));
    const then = jest.fn();
    await act(async () => explainFirst({ store, alarm: mock.alarm, clock }, then));
    expect(then).toHaveBeenCalledTimes(1);
    expect(store.getState().screen).toBe('schedule');
  });

  it('opened again from saved state, Not now goes on to the steps', async () => {
    const { store } = await renderApp(NOW, saved({ screen: 'permissions' }));
    expect(screen.getByText(EXPLAIN)).toBeTruthy();
    await fireEvent.press(button('Not now'));
    await settle();
    expect(store.getState().screen).toBe('steps');
    expect(store.getState().progress).toEqual({ current: 0, doneAt: {} });
  });

  it('labels its buttons and keeps them at least 48 dp tall', async () => {
    await renderApp(NOW, saved({ screen: 'permissions' }));
    for (const name of ['Allow', 'Not now']) {
      const b = button(name);
      expect(b.props.accessibilityLabel).toBe(name);
      const style = [b.props.style].flat(3).reduce((a, s) => ({ ...a, ...(s ?? {}) }), {} as { minHeight?: number });
      expect(style.minHeight).toBeGreaterThanOrEqual(48);
    }
  });
});

describe('the alert level on the step screen (FR-027)', () => {
  it('full: no permission message, and the rest sentence says it will ring', async () => {
    mock.setPermissions(FULL);
    await renderApp(NOW, onRest());
    await settle();
    expect(screen.queryByText(ALERTS)).toBeNull();
    expect(screen.queryByText(NONE)).toBeNull();
    expect(queryButton('Turn on alarms')).toBeNull();
    expect(queryButton('Turn on alerts')).toBeNull();
    expect(screen.getByText(restScreenSentence(plan.recipe.steps[1]!, NOW + 15 * MIN, NOW, 'full'))).toBeTruthy();
  });

  it('alerts: says alerts may be late, and Turn on alarms opens the exact-alarm setting', async () => {
    mock.setPermissions(ALERTS_ONLY);
    await renderApp(NOW, onRest());
    await settle();
    expect(screen.getByText(ALERTS)).toBeTruthy();
    expect(screen.getByText(restScreenSentence(plan.recipe.steps[1]!, NOW + 15 * MIN, NOW, 'alerts'))).toBeTruthy();
    expect(screen.getByText(/I'll send you an alert in 15 minutes, at 7:55 pm\.$/)).toBeTruthy();
    await fireEvent.press(button('Turn on alarms'));
    expect(methods()).toContain('openExactAlarmSettings');
  });

  it('none, never asked: Turn on alerts asks the phone, and the line follows the answer', async () => {
    mock.setPermissions(NOT_ASKED);
    mock.answerRequest('granted');
    await renderApp(NOW, onRest());
    await settle();
    expect(screen.getByText(NONE)).toBeTruthy();
    expect(screen.getByText(/Keep the app open: it rings at 7:55 pm\.$/)).toBeTruthy();
    await fireEvent.press(button('Turn on alerts'));
    await settle();
    expect(methods()).toContain('requestNotifications');
    expect(screen.queryByText(NONE)).toBeNull();
    expect(screen.getByText(ALERTS)).toBeTruthy();
  });

  it('none, declined before: Turn on alerts opens the app’s notification setting', async () => {
    mock.setPermissions(DENIED);
    await renderApp(NOW, onRest());
    await settle();
    await fireEvent.press(button('Turn on alerts'));
    expect(methods()).toContain('openNotificationSettings');
    expect(methods()).not.toContain('requestNotifications');
  });

  it('shows no permission message on an active step', async () => {
    mock.setPermissions(DENIED);
    await renderApp(NOW, saved({ permissionsExplained: true, screen: 'steps', progress: { current: 0, doneAt: {} } }));
    await settle();
    expect(screen.queryByText(NONE)).toBeNull();
  });

  it('reads the permissions again when a step opens', async () => {
    mock.setPermissions(DENIED);
    await renderApp(NOW, saved({ permissionsExplained: true, screen: 'steps', progress: { current: 0, doneAt: {} } }));
    await settle();
    const before = methods().filter((m) => m === 'getPermissions').length;
    mock.setPermissions(ALERTS_ONLY);
    await fireEvent.press(button('Done'));
    await settle();
    expect(methods().filter((m) => m === 'getPermissions').length).toBeGreaterThan(before);
    expect(screen.getByText(ALERTS)).toBeTruthy();
  });

  it('reads the permissions again when the app comes back to the front', async () => {
    mock.setPermissions(ALERTS_ONLY);
    await renderApp(NOW, onRest());
    await settle();
    await fireEvent.press(button('Turn on alarms'));
    expect(screen.getByText(ALERTS)).toBeTruthy();
    mock.setPermissions(FULL); // the cook turned exact alarms on in the setting
    await act(async () => {
      for (const h of appStateHandlers) h('active');
    });
    await settle();
    expect(screen.queryByText(ALERTS)).toBeNull();
    expect(queryButton('Turn on alarms')).toBeNull();
  });
});

describe('declining never blocks (FR-028, SC-006)', () => {
  it('with nothing allowed, every step can be done and each rest still starts', async () => {
    mock.setPermissions(DENIED);
    const { store } = await renderApp(NOW, saved());
    await pressStart();
    await fireEvent.press(button('Not now'));
    await settle();
    for (let i = 0; i < plan.steps.length; i++) {
      const step = plan.steps[i]!;
      expect(screen.getByRole('header', { name: step.title })).toBeTruthy();
      if (step.kind === 'wait') {
        expect(screen.getByText(NONE)).toBeTruthy();
        expect(button('Turn on alerts')).toBeTruthy();
        await fireEvent.press(button('Rest is over early'));
      } else {
        await fireEvent.press(button('Done'));
      }
      await settle();
    }
    expect(screen.getByRole('header', { name: 'Your dough is ready' })).toBeTruthy();
    expect(Object.keys(store.getState().progress!.doneAt)).toHaveLength(plan.steps.length);
    expect(methods().filter((m) => m === 'scheduleRest')).toHaveLength(plan.steps.filter((s) => s.kind === 'wait').length);
  });
});
