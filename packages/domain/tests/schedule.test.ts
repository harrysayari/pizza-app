import { afterEach, describe, expect, it } from 'vitest';
import { POOLISH } from '../src/recipes';
import type { PizzaSize, TimeChoiceId } from '../src/choices';

const STEPS = POOLISH.steps;
import { buildPlan, minimumLeadMinutes, planParts, type Request } from '../src/schedule';

// No @types/node in this project; only the TZ variable is used, to test daylight saving.
declare const process: { env: Record<string, string | undefined> };

const MIN = 60_000;
const NOW = new Date(2026, 10, 15, 10, 0).getTime(); // Sunday 15 Nov 2026, 10:00 local
const SAT = '2026-11-21';

function req(over: Partial<Request> = {}): Request {
  return { size: 14, pizzas: 4, day: SAT, time: 'dinner', ...over };
}

function minutesOf(id: string, fridge: number): number {
  return id === POOLISH.longRest ? fridge : STEPS.find((r) => r.id === id)!.minutes;
}

describe('buildPlan', () => {
  it('returns the same plan for the same request and now', () => {
    expect(buildPlan(POOLISH, req(), NOW)).toEqual(buildPlan(POOLISH, req(), NOW));
  });

  it('sets bakeAt for Saturday dinner to 19:30 local', () => {
    expect(buildPlan(POOLISH, req(), NOW).bakeAt).toBe(new Date(2026, 10, 21, 19, 30).getTime());
    expect(buildPlan(POOLISH, req({ time: 'lunch' }), NOW).bakeAt).toBe(new Date(2026, 10, 21, 12, 30).getTime());
    expect(buildPlan(POOLISH, req({ time: 'early' }), NOW).bakeAt).toBe(new Date(2026, 10, 21, 18, 0).getTime());
  });

  it('ends the last step at bakeAt and chains every step', () => {
    const p = buildPlan(POOLISH, req(), NOW);
    expect(p.steps).toHaveLength(STEPS.length);
    expect(p.steps.at(-1)!.endAt).toBe(p.bakeAt);
    for (let i = 0; i < p.steps.length - 1; i++) {
      expect(p.steps[i]!.endAt).toBe(p.steps[i + 1]!.startAt);
    }
    for (const s of p.steps) expect(s.endAt).toBeGreaterThan(s.startAt);
  });

  it('uses 24 hours in the fridge when the bake is far away', () => {
    const p = buildPlan(POOLISH, req({ day: '2026-11-22' }), NOW);
    expect(p.longRestMinutes).toBe(1440); // spec 009: was 1080, the planned length
    expect(Number.isInteger(p.longRestMinutes)).toBe(true);
    expect(p.status).toBe('ok');
    expect(p.earliest).toBeNull();
  });

  it('honours a longRestMinutes option within 960 to 1440 and rejects others', () => {
    expect(buildPlan(POOLISH, req(), NOW, { longRestMinutes: 960 }).longRestMinutes).toBe(960);
    expect(buildPlan(POOLISH, req(), NOW, { longRestMinutes: 1440 }).longRestMinutes).toBe(1440);
    expect(() => buildPlan(POOLISH, req(), NOW, { longRestMinutes: 959 })).toThrow(RangeError);
    expect(() => buildPlan(POOLISH, req(), NOW, { longRestMinutes: 1441 })).toThrow(RangeError);
    expect(() => buildPlan(POOLISH, req(), NOW, { longRestMinutes: 1000.5 })).toThrow(RangeError);
  });

  it('gives 310 g balls and 1240 g total for 14 inch x 4', () => {
    const p = buildPlan(POOLISH, req(), NOW);
    expect(p.ballGrams).toBe(310);
    expect(p.totalGrams).toBe(1240);
  });

  it('gives 4200 g and 14 steps for 12 x 16 inch', () => {
    const p = buildPlan(POOLISH, req({ size: 16, pizzas: 12 }), NOW);
    expect(p.totalGrams).toBe(4200);
    expect(p.steps).toHaveLength(14);
  });

  it('builds a valid plan for all 36 size and count combinations', () => {
    for (const size of [12, 14, 16] as PizzaSize[]) {
      for (let pizzas = 1; pizzas <= 12; pizzas++) {
        const p = buildPlan(POOLISH, req({ size, pizzas }), NOW);
        expect(p.totalGrams).toBe(pizzas * p.ballGrams);
        expect(p.steps).toHaveLength(14);
        expect(p.steps.at(-1)!.endAt).toBe(p.bakeAt);
        expect(p.longRestMinutes).toBeGreaterThanOrEqual(960);
        expect(p.longRestMinutes).toBeLessThanOrEqual(1440);
      }
    }
  });

  it('puts scaled amounts on the steps that use ingredients', () => {
    const p = buildPlan(POOLISH, req(), NOW);
    const mix = p.steps.find((s) => s.id === 'poolish-mix')!;
    expect(mix.amounts.map((a) => a.id)).toEqual(['p-water', 'p-honey', 'p-yeast', 'p-flour']);
    expect(mix.amounts[0]!.grams).toBeCloseTo((200 * 1240) / 1230, 10);
    expect(p.steps.find((s) => s.id === 'final-mix')!.amounts).toEqual([]);
  });

  it('marks only the fridge step as long and starts with doneAt null', () => {
    const p = buildPlan(POOLISH, req(), NOW);
    expect(p.steps.filter((s) => s.long).map((s) => s.id)).toEqual(['poolish-fridge']);
    expect(p.steps.every((s) => s.doneAt === null)).toBe(true);
  });

  it('is tooSoon only when the minimum lead does not fit', () => {
    const bake = new Date(2026, 10, 21, 19, 30).getTime();
    expect(buildPlan(POOLISH, req(), bake - minimumLeadMinutes(POOLISH) * MIN).status).toBe('ok');
    expect(buildPlan(POOLISH, req(), bake - minimumLeadMinutes(POOLISH) * MIN + MIN).status).toBe('tooSoon');
  });

  it('rejects values outside the request rules', () => {
    expect(() => buildPlan(POOLISH, req({ pizzas: 0 }), NOW)).toThrow(RangeError);
    expect(() => buildPlan(POOLISH, req({ pizzas: 13 }), NOW)).toThrow(RangeError);
    expect(() => buildPlan(POOLISH, req({ pizzas: 2.5 }), NOW)).toThrow(RangeError);
    expect(() => buildPlan(POOLISH, req({ size: 13 as PizzaSize }), NOW)).toThrow(RangeError);
    expect(() => buildPlan(POOLISH, req({ time: 'brunch' as TimeChoiceId }), NOW)).toThrow(RangeError);
    expect(() => buildPlan(POOLISH, req({ day: '2026-11-15' }), NOW)).toThrow(RangeError); // today
    expect(() => buildPlan(POOLISH, req({ day: '2026-11-23' }), NOW)).toThrow(RangeError); // beyond a week
    expect(() => buildPlan(POOLISH, req({ day: 'saturday' }), NOW)).toThrow(RangeError);
    expect(() => buildPlan(POOLISH, req({ day: '2026-11-16' }), NOW)).not.toThrow(); // tomorrow
    expect(() => buildPlan(POOLISH, req({ day: '2026-11-22' }), NOW)).not.toThrow(); // seventh day
  });
});

