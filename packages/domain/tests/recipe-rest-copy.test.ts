import { describe, expect, it } from 'vitest';
import type { Recipe, RecipeStep } from '../src/recipe';
import { checkRecipe } from '../src/recipe-check';
import { POOLISH } from '../src/recipes';
import { SAMPLE, SAMPLE_WITH_LONG_REST } from './helpers/sample-recipe';

// Spec 008 data-model.md §1.1: every waiting step carries its rest copy, and every step after the
// first says how it is named when it comes next. A recipe may end on an active step.

function withStep(recipe: Recipe, index: number, change: (s: RecipeStep) => RecipeStep): Recipe {
  return { ...recipe, steps: recipe.steps.map((s, i) => (i === index ? change(s) : s)) };
}

describe('recipe rest copy (spec 008)', () => {
  it('passes for poolish and both test-only sample recipes', () => {
    expect(checkRecipe(POOLISH)).toEqual([]);
    expect(checkRecipe(SAMPLE)).toEqual([]);
    expect(checkRecipe(SAMPLE_WITH_LONG_REST)).toEqual([]);
  });

  it('accepts a recipe whose last step is active', () => {
    expect(SAMPLE.steps.at(-1)!.kind).toBe('active');
    expect(checkRecipe(SAMPLE)).toEqual([]);
  });

  it('reports a waiting step without rest copy', () => {
    const fridge = POOLISH.steps.findIndex((s) => s.id === 'poolish-fridge');
    const problems = checkRecipe(withStep(POOLISH, fridge, ({ rest: _rest, ...s }) => s));
    expect(problems).toHaveLength(1);
    expect(problems[0]).toMatch(/poolish-fridge.*rest/);
  });

  it('reports a waiting step with an empty nowSentence or endText', () => {
    const blankNow = checkRecipe(withStep(POOLISH, 1, (s) => ({ ...s, rest: { nowSentence: '', endText: 'Over.' } })));
    expect(blankNow.join(' ')).toMatch(/poolish-rest-open.*nowSentence/);
    const blankEnd = checkRecipe(withStep(POOLISH, 1, (s) => ({ ...s, rest: { nowSentence: 'Leave it.', endText: ' ' } })));
    expect(blankEnd.join(' ')).toMatch(/poolish-rest-open.*endText/);
  });

  it('reports a step after the first without nextText', () => {
    const problems = checkRecipe(withStep(POOLISH, 5, ({ nextText: _next, ...s }) => s));
    expect(problems).toHaveLength(1);
    expect(problems[0]).toMatch(/final-flours.*nextText/);
  });

  it('does not need nextText on the first step', () => {
    expect(POOLISH.steps[0]!.nextText).toBeUndefined();
    expect(checkRecipe(withStep(POOLISH, 0, (s) => ({ ...s, nextText: 'mix the poolish' })))).toEqual([]);
  });

  it('gives every poolish rest the approved words (contracts/alarm-copy.md)', () => {
    const rests = POOLISH.steps.filter((s) => s.kind === 'wait').map((s) => [s.id, s.rest]);
    expect(rests).toEqual([
      ['poolish-rest-open', { nowSentence: 'Leave it uncovered at room temperature.', endText: 'Uncovered rest is over.' }],
      ['poolish-rest-sealed', { nowSentence: 'Seal the container and leave it at room temperature.', endText: 'Sealed rest is over.' }],
      ['poolish-fridge', { nowSentence: 'Put the sealed poolish in the fridge.', endText: 'Fridge rest is over.' }],
      ['poolish-warm', { nowSentence: 'Leave the poolish on the counter to warm up.', endText: 'Poolish is ready.' }],
      ['final-oil-rest', { nowSentence: 'Leave the dough uncovered on the oiled surface.', endText: 'The dough has rested.' }],
      ['final-bulk', { nowSentence: 'Leave the bowl covered with the towel.', endText: 'The dough has risen.' }],
      ['final-proof', { nowSentence: 'Leave the balls covered.', endText: 'Your dough balls are ready.' }],
    ]);
  });

  it('names every poolish step after the first as it comes next', () => {
    expect(Object.fromEntries(POOLISH.steps.slice(1).map((s) => [s.id, s.nextText]))).toEqual({
      'poolish-rest-open': 'leave it uncovered for 15 minutes',
      'poolish-rest-sealed': 'seal it and rest 1 hour',
      'poolish-fridge': 'put it in the fridge',
      'poolish-warm': 'take the poolish out of the fridge',
      'final-flours': 'add the flours',
      'final-water': 'add the salt water slowly',
      'final-mix': 'mix the dough',
      'final-work': 'work the dough into a ball',
      'final-oil-rest': 'oil the surface and rest',
      'final-form': 'form a smooth ball',
      'final-bulk': 'cover with a towel and rest',
      'final-portion': 'cut into balls',
      'final-proof': 'cover and rest',
    });
  });
});
