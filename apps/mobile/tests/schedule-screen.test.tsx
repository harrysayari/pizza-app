// Spec 008 T060 (FR-003, FR-005, FR-006; specs 001 and 006): the schedule screen.
process.env.TZ = 'Australia/Sydney';

import { fireEvent, screen } from '@testing-library/react-native';
import { formatGrams, scaleIngredients } from '@pizza/domain/amounts';
import { DEFAULT_RECIPE } from '@pizza/domain/recipes';
import { buildPlan, formatDuration, planParts, type Request } from '@pizza/domain/schedule';
import { windowText } from '../src/screens/schedule';
import { freshState, type AppState } from '../src/store/state';
import * as mock from './__mocks__/alarm';
import { renderApp } from './helpers';

jest.mock('../src/platform/back', () => ({ onBack: () => () => undefined }));

const MORNING = new Date(2026, 10, 18, 9, 0).getTime(); // Wed 18 Nov 2026, 9:00 am
const SAT_DINNER: Request = { size: 14, pizzas: 4, day: '2026-11-21', time: 'dinner' };

function saved(request: Request, now: number, over: Partial<AppState> = {}): AppState {
  const p = buildPlan(DEFAULT_RECIPE, request, now);
  return {
    ...freshState(),
    plan: { recipe: p.recipe.id, request, bakeAt: p.bakeAt, longRestMinutes: p.longRestMinutes },
    screen: 'schedule',
    ...over,
  };
}

const button = (name: string) => screen.getByRole('button', { name });
const checkbox = (name: string) => screen.getByRole('checkbox', { name });
const header = (name: string) => screen.getByRole('header', { name });
const plan = buildPlan(DEFAULT_RECIPE, SAT_DINNER, MORNING);
const ingredients = scaleIngredients(plan.recipe, plan.totalGrams);
const ingName = (id: string) => {
  const i = ingredients.find((x) => x.id === id)!;
  return `${i.name}, ${formatGrams(i.grams)}`;
};

beforeEach(() => mock.reset());

it('shows the pizzas, the ball weight, the total dough and the bake time', async () => {
  await renderApp(MORNING, saved(SAT_DINNER, MORNING));
  expect(header('Your schedule')).toBeTruthy();
  expect(screen.getByText('4 × 14"')).toBeTruthy();
  expect(screen.getByText(`${plan.ballGrams} g`)).toBeTruthy();
  expect(screen.getByText('1,240 g')).toBeTruthy();
  expect(screen.getByText('Ready to bake Sat 7:30 pm')).toBeTruthy();
  expect(screen.queryByTestId('large-batch')).toBeNull();
});

it('shows the large-batch note for a large batch', async () => {
  await renderApp(MORNING, saved({ ...SAT_DINNER, size: 16, pizzas: 12 }, MORNING));
  expect(screen.getByText('This is a lot of dough. A home mixer or bowl may not hold it, so mix it in two lots.')).toBeTruthy();
});

it('lists the ingredients under the recipe’s groups, each one tickable and saved', async () => {
  const { store, kv } = await renderApp(MORNING, saved(SAT_DINNER, MORNING));
  expect(header('Ingredients')).toBeTruthy();
  for (const g of plan.recipe.groups) expect(header(g)).toBeTruthy();
  for (const i of ingredients) expect(checkbox(ingName(i.id)).props.accessibilityState).toMatchObject({ checked: false });

  await fireEvent.press(checkbox(ingName('p-flour')));
  expect(checkbox(ingName('p-flour')).props.accessibilityState).toMatchObject({ checked: true });
  expect(screen.getByTestId('ing-box-checked')).toBeTruthy(); // a tick, not colour alone
  expect(store.getState().ticked).toEqual(['p-flour']);
  expect(Object.values(kv.data).join()).toContain('"ticked":["p-flour"]');

  await fireEvent.press(checkbox(ingName('p-flour')));
  expect(store.getState().ticked).toEqual([]);
});

it('keeps the ticks when the app opens again', async () => {
  await renderApp(MORNING, saved(SAT_DINNER, MORNING, { ticked: ['f-water'] }));
  expect(checkbox(ingName('f-water')).props.accessibilityState).toMatchObject({ checked: true });
});

it('shows the total time, then Start step-by-step above the parts, all closed at first', async () => {
  const { toJSON } = await renderApp(MORNING, saved(SAT_DINNER, MORNING));
  const first = plan.steps[0]!;
  const total = `Total ${formatDuration(Math.round((plan.bakeAt - first.startAt) / 60_000))}, ${windowText(first.startAt, plan.bakeAt)}`;
  expect(screen.getByText(total)).toBeTruthy();
  const parts = planParts(plan);
  expect(parts.map((p) => p.title)).toEqual(['Part 1: Poolish', 'Part 2: Rest', 'Part 3: Make the final dough', 'Part 4: Rest']);
  for (const p of parts) {
    const head = screen.getByRole('button', { name: new RegExp(`^${p.title}, `) });
    expect(head.props.accessibilityState).toMatchObject({ expanded: false });
  }
  expect(screen.queryByText(first.title)).toBeNull();
  const text = JSON.stringify(toJSON());
  expect(text.indexOf('Start step-by-step')).toBeLessThan(text.indexOf('Part 1: Poolish'));
  expect(text.indexOf('Your steps')).toBeLessThan(text.indexOf('Start step-by-step'));
});

