// Earliest ready time (US3). Pure: callers pass `now` and today's local date.

import { TIME_CHOICES, type TimeChoice } from './choices';
import type { Recipe } from './recipe';
import type { Plan } from './schedule';
import type { Instant } from './time';

const MINUTE_MS = 60_000;

/** Minutes from the first step to bake time with the fridge at its shortest (1313 by default). */
export function minimumLeadMinutes(recipe: Recipe): number {
  return recipe.steps.reduce((n, s) => n + (s.id === recipe.longRest ? (s.range?.[0] ?? s.minutes) : s.minutes), 0);
}

/** The recipe at its planned lengths, fridge 18 hr and proof 90 min: 1433. Since spec 009 the too-early note uses planPrepMinutes. */
export function plannedPrepMinutes(recipe: Recipe): number {
  return recipe.steps.reduce((n, s) => n + s.minutes, 0);
}

/**
 * Spec 009 FR-005: minutes from the plan's first step to its bake time. The too-early note shows this, rounded
 * to the hour ("about 30 hours" for a too-early poolish plan, whose fridge is 24 hours).
 */
export function planPrepMinutes(plan: Plan): number {
  return (plan.bakeAt - plan.steps[0]!.startAt) / MINUTE_MS;
}

/** Shortest the recipe allows: every ranged rest at its low end (fridge 16 hr, proof 1 hr). 1283 today. */
export function shortestPrepMinutes(recipe: Recipe): number {
  return recipe.steps.reduce((n, s) => n + (s.range?.[0] ?? s.minutes), 0);
}

/** Longest the recipe allows: every ranged rest at its high end (fridge 24 hr, proof 2 hr). 1823 today. */
export function longestPrepMinutes(recipe: Recipe): number {
  return recipe.steps.reduce((n, s) => n + (s.range?.[1] ?? s.minutes), 0);
}

/**
 * Spec 005 FR-002: true when even the longest rests cannot fill the time to `bakeAt`, so starting now would
 * over-rest the dough. Real elapsed milliseconds, so a daylight-saving change never moves the boundary.
 */
export function isTooEarly(recipe: Recipe, now: Instant, bakeAt: Instant): boolean {
  return bakeAt - now > longestPrepMinutes(recipe) * MINUTE_MS;
}

function parseLocalDate(day: string): { y: number; m: number; d: number } {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(day);
  if (!match) throw new RangeError(`day must be YYYY-MM-DD, got "${day}"`);
  return { y: Number(match[1]), m: Number(match[2]), d: Number(match[3]) };
}

function bakeInstant(y: number, m: number, d: number, time: TimeChoice): Instant {
  const [hh, mm] = time.time.split(':').map(Number) as [number, number];
  return new Date(y, m - 1, d, hh, mm).getTime();
}

/** True when baking on `day` at `time` leaves less than the minimum lead after `now`. */
export function isTooSoon(recipe: Recipe, now: Instant, day: string, time: TimeChoice): boolean {
  const { y, m, d } = parseLocalDate(day);
  return bakeInstant(y, m, d, time) - now < minimumLeadMinutes(recipe) * MINUTE_MS;
}

export interface EarliestReady {
  /** Local date, YYYY-MM-DD. */
  day: string;
  time: TimeChoice;
  bakeAt: Instant;
}

/**
 * The first slot (Lunch, Early dinner or Dinner, day by day from `today`) whose bake time is at
 * least the minimum lead after `now`. Within the next eight days there is always one.
 */
export function earliestReady(recipe: Recipe, now: Instant, today: string): EarliestReady {
  const { y, m, d } = parseLocalDate(today);
  const lead = minimumLeadMinutes(recipe) * MINUTE_MS;

  for (let ahead = 0; ahead <= 8; ahead++) {
    for (const time of TIME_CHOICES) {
      const bakeAt = bakeInstant(y, m, d + ahead, time);
      if (bakeAt - now >= lead) {
        const date = new Date(y, m - 1, d + ahead);
        const mm = String(date.getMonth() + 1).padStart(2, '0');
        const dd = String(date.getDate()).padStart(2, '0');
        return { day: `${date.getFullYear()}-${mm}-${dd}`, time, bakeAt };
      }
    }
  }
  throw new RangeError('no slot fits within eight days');
}
