// What a recipe is (spec 007): one dough the planner can schedule, as data. The recipes themselves
// live in ./recipes/. Pure types and one display rule: no DOM, storage or clock.

import type { PizzaSize } from './choices';

export type StepKind = 'active' | 'wait';

export interface RecipeIngredient {
  id: string;
  /** One of the recipe's `groups`. */
  group: string;
  name: string;
  /** Grams in the recipe's reference batch. */
  grams: number;
}

export interface RecipeStep {
  id: string;
  title: string;
  instruction: string;
  kind: StepKind;
  /** Planning minutes (the default for ranged steps). */
  minutes: number;
  /** Allowed minutes, for steps whose length varies. */
  range?: readonly [number, number];
  /** Ingredient ids this step uses. */
  uses: readonly string[];
  /** True when the step uses the ball weight (portioning). */
  usesBallWeight?: boolean;
  /** Spec 008: what a waiting step's rest screen and alarm say. Required on every wait. */
  rest?: RestCopy;
  /** Spec 008: how the step is named when it comes next ("seal it and rest 1 hour"). Required after the first step. */
  nextText?: string;
  /** Spec 010: the alarm words of a hands-on step's optional timer. Required exactly where a timer is offered. */
  timer?: WorkTimerCopy;
}

/** Spec 008 contracts/alarm-copy.md: the words of one rest. */
export interface RestCopy {
  /** What to do with the dough now, shown when the rest starts. */
  nowSentence: string;
  /** The alarm's first line when the rest is over. */
  endText: string;
}

/** Spec 010 contracts/work-timer-copy.md: the words of one hands-on step's timer alarm. */
export interface WorkTimerCopy {
  /** The alarm's first line: what time is up ("Mixing time is up."). */
  endText: string;
  /** Its second line: tap Done when the step is finished ("Tap Done when the dough has come together."). */
  doneText: string;
}

/** A named run of consecutive steps on the schedule screen, ending at step `last`. */
export interface RecipePart {
  id: string;
  title: string;
  /** One short line saying what happens in this part. */
  note: string;
  /** The step screen's breadcrumb label. */
  label: string;
  last: string;
}

export interface Recipe {
  id: string;
  /** Ingredient groups in display order. */
  groups: readonly string[];
  ingredients: readonly RecipeIngredient[];
  /** Total grams of `ingredients`' reference batch. */
  referenceTotalGrams: number;
  /** Ball weight in grams for every pizza size. */
  ballGrams: Readonly<Record<PizzaSize, number>>;
  steps: readonly RecipeStep[];
  /** Id of the one step whose length the planner chooses within its range, or null. */
  longRest: string | null;
  parts: readonly RecipePart[];
}

export const LONG_WAIT_OVER_MINUTES = 120;

/** A wait counts as long when it exceeds 120 minutes (for poolish, only the fridge step). */
export function isLongWait(step: Pick<RecipeStep, 'kind' | 'minutes'>): boolean {
  return step.kind === 'wait' && step.minutes > LONG_WAIT_OVER_MINUTES;
}

/** The recipe's long-rest step, or null when it has none. */
export function longRestStep(recipe: Recipe): RecipeStep | null {
  return recipe.longRest === null ? null : (recipe.steps.find((s) => s.id === recipe.longRest) ?? null);
}
