// Spec 008 T059 (FR-001, SC-005): every request the wizard can make, at the four clocks of spec 007's
// golden test, gives through the app's store exactly the plan the web app's engine gives: the same
// plan field for field, the same parts and the same part dots. Too-soon requests make no plan, and
// the earliest-ready tap makes the engine's earliest plan.
process.env.TZ = 'Australia/Sydney';

import { TIME_CHOICES, PIZZA_SIZES } from '@pizza/domain/choices';
import { progressCrumbs } from '@pizza/domain/progress';
import { DEFAULT_RECIPE } from '@pizza/domain/recipes';
import { buildPlan, planParts, type Request } from '@pizza/domain/schedule';
import { fakeClock } from '../src/platform/clock';
import { chooseEarliest, makePlan, nextSlide, offeredDays, setAnswer } from '../src/store/actions/plan';
import { freshState, planOf } from '../src/store/state';
import { createStore } from '../src/store/store';

/** Ordinary morning, too-soon evening, the week Sydney starts daylight saving, the week it ends. */
const CLOCKS: Record<string, () => number> = {
  ordinary: () => new Date(2026, 10, 18, 9, 0).getTime(),
  evening: () => new Date(2026, 10, 18, 21, 0).getTime(),
  dstStart: () => new Date(2026, 9, 1, 9, 0).getTime(),
  dstEnd: () => new Date(2027, 3, 1, 21, 0).getTime(),
};

/** The answers tapped in the wizard, as the cook would: size, Next, count, Next, day, time, Make my plan. */
function throughTheApp(request: Request, now: number) {
  const store = createStore(freshState());
  const deps = { store, clock: fakeClock(now) };
  setAnswer(deps, { size: request.size });
  nextSlide(deps);
  setAnswer(deps, { pizzas: request.pizzas });
  nextSlide(deps);
  setAnswer(deps, { day: request.day });
  setAnswer(deps, { time: request.time });
  makePlan(deps);
  return { store, deps, state: store.getState() };
}

it('runs in the golden test time zone', () => {
  expect(new Date(2026, 9, 4, 12).getTimezoneOffset()).toBe(-660);
  expect(new Date(2026, 9, 3, 12).getTimezoneOffset()).toBe(-600);
});

describe.each(Object.keys(CLOCKS))('at the %s clock', (clock) => {
  const now = CLOCKS[clock]!();

  it('offers the same seven days as the golden test', () => {
    const d = new Date(now);
    const expected = Array.from({ length: 7 }, (_, k) => {
      const x = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1 + k);
      return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`;
    });
    expect(offeredDays(now).map((o) => o.value)).toEqual(expected);
  });

  it.each(PIZZA_SIZES.map((size) => [size]))('every %s" request equals buildPlan', (size) => {
    let made = 0;
    let tooSoon = 0;
    for (const { value: day } of offeredDays(now)) {
      for (const { id: time } of TIME_CHOICES) {
        for (let pizzas = 1; pizzas <= 12; pizzas++) {
          const request: Request = { size, pizzas, day, time };
          const web = buildPlan(DEFAULT_RECIPE, request, now);
          const { state } = throughTheApp(request, now);
          if (web.status === 'tooSoon') {
            tooSoon++;
            expect(state.plan).toBeUndefined();
            expect(state.screen).toBe('wizard');
            continue;
          }
          made++;
          expect(state.screen).toBe('schedule');
          const app = planOf(state, now)!;
          expect(app).toEqual(web);
          expect(planParts(app)).toEqual(planParts(web));
          for (let i = 0; i <= web.steps.length; i++) expect(progressCrumbs(app, i)).toEqual(progressCrumbs(web, i));
        }
      }
    }
    expect(made + tooSoon).toBe(7 * 3 * 12);
    expect(made).toBeGreaterThan(0);
  });

  it('the earliest-ready tap makes the engine’s earliest plan', () => {
    const first = offeredDays(now)[0]!.value;
    const request: Request = { size: 16, pizzas: 3, day: first, time: 'lunch' };
    const web = buildPlan(DEFAULT_RECIPE, request, now);
    const { store, deps } = throughTheApp(request, now);
    if (web.status !== 'tooSoon') {
      expect(store.getState().screen).toBe('schedule');
      return;
    }
    chooseEarliest(deps);
    const e = web.earliest!;
    const expected = buildPlan(DEFAULT_RECIPE, { ...request, day: e.day, time: e.time }, now);
    expect(planOf(store.getState(), now)).toEqual(expected);
  });
});

it('the evening clock is too soon for tomorrow lunch, so the earliest tap is exercised', () => {
  const now = CLOCKS.evening!();
  const day = offeredDays(now)[0]!.value;
  expect(buildPlan(DEFAULT_RECIPE, { size: 14, pizzas: 4, day, time: 'lunch' }, now).status).toBe('tooSoon');
});
