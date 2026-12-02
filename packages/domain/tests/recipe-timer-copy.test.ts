import { describe, expect, it } from 'vitest';
import type { Recipe, RecipeStep } from '../src/recipe';
import { checkRecipe } from '../src/recipe-check';
import { POOLISH } from '../src/recipes';
import { SAMPLE, SAMPLE_WITH_LONG_REST } from './helpers/sample-recipe';

// Spec 010 data-model.md §1.1: timer words on every step that offers a timer (hands-on, 2 minutes
// or more) and nowhere else. The poolish words are contracts/work-timer-copy.md (draft).

function withStep(recipe: Recipe, id: string, change: (s: RecipeStep) => RecipeStep): Recipe {
  return { ...recipe, steps: recipe.steps.map((s) => (s.id === id ? change(s) : s)) };
}

describe('recipe timer copy (spec 010)', () => {
  it('passes for poolish and both test-only sample recipes', () => {
    expect(checkRecipe(POOLISH)).toEqual([]);
    expect(checkRecipe(SAMPLE)).toEqual([]);
    expect(checkRecipe(SAMPLE_WITH_LONG_REST)).toEqual([]);
  });

  it('reports a hands-on step of 2 minutes or more without timer words', () => {
    const problems = checkRecipe(withStep(POOLISH, 'final-mix', ({ timer: _t, ...s }) => s));
    expect(problems).toHaveLength(1);
    expect(problems[0]).toMatch(/final-mix.*timer/);
  });

  it('reports empty timer words', () => {
    const blankEnd = checkRecipe(withStep(POOLISH, 'final-mix', (s) => ({ ...s, timer: { endText: ' ', doneText: 'Tap Done.' } })));
    expect(blankEnd.join(' ')).toMatch(/final-mix.*endText/);
    const blankDone = checkRecipe(withStep(POOLISH, 'final-mix', (s) => ({ ...s, timer: { endText: 'Up.', doneText: '' } })));
    expect(blankDone.join(' ')).toMatch(/final-mix.*doneText/);
  });

  it('reports timer words on a rest', () => {
    const problems = checkRecipe(
      withStep(POOLISH, 'final-bulk', (s) => ({ ...s, timer: { endText: 'Up.', doneText: 'Tap Done.' } })),
    );
    expect(problems).toHaveLength(1);
    expect(problems[0]).toMatch(/final-bulk.*timer/);
  });

  it('reports timer words on a hands-on step under 2 minutes, which never offers one', () => {
    const problems = checkRecipe(withStep(POOLISH, 'final-mix', (s) => ({ ...s, minutes: 1 })));
    expect(problems).toHaveLength(1);
    expect(problems[0]).toMatch(/final-mix.*timer/);
    const { timer: _t, ...short } = { ...POOLISH.steps.find((s) => s.id === 'final-mix')!, minutes: 1 };
    expect(checkRecipe(withStep(POOLISH, 'final-mix', () => short))).toEqual([]);
  });

  it('gives every poolish hands-on step the words of contracts/work-timer-copy.md', () => {
    const words = POOLISH.steps.filter((s) => s.timer !== undefined).map((s) => [s.id, s.timer]);
    expect(words).toEqual([
      ['poolish-mix', { endText: 'Mixing time is up.', doneText: 'Tap Done when no dry flour is left.' }],
      ['final-flours', { endText: 'Time to check the flours.', doneText: 'Tap Done when both flours are in.' }],
      ['final-water', { endText: 'Time to check the salt water.', doneText: 'Tap Done when all the salt water is mixed in.' }],
      ['final-mix', { endText: 'Mixing time is up.', doneText: 'Tap Done when the dough has come together.' }],
      ['final-work', { endText: 'Working time is up.', doneText: 'Tap Done when no lumps are left.' }],
      ['final-form', { endText: 'Shaping time is up.', doneText: 'Tap Done when the ball is smooth and oiled.' }],
      ['final-portion', { endText: 'Cutting time is up.', doneText: 'Tap Done when every ball is cut.' }],
    ]);
  });
});
