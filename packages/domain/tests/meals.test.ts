import { describe, expect, it } from 'vitest';
import { TIME_CHOICES } from '../src/choices';
import { isTooEarly, isTooSoon } from '../src/earliest';
import { findMeal, FIRST_LIST_SIZE, LATER_DAYS, mealDayLabel, mealLists, mealOptions } from '../src/meals';
import { POOLISH } from '../src/recipes';
import { buildPlan } from '../src/schedule';
import { suggestedStart } from '../src/start-alarm';

// Spec 011 FR-001 to FR-004, FR-013: the meals the "When" question lists, from now.
declare const process: { env: Record<string, string | undefined> };
process.env.TZ = 'Australia/Sydney';

const at = (d: number, h: number, m = 0): number => new Date(2026, 10, d, h, m).getTime(); // November 2026
const MON_9 = at(16, 9); // Monday 16 Nov 2026, 9:00 am
const names = (list: { day: string; time: { id: string } }[]) => list.map((o) => `${o.day} ${o.time.id}`);

describe('mealOptions', () => {
  it('lists every meal time of today and the next five days, in time order', () => {
    const all = mealOptions(POOLISH, MON_9);
    expect(all).toHaveLength(6 * 3);
    expect(all[0]).toMatchObject({ day: '2026-11-16', daysAhead: 0, bakeAt: at(16, 12, 30) });
    expect(all[17]).toMatchObject({ day: '2026-11-21', daysAhead: 5, bakeAt: at(21, 19, 30) });
    for (let i = 1; i < all.length; i++) expect(all[i]!.bakeAt).toBeGreaterThan(all[i - 1]!.bakeAt);
    expect(all.map((o) => o.time)).toEqual(Array.from({ length: 6 }, () => TIME_CHOICES).flat());
  });

  it('gives each meal the engine’s status and start: now, the suggested start, or none', () => {
    for (const o of mealOptions(POOLISH, MON_9)) {
      if (isTooSoon(POOLISH, MON_9, o.day, o.time)) {
        expect(o).toMatchObject({ status: 'tooSoon', startAt: null });
      } else if (isTooEarly(POOLISH, MON_9, o.bakeAt)) {
        expect(o).toMatchObject({ status: 'tooEarly', startAt: suggestedStart(POOLISH, o.bakeAt, MON_9) });
      } else {
        expect(o).toMatchObject({ status: 'fits', startAt: MON_9 });
      }
    }
  });
});

describe('mealLists (FR-002, FR-003)', () => {
  it('at Monday 9 am: the three Tuesday meals, then Wednesday to Saturday dinner', () => {
    const { first, later } = mealLists(POOLISH, MON_9);
    expect(FIRST_LIST_SIZE).toBe(3);
    expect(LATER_DAYS).toBe(5);
    expect(names(first)).toEqual(['2026-11-17 lunch', '2026-11-17 early', '2026-11-17 dinner']);
    expect(first.map((o) => [o.status, o.startAt])).toEqual([
      ['fits', MON_9],
      ['tooEarly', at(16, 12, 7)],
      ['tooEarly', at(16, 13, 37)],
    ]);
    expect(later).toHaveLength(12);
    expect(names(later)[0]).toBe('2026-11-18 lunch');
    expect(names(later)[11]).toBe('2026-11-21 dinner');
    expect(later.every((o) => o.status === 'tooEarly')).toBe(true);
  });

  it('never lists a too-soon meal: at 11 pm the first list is Wednesday’s', () => {
    const { first, later } = mealLists(POOLISH, at(16, 23));
    expect(names(first)).toEqual(['2026-11-18 lunch', '2026-11-18 early', '2026-11-18 dinner']);
    expect(names(later)).toEqual([
      ...['2026-11-19', '2026-11-20', '2026-11-21'].flatMap((d) => [`${d} lunch`, `${d} early`, `${d} dinner`]),
    ]);
  });

  it('at any hour lists only meals the engine plans as ok, on days buildPlan accepts', () => {
    for (let h = 0; h < 24; h++) {
      const now = at(16, h, 17);
      const { first, later } = mealLists(POOLISH, now);
      expect(first).toHaveLength(3);
      for (const o of [...first, ...later]) {
        expect(o.status).not.toBe('tooSoon');
        const plan = buildPlan(POOLISH, { size: 14, pizzas: 4, day: o.day, time: o.time.id }, now);
        expect(plan.status).toBe('ok');
        expect(plan.bakeAt).toBe(o.bakeAt);
      }
    }
  });

  it('findMeal finds an offered meal and nothing else', () => {
    const lists = mealLists(POOLISH, MON_9);
    expect(findMeal(lists, '2026-11-17', 'dinner')?.bakeAt).toBe(at(17, 19, 30));
    expect(findMeal(lists, '2026-11-21', 'dinner')?.bakeAt).toBe(at(21, 19, 30));
    expect(findMeal(lists, '2026-11-16', 'dinner')).toBeNull(); // too soon
    expect(findMeal(lists, '2026-11-22', 'lunch')).toBeNull(); // past the Later range
  });
});

describe('mealDayLabel (FR-004)', () => {
  it('says Today, Tomorrow or the weekday', () => {
    const all = mealOptions(POOLISH, MON_9);
    expect(all.filter((_, i) => i % 3 === 0).map(mealDayLabel)).toEqual([
      'Today',
      'Tomorrow',
      'Wednesday',
      'Thursday',
      'Friday',
      'Saturday',
    ]);
  });
});