it('opens a part to show its steps with times, amounts and badges', async () => {
  await renderApp(MORNING, saved(SAT_DINNER, MORNING));
  const part = planParts(plan)[0]!;
  await fireEvent.press(screen.getByRole('button', { name: new RegExp(`^${part.title}, `) }));
  expect(screen.getByRole('button', { name: new RegExp(`^${part.title}, `) }).props.accessibilityState).toMatchObject({
    expanded: true,
  });
  const step = part.steps[0]!;
  expect(header(step.title)).toBeTruthy();
  expect(screen.getByText(step.instruction)).toBeTruthy();
  expect(screen.getByText(step.amounts.map((a) => `${formatGrams(a.grams)} ${a.name.toLowerCase()}`).join(', '))).toBeTruthy();
});

// The permissions explanation before the first start is Story 5's (permissions.test.tsx).
it('Start step-by-step opens the first step', async () => {
  const { store } = await renderApp(MORNING, saved(SAT_DINNER, MORNING, { permissionsExplained: true }));
  await fireEvent.press(button('Start step-by-step'));
  // Wednesday morning is too early for Saturday dinner, so it asks first (Story 6, FR-031).
  await fireEvent.press(button('Start anyway'));
  expect(store.getState().screen).toBe('steps');
  expect(store.getState().progress).toEqual({ current: 0, doneAt: {} });
  expect(header('Mix the poolish')).toBeTruthy();
});

it('Start step-by-step with steps under way returns to the step the cook was on', async () => {
  const progress = { current: 3, doneAt: { 'poolish-mix': MORNING } };
  const { store } = await renderApp(MORNING, saved(SAT_DINNER, MORNING, { progress, permissionsExplained: true }));
  await fireEvent.press(button('Start step-by-step'));
  expect(store.getState().screen).toBe('steps');
  expect(store.getState().progress).toEqual(progress);
});

it('Change choices opens the first question with the plan’s answers; ticks clear only when the amounts change', async () => {
  const { store } = await renderApp(MORNING, saved(SAT_DINNER, MORNING, { ticked: ['p-water'] }));
  await fireEvent.press(button('Change choices'));
  expect(header('What size are you making?')).toBeTruthy();
  expect(store.getState().wizard).toEqual({ slide: 1, size: 14, count: 4, day: '2026-11-21', time: 'dinner' });

  // Same size and count, another meal: the ticks stay.
  await fireEvent.press(button('Next'));
  await fireEvent.press(button('Next'));
  await fireEvent.press(screen.getByRole('radio', { name: 'Saturday lunch, 12:30 pm, start on Friday at 7:00 am' }));
  await fireEvent.press(button('Make my plan without an alarm'));
  expect(store.getState().plan!.request.time).toBe('lunch');
  expect(store.getState().ticked).toEqual(['p-water']);

  // Another count: the ticks go.
  await fireEvent.press(button('Change choices'));
  await fireEvent.press(button('Next'));
  await fireEvent.press(screen.getByRole('radio', { name: '6' }));
  await fireEvent.press(button('Next'));
  await fireEvent.press(button('Make my plan without an alarm'));
  expect(store.getState().plan!.request.pizzas).toBe(6);
  expect(store.getState().ticked).toEqual([]);
});

it('a plan that has become too soon shows the earliest time with a one-tap way to use it', async () => {
  const made = new Date(2026, 10, 17, 9, 0).getTime();
  const later = new Date(2026, 10, 18, 21, 0).getTime();
  const { store } = await renderApp(later, saved({ ...SAT_DINNER, day: '2026-11-19', time: 'lunch' }, made));
  expect(screen.getByText('Not enough time for Thursday 12:30 pm')).toBeTruthy();
  await fireEvent.press(button('Use Thursday 7:30 pm'));
  expect(store.getState().plan!.request).toEqual({ size: 14, pizzas: 4, day: '2026-11-19', time: 'dinner' });
  expect(store.getState().screen).toBe('schedule');
});

it('ends with New plan and Clear saved data, the copyright line and the version; no calendar or share (FR-005, FR-006)', async () => {
  const { toJSON } = await renderApp(MORNING, saved(SAT_DINNER, MORNING));
  expect(button('New plan').props.accessibilityState).toMatchObject({ disabled: false });
  expect(button('Clear saved data')).toBeTruthy();
  expect(screen.getByText('© 2026 Design & Inspire Lab')).toBeTruthy();
  expect(screen.getByText(/^Version /)).toBeTruthy();
  const text = JSON.stringify(toJSON());
  expect(text).not.toMatch(/Add to calendar|Share this plan|Copy calendar file/);
  expect(text.indexOf('Part 4: Rest')).toBeLessThan(text.indexOf('New plan'));
});
