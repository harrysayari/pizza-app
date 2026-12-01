import { POOLISH } from '@pizza/domain/recipes';
import { fakeClock } from '../src/platform/clock';
import { freshState, planOf } from '../src/store/state';
import { createStore } from '../src/store/store';
import * as mock from './__mocks__/alarm';

// The sample plan (until Story 4): a poolish plan for the day after tomorrow, steps started.
test('loads a poolish plan and opens the first step', () => {
  process.env.EXPO_PUBLIC_SAMPLE_PLAN = '1';
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { loadSamplePlan, SAMPLE_PLAN_ENABLED } = require('../src/sample-plan') as typeof import('../src/sample-plan');
  expect(SAMPLE_PLAN_ENABLED).toBe(true);
  const clock = fakeClock(new Date(2026, 10, 19, 18, 0).getTime());
  const store = createStore(freshState());
  loadSamplePlan({ store, alarm: mock.alarm, clock });
  const s = store.getState();
  expect(s.screen).toBe('steps');
  expect(s.progress).toEqual({ current: 0, doneAt: {} });
  expect(s.plan!.request).toEqual({ size: 14, pizzas: 4, day: '2026-11-21', time: 'dinner' });
  expect(planOf(s, clock.now())!.recipe).toBe(POOLISH);
});
