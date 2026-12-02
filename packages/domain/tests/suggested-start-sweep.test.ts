import { describe, expect, it } from 'vitest';
import { mealOptions } from '../src/meals';
import { POOLISH } from '../src/recipes';
import { startWindow, suggestedStart } from '../src/start-alarm';

// Spec 011 SC-002: for every meal in the Later range, at reference clocks every 30 minutes across a
// week, the suggested start is inside the start window, between 7 am and 10 pm, not in the past,
// and the earliest such minute. One ordinary week and the week Sydney starts daylight saving
// (Sunday 4 October 2026, 2:00 am becomes 3:00 am).
declare const process: { env: Record<string, string | undefined> };
process.env.TZ = 'Australia/Sydney';

const MIN = 60_000;
const DAY_FROM = 7 * 60;
const DAY_TO = 22 * 60;
const localMinutes = (t: number): number => new Date(t).getHours() * 60 + new Date(t).getMinutes();
const inDay = (t: number): boolean => localMinutes(t) >= DAY_FROM && localMinutes(t) <= DAY_TO;

const WEEKS: Record<string, number> = {
  ordinary: new Date(2026, 10, 16, 0, 0).getTime(), // Monday 16 November 2026
  'daylight saving starts': new Date(2026, 9, 1, 0, 0).getTime(), // Thursday 1 October 2026
};

it('runs in the Sydney time zone, across the change', () => {
  expect(new Date(2026, 9, 3, 12).getTimezoneOffset()).toBe(-600);
  expect(new Date(2026, 9, 4, 12).getTimezoneOffset()).toBe(-660);
});

describe.each(Object.keys(WEEKS))('the %s week', (week) => {
  it('every too-early meal gets the earliest valid start; every fitting one starts now', () => {
    const start = WEEKS[week]!;
    let tooEarly = 0;
    let fits = 0;
    for (let now = start; now < start + 7 * 24 * 60 * MIN; now += 30 * MIN) {
      for (const meal of mealOptions(POOLISH, now)) {
        if (meal.status === 'tooSoon') continue;
        if (meal.status === 'fits') {
          fits++;
          expect(meal.startAt).toBe(now);
          continue;
        }
        tooEarly++;
        const s = suggestedStart(POOLISH, meal.bakeAt, now);
        expect(meal.startAt).toBe(s);
        const { from, to } = startWindow(POOLISH, meal.bakeAt);
        expect(s).toBeGreaterThanOrEqual(from);
        expect(s).toBeLessThanOrEqual(to);
        expect(s).toBeGreaterThanOrEqual(now);
        expect(inDay(s)).toBe(true);
        expect(s % MIN).toBe(0);
        // Earliest: no whole minute before it in the window (and not before now) is in the day.
        const lower = Math.max(from, Math.ceil(now / MIN) * MIN);
        for (let t = lower; t < s; t += MIN) expect(inDay(t)).toBe(false);
      }
    }
    expect(tooEarly).toBeGreaterThan(1000);
    expect(fits).toBeGreaterThan(100);
  });
});
