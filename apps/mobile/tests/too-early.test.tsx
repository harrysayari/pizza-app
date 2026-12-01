// Spec 008 T070 (FR-029 to FR-031; specs 005, 006 and 009): too early to start. The line on the
// "when" question and the note on the schedule use the engine as the web does; Remind me sets the
// two phone reminders; "It is too early to start. Start anyway?" guards only the first start.
process.env.TZ = 'Australia/Sydney';

import { act, fireEvent, screen } from '@testing-library/react-native';
import { AppState as PhoneApp, type AppStateStatus } from 'react-native';
import { startReminderTimes } from '@pizza/domain/alarm-timing';
import { isTooEarly, planPrepMinutes } from '@pizza/domain/earliest';
import { planId } from '@pizza/domain/ics';
import { DEFAULT_RECIPE } from '@pizza/domain/recipes';
import { buildPlan, formatClock, type Request } from '@pizza/domain/schedule';
import { clearSavedData, startNewPlan } from '../src/actions';
import { openLink } from '../src/store/actions/journal';
import { makePlan } from '../src/store/actions/plan';
import { reminderItems } from '../src/store/actions/reminder';
import { freshState, parseState, type AppState } from '../src/store/state';
import * as mock from './__mocks__/alarm';
import { renderApp } from './helpers';

jest.mock('../src/platform/back', () => ({ onBack: () => () => undefined }));

const SUNDAY = new Date(2026, 10, 15, 10, 0).getTime(); // Sun 15 Nov 2026, 10:00 am (quickstart Story 6)
const FRIDAY = new Date(2026, 10, 20, 14, 0).getTime(); // Fri 20 Nov 2026, 2:00 pm: Saturday dinner is not too early
const SAT_DINNER: Request = { size: 14, pizzas: 4, day: '2026-11-21', time: 'dinner' };
const SUN_DINNER: Request = { ...SAT_DINNER, day: '2026-11-22' };

const plan = buildPlan(DEFAULT_RECIPE, SAT_DINNER, SUNDAY);
const comeBack = plan.steps[0]!.startAt;
const WHEN = `Friday at ${formatClock(comeBack)}`;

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

const button = (name: string) => screen.getByRole('button', { name });
const radio = (name: string) => screen.getByRole('radio', { name });
const calls = (method: string) => mock.calls.filter((c) => c.method === method);

/** Lets the promises a tap started settle. */
const settle = () => act(async () => undefined);

beforeEach(() => mock.reset());

it('the example plan is too early, with the come-back time from the engine (spec 009)', () => {
  expect(isTooEarly(DEFAULT_RECIPE, SUNDAY, plan.bakeAt)).toBe(true);
  expect(Math.round(planPrepMinutes(plan) / 60)).toBe(30);
  expect(WHEN).toBe('Friday at 1:37 pm');
});

describe('the "when" question (FR-029)', () => {
  async function chooseSaturdayDinner(now: number, saturday = 'Sat') {
    const r = await renderApp(now);
    await fireEvent.press(button('Next'));
    await fireEvent.press(button('Next'));
    await fireEvent.press(radio(saturday));
    await fireEvent.press(radio('Dinner, 7:30'));
    return r;
  }

  it('says when to come back, as a warning, without blocking Make my plan', async () => {
    await chooseSaturdayDinner(SUNDAY);
    const line = screen.getByTestId('too-early-line');
    expect(screen.getByText(`Too early to start now: come back on ${WHEN}.`)).toBeTruthy();
    expect(line.props.accessibilityLabel).toBe(`Warning: Too early to start now: come back on ${WHEN}.`);
    expect(button('Make my plan').props.accessibilityState?.disabled).toBeFalsy();
  });

  it('is not shown when the bake is within the longest preparation', async () => {
    await chooseSaturdayDinner(FRIDAY, 'Tomorrow');
    expect(screen.queryByTestId('too-early-line')).toBeNull();
  });
});

