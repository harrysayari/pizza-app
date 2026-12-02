import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { AccessibilityInfo } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { POOLISH } from '@pizza/domain/recipes';
import { buildPlan } from '@pizza/domain/schedule';
import { StepsScreen } from '../src/screens/steps';
import { fakeClock } from '../src/platform/clock';
import { freshState, type AppState } from '../src/store/state';
import { createStore } from '../src/store/store';
import * as mock from './__mocks__/alarm';

// Spec 010 T010 and T017: the step screen's timer on hands-on steps (FR-001, FR-002, FR-004,
// FR-007, FR-008, FR-012), and none on rests (FR-013).
const MIN = 60_000;
const NOW = new Date(2026, 10, 21, 13, 0).getTime(); // Sat 21 Nov 2026, 1:00 pm
const request = { size: 14 as const, pizzas: 4, day: '2026-11-21', time: 'dinner' as const };
const built = buildPlan(POOLISH, request, new Date(2026, 10, 19, 18, 0).getTime());
const idx = (id: string) => built.steps.findIndex((s) => s.id === id);
const MIX = idx('final-mix');
const METRICS = { frame: { x: 0, y: 0, width: 390, height: 844 }, insets: { top: 0, left: 0, right: 0, bottom: 0 } };
const announce = AccessibilityInfo.announceForAccessibility as jest.Mock;

async function show(progress: AppState['progress']) {
  jest.useFakeTimers({ now: NOW });
  const clock = fakeClock(NOW);
  const store = createStore({
    ...freshState(),
    plan: { recipe: 'poolish', request, bakeAt: built.bakeAt, longRestMinutes: built.longRestMinutes },
    screen: 'steps',
    progress,
  });
  await render(
    <SafeAreaProvider initialMetrics={METRICS}>
      <StepsScreen deps={{ store, alarm: mock.alarm, clock }} />
    </SafeAreaProvider>,
  );
  await act(async () => undefined); // the alert level arrives
  const tick = async (ms: number) => {
    clock.advance(ms);
    await act(async () => {
      jest.advanceTimersByTime(ms);
    });
  };
  return { store, clock, tick };
}

const calls = (m: string) => mock.calls.filter((c) => c.method === m);
const press = async (name: string | RegExp) => {
  await fireEvent.press(screen.getByRole('button', { name }));
  await act(async () => undefined);
};

beforeEach(() => {
  mock.reset();
  announce.mockClear();
});
afterEach(() => jest.useRealTimers());

