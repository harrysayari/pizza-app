// Spec 007 US4: a test-only recipe unlike poolish (other groups, ingredients, step ids and parts, and no long
// rest). It is never offered to cooks: nothing under src/ imports it.
import type { Recipe } from '../../src/recipe';

export const SAMPLE: Recipe = {
  id: 'sample-same-day',
  groups: ['Starter', 'Dough'],
  ingredients: [
    { id: 's-yeast', group: 'Starter', name: 'Yeast', grams: 20 },
    { id: 'd-flour', group: 'Dough', name: 'Flour', grams: 600 },
    { id: 'd-water', group: 'Dough', name: 'Water', grams: 380 },
  ],
  referenceTotalGrams: 1000,
  ballGrams: { 12: 250, 14: 300, 16: 400 },
  steps: [
    { id: 'mix', title: 'Mix', instruction: 'Mix everything.', kind: 'active', minutes: 10, uses: ['s-yeast', 'd-flour', 'd-water'], timer: { endText: 'Mixing time is up.', doneText: 'Tap Done when it is mixed.' } },
    { id: 'rise', title: 'Rise', instruction: 'Let it rise for 2 hours.', kind: 'wait', minutes: 120, uses: [], nextText: 'let it rise', rest: { nowSentence: 'Let it rise.', endText: 'Rise is over.' } },
    { id: 'shape', title: 'Shape', instruction: 'Shape the balls.', kind: 'active', minutes: 15, uses: [], usesBallWeight: true, nextText: 'shape the balls', timer: { endText: 'Shaping time is up.', doneText: 'Tap Done when the balls are shaped.' } },
    { id: 'proof', title: 'Proof', instruction: 'Proof for 1 hour.', kind: 'wait', minutes: 60, uses: [], nextText: 'proof the balls', rest: { nowSentence: 'Leave the balls to proof.', endText: 'Proof is over.' } },
    { id: 'stretch', title: 'Stretch', instruction: 'Stretch and top.', kind: 'active', minutes: 5, uses: [], nextText: 'stretch and top', timer: { endText: 'Stretching time is up.', doneText: 'Tap Done when it is topped.' } },
  ],
  longRest: null,
  parts: [
    { id: 'make', title: 'Part 1: Make', note: 'Mix and rise.', label: 'Make', last: 'rise' },
    { id: 'finish', title: 'Part 2: Finish', note: 'Shape, proof and stretch.', label: 'Finish', last: 'stretch' },
  ],
};

/** The same dough with its rise as a long rest of 90 to 180 minutes. */
export const SAMPLE_WITH_LONG_REST: Recipe = {
  ...SAMPLE,
  id: 'sample-long-rise',
  steps: SAMPLE.steps.map((s) => (s.id === 'rise' ? { ...s, range: [90, 180] as const } : s)),
  longRest: 'rise',
};
