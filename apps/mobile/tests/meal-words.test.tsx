// Spec 011 FR-005, edge cases: the result card's words, and a meal whose suggested start passes while
// the cook is on the page (it fits and says Start now). Fake timers drive the page's clock.
process.env.TZ = 'Australia/Sydney';

import { act, fireEvent, screen } from '@testing-library/react-native';
import { mealLists, type MealOption } from '@pizza/domain/meals';
import { POOLISH } from '@pizza/domain/recipes';
import { cardWords, dayName, mealName, mealSentence, tileStart, untilWords } from '../src/components/meal-words';
import { freshState } from '../src/store/state';
import * as mock from './__mocks__/alarm';
import { renderApp } from './helpers';

jest.mock('../src/platform/back', () => ({ onBack: () => () => undefined }));

const MIN = 60_000;
const at = (d: number, h: number, m = 0) => new Date(2026, 10, d, h, m).getTime();
const MON_9 = at(16, 9); // Monday 16 Nov 2026, 9:00 am (the spec's example)

beforeEach(() => mock.reset());
afterEach(() => jest.useRealTimers());

describe('the words (contracts/meal-copy.md)', () => {
  const { first } = mealLists(POOLISH, MON_9);
  const [lunch, early, dinner] = first as [MealOption, MealOption, MealOption];

  it('names each tile and reads it as one sentence (FR-004, FR-012)', () => {
    expect(mealName(early)).toBe('Tomorrow early dinner');
    expect(tileStart(lunch, MON_9)).toBe('Start now');
    expect(tileStart(dinner, MON_9)).toBe('Start today 1:37 pm');
    expect(mealSentence(dinner, MON_9)).toBe('Tomorrow dinner, 7:30 pm, start today at 1:37 pm');
    expect(mealSentence(lunch, MON_9)).toBe('Tomorrow lunch, 12:30 pm, start now');
  });

  it('the card: ready time when it fits; start, how long and why when too early', () => {
    expect(cardWords(lunch, MON_9)).toEqual({ title: 'Start now', text: 'Your dough will be ready tomorrow at 12:30 pm.' });
    expect(cardWords(dinner, MON_9)).toEqual({
      title: 'Start today at 1:37 pm',
      text: "That's in 4 hours 37 minutes. Starting now would leave the dough resting too long.",
    });
  });

  it('says "Start in 20 minutes" when the start is less than 30 minutes away (edge case)', () => {
    const soon: MealOption = { ...dinner, startAt: MON_9 + 20 * MIN };
    expect(cardWords(soon, MON_9)).toEqual({ title: 'Start in 20 minutes', text: 'Starting now would leave the dough resting too long.' });
  });

  it('says how long until the start in hours and minutes under a day, in days beyond', () => {
    expect(untilWords(277)).toBe('4 hours 37 minutes');
    expect(untilWords(23 * 60 + 59)).toBe('23 hours 59 minutes');
    expect(untilWords(24 * 60)).toBe('about 1 day');
    expect(untilWords(99 * 60 + 37)).toBe('about 4 days');
    const far: MealOption = { ...dinner, startAt: MON_9 + (99 * 60 + 37) * MIN };
    expect(cardWords(far, MON_9).text).toBe("That's in about 4 days. Starting now would leave the dough resting too long.");
  });

  it('days are "today", "tomorrow" or the weekday, without "on"', () => {
    expect(dayName(at(16, 13), MON_9)).toBe('today');
    expect(dayName(at(17, 7), MON_9)).toBe('tomorrow');
    expect(dayName(at(19, 7), MON_9)).toBe('Thursday');
  });
});

it('when the suggested start passes on the page, the meal fits and says Start now', async () => {
  // Wed 18 Nov, 1:00 pm: Thursday dinner is 30 hr 30 min away, too early; at 1:08 pm, 30 hr 22 min.
  const start = at(18, 13);
  jest.useFakeTimers({ now: start });
  const { clock } = await renderApp(start, { ...freshState(), wizard: { slide: 3 } });
  await fireEvent.press(screen.getByRole('radio', { name: 'Tomorrow dinner, 7:30 pm, start today at 1:37 pm' }));
  expect(screen.getByText('Start today at 1:37 pm')).toBeTruthy();
  clock.advance(8 * MIN);
  await act(async () => {
    jest.advanceTimersByTime(30_000);
  });
  const tile = screen.getByRole('radio', { name: 'Tomorrow dinner, 7:30 pm, start now' });
  expect(tile.props.accessibilityState?.checked).toBe(true);
  expect(screen.getByRole('button', { name: 'Make my plan' })).toBeTruthy();
});
