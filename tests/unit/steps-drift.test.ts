import { describe, expect, it } from 'vitest';
import { POOLISH } from '../../src/domain/recipes/poolish';
import copy from '../../service/src/steps.json';

// The reminder service keeps its own copy of the step ids and titles (service/src/steps.json).
// Regenerate it with `npm run steps` when the recipe changes.
describe('service/src/steps.json', () => {
  it('matches the recipe steps', () => {
    expect(copy).toEqual(POOLISH.steps.map((s) => ({ id: s.id, title: s.title })));
  });
});