describe('Mix the dough (Story 1)', () => {
  it('offers one button naming the length, and nothing counts down (scenario 1)', async () => {
    await show({ current: MIX, doneAt: {} });
    expect(screen.getByRole('header', { name: 'Mix the dough' })).toBeTruthy();
    const set = screen.getByRole('button', { name: 'Set a timer for 15 minutes' });
    expect(set).toBeTruthy();
    expect(screen.queryByRole('timer')).toBeNull();
    expect(screen.queryByRole('button', { name: 'Stop timer' })).toBeNull();
    expect(calls('scheduleWorkTimer')).toHaveLength(0);
    // Done stays the first, primary action.
    expect(screen.getByRole('button', { name: 'Done' })).toBeTruthy();
  });

  it('the tap starts the countdown, says when it rings, and becomes Stop timer (scenario 2)', async () => {
    const { tick } = await show({ current: MIX, doneAt: {} });
    await press('Set a timer for 15 minutes');
    expect(calls('scheduleWorkTimer')).toHaveLength(1);
    expect(screen.getByText("I'll ring you in 15 minutes, at 1:15 pm.")).toBeTruthy();
    expect(screen.getByText('15:00')).toBeTruthy();
    expect(screen.getByLabelText('15 minutes left')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Stop timer' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Set a timer for 15 minutes' })).toBeNull();
    expect(announce).toHaveBeenCalledWith('Timer set for 15 minutes.');
    await tick(1000);
    expect(screen.getByText('14:59')).toBeTruthy();
  });

  it('when time is up it rings in the app with the words; the step is still current (scenarios 3, 4)', async () => {
    const { tick, store } = await show({ current: MIX, doneAt: {} });
    await press('Set a timer for 15 minutes');
    await tick(15 * MIN);
    expect(screen.getByText('Mixing time is up.')).toBeTruthy();
    expect(screen.getByText('Tap Done when the dough has come together.')).toBeTruthy();
    expect(calls('ringInApp')).toHaveLength(1);
    expect(announce).toHaveBeenCalledWith('Mixing time is up.');
    expect(screen.getByRole('header', { name: 'Mix the dough' })).toBeTruthy();
    expect(store.getState().progress!.current).toBe(MIX);
    expect(screen.getByRole('button', { name: 'Done' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Stop timer' })).toBeTruthy();
    expect(screen.queryByRole('timer')).toBeNull();
  });

  it('Done with the timer running cancels it and opens the next step (scenario 5)', async () => {
    await show({ current: MIX, doneAt: {} });
    await press('Set a timer for 15 minutes');
    await press('Done');
    expect(calls('cancelWorkTimer')).toHaveLength(1);
    expect(screen.getByRole('header', { name: 'Work the dough into a ball' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Set a timer for 10 minutes' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Stop timer' })).toBeNull();
  });

  it('Stop timer cancels the countdown and offers Set a timer again (scenario 6)', async () => {
    await show({ current: MIX, doneAt: {} });
    await press('Set a timer for 15 minutes');
    await press('Stop timer');
    expect(calls('cancelWorkTimer')).toHaveLength(1);
    expect(screen.queryByRole('timer')).toBeNull();
    expect(screen.getByRole('button', { name: 'Set a timer for 15 minutes' })).toBeTruthy();
    expect(announce).toHaveBeenCalledWith('Timer stopped.');
  });

  it('Stop timer after it rang stops the ring', async () => {
    const { tick } = await show({ current: MIX, doneAt: {} });
    await press('Set a timer for 15 minutes');
    await tick(15 * MIN);
    await press('Stop timer');
    expect(calls('stopRing')).toHaveLength(1);
    expect(screen.getByRole('button', { name: 'Set a timer for 15 minutes' })).toBeTruthy();
  });

  it('with alarms off the sentence and the alert-level line say so (edge case)', async () => {
    mock.setPermissions({ notifications: 'granted', exactAlarms: false, fullScreen: true });
    await show({ current: MIX, doneAt: {} });
    await press('Set a timer for 15 minutes');
    expect(screen.getByText("I'll send you an alert in 15 minutes, at 1:15 pm.")).toBeTruthy();
    expect(screen.getByTestId('alert-level')).toBeTruthy();
    expect(calls('requestNotifications')).toHaveLength(0); // never asks by itself
  });
});

describe('a timer that ended while the app was not on screen (the phone rang it)', () => {
  it('opened just after the alarm (Open, or the app opened by hand): no second ring; Set a timer again', async () => {
    const workTimer = { stepId: 'final-mix', startedAt: NOW - 15 * MIN - 30_000, endAt: NOW - 30_000 };
    const { store } = await show({ current: MIX, doneAt: {}, workTimer });
    expect(screen.getByText('Mixing time is up.')).toBeTruthy();
    expect(screen.getByText('Tap Done when the dough has come together.')).toBeTruthy();
    expect(calls('ringInApp')).toHaveLength(0);
    expect(calls('cancelWorkTimer')).toHaveLength(1); // any ringing left on the phone stops
    expect(screen.getByRole('button', { name: 'Set a timer for 15 minutes' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Stop timer' })).toBeNull();
    expect(store.getState().progress!.workTimer!.rangAt).toBe(NOW - 30_000);
  });
});

describe('a timer that ended while the app was closed (Story 3 scenario 3)', () => {
  it('says it has finished, how long ago, and offers to set it again or Done', async () => {
    const workTimer = { stepId: 'final-mix', startedAt: NOW - 40 * MIN, endAt: NOW - 25 * MIN, rangAt: NOW - 25 * MIN };
    await show({ current: MIX, doneAt: {}, workTimer });
    expect(screen.getByText('Mixing time is up (25 minutes ago).')).toBeTruthy();
    expect(screen.getByText('Tap Done when the dough has come together.')).toBeTruthy();
    expect(calls('ringInApp')).toHaveLength(0);
    expect(screen.getByRole('button', { name: 'Set a timer for 15 minutes' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Done' })).toBeTruthy();
  });

  it('a running one shows the time left from its saved end', async () => {
    const workTimer = { stepId: 'final-mix', startedAt: NOW - 5 * MIN, endAt: NOW + 10 * MIN };
    await show({ current: MIX, doneAt: {}, workTimer });
    expect(screen.getByText('10:00')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Stop timer' })).toBeTruthy();
  });
});

describe('every step (Story 2, SC-001, SC-004)', () => {
  it('each hands-on step offers its own length; no rest does; nothing starts without the tap', async () => {
    await show({ current: 0, doneAt: {} });
    const seen: [string, string | null][] = [];
    for (let i = 0; i < built.steps.length; i++) {
      const step = built.steps[i]!;
      expect(screen.getByRole('header', { name: step.title })).toBeTruthy();
      const offer = screen.queryByRole('button', { name: /^Set a timer for / });
      seen.push([step.id, offer === null ? null : (offer.props.accessibilityLabel as string)]);
      expect(screen.queryByRole('button', { name: 'Stop timer' })).toBeNull();
      if (step.kind === 'wait') {
        // The spec 008 rest screen: running by itself, with Rest is over early.
        await press('Rest is over early');
      } else {
        expect(screen.queryByRole('timer')).toBeNull();
        await press('Done');
      }
    }
    expect(seen).toEqual([
      ['poolish-mix', 'Set a timer for 3 minutes'],
      ['poolish-rest-open', null],
      ['poolish-rest-sealed', null],
      ['poolish-fridge', null],
      ['poolish-warm', null],
      ['final-flours', 'Set a timer for 5 minutes'],
      ['final-water', 'Set a timer for 5 minutes'],
      ['final-mix', 'Set a timer for 15 minutes'],
      ['final-work', 'Set a timer for 10 minutes'],
      ['final-oil-rest', null],
      ['final-form', 'Set a timer for 5 minutes'],
      ['final-bulk', null],
      ['final-portion', 'Set a timer for 10 minutes'],
      ['final-proof', null],
    ]);
    expect(calls('scheduleWorkTimer')).toHaveLength(0);
    expect(calls('scheduleRest')).toHaveLength(7);
  });
});
