// Spec 008 T060 (FR-002, FR-004, FR-005, FR-006; specs 003 and 006): the three planning questions.
process.env.TZ = 'Australia/Sydney';

import { act, fireEvent, screen } from '@testing-library/react-native';
import { Linking } from 'react-native';
import { DEFAULT_RECIPE } from '@pizza/domain/recipes';
import { buildPlan } from '@pizza/domain/schedule';
import appJson from '../app.json';
import { freshState, planOf } from '../src/store/state';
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
const LATE = new Date(2026, 10, 18, 23, 0).getTime(); // Wed 18 Nov 2026, 11:00 pm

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

describe('the "when" question', () => {
  async function toWhen(now: number) {
    const app = await renderApp(now);
    await fireEvent.press(button('Next'));
    await fireEvent.press(button('Next'));
    return app;
  }

  it('offers Tomorrow and six named days, then three times, none chosen', async () => {
    await toWhen(MORNING);
    expect(header('When do you want to eat?')).toBeTruthy();
    expect(screen.getByText('Question 3 of 3')).toBeTruthy();
    for (const d of ['Tomorrow', 'Fri', 'Sat', 'Sun', 'Mon', 'Tue', 'Wed']) expect(checked(d)).toBe(false);
    for (const t of ['Lunch, 12:30', 'Early dinner, 6:00', 'Dinner, 7:30']) expect(checked(t)).toBe(false);
    expect(screen.getByText('Day')).toBeTruthy();
    expect(screen.getByText('Time')).toBeTruthy();
  });

  it('Make my plan says what is missing until a day and a time are chosen', async () => {
    await toWhen(MORNING);
    expect(disabled('Make my plan')).toBe(true);
    expect(screen.getByText('Choose a day and a time')).toBeTruthy();
    await fireEvent.press(radio('Sat'));
    expect(screen.getByText('Choose a time')).toBeTruthy();
    expect(button('Make my plan').props.accessibilityHint).toBe('Choose a time');
    await fireEvent.press(radio('Dinner, 7:30'));
    expect(screen.queryByText(/^Choose a/)).toBeNull();
    expect(disabled('Make my plan')).toBe(false);
  });

  it('Make my plan builds the engine’s plan and shows the schedule', async () => {
    const { store } = await toWhen(MORNING);
    await fireEvent.press(radio('Sat'));
    await fireEvent.press(radio('Dinner, 7:30'));
    await fireEvent.press(button('Make my plan'));
    expect(header('Your schedule')).toBeTruthy();
    const s = store.getState();
    expect(s.screen).toBe('schedule');
    expect(s.wizard).toEqual({ slide: 1 });
    expect(planOf(s, MORNING)).toEqual(buildPlan(DEFAULT_RECIPE, { size: 14, pizzas: 4, day: '2026-11-21', time: 'dinner' }, MORNING));
  });

  it('too soon: the tiles say so, the banner gives the earliest time, and one tap uses it', async () => {
    const { store } = await toWhen(EVENING);
    await fireEvent.press(radio('Tomorrow'));
    expect(radio('Lunch, Too soon')).toBeTruthy();
    expect(radio('Early dinner, Too soon')).toBeTruthy();
    expect(radio('Dinner, 7:30')).toBeTruthy();
    await fireEvent.press(radio('Lunch, Too soon'));
    expect(screen.getByText('Not enough time for Thursday 12:30 pm')).toBeTruthy();
    expect(screen.getByText('This dough needs about 22 hours. The earliest it can be ready is Thursday 7:30 pm.')).toBeTruthy();
    expect(disabled('Make my plan')).toBe(true);
    await fireEvent.press(button('Make my plan'));
    expect(store.getState().plan).toBeUndefined();
    await fireEvent.press(button('Use Thursday 7:30 pm'));
    expect(header('Your schedule')).toBeTruthy();
    expect(store.getState().plan!.request).toEqual({ size: 14, pizzas: 4, day: '2026-11-19', time: 'dinner' });
  });

  it('a day with no time left says "Too soon" on its tile', async () => {
    await toWhen(LATE);
    expect(radio('Tomorrow, Too soon')).toBeTruthy();
    expect(radio('Fri')).toBeTruthy();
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

  it('from the schedule goes back to the "when" question with the plan’s answers, and Back to my plan returns', async () => {
    const { store } = await renderApp(MORNING);
    await fireEvent.press(button('Next'));
    await fireEvent.press(button('Next'));
    await fireEvent.press(radio('Sat'));
    await fireEvent.press(radio('Lunch, 12:30'));
    await fireEvent.press(button('Make my plan'));
    const plan = store.getState().plan;
    expect(await back()).toBe(true);
    expect(header('When do you want to eat?')).toBeTruthy();
    expect(checked('Sat')).toBe(true);
    expect(checked('Lunch, 12:30')).toBe(true);
    await fireEvent.press(button('Back to my plan'));
    expect(header('Your schedule')).toBeTruthy();
    expect(store.getState().plan).toBe(plan);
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
