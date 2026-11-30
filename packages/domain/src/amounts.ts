import type { PizzaSize } from './choices';
import type { Recipe } from './recipe';

export interface Ingredient {
  id: string;
  group: string;
  name: string;
  /** Full precision. Round only for display, with formatGrams. */
  grams: number;
}

export function ballGrams(recipe: Recipe, size: PizzaSize): number {
  return recipe.ballGrams[size];
}

/** Recipe grams x (total / reference total, 1230 for poolish), full precision, no allowance for loss. */
export function scaleIngredients(recipe: Recipe, totalGrams: number): Ingredient[] {
  const factor = totalGrams / recipe.referenceTotalGrams;
  return recipe.ingredients.map((i) => ({ id: i.id, group: i.group, name: i.name, grams: i.grams * factor }));
}

/** Display only: whole grams, except under 10 g shown to one decimal. */
export function formatGrams(grams: number): string {
  if (grams < 9.95) return `${grams.toFixed(1)} g`;
  return `${Math.round(grams)} g`;
}

/**
 * Above this total a home stand mixer or mixing bowl is unlikely to hold the dough (about 3 kg).
 * Used only to show a plain note; it never changes an amount.
 */
export const LARGE_BATCH_GRAMS = 3000;

export function isLargeBatch(totalGrams: number): boolean {
  return totalGrams > LARGE_BATCH_GRAMS;
}
