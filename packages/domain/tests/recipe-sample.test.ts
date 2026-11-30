import { describe, expect, it } from 'vitest';
import { scaleIngredients } from '../src/amounts';
import { longestPrepMinutes, plannedPrepMinutes, shortestPrepMinutes } from '../src/earliest';
import { progressCrumbs } from '../src/progress';
import { checkRecipe } from '../src/recipe-check';
import { buildPlan, minimumLeadMinutes, planParts, type Request } from '../src/schedule';
import { planFromSaved } from '../src/saved';
import { SAMPLE, SAMPLE_WITH_LONG_REST } from './helpers/sample-recipe';

// Spec 007 US4 / FR-010 / SC-005: the engine plans a recipe unlike poolish with no rule change.
const NOW = new Date(2026, 10, 15, 10, 0).getTime(); // Sunday 15 Nov 2026, 10:00
const REQ: Request = { size: 12, pizzas: 2, day: '2026-11-17', time: 'dinner' }; // Tuesday 19:30
const at = (h: number, m: number): number => new Date(2026, 10, 17, h, m).getTime();

describe('a recipe with no long rest', () => {
  it('is consistent', () => {
    expect(checkRecipe(SAMPLE)).toEqual([]);
  });

  it('scales its own ingredients from its own reference batch: 2 x 12 in = 500 g, half the batch', () => {
    const plan = buildPlan(SAMPLE, REQ, NOW);
    expect(plan.ballGrams).toBe(250);
    expect(plan.totalGrams).toBe(500);
    expect(scaleIngredients(SAMPLE, 500).map((i) => [i.id, i.group, i.grams])).toEqual([
      ['s-yeast', 'Starter', 10],
      ['d-flour', 'Dough', 300],
      ['d-water', 'Dough', 190],
    ]);
    expect(plan.steps[0]!.amounts.map((a) => a.id)).toEqual(['s-yeast', 'd-flour', 'd-water']);
    expect(plan.steps[2]!.usesBallWeight).toBe(true);
  });

  it('back-times its five steps from the bake time', () => {
    const plan = buildPlan(SAMPLE, REQ, NOW);
    expect(plan.steps.map((s) => [s.id, s.startAt, s.endAt])).toEqual([
      ['mix', at(16, 0), at(16, 10)],
      ['rise', at(16, 10), at(18, 10)],
      ['shape', at(18, 10), at(18, 25)],
      ['proof', at(18, 25), at(19, 25)],
      ['stretch', at(19, 25), at(19, 30)],
    ]);
    expect(plan.longRestMinutes).toBe(0);
    expect(plan.status).toBe('ok');
  });

  it('has one preparation length: shortest, planned and longest are all 210 min', () => {
    expect(minimumLeadMinutes(SAMPLE)).toBe(210);
    expect(shortestPrepMinutes(SAMPLE)).toBe(210);
    expect(plannedPrepMinutes(SAMPLE)).toBe(210);
    expect(longestPrepMinutes(SAMPLE)).toBe(210);
  });

  it('shows its own two parts and breadcrumb labels', () => {
    const plan = buildPlan(SAMPLE, REQ, NOW);
    expect(planParts(plan).map((p) => [p.title, p.steps.map((s) => s.id), p.minutes])).toEqual([
      ['Part 1: Make', ['mix', 'rise'], 130],
      ['Part 2: Finish', ['shape', 'proof', 'stretch'], 80],
    ]);
    expect(progressCrumbs(plan, 3).map((c) => [c.label, c.state])).toEqual([
      ['Make', 'done'],
      ['Finish', 'now'],
    ]);
  });

  it('refuses a long-rest length, since it has no long rest', () => {
    expect(() => buildPlan(SAMPLE, REQ, NOW, { longRestMinutes: 100 })).toThrow(RangeError);
  });

  it('rebuilds the same plan from saved inputs', () => {
    const plan = buildPlan(SAMPLE, REQ, NOW);
    const again = planFromSaved({ recipe: SAMPLE, request: REQ, bakeAt: plan.bakeAt, longRestMinutes: 0 }, NOW);
    expect(again.steps).toEqual(plan.steps);
    expect(again.recipe).toBe(SAMPLE);
  });
});

describe('the same recipe with its rise as the long rest (90 to 180 min)', () => {
  it('is consistent and ranges its preparation by the rise alone', () => {
    expect(checkRecipe(SAMPLE_WITH_LONG_REST)).toEqual([]);
    expect(minimumLeadMinutes(SAMPLE_WITH_LONG_REST)).toBe(180);
    expect(shortestPrepMinutes(SAMPLE_WITH_LONG_REST)).toBe(180);
    expect(plannedPrepMinutes(SAMPLE_WITH_LONG_REST)).toBe(210);
    expect(longestPrepMinutes(SAMPLE_WITH_LONG_REST)).toBe(270);
  });

  it('plans the rise at the longest length that fits, or at a given length within its range', () => {
    // Spec 009: far from the bake, the long rest takes its range's top (180), not its planned 120.
    expect(buildPlan(SAMPLE_WITH_LONG_REST, REQ, NOW).longRestMinutes).toBe(180);
    const long = buildPlan(SAMPLE_WITH_LONG_REST, REQ, NOW, { longRestMinutes: 150 });
    expect(long.steps[1]!.endAt - long.steps[1]!.startAt).toBe(150 * 60_000);
    expect(long.steps[0]!.startAt).toBe(at(15, 30));
    expect(() => buildPlan(SAMPLE_WITH_LONG_REST, REQ, NOW, { longRestMinutes: 200 })).toThrow(
      'longRestMinutes must be an integer from 90 to 180',
    );
  });
});