describe('minimumLeadMinutes', () => {
  it('is 1313 at default durations', () => {
    expect(minimumLeadMinutes(POOLISH)).toBe(1313);
  });
});

describe('daylight saving', () => {
  const original = process.env.TZ;
  afterEach(() => {
    if (original === undefined) delete process.env.TZ;
    else process.env.TZ = original;
  });

  // Clocks go back on Sun 25 Oct 2026 in London and Sun 1 Nov 2026 in New York. Each plan spans it.
  const cases: Array<{ tz: string; today: [number, number, number]; bake: [number, number, number] }> = [
    { tz: 'Europe/London', today: [2026, 9, 23], bake: [2026, 9, 25] },
    { tz: 'America/New_York', today: [2026, 9, 30], bake: [2026, 10, 1] },
  ];

  for (const c of cases) {
    it(`uses absolute durations across the change in ${c.tz}`, () => {
      process.env.TZ = c.tz;
      const now = new Date(c.today[0], c.today[1], c.today[2], 9, 0).getTime();
      const day = `${c.bake[0]}-${String(c.bake[1] + 1).padStart(2, '0')}-${String(c.bake[2]).padStart(2, '0')}`;
      const p = buildPlan(POOLISH, req({ day, time: 'dinner' }), now);
      expect(p.bakeAt).toBe(new Date(c.bake[0], c.bake[1], c.bake[2], 19, 30).getTime());
      // spec 009: the bake is over 30 hours away, so the fridge is 24 hours (was 1080).
      expect(p.longRestMinutes).toBe(1440);
      const total = STEPS.reduce((n, s) => n + minutesOf(s.id, 1440), 0);
      expect(p.bakeAt - p.steps[0]!.startAt).toBe(total * MIN);
      for (const s of p.steps) expect(s.endAt - s.startAt).toBe(minutesOf(s.id, 1440) * MIN);
    });
  }
});

