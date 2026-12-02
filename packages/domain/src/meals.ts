// Spec 011 FR-001 to FR-004, FR-013: the meals the "When" question offers, from now. Pure: the clock
// is passed in. Each meal is a local day and one of the meal times; its status uses the existing
// too-soon and too-early rules (earliest.ts), and a too-early meal carries its suggested start.

import { TIME_CHOICES, type TimeChoice, type TimeChoiceId } from './choices';
import { isTooEarly, isTooSoon } from './earliest';
import type { Recipe } from './recipe';
import { suggestedStart } from './start-alarm';
import { localDateOf, type Instant } from './time';

export type MealStatus = 'tooSoon' | 'fits' | 'tooEarly';

export interface MealOption {
  /** Local date, YYYY-MM-DD. */
  day: string;
  time: TimeChoice;
  bakeAt: Instant;
  /** Local calendar days from today: 0 is today. */
  daysAhead: number;
  status: MealStatus;
  /** Fits: now. Too early: the suggested start (FR-006). Too soon: null. */
  startAt: Instant | null;
}

/** The first list's length (Clarifications: the next three meals that are not too soon). */
export const FIRST_LIST_SIZE = 3;
/** Later reaches the end of the 5th day after today (Clarifications, 2026-12-03). */
export const LATER_DAYS = 5;

const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'] as const;

/** Every meal time of today and the next LATER_DAYS days, in time order, with its status. */
export function mealOptions(recipe: Recipe, now: Instant): MealOption[] {
  const today = new Date(now);
  const out: MealOption[] = [];
  for (let k = 0; k <= LATER_DAYS; k++) {
    const noon = new Date(today.getFullYear(), today.getMonth(), today.getDate() + k, 12);
    const day = localDateOf(noon.getTime());
    for (const time of TIME_CHOICES) {
      const [hh, mm] = time.time.split(':').map(Number) as [number, number];
      const bakeAt = new Date(noon.getFullYear(), noon.getMonth(), noon.getDate(), hh, mm).getTime();
      let status: MealStatus = 'fits';
      if (isTooSoon(recipe, now, day, time)) status = 'tooSoon';
      else if (isTooEarly(recipe, now, bakeAt)) status = 'tooEarly';
      const startAt = status === 'fits' ? now : status === 'tooEarly' ? suggestedStart(recipe, bakeAt, now) : null;
      out.push({ day, time, bakeAt, daysAhead: k, status, startAt });
    }
  }
  return out;
}

export interface MealLists {
  /** The next three meals that are not too soon. */
  first: MealOption[];
  /** Every later meal up to the end of the 5th day after today. */
  later: MealOption[];
}

export function mealLists(recipe: Recipe, now: Instant): MealLists {
  const offered = mealOptions(recipe, now).filter((o) => o.status !== 'tooSoon');
  return { first: offered.slice(0, FIRST_LIST_SIZE), later: offered.slice(FIRST_LIST_SIZE) };
}

/** The offered meal for a saved day and time, or null when it is too soon or past the range (FR-013). */
export function findMeal(lists: MealLists, day: string, time: TimeChoiceId): MealOption | null {
  return [...lists.first, ...lists.later].find((o) => o.day === day && o.time.id === time) ?? null;
}

/** "Today", "Tomorrow" or the full weekday (FR-004; never a date). */
export function mealDayLabel(option: Pick<MealOption, 'daysAhead' | 'bakeAt'>): string {
  if (option.daysAhead === 0) return 'Today';
  if (option.daysAhead === 1) return 'Tomorrow';
  return WEEKDAYS[new Date(option.bakeAt).getDay()]!;
}
