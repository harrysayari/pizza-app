// Spec 008 T059 (FR-001, SC-005) and spec 011 SC-004: every meal the "when" question offers (the
// first list and Later), at the four clocks of spec 007's golden test, every size and count, gives
// through the app's actions exactly the plan the web app's engine gives for that bake time: the same
// plan field for field, the same parts and the same part dots. Days and times the question does not
// offer make no plan, and the too-soon banner's earliest tap makes the engine's earliest plan.
process.env.TZ = 'Australia/Sydney';

import { TIME_CHOICES, PIZZA_SIZES } from '@pizza/domain/choices';
import { progressCrumbs } from '@pizza/domain/progress';
import { DEFAULT_RECIPE } from '@pizza/domain/recipes';
import { buildPlan, planParts, type Request } from '@pizza/domain/schedule';
import { fakeClock } from '../src/platform/clock';
import { chooseEarliest, chooseMeal, makePlan, mealsNow, nextSlide, setAnswer } from '../src/store/actions/plan';
import { freshState, planOf } from '../src/store/state';
import { createStore } from '../src/store/store';

/** Ordinary morning, too-soon evening, the week Sydney starts daylight saving, the week it ends. */
const CLOCKS: Record<string, () => number> = {
  ordinary: () => new Date(2026, 10, 18, 9, 0).getTime(),
  evening: () => new Date(2026, 10, 18, 21, 0).getTime(),
  dstStart: () => new Date(2026, 9, 1, 9, 0).getTime(),
  dstEnd: () => new Date(2027, 3, 1, 21, 0).getTime(),
};

/** The answers tapped in the wizard, as the cook would: size, Next, count, Next, the meal, Make my plan. */
function throughTheApp(request: Request, now: number) {
  const store = createStore(freshState());
  const deps = { store, clock: fakeClock(now) };
  setAnswer(deps, { size: request.size });
  nextSlide(deps);
  setAnswer(deps, { pizzas: request.pizzas });
  nextSlide(deps);
  chooseMeal(deps, request.day, request.time);
  makePlan(deps);
  return { store, deps, state: store.getState() };
}

/** Tomorrow and the six days after it: every day buildPlan accepts. */
function sevenDays(now: number): string[] {
  const d = new Date(now);
  return Array.from({ length: 7 }, (_, k) => {
    const x = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1 + k);
    return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`;
  });
}

it('runs in the golden test time zone', () => {
  expect(new Date(2026, 9, 4, 12).getTimezoneOffset()).toBe(-660);
  expect(new Date(2026, 9, 3, 12).getTimezoneOffset()).toBe(-600);
});

describe.each(Object.keys(CLOCKS))('at the %s clock', (clock) => {
  const now = CLOCKS[clock]!();

  it('offers every meal that is not too soon, up to the end of the 5th day after today', () => {
    const { first, later } = mealsNow(now);
    const offered = [...first, ...later].map((m) => `${m.day} ${m.time.id}`);
    const days = sevenDays(now).slice(0, 5);
    const expected = days.flatMap((day) =>
      TIME_CHOICES.filter((t) => buildPlan(DEFAULT_RECIPE, { size: 14, pizzas: 4, day, time: t.id }, now).status === 'ok').map(
        (t) => `${day} ${t.id}`,
      ),
    );
    expect(offered).toEqual(expected);
  });

  it.each(PIZZA_SIZES.map((size) => [size]))('every %s" meal offered equals buildPlan; nothing else makes a plan', (size) => {
    const { first, later } = mealsNow(now);
    const offered = new Set([...first, ...later].map((m) => `${m.day} ${m.time.id}`));
    let made = 0;
    let refused = 0;
    for (const day of sevenDays(now)) {
      for (const { id: time } of TIME_CHOICES) {
        for (let pizzas = 1; pizzas <= 12; pizzas++) {
          const request: Request = { size, pizzas, day, time };
          const { state } = throughTheApp(request, now);
          if (!offered.has(`${day} ${time}`)) {
            refused++;
            expect(state.plan).toBeUndefined();
            expect(state.screen).toBe('wizard');
            continue;
          }
          made++;
          const web = buildPlan(DEFAULT_RECIPE, request, now);
          expect(web.status).toBe('ok');
          expect(state.screen).toBe('schedule');
          const app = planOf(state, now)!;
          expect(app).toEqual(web);
          expect(planParts(app)).toEqual(planParts(web));
          for (let i = 0; i <= web.steps.length; i++) expect(progressCrumbs(app, i)).toEqual(progressCrumbs(web, i));
        }
      }
    }
    expect(made).toBe(offered.size * 12);
    expect(made + refused).toBe(7 * 3 * 12);
  });

  it('the earliest-ready tap makes the engine’s earliest plan', () => {
    const first = sevenDays(now)[0]!;
    const request: Request = { size: 16, pizzas: 3, day: first, time: 'lunch' };
    const web = buildPlan(DEFAULT_RECIPE, request, now);
    if (web.status !== 'tooSoon') return;
    // The banner shows on the schedule of a saved plan that has become too soon.
    const store = createStore({ ...freshState(), wizard: { slide: 3, size: 16, count: 3 } });
    const deps = { store, clock: fakeClock(now) };
    chooseEarliest(deps);
    const e = web.earliest!;
    const expected = buildPlan(DEFAULT_RECIPE, { ...request, day: e.day, time: e.time }, now);
    expect(planOf(store.getState(), now)).toEqual(expected);
  });
});

it('the evening clock is too soon for tomorrow lunch, so the earliest tap is exercised', () => {
  const now = CLOCKS.evening!();
  const day = sevenDays(now)[0]!;
  expect(buildPlan(DEFAULT_RECIPE, { size: 14, pizzas: 4, day, time: 'lunch' }, now).status).toBe('tooSoon');
});