describe('the schedule note (FR-029, FR-030)', () => {
  it('says how long the dough takes and when to come back, and offers Remind me', async () => {
    await renderApp(SUNDAY, saved(SAT_DINNER, SUNDAY));
    expect(screen.getByText('Too early to start')).toBeTruthy();
    expect(
      screen.getByText(
        `This dough takes about 30 hours, so starting now would leave it resting too long. Come back on ${WHEN} to start. Do you want a reminder?`,
      ),
    ).toBeTruthy();
    expect(button('Remind me')).toBeTruthy();
    expect(screen.queryByText(/calendar/i)).toBeNull();
  });

  it('is not shown when it is not too early', async () => {
    await renderApp(FRIDAY, saved(SAT_DINNER, FRIDAY));
    expect(screen.queryByText('Too early to start')).toBeNull();
    expect(screen.queryByRole('button', { name: 'Remind me' })).toBeNull();
  });

  it('the first Remind me shows the permissions explanation, then sets the reminders (FR-026)', async () => {
    const { store } = await renderApp(SUNDAY, saved(SAT_DINNER, SUNDAY, { permissionsExplained: false }));
    await fireEvent.press(button('Remind me'));
    await settle();
    expect(store.getState().screen).toBe('permissions');
    expect(calls('scheduleReminders')).toHaveLength(0);
    await fireEvent.press(button('Not now'));
    await settle();
    expect(store.getState().screen).toBe('schedule');
    expect(store.getState().permissionsExplained).toBe(true);
    expect(calls('requestNotifications')).toHaveLength(0);
    expect(calls('scheduleReminders')).toHaveLength(1);
    expect(screen.getByText('Reminder set')).toBeTruthy();
  });

  it('Remind me sets the two reminders, saves them with the plan and says so', async () => {
    const { store, kv } = await renderApp(SUNDAY, saved(SAT_DINNER, SUNDAY));
    await fireEvent.press(button('Remind me'));
    await settle();

    const [soon, at] = startReminderTimes(comeBack);
    expect(calls('scheduleReminders')).toHaveLength(1);
    expect(calls('scheduleReminders')[0]!.args[0]).toEqual([
      { id: 'start-soon', at: soon, text: 'Pizza dough: start in 30 minutes.' },
      { id: 'start-now', at, text: 'Time to start your pizza dough.' },
    ]);
    expect(at).toBe(comeBack);
    expect(soon).toBe(comeBack - 30 * 60_000);
    expect(store.getState().reminder).toEqual({ planId: planId(plan), at: [soon, at] });

    expect(screen.getByText('Reminder set')).toBeTruthy();
    expect(screen.getByText(`Come back on ${WHEN} to start your dough.`)).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Remind me' })).toBeNull();

    // Saved: reopening the app shows the same note.
    const reopened = parseState(Object.values(kv.data)[0]!, SUNDAY);
    expect(reopened.reminder).toEqual({ planId: planId(plan), at: [soon, at] });
  });

  it('asks the phone for alerts first when it has not asked', async () => {
    mock.setPermissions({ notifications: 'not-asked', exactAlarms: true, fullScreen: true });
    const requestNotifications = mock.alarm.requestNotifications;
    mock.alarm.requestNotifications = async () => {
      mock.calls.push({ method: 'requestNotifications', args: [] });
      return { notifications: 'granted', exactAlarms: true, fullScreen: true };
    };
    try {
      await renderApp(SUNDAY, saved(SAT_DINNER, SUNDAY));
      await fireEvent.press(button('Remind me'));
      await settle();
      expect(calls('requestNotifications')).toHaveLength(1);
      expect(calls('scheduleReminders')).toHaveLength(1);
      expect(screen.getByText('Reminder set')).toBeTruthy();
    } finally {
      mock.alarm.requestNotifications = requestNotifications;
    }
  });

  it('without alerts says the app cannot remind, with Turn on alerts', async () => {
    mock.setPermissions({ notifications: 'denied', exactAlarms: true, fullScreen: true });
    const { store } = await renderApp(SUNDAY, saved(SAT_DINNER, SUNDAY));
    await fireEvent.press(button('Remind me'));
    await settle();

    expect(calls('scheduleReminders')).toHaveLength(0);
    expect(store.getState().reminder).toBeUndefined();
    expect(screen.getByText(`The app can't remind you without alerts. Come back on ${WHEN}.`)).toBeTruthy();
    await fireEvent.press(button('Turn on alerts'));
    expect(calls('openNotificationSettings')).toHaveLength(1);
  });

  it('back from the settings with alerts on, the reminders are set', async () => {
    const listeners: ((s: AppStateStatus) => void)[] = [];
    const original = PhoneApp.addEventListener;
    PhoneApp.addEventListener = ((_e: string, l: (s: AppStateStatus) => void) => {
      listeners.push(l);
      return { remove: () => undefined };
    }) as typeof PhoneApp.addEventListener;
    try {
      mock.setPermissions({ notifications: 'denied', exactAlarms: true, fullScreen: true });
      await renderApp(SUNDAY, saved(SAT_DINNER, SUNDAY));
      await fireEvent.press(button('Remind me'));
      await settle();
      await fireEvent.press(button('Turn on alerts'));
      mock.setPermissions({ notifications: 'granted', exactAlarms: true, fullScreen: true });
      await act(async () => listeners.forEach((l) => l('active')));
      await settle();
      expect(calls('scheduleReminders')).toHaveLength(1);
      expect(screen.getByText('Reminder set')).toBeTruthy();
    } finally {
      PhoneApp.addEventListener = original;
    }
  });

  it('a different plan drops the reminder and cancels it with the phone', async () => {
    const [soon, at] = startReminderTimes(comeBack);
    const { store, clock } = await renderApp(SUNDAY, saved(SAT_DINNER, SUNDAY, { reminder: { planId: planId(plan), at: [soon, at] } }));
    expect(screen.getByText('Reminder set')).toBeTruthy();

    // The same answers again keep it.
    store.dispatch((s) => ({ ...s, wizard: { slide: 3, size: 14, count: 4, day: SAT_DINNER.day, time: 'dinner' } }));
    await act(async () => makePlan({ store, clock, alarm: mock.alarm }));
    expect(store.getState().reminder).toBeDefined();
    expect(calls('cancelReminders')).toHaveLength(0);

    store.dispatch((s) => ({ ...s, wizard: { slide: 3, size: 14, count: 4, day: SUN_DINNER.day, time: 'dinner' } }));
    await act(async () => makePlan({ store, clock, alarm: mock.alarm }));
    await settle();
    expect(calls('cancelReminders')).toHaveLength(1);
    expect(store.getState().reminder).toBeUndefined();
    expect(button('Remind me')).toBeTruthy();
  });

  const reminder = { planId: planId(plan), at: startReminderTimes(comeBack) };
  const noSaving = { load: freshState, save: () => undefined, clear: () => undefined };

  it('New plan cancels the reminders', async () => {
    const { store } = await renderApp(SUNDAY, saved(SAT_DINNER, SUNDAY, { reminder }));
    await act(() => startNewPlan({ store, persistence: noSaving, alarm: mock.alarm }));
    expect(calls('cancelAll')).toHaveLength(1);
    expect(store.getState().reminder).toBeUndefined();
  });

  it('Clear saved data cancels the reminders', async () => {
    const { store } = await renderApp(SUNDAY, saved(SAT_DINNER, SUNDAY, { reminder }));
    await act(() => clearSavedData({ store, persistence: noSaving, alarm: mock.alarm }));
    expect(calls('cancelAll')).toHaveLength(1);
    expect(store.getState().reminder).toBeUndefined();
  });

  it('the reminder items follow the come-back time', () => {
    expect(reminderItems(comeBack).map((i) => i.at)).toEqual(startReminderTimes(comeBack));
  });
});

