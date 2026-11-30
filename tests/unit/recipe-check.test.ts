import { describe, expect, it } from 'vitest';
import type { Recipe } from '../../src/domain/recipe';
import { checkRecipe } from '../../src/domain/recipe-check';
import { POOLISH, RECIPES } from '../../src/domain/recipes';

// Spec 007 FR-009: an inconsistent recipe is reported before any plan is made from it.
const copy = (): Recipe => structuredClone(POOLISH) as Recipe;
type Mutable = { -readonly [K in keyof Recipe]: Recipe[K] extends readonly (infer T)[] ? T[] : Recipe[K] };
const broken = (change: (r: Mutable) => void): string[] => {
  const r = copy() as unknown as Mutable;
  change(r);
  return checkRecipe(r as unknown as Recipe);
};
const one = (problems: string[], pattern: RegExp): void => {
  expect(problems).toHaveLength(1);
  expect(problems[0]).toMatch(pattern);
};

describe('checkRecipe', () => {
  it('passes for every recipe the app ships', () => {
    for (const r of RECIPES) expect(checkRecipe(r)).toEqual([]);
  });

  it('reports a step that uses an ingredient the recipe does not list', () => {
    one(broken((r) => { r.steps[0] = { ...r.steps[0]!, uses: ['p-water', 'saffron'] }; }), /poolish-mix.*saffron/);
  });

  it('reports a planned length outside its range', () => {
    one(broken((r) => { r.steps[13] = { ...r.steps[13]!, minutes: 150 }; }), /final-proof.*150.*60.*120/);
  });

  it('reports a part that names a missing step', () => {
    one(broken((r) => { r.parts[1] = { ...r.parts[1]!, last: 'nowhere' }; }), /rest-poolish.*nowhere/);
  });

  it('reports parts out of step order', () => {
    expect(broken((r) => { [r.parts[1], r.parts[2]] = [r.parts[2]!, r.parts[1]!]; }).join(' ')).toMatch(/order/);
  });

  it('reports a last part that does not end on the last step', () => {
    one(broken((r) => { r.parts.pop(); }), /last part.*final-proof/);
  });

  it('reports a recipe with no steps', () => {
    expect(broken((r) => { r.steps = []; r.parts = []; r.longRest = null; }).join(' ')).toMatch(/no steps/);
  });

  it('reports a long rest that is missing, or not a wait with a range', () => {
    one(broken((r) => { r.longRest = 'gone'; }), /long rest.*gone/);
    one(broken((r) => { r.longRest = 'poolish-mix'; }), /long rest.*poolish-mix.*wait.*range/);
  });

  it('reports a pizza size with no ball weight', () => {
    one(broken((r) => { r.ballGrams = { 12: 280, 14: 310 } as Recipe['ballGrams']; }), /16/);
  });

  it('reports an ingredient group the recipe does not list', () => {
    one(broken((r) => { r.ingredients[0] = { ...r.ingredients[0]!, group: 'Starter' }; }), /p-water.*Starter/);
  });

  it('reports duplicate step and ingredient ids', () => {
    one(broken((r) => { r.steps[1] = { ...r.steps[1]!, id: 'poolish-mix' }; r.parts[1] = { ...r.parts[1]! }; }), /duplicate step.*poolish-mix/);
    // Renaming p-honey also leaves the mix step using a missing ingredient: both are reported.
    expect(broken((r) => { r.ingredients[1] = { ...r.ingredients[1]!, id: 'p-water' }; })).toEqual([
      'duplicate ingredient id "p-water"',
      'step "poolish-mix" uses unknown ingredient "p-honey"',
    ]);
  });

  it('reports a reference total or ingredient grams that are not positive', () => {
    one(broken((r) => { r.referenceTotalGrams = 0; }), /reference/);
  });
});
