import { describe, expect, it } from 'vitest';
import type { Recipe } from '../src/recipe';
import { POOLISH } from '../src/recipes';
import { buildPlan, minimumLeadMinutes } from '../src/schedule';
import { maximumLeadMinutes, startAlarmPlan, startAlarmText, startWindow, suggestedStart } from '../src/start-alarm';

// Spec 011 FR-006 to FR-009: the start window of a bake, the suggested start time and the start alarm.
declare const process: { env: Record<string, string | undefined> };
process.env.TZ = 'Australia/Sydney';

const MIN = 60_000;
const at = (d: number, h: number, m = 0): number => new Date(2026, 10, d, h, m).getTime(); // November 2026
const MON_9 = at(16, 9); // Monday 16 Nov 2026, 9:00 am (the spec's example)

/** Poolish with its fridge range changed, to move the window around (recipe data, not rules). */
function withFridge(lo: number, hi: number): Recipe {
  return { ...POOLISH, steps: POOLISH.steps.map((s) => (s.id === POOLISH.longRest ? { ...s, range: [lo, hi] as const } : s)) };
}

describe('the start window (spec 011 Background, research R2)', () => {
  it('is 29 hr 53 min to 21 hr 53 min before the bake for poolish', () => {
    expect(maximumLeadMinutes(POOLISH)).toBe(29 * 60 + 53);
    expect(minimumLeadMinutes(POOLISH)).toBe(21 * 60 + 53);
    const bake = at(17, 19, 30);
    expect(startWindow(POOLISH, bake)).toEqual({ from: at(16, 13, 37), to: at(16, 21, 37) });
  });

  it('starts where a too-early plan starts (spec 009) and ends at the minimum lead', () => {
    const bake = at(20, 19, 30);
    const plan = buildPlan(POOLISH, { size: 14, pizzas: 4, day: '2026-11-20', time: 'dinner' }, MON_9);
    expect(startWindow(POOLISH, bake).from).toBe(plan.steps[0]!.startAt);
  });

  it('follows the recipe data', () => {
    const r = withFridge(600, 900);
    expect(maximumLeadMinutes(r)).toBe(1793 - 1440 + 900);
    expect(startWindow(r, at(20, 12)).to).toBe(at(20, 12) - (1313 - 960 + 600) * MIN);
  });
});

