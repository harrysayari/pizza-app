import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { POOLISH } from '@pizza/domain/recipes';
import { planFromSaved } from '@pizza/domain/saved';
import { buildPlan } from '@pizza/domain/schedule';
import { StepsScreen } from '../src/screens/steps';
import { fakeClock } from '../src/platform/clock';
import { freshState, type AppState } from '../src/store/state';
import { createStore } from '../src/store/store';
import * as mock from './__mocks__/alarm';

// Spec 008 T055 (FR-018): the step screen says the dough will be ready later or earlier only when
// the estimate is 5 minutes or more from the plan, after each Done, snooze and outside change.
const MIN = 60_000;
const HOUR = 60 * MIN;
const PLANNED_AT = new Date(2026, 10, 19, 19, 40).getTime(); // Thu 19 Nov 2026, 7:40 pm
const request = { size: 14 as const, pizzas: 4, day: '2026-11-21', time: 'dinner' as const };
const bakeAt = buildPlan(POOLISH, request, PLANNED_AT).bakeAt; // Sat 7:30 pm
// An 18-hour fridge, as in the spec's Story 3, so lateness first shrinks the fridge.
const plan = planFromSaved({ recipe: POOLISH, request, bakeAt, longRestMinutes: 1080 }, PLANNED_AT, true);
const idx = (id: string) => plan.steps.findIndex((s) => s.id === id);
const step = (id: string) => plan.steps[idx(id)]!;
const METRICS = { frame: { x: 0, y: 0, width: 390, height: 844 }, insets: { top: 0, left: 0, right: 0, bottom: 0 } };
const LATER = /^Your dough will now be ready at/;

async function show(progress: AppState['progress'], now: number) {
  mock.reset();
  jest.useFakeTimers({ now });
  const clock = fakeClock(now);
  const store = createStore({
    ...freshState(),
    plan: { recipe: 'poolish', request, bakeAt, longRestMinutes: 1080 },
    screen: 'steps',
    progress,
  });
  await render(
    <SafeAreaProvider initialMetrics={METRICS}>
      <StepsScreen deps={{ store, alarm: mock.alarm, clock }} />
    </SafeAreaProvider>,
  );
  await act(async () => undefined);
  /** Moves the clock, then lets the screen's one-second tick read it. */
  const jump = async (ms: number) => {
    clock.advance(ms);
    await act(async () => {
      jest.advanceTimersByTime(1000);
    });
  };
  return { store, jump };
}

afterEach(() => jest.useRealTimers());

describe('the ready-time message', () => {
  it('says nothing while the plan holds, and appears after a late Done', async () => {
    const portion = step('final-portion');
    const { jump } = await show({ current: idx('final-portion'), doneAt: { 'final-bulk': portion.startAt } }, portion.startAt);
    expect(screen.queryByText(LATER)).toBeNull();
    await fireEvent.press(screen.getByRole('button', { name: 'Done' }));
    expect(screen.getByRole('header', { name: 'Cover and rest' })).toBeTruthy();
    expect(screen.queryByText(LATER)).toBeNull();
    await fireEvent.press(screen.getByRole('button', { name: 'Undo' }));
    await jump(50 * MIN); // 40 minutes late on a 10-minute step; the final proof takes 30 of them
    await fireEvent.press(screen.getByRole('button', { name: 'Done' }));
    expect(screen.getByRole('header', { name: 'Cover and rest' })).toBeTruthy();
    expect(screen.getByText('Your dough will now be ready at 7:40 pm, 10 minutes later than planned.')).toBeTruthy();
  });

  it('appears after "5 more minutes" pushes past what the final proof absorbs, and goes when the rest ends early', async () => {
    // Into the fridge 2 hr 25 min late: the fridge takes 2 hours, the final proof 25 minutes.
    const startedAt = step('poolish-fridge').startAt + 145 * MIN;
    const alarmAt = startedAt + 16 * HOUR;
    const running = { stepId: 'poolish-fridge', startedAt, alarmAt, snoozes: 0 };
    const { jump } = await show(
      { current: idx('poolish-fridge'), doneAt: { 'poolish-rest-sealed': startedAt }, running },
      alarmAt - 1000,
    );
    expect(screen.queryByText(LATER)).toBeNull();

    await jump(1000); // it rings
    await fireEvent.press(screen.getByRole('button', { name: '5 more minutes' }));
    expect(screen.queryByText(LATER)).toBeNull(); // 30 minutes: still absorbed

    await jump(5 * MIN); // it rings again
    await fireEvent.press(screen.getByRole('button', { name: '5 more minutes' }));
    expect(screen.getByText('Your dough will now be ready at 7:35 pm, 5 minutes later than planned.')).toBeTruthy();

    await fireEvent.press(screen.getByRole('button', { name: 'Rest is over early' }));
    expect(screen.getByRole('header', { name: 'Poolish out of the fridge' })).toBeTruthy();
    expect(screen.queryByText(LATER)).toBeNull();
  });

  it('follows a change made outside the screen, such as a journal replay', async () => {
    const sealed = step('poolish-rest-sealed');
    const running = { stepId: sealed.id, startedAt: sealed.startAt, alarmAt: sealed.endAt, snoozes: 0 };
    const { store } = await show({ current: idx('poolish-rest-sealed'), doneAt: {}, running }, sealed.startAt + 10 * MIN);
    expect(screen.queryByText(LATER)).toBeNull();
    // Done tapped on the alarm 3 hours late, with the app closed: the fridge started then.
    const doneAt = sealed.endAt + 3 * HOUR;
    const fridge = { stepId: 'poolish-fridge', startedAt: doneAt, alarmAt: doneAt + 16 * HOUR, snoozes: 0 };
    await act(async () => {
      store.dispatch((s) => ({ ...s, progress: { current: idx('poolish-fridge'), doneAt: { [sealed.id]: doneAt }, running: fridge } }));
    });
    expect(screen.getByText('Your dough will now be ready at 8:00 pm, 30 minutes later than planned.')).toBeTruthy();
  });
});
