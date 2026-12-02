// Spec 008 T060 (FR-002, FR-004, FR-005, FR-006; specs 003 and 006): the three planning questions.
process.env.TZ = 'Australia/Sydney';

import { act, fireEvent, screen } from '@testing-library/react-native';
import { Linking } from 'react-native';
import { DEFAULT_RECIPE } from '@pizza/domain/recipes';
import { buildPlan } from '@pizza/domain/schedule';
import appJson from '../app.json';
import { freshState, planOf, type AppState } from '../src/store/state';
import * as mock from './__mocks__/alarm';
import { hostTypes, renderApp } from './helpers';

let backHandler: (() => boolean) | null = null;
jest.mock('../src/platform/back', () => ({
  onBack: (h: () => boolean) => {
    backHandler = h;
    return () => {
      backHandler = null;
    };
  },
}));

const MORNING = new Date(2026, 10, 18, 9, 0).getTime(); // Wed 18 Nov 2026, 9:00 am
const EVENING = new Date(2026, 10, 18, 21, 0).getTime(); // Wed 18 Nov 2026, 9:00 pm

/** The phone's back action, as Android would send it. */
async function back(): Promise<boolean> {
  let handled = false;
  await act(async () => {
    handled = backHandler!();
  });
  return handled;
}

const radio = (name: string) => screen.getByRole('radio', { name });
const checked = (name: string) => radio(name).props.accessibilityState?.checked === true;
const button = (name: string) => screen.getByRole('button', { name });
const disabled = (name: string) => button(name).props.accessibilityState?.disabled === true;
const header = (name: string) => screen.getByRole('header', { name });
const sizeName = (inches: 12 | 14 | 16) => `${inches}", ${DEFAULT_RECIPE.ballGrams[inches]} g ball`;

beforeEach(() => mock.reset());

describe('the size question', () => {
  it('opens first with 14" chosen, the progress in words and no Back', async () => {
    await renderApp(MORNING);
    expect(header('What size are you making?')).toBeTruthy();
    expect(screen.getByLabelText('Question 1 of 3')).toBeTruthy();
    expect(screen.getByText('Question 1 of 3')).toBeTruthy();
    expect(checked(sizeName(14))).toBe(true);
    expect(checked(sizeName(12))).toBe(false);
    expect(checked(sizeName(16))).toBe(false);
    expect(screen.queryByRole('button', { name: 'Back' })).toBeNull();
    expect(disabled('Next')).toBe(false);
  });

  it('choosing a size does not move on by itself', async () => {
    const { store } = await renderApp(MORNING);
    await fireEvent.press(radio(sizeName(16)));
    expect(checked(sizeName(16))).toBe(true);
    expect(store.getState().wizard).toMatchObject({ slide: 1, size: 16 });
    expect(header('What size are you making?')).toBeTruthy();
  });
});

describe('the count question', () => {
  it('offers 1 to 6 and More, with 4 chosen; More opens 7 to 12', async () => {
    await renderApp(MORNING);
    await fireEvent.press(button('Next'));
    expect(header('How many pizzas?')).toBeTruthy();
    expect(screen.getByText('Question 2 of 3')).toBeTruthy();
    for (let n = 1; n <= 6; n++) expect(radio(String(n))).toBeTruthy();
    expect(checked('4')).toBe(true);
    expect(screen.queryByRole('radio', { name: '7' })).toBeNull();
    expect(button('More').props.accessibilityState).toMatchObject({ expanded: false });
    await fireEvent.press(button('More'));
    for (let n = 7; n <= 12; n++) expect(radio(String(n))).toBeTruthy();
    await fireEvent.press(radio('9'));
    expect(checked('9')).toBe(true);
    // A chosen number above 6 keeps More open.
    await fireEvent.press(button('More'));
    expect(radio('9')).toBeTruthy();
  });

  it('Back returns to the size with its answer, and the answers are kept going forward again', async () => {
    const { store } = await renderApp(MORNING);
    await fireEvent.press(radio(sizeName(12)));
    await fireEvent.press(button('Next'));
    await fireEvent.press(button('More'));
    await fireEvent.press(radio('11'));
    await fireEvent.press(button('Back'));
    expect(header('What size are you making?')).toBeTruthy();
    expect(checked(sizeName(12))).toBe(true);
    await fireEvent.press(button('Next'));
    expect(checked('11')).toBe(true);
    expect(store.getState().wizard).toMatchObject({ slide: 2, size: 12, count: 11 });
  });
});

