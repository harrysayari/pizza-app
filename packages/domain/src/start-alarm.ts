// Spec 011 FR-006 to FR-009: when a too-early bake should start, and the start alarm that says so.
// Pure: the clock is passed in. Every number comes from the recipe's steps (constitution XI); local
// times of day are built on the local calendar, so a daylight-saving change never moves them, and
// windows are real elapsed milliseconds, as the too-soon and too-early limits are.

import { minimumLeadMinutes } from './earliest';
import { longRestStep, type Recipe } from './recipe';
import type { Instant } from './time';

const MINUTE_MS = 60_000;

/**
 * Minutes from the first step to the bake with the long rest at the high end of its range and every
 * other step at its planned length: 1793 (29 hr 53 min) for poolish. The earliest a plan can start.
 */
export function maximumLeadMinutes(recipe: Recipe): number {
  const rest = longRestStep(recipe);
  const high = rest?.range?.[1] ?? rest?.minutes ?? 0;
  const low = rest?.range?.[0] ?? rest?.minutes ?? 0;
  return minimumLeadMinutes(recipe) - low + high;
}

export interface StartWindow {
  from: Instant;
  to: Instant;
}

/** The times a plan for `bakeAt` can start: from the longest long rest to the shortest. */
export function startWindow(recipe: Recipe, bakeAt: Instant): StartWindow {
  return { from: bakeAt - maximumLeadMinutes(recipe) * MINUTE_MS, to: bakeAt - minimumLeadMinutes(recipe) * MINUTE_MS };
}

/** Minutes of the local day a suggested start may fall in, both ends included. */
export interface DayRange {
  from: number;
  to: number;
}

/** 7:00 am to 10:00 pm (FR-006, assumption: both ends allowed). */
export const START_DAY: DayRange = { from: 7 * 60, to: 22 * 60 };

function localAt(day: Date, minutes: number): Instant {
  return new Date(day.getFullYear(), day.getMonth(), day.getDate(), Math.floor(minutes / 60), minutes % 60).getTime();
}

/** The day range on each local calendar day from `a`'s to `b`'s (and one either side). */
function dayIntervals(a: Instant, b: Instant, range: DayRange): [Instant, Instant][] {
  const out: [Instant, Instant][] = [];
  const first = new Date(a);
  for (let k = -1; ; k++) {
    const day = new Date(first.getFullYear(), first.getMonth(), first.getDate() + k, 12);
    const start = localAt(day, range.from);
    out.push([start, localAt(day, range.to)]);
    if (start > b) return out;
  }
}

function distance(t: Instant, intervals: readonly [Instant, Instant][]): number {
  return Math.min(...intervals.map(([s, e]) => (t < s ? s - t : t > e ? t - e : 0)));
}

/**
 * FR-006: the earliest time in the start window, not before now (rounded up to the minute), between
 * 7:00 am and 10:00 pm local time. When the window holds no such time, its end closer to that range
 * (the earlier end on a tie). A window already past (a too-soon bake) answers its end.
 */
export function suggestedStart(recipe: Recipe, bakeAt: Instant, now: Instant, range: DayRange = START_DAY): Instant {
  const { from, to } = startWindow(recipe, bakeAt);
  const lower = Math.max(from, Math.ceil(now / MINUTE_MS) * MINUTE_MS);
  if (lower > to) return to;
  const intervals = dayIntervals(lower, to, range);
  for (const [s, e] of intervals) {
    const a = Math.max(s, lower);
    if (a <= Math.min(e, to)) return a;
  }
  return distance(to, intervals) < distance(lower, intervals) ? to : lower;
}

export interface StartAlarmTimes {
  at: Instant;
  /** 30 minutes before, only while that is still ahead of now. */
  headsUpAt?: Instant;
}

export const START_HEADS_UP_MS = 30 * MINUTE_MS;

/** FR-008: the alarm at the start, and a heads-up 30 minutes before when that is in the future. */
export function startAlarmPlan(at: Instant, now: Instant): StartAlarmTimes {
  const headsUpAt = at - START_HEADS_UP_MS;
  return headsUpAt > now ? { at, headsUpAt } : { at };
}

export interface StartAlarmText {
  title: string;
  body: string;
  headsUpText: string;
}

/** FR-009 (contracts/meal-copy.md, draft): what the start alarm and its heads-up say. */
export function startAlarmText(recipe: Recipe): StartAlarmText {
  const first = recipe.steps[0];
  return {
    title: 'Time to start your pizza dough.',
    body: `Open to begin: ${first?.title ?? 'the first step'}.`,
    headsUpText: 'Pizza dough: start in 30 minutes.',
  };
}
