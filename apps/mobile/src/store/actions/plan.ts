// Spec 008 T061 (FR-001, FR-002, FR-004; specs 003 and 006): the planning wizard's actions, as the
// web app's src/state/actions/plan.ts. The answers so far live in `state.wizard` and are saved with
// the rest of the state; nothing is built until Make my plan, which uses the shared engine with
// DEFAULT_RECIPE. All rules come from @pizza/domain; this file only moves state.
import { type TimeChoiceId } from '@pizza/domain/choices';
import { earliestReady, type EarliestReady } from '@pizza/domain/earliest';
import { findMeal, mealLists, type MealLists, type MealOption } from '@pizza/domain/meals';
import { DEFAULT_RECIPE } from '@pizza/domain/recipes';
import { buildPlan, formatClock, type Request } from '@pizza/domain/schedule';
import { localDateOf, type Instant } from '@pizza/domain/time';
import { nextSlide as slideAfter, prevSlide as slideBefore, sanitizeDraft, type Draft } from '@pizza/domain/wizard';
import type { DoughAlarm } from '../../../modules/dough-alarm';
import type { Clock } from '../../platform/clock';
import type { AppState, WizardState } from '../state';
import type { Store } from '../store';
import { explainFirst, openStepsNow } from './permissions';
import { cancelStartAlarm } from './start-alarm';
import type { StepDeps } from './steps';

export interface PlanDeps {
  store: Store;
  clock: Clock;
  /** With the module, making a different plan cancels the old plan's start alarm (spec 011 FR-010). */
  alarm?: DoughAlarm;
}

const DAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'] as const;

/** "Saturday 7:30 pm" (the too-soon banner). */
export function dayTime(instant: Instant): string {
  return `${DAY_NAMES[new Date(instant).getDay()]} ${formatClock(instant)}`;
}

/** Spec 011: the meals the "when" question offers now (engine: first three, then Later). */
export function mealsNow(now: Instant): MealLists {
  return mealLists(DEFAULT_RECIPE, now);
}

/** The chosen meal, when it is still offered (too soon or past the Later range: none, FR-013). */
export function chosenMeal(state: AppState, now: Instant): MealOption | null {
  const { day, time } = state.wizard;
  return day === undefined || time === undefined ? null : findMeal(mealsNow(now), day, time);
}

/** The chosen meal is one of the first list's. */
function inFirstList(state: AppState, now: Instant): boolean {
  const { day, time } = state.wizard;
  return mealsNow(now).first.some((m) => m.day === day && m.time.id === time);
}

/** The Later list shows: opened, or the chosen meal is in it (Back from the schedule). */
export function laterOpen(state: AppState, now: Instant): boolean {
  if (state.wizard.later === true) return true;
  return chosenMeal(state, now) !== null && !inFirstList(state, now);
}

/** What the disabled Make my plan button says is missing (spec 003 FR-005). */
export const MEAL_HINT = 'Choose a meal';

function draftOf(w: WizardState): Partial<Record<keyof Draft, unknown>> {
  return { size: w.size, pizzas: w.count };
}

function wizardOf(w: WizardState, d: Draft): WizardState {
  const next: WizardState = { slide: w.slide, size: d.size, count: d.pizzas };
  if (d.day !== null) next.day = d.day;
  if (d.time !== null) next.time = d.time;
  if (w.later === true) next.later = true;
  return next;
}

/** The answers to show (14" and 4 by default), with a meal that is no longer offered cleared (FR-013). */
export function currentDraft(state: AppState, now: Instant): Draft {
  const d = sanitizeDraft(draftOf(state.wizard), []);
  const meal = chosenMeal(state, now);
  return meal === null ? d : { ...d, day: meal.day, time: meal.time.id };
}

function complete(d: Draft): d is Draft & Request {
  return d.day !== null && d.time !== null;
}

/** The earliest bake the dough can be ready for, from now. */
export function earliest(now: Instant): EarliestReady {
  return earliestReady(DEFAULT_RECIPE, now, localDateOf(now));
}

/** Change one or more answers. Only the wizard changes; the plan is built by makePlan (spec 003 FR-006). */
export function setAnswer({ store, clock }: PlanDeps, patch: Partial<Draft>): void {
  const now = clock.now();
  store.dispatch((s) => ({ ...s, wizard: wizardOf(s.wizard, { ...currentDraft(s, now), ...patch }) }));
}

/** Spec 011: one tap picks a meal (a day and a meal time). */
export function chooseMeal(deps: PlanDeps, day: string, time: TimeChoiceId): void {
  setAnswer(deps, { day, time });
}

