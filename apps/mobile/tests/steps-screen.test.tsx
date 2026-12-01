import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { POOLISH } from '@pizza/domain/recipes';
import { buildPlan } from '@pizza/domain/schedule';
import { StepsScreen } from '../src/screens/steps';
import { fakeClock } from '../src/platform/clock';
import { freshState, type AppState } from '../src/store/state';
import { createStore } from '../src/store/store';
import * as mock from './__mocks__/alarm';

// Spec 008 T036: the steps screen (FR-007, FR-009 to FR-013, FR-025).
const MIN = 60_000;
const NOW = new Date(2026, 10, 19, 19, 40).getTime(); // Thu 19 Nov 2026, 7:40 pm
const request = { size: 14 as const, pizzas: 4, day: '2026-11-21', time: 'dinner' as const };
const built = buildPlan(POOLISH, request, NOW);
const idx = (id: string) => built.steps.findIndex((s) => s.id === id);
const METRICS = { frame: { x: 0, y: 0, width: 390, height: 844 }, insets: { top: 0, left: 0, right: 0, bottom: 0 } };

async function show(progress: AppState['progress']) {
  mock.reset();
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

afterEach(() => jest.useRealTimers());

describe('an active step', () => {
  it('shows its title, instruction, scaled amounts, label and part dots', async () => {
    await show({ current: 0, doneAt: {} });
    expect(screen.getByRole('header', { name: 'Mix the poolish' })).toBeTruthy();
    expect(screen.getByText(/Mix the poolish ingredients by hand/)).toBeTruthy();
    expect(screen.getByText('1 step until the rest')).toBeTruthy();
    for (const a of built.steps[0]!.amounts) expect(screen.getByText(new RegExp(`${a.name.toLowerCase()}$`))).toBeTruthy();
    expect(screen.getByLabelText('Poolish, now')).toBeTruthy();
    expect(screen.getByLabelText('Final rest, still to come')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Done' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Back one step' })).toBeNull();
  });

  it('gives the ball weight where the recipe uses it', async () => {
    await show({ current: idx('final-portion'), doneAt: {} });
    expect(screen.getByText(new RegExp(`Each ball weighs ${built.ballGrams} g\\.`))).toBeTruthy();
  });
});

describe('Done on the first step', () => {
  it('opens the rest already running, with its sentence, countdown, next step and Undo', async () => {
    await show({ current: 0, doneAt: {} });
    await fireEvent.press(screen.getByRole('button', { name: 'Done' }));
    await act(async () => undefined);
    expect(screen.getByRole('header', { name: 'Rest uncovered' })).toBeTruthy();
    expect(screen.getByText("Leave it uncovered at room temperature. I'll ring you in 15 minutes, at 7:55 pm.")).toBeTruthy();
    expect(screen.getByLabelText('15 minutes left')).toBeTruthy();
    expect(screen.getByText('15:00')).toBeTruthy();
    expect(screen.getByText('Next: seal it and rest 1 hour.')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Rest is over early' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Undo' })).toBeTruthy();
    expect(mock.calls.filter((c) => c.method === 'scheduleRest')).toHaveLength(1);
  });

  it('ticks every second and hides Undo after 60 seconds', async () => {
    const { tick } = await show({ current: 0, doneAt: {} });
    await fireEvent.press(screen.getByRole('button', { name: 'Done' }));
    await tick(1000);
    expect(screen.getByText('14:59')).toBeTruthy();
    await tick(60_000);
    expect(screen.getByText('13:59')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Undo' })).toBeNull();
    expect(screen.getByRole('button', { name: 'Back one step' })).toBeTruthy();
  });

  it('Undo goes back to the step and cancels the alarm', async () => {
    await show({ current: 0, doneAt: {} });
    await fireEvent.press(screen.getByRole('button', { name: 'Done' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Undo' }));
    expect(screen.getByRole('header', { name: 'Mix the poolish' })).toBeTruthy();
    expect(mock.calls.map((c) => c.method)).toContain('cancelRest');
  });
});

describe('a long rest', () => {
  it('shows the end day and time instead of a countdown', async () => {
    const running = { stepId: 'poolish-fridge', startedAt: NOW, alarmAt: new Date(2026, 10, 20, 14, 55).getTime(), snoozes: 0 };
    await show({ current: idx('poolish-fridge'), doneAt: {}, running });
    expect(screen.getByText("Put the sealed poolish in the fridge. I'll ring you tomorrow at 2:55 pm.")).toBeTruthy();
    expect(screen.getByText('Ends tomorrow at 2:55 pm')).toBeTruthy();
    expect(screen.queryByText(/^\d+:\d\d$/)).toBeNull();
  });
});

describe('when the rest ends on screen', () => {
  it('shows it is over, rings in the app once, and offers Done', async () => {
    const running = { stepId: 'poolish-rest-open', startedAt: NOW - 14 * MIN, alarmAt: NOW + MIN, snoozes: 0 };
    const { tick } = await show({ current: idx('poolish-rest-open'), doneAt: {}, running });
    await tick(61_000);
    expect(screen.getByText('Uncovered rest is over.')).toBeTruthy();
    expect(mock.calls.filter((c) => c.method === 'ringInApp')).toHaveLength(1);
    expect(screen.getByRole('button', { name: 'Done' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: '5 more minutes' })).toBeNull();
  });

  it('offers 5 more minutes on the final proof within its longest length', async () => {
    const running = { stepId: 'final-proof', startedAt: NOW - 90 * MIN, alarmAt: NOW, snoozes: 0, rangAt: NOW };
    await show({ current: idx('final-proof'), doneAt: {}, running });
    expect(screen.getByText('Your dough balls are ready.')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: '5 more minutes' }));
    expect(screen.getByText('5:00')).toBeTruthy();
  });
});

describe('back one step', () => {
  it('asks first once Undo has gone', async () => {
    const { tick } = await show({ current: 0, doneAt: {} });
    await fireEvent.press(screen.getByRole('button', { name: 'Done' }));
    await tick(61_000);
    await fireEvent.press(screen.getByRole('button', { name: 'Back one step' }));
    expect(screen.getByText('Go back to Mix the poolish? The rest timer will stop.')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Stay' }));
    expect(screen.getByRole('header', { name: 'Rest uncovered' })).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Back one step' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Go back' }));
    expect(screen.getByRole('header', { name: 'Mix the poolish' })).toBeTruthy();
  });
});

describe('all done', () => {
  it('says the dough is ready and when to bake', async () => {
    await show({ current: built.steps.length, doneAt: {} });
    expect(screen.getByRole('header', { name: 'Your dough is ready' })).toBeTruthy();
    expect(screen.getByText(`All ${built.steps.length} steps are done. Bake at 7:30 pm.`)).toBeTruthy();
  });
});