describe('Start anyway (FR-031)', () => {
  it('asks first while it is too early and no step has started; Not yet changes nothing', async () => {
    const { store } = await renderApp(SUNDAY, saved(SAT_DINNER, SUNDAY));
    await fireEvent.press(button('Start step-by-step'));
    expect(screen.getByText('It is too early to start. Start anyway?')).toBeTruthy();
    expect(screen.getByText(`Come back on ${WHEN} for the best dough.`)).toBeTruthy();
    await fireEvent.press(button('Not yet'));
    expect(screen.queryByText('It is too early to start. Start anyway?')).toBeNull();
    expect(store.getState().screen).toBe('schedule');
    expect(store.getState().progress).toBeUndefined();
  });

  it('Start anyway starts the steps', async () => {
    const { store } = await renderApp(SUNDAY, saved(SAT_DINNER, SUNDAY));
    await fireEvent.press(button('Start step-by-step'));
    await fireEvent.press(button('Start anyway'));
    expect(store.getState().screen).toBe('steps');
    expect(store.getState().progress).toEqual({ current: 0, doneAt: {} });
  });

  it('the phone’s back action means Not yet', async () => {
    const { store } = await renderApp(SUNDAY, saved(SAT_DINNER, SUNDAY));
    await fireEvent.press(button('Start step-by-step'));
    const sheets = screen.getAllByTestId('confirm-sheet').filter((s) => s.props.visible);
    await fireEvent(sheets[0]!, 'requestClose');
    expect(store.getState().screen).toBe('schedule');
    expect(store.getState().progress).toBeUndefined();
  });

  it('only guards the first start: with a step under way it opens the steps', async () => {
    const { store } = await renderApp(SUNDAY, saved(SAT_DINNER, SUNDAY, { progress: { current: 1, doneAt: { [plan.steps[0]!.id]: SUNDAY } } }));
    await fireEvent.press(button('Start step-by-step'));
    expect(screen.queryByText('It is too early to start. Start anyway?')).toBeNull();
    expect(store.getState().screen).toBe('steps');
  });

  it('does not ask when it is not too early', async () => {
    const { store } = await renderApp(FRIDAY, saved(SAT_DINNER, FRIDAY));
    await fireEvent.press(button('Start step-by-step'));
    expect(screen.queryByText('It is too early to start. Start anyway?')).toBeNull();
    expect(store.getState().screen).toBe('steps');
  });
});

describe('the reminder opens the schedule (contracts/deep-links.md)', () => {
  it('doughplanner://schedule opens the saved plan’s schedule', async () => {
    const { store, clock } = await renderApp(SUNDAY, saved(SAT_DINNER, SUNDAY, { screen: 'wizard' }));
    await act(() => openLink({ store, clock, alarm: mock.alarm }, 'doughplanner://schedule'));
    expect(store.getState().screen).toBe('schedule');
  });
});
