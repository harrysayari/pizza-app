// US1 actions: choices, making the plan, ticking ingredients, returning to Plan.
// Feature 003: the plan screen is a wizard. Its answers so far live in `wizard.draft` (saved with the rest of
// the state), and nothing is built until "Make my plan". Making the plan again keeps done steps, timers and
// snoozes, and resets ticks only when the size or count changed (spec 003 FR-022, clarification A).

import { isTooEarly, isTooSoon } from '@pizza/domain/earliest';
import { buildPlan, type Plan, type Request } from '@pizza/domain/schedule';
import { TIME_CHOICES, type TimeChoiceId } from '@pizza/domain/choices';
import { DEFAULT_RECIPE } from '@pizza/domain/recipes';
import {
  defaultDraft,
  draftFromRequest,
  nextSlide as next,
  prevSlide as prev,
  sanitizeDraft,
  type Draft,
  type Slide,
} from '@pizza/domain/wizard';
import { systemClock, localDateOf, type Clock } from '../../platform/clock';
import { store as appStore, type RequestState, type Store } from '../store';

/** The four answers; the same shape as the wizard's draft. */
export type Choices = Draft;

export interface OfferedDay {
  /** YYYY-MM-DD */
  value: string;
  /** "Tomorrow" or a short weekday name. */
  label: string;
}

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const;

/** Tomorrow plus the next six days, by weekday name. Never dates. */
export function offeredDays(now: number): OfferedDay[] {
  const t = new Date(now);
  const out: OfferedDay[] = [];
  for (let i = 1; i <= 7; i++) {
    const d = new Date(t.getFullYear(), t.getMonth(), t.getDate() + i, 12);
    out.push({ value: localDateOf(d.getTime()), label: i === 1 ? 'Tomorrow' : WEEKDAYS[d.getDay()]! });
  }
  return out;
}

/**
 * The answers to work from: the wizard's draft on the plan screen; elsewhere (for example the too-soon banner
 * on the schedule) the current plan's request, so a change keeps the size and count.
 */
function baseDraft(store: Store): Draft {
  const s = store.getState();
  if (s.progress.screen !== 'plan' && s.request !== null) return draftFromRequest(s.request);
  return s.wizard.draft;
}

/** The choices to show, with any answer that is no longer valid (a day that has passed) cleared. */
export function currentChoices(store: Store = appStore, now: number = systemClock.now()): Choices {
  return sanitizeDraft(baseDraft(store), offeredDays(now).map((d) => d.value));
}

export function getPlan(store: Store = appStore): Plan | null {
  return store.getState().plan as Plan | null;
}

function complete(c: Choices): c is Request {
  return c.day !== null && c.time !== null;
}

/** Ticks belong to the amounts, so they clear when the size or the count changes. */
function ticksFor(store: Store, next: Request): Record<string, boolean> {
  const prev = store.getState().request;
  const sameAmounts = prev !== null && prev.size === next.size && prev.pizzas === next.pizzas;
  return sameAmounts ? store.getState().ticked : {};
}

/** Change one or more answers. Only the draft changes; the plan is built by makePlan. */
export function setRequest(patch: Partial<Choices>, store: Store = appStore, clock: Clock = systemClock): void {
  const draft: Draft = { ...currentChoices(store, clock.now()), ...patch };
  store.update({ wizard: { ...store.getState().wizard, draft } });
}

/** True when the answers are complete but leave too little time (the too-soon banner shows instead). */
export function draftIsTooSoon(store: Store = appStore, clock: Clock = systemClock): boolean {
  const now = clock.now();
  const c = currentChoices(store, now);
  if (!complete(c)) return false;
  return isTooSoon(DEFAULT_RECIPE, now, c.day, TIME_CHOICES.find((t) => t.id === c.time)!);
}

/**
 * Spec 005: when the answers give a bake further away than the longest preparation time, the instant to come
 * back (the first step of the plan they would give). Null when incomplete or not too early.
 */
export function comeBackAt(store: Store = appStore, clock: Clock = systemClock): number | null {
  const now = clock.now();
  const c = currentChoices(store, now);
  if (!complete(c)) return null;
  const plan = buildPlan(DEFAULT_RECIPE, c, now);
  return isTooEarly(DEFAULT_RECIPE, now, plan.bakeAt) ? plan.steps[0]!.startAt : null;
}

/** Build the plan from the answers and show the schedule. Nothing happens while incomplete or too soon. */
export function makePlan(store: Store = appStore, clock: Clock = systemClock): void {
  const now = clock.now();
  const choices = currentChoices(store, now);
  if (!complete(choices) || draftIsTooSoon(store, clock)) return;
  const request: RequestState = { ...choices };
  const plan = buildPlan(DEFAULT_RECIPE, request, now);
  store.update({
    request,
    plan,
    bakeAt: plan.bakeAt,
    recipeId: plan.recipe.id,
    fridgeMinutes: plan.longRestMinutes,
    ticked: ticksFor(store, request),
    progress: { ...store.getState().progress, screen: 'schedule' },
    wizard: { slide: 1, draft: defaultDraft() },
  });
}

/** Back to the wizard on its first question, with the plan's answers filled in. */
export function changeChoices(store: Store = appStore): void {
  const s = store.getState();
  const draft = s.request !== null ? draftFromRequest(s.request) : s.wizard.draft;
  store.update({ progress: { ...s.progress, screen: 'plan' }, wizard: { slide: 1, draft } });
}

/** Leave "Change choices" without making a new plan: the schedule stays as it was and the edits are dropped. */
export function cancelChange(store: Store = appStore): void {
  const s = store.getState();
  if (s.request === null || getPlan(store) === null) return;
  store.update({ progress: { ...s.progress, screen: 'schedule' }, wizard: { slide: 1, draft: draftFromRequest(s.request) } });
}

export function goToSlide(slide: Slide, store: Store = appStore): void {
  store.update({ wizard: { ...store.getState().wizard, slide } });
}

export function nextSlide(store: Store = appStore): void {
  goToSlide(next(store.getState().wizard.slide), store);
}

export function prevSlide(store: Store = appStore): void {
  goToSlide(prev(store.getState().wizard.slide), store);
}

export function toggleTick(id: string, store: Store = appStore): void {
  const ticked = { ...store.getState().ticked };
  if (ticked[id]) delete ticked[id];
  else ticked[id] = true;
  store.update({ ticked });
}


/** Display text for a time choice's clock, "6:00" style, no am or pm. */
export function timeChoiceSub(id: TimeChoiceId): string {
  const t = TIME_CHOICES.find((c) => c.id === id)!.time;
  const [h, m] = t.split(':') as [string, string];
  return `${Number(h) % 12 === 0 ? 12 : Number(h) % 12}:${m}`;
}

/**
 * The shell replaces the whole screen on every state change. Call this while building a screen
 * to give keyboard focus back to the control (by data-key) that had it before.
 */
export function preserveFocus(): void {
  const active = document.activeElement;
  const key = active instanceof HTMLElement ? active.dataset.key : undefined;
  if (!key) return;
  queueMicrotask(() => {
    const next = document.querySelector<HTMLElement>(`[data-key="${CSS.escape(key)}"]`);
    // preventScroll: giving focus back must not move the page (a new screen starts at the top).
    if (next && !(next instanceof HTMLButtonElement && next.disabled)) next.focus({ preventScroll: true });
  });
}