describe('planParts (FR-041: the schedule in four parts)', () => {
  const ids = (xs: { id: string }[]) => xs.map((x) => x.id);

  it('splits into Poolish, Rest, Make the final dough and Rest', () => {
    const p = buildPlan(POOLISH, req(), NOW);
    const parts = planParts(p);
    expect(parts.map((x) => x.id)).toEqual(['poolish', 'rest-poolish', 'make-dough', 'rest-dough']);
    expect(parts.map((x) => x.steps.length)).toEqual([1, 4, 4, 5]);
    expect(ids(parts[0]!.steps)).toEqual(['poolish-mix']);
    expect(ids(parts[1]!.steps)).toEqual(['poolish-rest-open', 'poolish-rest-sealed', 'poolish-fridge', 'poolish-warm']);
    expect(ids(parts[2]!.steps)).toEqual(['final-flours', 'final-water', 'final-mix', 'final-work']);
    expect(ids(parts[3]!.steps)).toEqual(['final-oil-rest', 'final-form', 'final-bulk', 'final-portion', 'final-proof']);
    expect(parts.flatMap((x) => x.steps)).toEqual(p.steps);
  });

  it('gives each part its minutes: 3, 1,575 (26 hr 15 min), 35 and 180', () => {
    const parts = planParts(buildPlan(POOLISH, req(), NOW));
    // spec 009: Saturday is too early from Sunday, so the fridge is 1440 (was 1080).
    expect(parts.map((x) => x.minutes)).toEqual([3, 15 + 60 + 1440 + 60, 5 + 5 + 15 + 10, 15 + 5 + 60 + 10 + 90]);
  });

  it('runs back to back, ends at the bake time, and adds up to the whole plan', () => {
    const p = buildPlan(POOLISH, req(), NOW);
    const parts = planParts(p);
    expect(parts[0]!.startAt).toBe(p.steps[0]!.startAt);
    for (let i = 0; i < parts.length - 1; i++) expect(parts[i]!.endAt).toBe(parts[i + 1]!.startAt);
    expect(parts.at(-1)!.endAt).toBe(p.bakeAt);
    expect(parts.reduce((a, x) => a + x.minutes, 0)).toBe(Math.round((p.bakeAt - p.steps[0]!.startAt) / MIN));
  });

  it('has a short note for each part and follows a shortened fridge rest', () => {
    const parts = planParts(buildPlan(POOLISH, req(), NOW, { longRestMinutes: 960 }));
    for (const part of parts) expect(part.note.length).toBeGreaterThan(0);
    expect(parts[1]!.minutes).toBe(15 + 60 + 960 + 60);
    expect(parts[1]!.note).toMatch(/fridge/i);
  });
});

