// Spec 007 FR-009: report an inconsistent recipe before any plan is made from it. Used by the tests
// for every recipe (and the test-only sample); no screen imports it, so it stays out of the page.

import { PIZZA_SIZES } from './choices';
import type { Recipe } from './recipe';
import { offersWorkTimer } from './work-timer';

/** One plain message per problem; an empty list when the recipe is consistent. */
export function checkRecipe(recipe: Recipe): string[] {
  const problems: string[] = [];
  const stepIds = recipe.steps.map((s) => s.id);
  const ingredientIds = new Set<string>();

  if (!(recipe.referenceTotalGrams > 0)) problems.push(`reference total must be positive, got ${recipe.referenceTotalGrams}`);
  for (const size of PIZZA_SIZES) {
    const g = recipe.ballGrams[size];
    if (!(typeof g === 'number' && g > 0)) problems.push(`no ball weight for the ${size} in size`);
  }

  for (const i of recipe.ingredients) {
    if (ingredientIds.has(i.id)) problems.push(`duplicate ingredient id "${i.id}"`);
    ingredientIds.add(i.id);
    if (!recipe.groups.includes(i.group)) problems.push(`ingredient "${i.id}" has group "${i.group}", which is not in groups`);
    if (!(i.grams > 0)) problems.push(`ingredient "${i.id}" must have positive grams, got ${i.grams}`);
  }

  if (recipe.steps.length === 0) problems.push('the recipe has no steps');
  const seen = new Set<string>();
  for (const s of recipe.steps) {
    if (seen.has(s.id)) problems.push(`duplicate step id "${s.id}"`);
    seen.add(s.id);
    for (const u of s.uses) if (!ingredientIds.has(u)) problems.push(`step "${s.id}" uses unknown ingredient "${u}"`);
    if (s.range && (s.minutes < s.range[0] || s.minutes > s.range[1])) {
      problems.push(`step "${s.id}" plans ${s.minutes} min, outside its range ${s.range[0]} to ${s.range[1]}`);
    }
  }

  // Spec 008 data-model.md §1.1: rest words on every wait, nextText on every step after the first.
  recipe.steps.forEach((s, i) => {
    if (s.kind === 'wait') {
      if (s.rest === undefined) problems.push(`waiting step "${s.id}" has no rest words`);
      else {
        if (!s.rest.nowSentence.trim()) problems.push(`waiting step "${s.id}" has an empty rest nowSentence`);
        if (!s.rest.endText.trim()) problems.push(`waiting step "${s.id}" has an empty rest endText`);
      }
    }
    if (i > 0 && !s.nextText?.trim()) problems.push(`step "${s.id}" has no nextText`);
    // Spec 010 data-model.md §1.1: timer words exactly where a timer is offered.
    if (offersWorkTimer(s)) {
      if (s.timer === undefined) problems.push(`hands-on step "${s.id}" offers a timer but has no timer words`);
      else {
        if (!s.timer.endText.trim()) problems.push(`hands-on step "${s.id}" has an empty timer endText`);
        if (!s.timer.doneText.trim()) problems.push(`hands-on step "${s.id}" has an empty timer doneText`);
      }
    } else if (s.timer !== undefined) {
      problems.push(`step "${s.id}" offers no timer but has timer words`);
    }
  });

  if (recipe.longRest !== null) {
    const rest = recipe.steps.find((s) => s.id === recipe.longRest);
    if (!rest) problems.push(`long rest "${recipe.longRest}" is not a step of the recipe`);
    else if (rest.kind !== 'wait' || !rest.range) problems.push(`long rest "${rest.id}" must be a wait with a range`);
  }

  if (recipe.steps.length > 0 && recipe.parts.length === 0) problems.push('the recipe has no parts');
  let previous = -1;
  for (const p of recipe.parts) {
    const at = stepIds.indexOf(p.last);
    if (at === -1) {
      problems.push(`part "${p.id}" ends at "${p.last}", which is not a step of the recipe`);
      continue;
    }
    if (at <= previous) problems.push(`part "${p.id}" is out of step order`);
    previous = Math.max(previous, at);
  }
  const lastPart = recipe.parts.at(-1);
  const lastStep = stepIds.at(-1);
  if (lastPart && lastStep && stepIds.includes(lastPart.last) && lastPart.last !== lastStep) {
    problems.push(`the last part "${lastPart.id}" must end on the last step "${lastStep}"`);
  }
  return problems;
}