describe('suggestedStart (FR-006)', () => {
  it.each([
    ['lunch', 12, 30, at(16, 7, 0)],
    ['early dinner', 18, 0, at(16, 12, 7)],
    ['dinner', 19, 30, at(16, 13, 37)],
  ])('the day before a %s bake it is the FR-006 table time', (_name, h, m, expected) => {
    const now = at(14, 9);
    expect(suggestedStart(POOLISH, at(17, h, m), now)).toBe(expected);
  });

  it('Wednesday lunch at Monday 9 am: Tuesday 7:00 am, not 6:37 am (edge case)', () => {
    expect(suggestedStart(POOLISH, at(18, 12, 30), MON_9)).toBe(at(17, 7, 0));
  });

  it('Tuesday dinner at Monday 9 am: today at 1:37 pm (User Story 3)', () => {
    expect(suggestedStart(POOLISH, at(17, 19, 30), MON_9)).toBe(at(16, 13, 37));
  });

  it('is never before now (rounded up to the minute) when now is inside the window', () => {
    const now = at(16, 15, 0) + 20_000;
    expect(suggestedStart(POOLISH, at(17, 19, 30), now)).toBe(at(16, 15, 1));
  });

  it('a window starting after 10 pm and running into the morning gives 7:00 am', () => {
    const r = withFridge(960, 1800); // max lead 2153 min = 35 hr 53 min
    const bake = at(18, 12, 30); // Wednesday lunch: window Tuesday 0:37 am to 2:37 pm
    expect(startWindow(r, bake).from).toBe(at(17, 0, 37));
    expect(suggestedStart(r, bake, MON_9)).toBe(at(17, 7, 0));
  });

  it('includes both ends of the day range', () => {
    const bake = at(18, 18, 0); // Wednesday early dinner: window Tuesday 12:07 pm to 8:07 pm
    expect(suggestedStart(POOLISH, bake, MON_9, { from: 7 * 60, to: 12 * 60 + 7 })).toBe(at(17, 12, 7));
    expect(suggestedStart(POOLISH, bake, MON_9, { from: 20 * 60 + 7, to: 22 * 60 })).toBe(at(17, 20, 7));
  });

  it('a window wholly outside the day range gives its end nearer to that range', () => {
    const bake = at(18, 18, 0); // window Tuesday 12:07 pm to 8:07 pm
    // 7:00 to 10:07 am: 12:07 pm is 2 hours after it, 8:07 pm is 10 hr 53 min before the next one.
    expect(suggestedStart(POOLISH, bake, MON_9, { from: 7 * 60, to: 10 * 60 + 7 })).toBe(at(17, 12, 7));
    // 10:07 to 11:30 pm: 8:07 pm is 2 hours before it.
    expect(suggestedStart(POOLISH, bake, MON_9, { from: 22 * 60 + 7, to: 23 * 60 + 30 })).toBe(at(17, 20, 7));
  });

  it('a tie between the two ends goes to the earlier one', () => {
    const bake = at(18, 18, 0); // window Tuesday 12:07 pm to 8:07 pm
    // 4:07 am: 12:07 pm is 8 hours after it, 8:07 pm is 8 hours before the next day's.
    expect(suggestedStart(POOLISH, bake, MON_9, { from: 4 * 60 + 7, to: 4 * 60 + 7 })).toBe(at(17, 12, 7));
    expect(suggestedStart(POOLISH, bake, MON_9, { from: 4 * 60 + 6, to: 4 * 60 + 6 })).toBe(at(17, 20, 7));
  });

  it('a too-soon bake (never asked) still answers, with the end of the window', () => {
    const bake = at(16, 19, 30);
    expect(suggestedStart(POOLISH, bake, MON_9)).toBe(startWindow(POOLISH, bake).to);
  });
});

describe('the start alarm (FR-008, FR-009)', () => {
  it('rings at the start, with a heads-up 30 minutes before when that is still ahead', () => {
    const start = at(16, 13, 37);
    expect(startAlarmPlan(start, MON_9)).toEqual({ at: start, headsUpAt: start - 30 * MIN });
    expect(startAlarmPlan(start, start - 30 * MIN)).toEqual({ at: start });
    expect(startAlarmPlan(start, start - 20 * MIN)).toEqual({ at: start });
    expect(startAlarmPlan(start, start - 31 * MIN)).toEqual({ at: start, headsUpAt: start - 30 * MIN });
  });

  it('says it is time to start and names the recipe’s first step', () => {
    expect(startAlarmText(POOLISH)).toEqual({
      title: 'Time to start your pizza dough.',
      body: 'Open to begin: Mix the poolish.',
      headsUpText: 'Pizza dough: start in 30 minutes.',
    });
    const other: Recipe = { ...POOLISH, steps: [{ ...POOLISH.steps[0]!, title: 'Mix the starter' }, ...POOLISH.steps.slice(1)] };
    expect(startAlarmText(other).body).toBe('Open to begin: Mix the starter.');
  });

  it('starting at the suggested time gives spec 009’s fridge for that start (Wednesday lunch: 23 hr 37 min)', () => {
    const start = suggestedStart(POOLISH, at(18, 12, 30), MON_9);
    const plan = buildPlan(POOLISH, { size: 14, pizzas: 4, day: '2026-11-18', time: 'lunch' }, start);
    expect(plan.longRestMinutes).toBe(23 * 60 + 37);
    expect(plan.steps[0]!.startAt).toBe(start);
    expect(plan.status).toBe('ok');
  });
});