describe('the "when" question: the meal list (spec 011 Story 1)', () => {
  async function toWhen(now: number, saved?: AppState) {
    const app = await renderApp(now, saved);
    if (saved === undefined) {
      await fireEvent.press(button('Next'));
      await fireEvent.press(button('Next'));
    }
    return app;
  }
  const meals = () => screen.getAllByRole('radio').map((r) => r.props.accessibilityLabel as string);

  it('lists the next three meals that are not too soon, each as one sentence, then Later', async () => {
    await toWhen(MORNING);
    expect(header('When do you want to eat?')).toBeTruthy();
    expect(screen.getByText('Question 3 of 3')).toBeTruthy();
    expect(meals()).toEqual([
      'Tomorrow lunch, 12:30 pm, start now',
      'Tomorrow early dinner, 6:00 pm, start today at 12:07 pm',
      'Tomorrow dinner, 7:30 pm, start today at 1:37 pm',
    ]);
    for (const m of meals()) expect(checked(m)).toBe(false);
    expect(screen.getByText('Start now')).toBeTruthy();
    expect(screen.getByText('Start today 1:37 pm')).toBeTruthy();
    expect(button('Later')).toBeTruthy();
    // No day row, no time row, nothing for today (all too soon).
    expect(screen.queryByText('Day')).toBeNull();
    expect(screen.queryByText('Time')).toBeNull();
    expect(screen.queryByText(/Today/)).toBeNull();
    expect(screen.queryByText(/Too soon/)).toBeNull();
  });

  it('in the evening starts at the first meal that is not too soon', async () => {
    await toWhen(EVENING);
    expect(meals()).toEqual([
      'Tomorrow dinner, 7:30 pm, start now',
      'Friday lunch, 12:30 pm, start tomorrow at 7:00 am',
      'Friday early dinner, 6:00 pm, start tomorrow at 12:07 pm',
    ]);
  });

  it('Make my plan says what is missing until a meal is chosen (spec 003 FR-005)', async () => {
    await toWhen(MORNING);
    expect(disabled('Make my plan')).toBe(true);
    expect(button('Make my plan').props.accessibilityHint).toBe('Choose a meal');
    expect(screen.getByText('Choose a meal')).toBeTruthy();
    expect(screen.queryByTestId('meal-card')).toBeNull();
  });

  it('a meal that fits: the card says Start now and when it is ready; Make my plan makes the engine’s plan', async () => {
    const { store } = await toWhen(MORNING);
    await fireEvent.press(radio('Tomorrow lunch, 12:30 pm, start now'));
    expect(checked('Tomorrow lunch, 12:30 pm, start now')).toBe(true);
    expect(screen.getAllByTestId('tile-tick')).toHaveLength(1);
    const card = screen.getByTestId('meal-card');
    expect(card.props.accessibilityLiveRegion).toBe('polite');
    expect(screen.getByText('Your dough will be ready tomorrow at 12:30 pm.')).toBeTruthy();
    expect(screen.getAllByRole('button', { name: 'Make my plan' })).toHaveLength(1);
    await fireEvent.press(button('Make my plan'));
    expect(header('Your schedule')).toBeTruthy();
    const s = store.getState();
    expect(s.wizard).toEqual({ slide: 1 });
    expect(planOf(s, MORNING)).toEqual(buildPlan(DEFAULT_RECIPE, { size: 14, pizzas: 4, day: '2026-11-19', time: 'lunch' }, MORNING));
  });

  it('a too-early meal: the card gives the suggested start, how long until then and why', async () => {
    await toWhen(MORNING);
    await fireEvent.press(radio('Tomorrow dinner, 7:30 pm, start today at 1:37 pm'));
    expect(screen.getByText('Start today at 1:37 pm')).toBeTruthy();
    expect(screen.getByText("That's in 4 hours 37 minutes. Starting now would leave the dough resting too long.")).toBeTruthy();
    expect(button('Set an alarm for 1:37 pm')).toBeTruthy();
    expect(button('Make my plan without an alarm')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Make my plan' })).toBeNull();
  });

  it('Make my plan without an alarm makes the plan and sets nothing', async () => {
    const { store } = await toWhen(MORNING);
    await fireEvent.press(radio('Tomorrow dinner, 7:30 pm, start today at 1:37 pm'));
    await fireEvent.press(button('Make my plan without an alarm'));
    expect(header('Your schedule')).toBeTruthy();
    expect(planOf(store.getState(), MORNING)).toEqual(
      buildPlan(DEFAULT_RECIPE, { size: 14, pizzas: 4, day: '2026-11-19', time: 'dinner' }, MORNING),
    );
    expect(mock.calls.filter((c) => c.method === 'scheduleStartAlarm')).toHaveLength(0);
    expect(store.getState().startAlarm).toBeUndefined();
  });

  it('a saved meal that is now too soon is cleared and asked again (FR-013)', async () => {
    await toWhen(EVENING, { ...freshState(), wizard: { slide: 3, day: '2026-11-19', time: 'lunch' } });
    expect(screen.getAllByRole('radio').some((r) => r.props.accessibilityState?.checked)).toBe(false);
    expect(disabled('Make my plan')).toBe(true);
  });

  it('a saved meal past the Later range is cleared (FR-013)', async () => {
    await toWhen(MORNING, { ...freshState(), wizard: { slide: 3, day: '2026-11-24', time: 'lunch', later: true } });
    expect(screen.getAllByRole('radio').some((r) => r.props.accessibilityState?.checked)).toBe(false);
  });
});

describe('Later (spec 011 Story 2)', () => {
  async function later(now = MORNING) {
    const app = await renderApp(now);
    await fireEvent.press(button('Next'));
    await fireEvent.press(button('Next'));
    await fireEvent.press(button('Later'));
    return app;
  }

  it('shows every meal up to the end of the 5th day after today, grouped under day headings', async () => {
    await later();
    const labels = screen.getAllByRole('radio').map((r) => r.props.accessibilityLabel as string);
    expect(labels).toHaveLength(3 + 12);
    expect(labels[3]).toBe('Friday lunch, 12:30 pm, start tomorrow at 7:00 am');
    expect(labels[14]).toBe('Monday dinner, 7:30 pm, start on Sunday at 1:37 pm');
    for (const day of ['Friday', 'Saturday', 'Sunday', 'Monday']) expect(header(day)).toBeTruthy();
    expect(screen.queryByRole('header', { name: 'Tuesday' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Later' })).toBeNull();
    expect(button('Fewer days')).toBeTruthy();
  });

  it('tapping a later meal selects it and shows its card', async () => {
    const { store } = await later();
    await fireEvent.press(radio('Saturday dinner, 7:30 pm, start on Friday at 1:37 pm'));
    expect(checked('Saturday dinner, 7:30 pm, start on Friday at 1:37 pm')).toBe(true);
    expect(screen.getByText('Start on Friday at 1:37 pm')).toBeTruthy();
    expect(store.getState().wizard).toMatchObject({ day: '2026-11-21', time: 'dinner', later: true });
  });

  it('Fewer days returns to the first list, keeping a choice from it', async () => {
    const { store } = await later();
    await fireEvent.press(radio('Tomorrow lunch, 12:30 pm, start now'));
    await fireEvent.press(button('Fewer days'));
    expect(button('Later')).toBeTruthy();
    expect(checked('Tomorrow lunch, 12:30 pm, start now')).toBe(true);
    expect(store.getState().wizard.later).toBeUndefined();
  });

  it('Fewer days drops a choice that is not in the first list', async () => {
    const { store } = await later();
    await fireEvent.press(radio('Saturday dinner, 7:30 pm, start on Friday at 1:37 pm'));
    await fireEvent.press(button('Fewer days'));
    expect(store.getState().wizard.day).toBeUndefined();
    expect(disabled('Make my plan')).toBe(true);
  });

  it('the phone’s back action closes Later first, then moves one question back', async () => {
    const { store } = await later();
    expect(await back()).toBe(true);
    expect(button('Later')).toBeTruthy();
    expect(store.getState().wizard.slide).toBe(3);
    expect(await back()).toBe(true);
    expect(store.getState().wizard.slide).toBe(2);
  });

  it('Make my plan for a later meal makes the engine’s plan', async () => {
    const { store } = await later();
    await fireEvent.press(radio('Monday dinner, 7:30 pm, start on Sunday at 1:37 pm'));
    await fireEvent.press(button('Make my plan without an alarm'));
    expect(planOf(store.getState(), MORNING)).toEqual(
      buildPlan(DEFAULT_RECIPE, { size: 14, pizzas: 4, day: '2026-11-23', time: 'dinner' }, MORNING),
    );
  });
});

describe('the phone’s back action (FR-004)', () => {
  it('moves one question back and leaves only from the first', async () => {
    const { store } = await renderApp(MORNING);
    await fireEvent.press(button('Next'));
    await fireEvent.press(button('Next'));
    expect(await back()).toBe(true);
    expect(store.getState().wizard.slide).toBe(2);
    expect(await back()).toBe(true);
    expect(store.getState().wizard.slide).toBe(1);
    expect(await back()).toBe(false);
  });

  it('from the schedule goes back to the "when" question with the plan’s meal chosen, and Back to my plan returns', async () => {
    const { store } = await renderApp(MORNING);
    await fireEvent.press(button('Next'));
    await fireEvent.press(button('Next'));
    await fireEvent.press(radio('Tomorrow lunch, 12:30 pm, start now'));
    await fireEvent.press(button('Make my plan'));
    const plan = store.getState().plan;
    expect(await back()).toBe(true);
    expect(header('When do you want to eat?')).toBeTruthy();
    expect(checked('Tomorrow lunch, 12:30 pm, start now')).toBe(true);
    await fireEvent.press(button('Back to my plan'));
    expect(header('Your schedule')).toBeTruthy();
    expect(store.getState().plan).toBe(plan);
  });

  it('a plan for a later meal comes back with Later open and the meal chosen', async () => {
    const { store } = await renderApp(MORNING);
    await fireEvent.press(button('Next'));
    await fireEvent.press(button('Next'));
    await fireEvent.press(button('Later'));
    await fireEvent.press(radio('Saturday lunch, 12:30 pm, start on Friday at 7:00 am'));
    await fireEvent.press(button('Make my plan without an alarm'));
    expect(store.getState().screen).toBe('schedule');
    expect(await back()).toBe(true);
    expect(checked('Saturday lunch, 12:30 pm, start on Friday at 7:00 am')).toBe(true);
    expect(button('Fewer days')).toBeTruthy();
  });
});

describe('every question', () => {
  it('ends with New plan and Clear saved data, the copyright line and the version (FR-005)', async () => {
    await renderApp(MORNING);
    for (let slide = 1; slide <= 3; slide++) {
      expect(button('New plan')).toBeTruthy();
      expect(button('Clear saved data')).toBeTruthy();
      expect(screen.getByText('© 2026 Design & Inspire Lab')).toBeTruthy();
      expect(screen.getByText(/^Version /)).toBeTruthy();
      if (slide < 3) await fireEvent.press(button('Next'));
    }
  });

  it('has only taps: no text entry, no date picker, no calendar, share or voice (FR-002, FR-006)', async () => {
    const { toJSON } = await renderApp(MORNING);
    for (let slide = 1; slide <= 3; slide++) {
      const types = hostTypes(toJSON());
      expect(types.filter((t) => /TextInput|Picker|DatePicker/i.test(t))).toEqual([]);
      const text = JSON.stringify(toJSON());
      expect(text).not.toMatch(/Or type it|Add to calendar|Share this plan|microphone|voice|Speak/i);
      if (slide < 3) await fireEvent.press(button('Next'));
    }
  });
});

describe('web share links (FR-006)', () => {
  it('the app claims no web address, so a share link never opens it', () => {
    const android = appJson.expo.android as { intentFilters?: { data?: { scheme?: string }[] }[] };
    const schemes = (android.intentFilters ?? []).flatMap((f) => (f.data ?? []).map((d) => d.scheme));
    expect(schemes.filter((s) => s === 'http' || s === 'https')).toEqual([]);
  });

  it('opening with a share link fills in nothing and changes no plan', async () => {
    const url = 'https://designandinspire.com.au/pizza/?s=16&n=6&d=2026-11-21&t=lunch';
    const spy = jest.spyOn(Linking, 'getInitialURL').mockResolvedValue(url);
    const { store } = await renderApp(MORNING);
    await Promise.resolve();
    expect(store.getState().plan).toBeUndefined();
    expect(store.getState().wizard).toEqual(freshState().wizard);
    expect(checked(sizeName(14))).toBe(true);
    spy.mockRestore();
  });
});
