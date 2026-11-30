// Every recipe the planner knows. Only poolish ships (constitution XI; spec 007).
import type { Recipe } from '../recipe';
import { POOLISH } from './poolish';

export { POOLISH };

export const RECIPES: readonly Recipe[] = [POOLISH];

/** The recipe used when nothing names one: new plans, share links and saved data from before spec 007. */
export const DEFAULT_RECIPE: Recipe = POOLISH;

export function recipeById(id: string): Recipe | null {
  return RECIPES.find((r) => r.id === id) ?? null;
}
