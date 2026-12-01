// Spec 008 T061 (FR-001, FR-002, FR-004; specs 003 and 006): the planning wizard's actions, as the
// web app's src/state/actions/plan.ts. The answers so far live in `state.wizard` and are saved with
// the rest of the state; nothing is built until Make my plan, which uses the shared engine with
// DEFAULT_RECIPE. All rules come from @pizza/domain; this file only moves state.
import { TIME_CHOICES, type TimeChoiceId } from '@pizza/domain/choices';
import { earliestReady, isTooEarly, isTooSoon, type EarliestReady } from '@pizza/domain/earliest';
import { DEFAULT_RECIPE } from '@pizza/domain/recipes';
import { buildPlan, formatClock, type Plan, type Request } from '@pizza/domain/schedule';
import { localDateOf, type Instant } from '@pizza/domain/time';
import { nextSlide as slideAfter, prevSlide as slideBefore, sanitizeDraft, type Draft } from '@pizza/domain/wizard';
import type { DoughAlarm } from '../../../modules/dough-alarm';
import type { Clock } from '../../platform/clock';
import type { AppState, WizardState } from '../state';
import type { Store } from '../store';
import { explainFirst, openStepsNow } from './permissions';
import { dropStaleReminder } from './reminder';
import { startSteps, type StepDeps } from './steps';

export interface PlanDeps {
  store: Store;
  clock: Clock;
  /** With the module, making a different plan cancels the old plan's reminders (FR-030). */
  alarm?: DoughAlarm;
}

export interface OfferedDay {
  /** YYYY-MM-DD */
  value: string;
  /** "Tomorrow" or a short weekday name. */
  label: string;
}

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const;
const DAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'] as const;

/** Tomorrow plus the next six days, by weekday name. Never dates, never a date picker. */
export function offeredDays(now: Instant): OfferedDay[] {
  const t = new Date(now);
  const out: OfferedDay[] = [];
  for (let i = 1; i <= 7; i++) {
    const d = new Date(t.getFullYear(), t.getMonth(), t.getDate() + i, 12);
    out.push({ value: localDateOf(d.getTime()), label: i === 1 ? 'Tomorrow' : WEEKDAYS[d.getDay()]! });
  }
  return out;
}

/** "6:00" style, no am or pm (the time tiles' second line). */
export function timeChoiceSub(id: TimeChoiceId): string {
  const t = TIME_CHOICES.find((c) => c.id === id)!.time;
  const [h, m] = t.split(':') as [string, string];
  return `${Number(h) % 12 === 0 ? 12 : Number(h) % 12}:${m}`;
}

/** "Saturday 7:30 pm" (the too-soon banner). */
export function dayTime(instant: Instant): string {
  return `${DAY_NAMES[new Date(instant).getDay()]} ${formatClock(instant)}`;
}

function draftOf(w: WizardState): Partial<Record<keyof Draft, unknown>> {
  return { size: w.size, pizzas: w.count, day: w.day, time: w.time };
}

function wizardOf(slide: WizardState['slide'], d: Draft): WizardState {
  const w: WizardState = { slide, size: d.size, count: d.pizzas };
  if (d.day !== null) w.day = d.day;
  if (d.time !== null) w.time = d.time;
  return w;
}

/** The answers to show (14" and 4 by default), with a day that is no longer offered cleared (spec 003 FR-013). */
export function currentDraft(state: AppState, now: Instant): Draft {
  return sanitizeDraft(draftOf(state.wizard), offeredDays(now).map((d) => d.value));
}

function complete(d: Draft): d is Draft & Request {
  return d.day !== null && d.time !== null;
}

/** The plan the answers would give (for the too-soon banner), or null while day or time is missing. */
export function draftPlan(state: AppState, now: Instant): Plan | null {
  const d = currentDraft(state, now);
  return complete(d) ? buildPlan(DEFAULT_RECIPE, { size: d.size, pizzas: d.pizzas, day: d.day, time: d.time }, now) : null;
}

/** True when the answers are complete but leave too little time (the too-soon banner shows instead). */
export function draftIsTooSoon(state: AppState, now: Instant): boolean {
  const d = currentDraft(state, now);
  if (!complete(d)) return false;
  return isTooSoon(DEFAULT_RECIPE, now, d.day, TIME_CHOICES.find((t) => t.id === d.time)!);
}

/** Every time of day on `day` is too soon: the day tile says "Too soon". */
export function dayIsTooSoon(day: string, now: Instant): boolean {
  return TIME_CHOICES.every((t) => isTooSoon(DEFAULT_RECIPE, now, day, t));
}

export function timeIsTooSoon(day: string, time: TimeChoiceId, now: Instant): boolean {
  return isTooSoon(DEFAULT_RECIPE, now, day, TIME_CHOICES.find((t) => t.id === time)!);
}

/** The earliest bake the dough can be ready for, from now. */
export function earliest(now: Instant): EarliestReady {
  return earliestReady(DEFAULT_RECIPE, now, localDateOf(now));
}

/**
 * Spec 005: when the answers give a bake further away than the longest preparation, the
 * instant to come back (the first step of the plan they would give). Null when incomplete or not too early.
 * Story 6 shows it as the too-early line on the "when" question and the note on the schedule.
 */
export function comeBackAt(state: AppState, now: Instant): Instant | null {
  const plan = draftPlan(state, now);
  return plan !== null && isTooEarly(DEFAULT_RECIPE, now, plan.bakeAt) ? plan.steps[0]!.startAt : null;
}

/** Change one or more answers. Only the wizard changes; the plan is built by makePlan (spec 003 FR-006). */
export function setAnswer({ store, clock }: PlanDeps, patch: Partial<Draft>): void {
  const now = clock.now();
  store.dispatch((s) => ({ ...s, wizard: wizardOf(s.wizard.slide, { ...currentDraft(s, now), ...patch }) }));
}

export function nextSlide({ store }: PlanDeps): void {
  store.dispatch((s) => ({ ...s, wizard: { ...s.wizard, slide: slideAfter(s.wizard.slide) } }));
}

export function prevSlide({ store }: PlanDeps): void {
  store.dispatch((s) => ({ ...s, wizard: { ...s.wizard, slide: slideBefore(s.wizard.slide) } }));
}

/**
 * Make my plan: build the plan from the answers with the shared engine and show the schedule. Nothing
 * happens while incomplete or too soon. Making it again (after Change choices) keeps the steps done and
 * a running rest, and clears the ticks only when the size or the count changed (spec 003 FR-022).
 */
export function makePlan({ store, clock, alarm }: PlanDeps): void {
  const now = clock.now();
  const state = store.getState();
  const d = currentDraft(state, now);
  if (!complete(d) || draftIsTooSoon(state, now)) return;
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
  if (alarm !== undefined) void dropStaleReminder({ store, clock, alarm });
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
  return explainFirst(deps, () => openStepsNow(deps));
}