/** Later (spec 011 FR-003): every meal up to the end of the 5th day after today. */
export function showLater({ store }: PlanDeps): void {
  store.dispatch((s) => ({ ...s, wizard: { ...s.wizard, later: true } }));
}

/** Fewer days, or the phone's back action: the first list again, keeping a choice only if it is in it. */
export function hideLater({ store, clock }: PlanDeps): void {
  const now = clock.now();
  store.dispatch((s) => {
    const { later: _open, day, time, ...rest } = s.wizard;
    const keep = inFirstList(s, now);
    return { ...s, wizard: keep && day !== undefined && time !== undefined ? { ...rest, day, time } : rest };
  });
}

export function nextSlide({ store }: PlanDeps): void {
  store.dispatch((s) => ({ ...s, wizard: { ...s.wizard, slide: slideAfter(s.wizard.slide) } }));
}

export function prevSlide({ store }: PlanDeps): void {
  store.dispatch((s) => ({ ...s, wizard: { ...s.wizard, slide: slideBefore(s.wizard.slide) } }));
}

/**
 * Make my plan: build the plan from the answers with the shared engine and show the schedule. Nothing
 * happens until an offered meal is chosen (a too-soon meal is never offered). Making it again (after Change choices) keeps the steps done and
 * a running rest, and clears the ticks only when the size or the count changed (spec 003 FR-022).
 */
export function makePlan({ store, clock, alarm }: PlanDeps): void {
  const now = clock.now();
  const state = store.getState();
  const d = currentDraft(state, now);
  if (!complete(d)) return;
  const plan = buildPlan(DEFAULT_RECIPE, { size: d.size, pizzas: d.pizzas, day: d.day, time: d.time }, now);
  store.dispatch((s) => {
    const prev = s.plan?.request;
    const sameAmounts = prev !== undefined && prev.size === plan.request.size && prev.pizzas === plan.request.pizzas;
    return {
      ...s,
      plan: { recipe: plan.recipe.id, request: plan.request, bakeAt: plan.bakeAt, longRestMinutes: plan.longRestMinutes },
      ticked: sameAmounts ? s.ticked : [],
      screen: 'schedule',
      wizard: { slide: 1 },
    };
  });
  // Spec 011 FR-010: a plan made again (with or without changes) ends the start alarm; Set an alarm
  // sets a new one after this.
  if (alarm !== undefined) void cancelStartAlarm({ store, alarm });
}

/** The too-soon banner's one tap: the earliest day and time, then Make my plan (spec 001 FR-013). */
export function chooseEarliest(deps: PlanDeps): void {
  const now = deps.clock.now();
  const e = earliest(now);
  const s = deps.store.getState();
  // On the schedule the answers start from the plan, so the size and the count stay.
  if (s.screen !== 'wizard' && s.plan !== undefined) {
    const r = s.plan.request;
    deps.store.dispatch((x) => ({ ...x, wizard: { slide: 3, size: r.size, count: r.pizzas, day: r.day, time: r.time } }));
  }
  setAnswer(deps, { day: e.day, time: e.time.id });
  makePlan(deps);
}

/** Change choices: the wizard on its first question with the plan's answers chosen (spec 003 FR-022). */
export function changeChoices({ store }: PlanDeps, slide: WizardState['slide'] = 1): void {
  store.dispatch((s) => {
    if (s.plan === undefined) return { ...s, screen: 'wizard' };
    const r = s.plan.request;
    return { ...s, screen: 'wizard', wizard: { slide, size: r.size, count: r.pizzas, day: r.day, time: r.time } };
  });
}

/** Back to my plan: the schedule as it was, the unfinished edits dropped. */
export function cancelChange({ store }: PlanDeps): void {
  store.dispatch((s) => (s.plan === undefined ? s : { ...s, screen: 'schedule', wizard: { slide: 1 } }));
}

/** Tick or untick an ingredient on the schedule (saved in state.ticked). */
export function toggleTick({ store }: PlanDeps, id: string): void {
  store.dispatch((s) => ({ ...s, ticked: s.ticked.includes(id) ? s.ticked.filter((t) => t !== id) : [...s.ticked, id] }));
}

/**
 * Start step-by-step: the first step on a fresh plan; with steps under way, the step the cook was on
 * (the web opens the first step not done). The first time, the permissions explanation comes first
 * (Story 5, FR-026); the schedule asks the too-early question before a first start (Story 6).
 */
export function openSteps(deps: StepDeps): Promise<void> {
  // Spec 011: starting by hand means the start alarm is no longer needed.
  if (deps.store.getState().progress === undefined) void cancelStartAlarm(deps);
  return explainFirst(deps, () => openStepsNow(deps));
}