describe('long rest takes the longest length that fits (spec 009)', () => {
  const MON_LUNCH = new Date(2026, 10, 16, 12, 30).getTime();
  const monLunch = req({ day: '2026-11-16', time: 'lunch' });
  /** A plan for Monday lunch made `available` minutes before the bake. */
  const withAvailable = (available: number) => buildPlan(POOLISH, monLunch, MON_LUNCH - available * MIN);

  it('starts now with a 20 hr 37 min fridge for Monday lunch from Sunday 10:00', () => {
    const p = buildPlan(POOLISH, monLunch, NOW);
    expect(p.longRestMinutes).toBe(1237);
    expect(p.steps[0]!.startAt).toBe(NOW);
  });

  it('keeps 1080 at exactly 1433 minutes and grows by the minute after', () => {
    expect(withAvailable(1433).longRestMinutes).toBe(1080);
    expect(withAvailable(1434).longRestMinutes).toBe(1081);
  });

  it('reaches 24 hours at 1793 minutes, starting now', () => {
    const p = withAvailable(1793);
    expect(p.longRestMinutes).toBe(1440);
    expect(p.steps[0]!.startAt).toBe(MON_LUNCH - 1793 * MIN);
  });

  it('caps at 24 hours and starts 7 minutes later for Monday early dinner from Sunday 12:00', () => {
    const now = new Date(2026, 10, 15, 12, 0).getTime();
    const p = buildPlan(POOLISH, req({ day: '2026-11-16', time: 'early' }), now);
    expect(p.longRestMinutes).toBe(1440);
    expect(p.steps[0]!.startAt).toBe(new Date(2026, 10, 15, 12, 7).getTime());
  });

  it('stays in range, ends at the bake and starts within the minute for every length from 1313 to 1823', () => {
    for (let available = 1313; available <= 1823; available++) {
      const now = MON_LUNCH - available * MIN;
      const p = buildPlan(POOLISH, monLunch, now);
      expect(Number.isInteger(p.longRestMinutes)).toBe(true);
      expect(p.longRestMinutes).toBeGreaterThanOrEqual(960);
      expect(p.longRestMinutes).toBeLessThanOrEqual(1440);
      expect(p.steps.at(-1)!.endAt).toBe(p.bakeAt);
      for (const s of p.steps) expect(s.endAt - s.startAt).toBe(minutesOf(s.id, p.longRestMinutes) * MIN);
      if (p.longRestMinutes < 1440) expect(p.steps[0]!.startAt - now).toBeLessThan(MIN);
    }
  });
});

describe('plans with 23 hr 53 min or less to the bake are unchanged (spec 009 US2)', () => {
  const MON_LUNCH = new Date(2026, 10, 16, 12, 30).getTime();
  const monLunch = req({ day: '2026-11-16', time: 'lunch' });

  it('gives Monday lunch from Sunday 13:00 a 17 hr 37 min fridge, starting at 1:00 pm', () => {
    const now = new Date(2026, 10, 15, 13, 0).getTime();
    const p = buildPlan(POOLISH, monLunch, now);
    expect(p.longRestMinutes).toBe(1057);
    expect(p.steps[0]!.startAt).toBe(now);
  });

  it('matches the pre-009 rule (capped at the planned 1080) for every length from 1313 to 1433', () => {
    for (let available = 1313; available <= 1433; available++) {
      const now = MON_LUNCH - available * MIN;
      const before = Math.max(960, Math.min(1080, available - 353));
      expect(buildPlan(POOLISH, monLunch, now)).toEqual(buildPlan(POOLISH, monLunch, now, { longRestMinutes: before }));
    }
  });
});
