// The poolish recipe as data (spec 007). Values and wording are exactly those of
// specs/001-pizza-dough-planner/data-model.md and design/reference/copy.md.
// Only type imports, so Node can load this file with type stripping (scripts/export-step-ids.mjs).

import type { Recipe } from '../recipe';

export const POOLISH: Recipe = {
  id: 'poolish',
  groups: ['Poolish', 'Final dough'],
  ingredients: [
    { id: 'p-water', group: 'Poolish', name: 'Water', grams: 200 },
    { id: 'p-honey', group: 'Poolish', name: 'Honey', grams: 5 },
    { id: 'p-yeast', group: 'Poolish', name: 'Yeast', grams: 5 },
    { id: 'p-flour', group: 'Poolish', name: '00 flour', grams: 200 },
    { id: 'f-manitoba', group: 'Final dough', name: 'Manitoba (bread) flour', grams: 300 },
    { id: 'f-flour', group: 'Final dough', name: '00 flour (or all-purpose)', grams: 200 },
    { id: 'f-water', group: 'Final dough', name: 'Water', grams: 300 },
    { id: 'f-salt', group: 'Final dough', name: 'Salt', grams: 20 },
  ],
  referenceTotalGrams: 1230,
  ballGrams: { 12: 280, 14: 310, 16: 350 },
  steps: [
    {
      id: 'poolish-mix',
      title: 'Mix the poolish',
      instruction:
        'Mix the poolish ingredients by hand for 2 to 3 minutes. Stop when no dry flour is left.',
      kind: 'active',
      minutes: 3,
      uses: ['p-water', 'p-honey', 'p-yeast', 'p-flour'],
    },
    {
      id: 'poolish-rest-open',
      title: 'Rest uncovered',
      instruction: 'Leave the poolish uncovered for 15 minutes.',
      kind: 'wait',
      minutes: 15,
      uses: [],
    },
    {
      id: 'poolish-rest-sealed',
      title: 'Seal it and rest',
      instruction: 'Seal the container and rest it at room temperature for 1 hour.',
      kind: 'wait',
      minutes: 60,
      uses: [],
    },
    {
      id: 'poolish-fridge',
      title: 'Into the fridge',
      instruction:
        'Put the sealed poolish in the fridge for 16 to 24 hours. Do not go past 24 hours.',
      kind: 'wait',
      minutes: 1080,
      range: [960, 1440],
      uses: [],
    },
    {
      id: 'poolish-warm',
      title: 'Poolish out of the fridge',
      instruction: 'Take the poolish out 1 hour before you mix. It warms up while you wait.',
      kind: 'wait',
      minutes: 60,
      uses: [],
    },
    {
      id: 'final-flours',
      title: 'Add the flours',
      instruction: 'Add the Manitoba flour and the 00 flour to the poolish.',
      kind: 'active',
      minutes: 5,
      uses: ['f-manitoba', 'f-flour'],
    },
    {
      id: 'final-water',
      title: 'Add the salt water slowly',
      instruction:
        'Stir the salt into the water, then pour it in a little at a time. Mix slowly after each part.',
      kind: 'active',
      minutes: 5,
      uses: ['f-water', 'f-salt'],
    },
    {
      id: 'final-mix',
      title: 'Mix the dough',
      instruction: 'Mix for 10 to 15 minutes, until the dough comes together.',
      kind: 'active',
      minutes: 15,
      uses: [],
    },
    {
      id: 'final-work',
      title: 'Work the dough into a ball',
      instruction: 'Work the dough on the counter until no lumps are left. Shape it into a ball.',
      kind: 'active',
      minutes: 10,
      uses: [],
    },
    {
      id: 'final-oil-rest',
      title: 'Oil the surface and rest',
      instruction: 'Oil the work surface and set the dough on it. Rest it uncovered for 15 minutes.',
      kind: 'wait',
      minutes: 15,
      uses: [],
    },
    {
      id: 'final-form',
      title: 'Form a smooth ball',
      instruction:
        'Slap the top and free the dough with a spatula. Form a smooth ball in a bowl and oil the top.',
      kind: 'active',
      minutes: 5,
      uses: [],
    },
    {
      id: 'final-bulk',
      title: 'Cover with a towel and rest',
      instruction: 'Cover the bowl with a towel. Rest it for 1 hour.',
      kind: 'wait',
      minutes: 60,
      uses: [],
    },
    {
      id: 'final-portion',
      title: 'Cut into balls',
      instruction: 'Cut the dough into balls of the weight shown for your pizza size.',
      kind: 'active',
      minutes: 10,
      uses: [],
      usesBallWeight: true,
    },
    {
      id: 'final-proof',
      title: 'Cover and rest',
      instruction:
        'Cover the balls and rest them for 1 to 2 hours before baking. The plan ends at bake time.',
      kind: 'wait',
      minutes: 90,
      range: [60, 120],
      uses: [],
    },
  ],
  longRest: 'poolish-fridge',
  parts: [
    { id: 'poolish', title: 'Part 1: Poolish', note: 'Mix the poolish by hand.', label: 'Poolish', last: 'poolish-mix' },
    {
      id: 'rest-poolish',
      title: 'Part 2: Rest',
      note: 'On the counter, in the fridge, then out for 1 hr.',
      label: 'Rest',
      last: 'poolish-warm',
    },
    {
      id: 'make-dough',
      title: 'Part 3: Make the final dough',
      note: 'Flours, salt water, mix and work into a ball.',
      label: 'Final dough',
      last: 'final-work',
    },
    {
      id: 'rest-dough',
      title: 'Part 4: Rest',
      note: 'Rest, shape, cut and prove until bake time.',
      label: 'Final rest',
      last: 'final-proof',
    },
  ],
};
