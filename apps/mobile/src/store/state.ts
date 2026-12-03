// Spec 008 data-model.md §2: everything the app saves, as one JSON document. The plan is stored
// as its inputs (spec 007 SavedPlanInputs with the recipe by id) and rebuilt by the engine, never
// re-planned against a later clock. Pure: no storage, no real clock.
import { PIZZA_SIZES, TIME_CHOICES, type PizzaSize, type TimeChoiceId } from '@pizza/domain/choices';
import { longRestStep } from '@pizza/domain/recipe';
import { DEFAULT_RECIPE, recipeById } from '@pizza/domain/recipes';
import { planFromSaved } from '@pizza/domain/saved';
import type { Plan, Request } from '@pizza/domain/schedule';
import type { Instant } from '@pizza/domain/time';
import { workTimerOffer } from '@pizza/domain/work-timer';

export type Screen = 'wizard' | 'schedule' | 'steps' | 'permissions';
const SCREENS: readonly Screen[] = ['wizard', 'schedule', 'steps', 'permissions'];

export interface WizardState {
  slide: 1 | 2 | 3;
  size?: PizzaSize;
  count?: number;
  /** Spec 011: the chosen meal is this day and meal time. */
  day?: string;
  time?: TimeChoiceId;
  /** Spec 011: the Later list is open. */
  later?: boolean;
}

export interface SavedPlan {
  /** Recipe id; absent means poolish (saved before recipes had ids). */
  recipe?: string;
  request: Request;
  bakeAt: Instant;
  longRestMinutes: number;
}

export interface Running {
  stepId: string;
  startedAt: Instant;
  alarmAt: Instant;
  snoozes: number;
  rangAt?: Instant;
}

/** Spec 010: a hands-on step's timer, set by the cook's tap (data-model.md §2). */
export interface WorkTimerRun {
  stepId: string;
  startedAt: Instant;
  endAt: Instant;
  /** When it rang in the app, or its end when restored past its ring cycle. */
  rangAt?: Instant;
  /** Its time was up before the app was on screen: the phone rang it, so the app does not ring again. */
  quiet?: true;
}

export interface Progress {
  /** Step index on screen. */
  current: number;
  doneAt: Record<string, Instant>;
  /** Done time + 60 s. `restore`: the rest's timer when the step undone was a running rest. */
  undo?: { stepId: string; until: Instant; restore?: Running };
  running?: Running;
  /** Spec 010: only on the hands-on step on screen, and only after Set a timer. */
  workTimer?: WorkTimerRun;
}

export interface AppState {
  version: 1;
  wizard: WizardState;
  plan?: SavedPlan;
  screen: Screen;
  /** Ingredient ids. */
  ticked: string[];
  progress?: Progress;
  /**
   * Spec 011: the start alarm of a too-early plan, set with the phone at `at` (the suggested start).
   * `blocked`: the cook asked for it but alerts are off, so it is not set (FR-011).
   */
  startAlarm?: StartAlarmState;
  /** The permissions explanation screen was shown once. */
  permissionsExplained: boolean;
  /** Last native journal entry applied. */
  journalSeq: number;
}

export interface StartAlarmState {
  planId: string;
  at: Instant;
  blocked?: true;
}

export function freshState(): AppState {
  return { version: 1, wizard: { slide: 1 }, screen: 'wizard', ticked: [], permissionsExplained: false, journalSeq: 0 };
}

// ---- Reading untrusted JSON ----

type Json = Record<string, unknown>;
const isObject = (v: unknown): v is Json => typeof v === 'object' && v !== null && !Array.isArray(v);
const isInstant = (v: unknown): v is Instant => typeof v === 'number' && Number.isFinite(v);
const isInt = (v: unknown): v is number => Number.isInteger(v);
const isString = (v: unknown): v is string => typeof v === 'string';

function readWizard(v: unknown): WizardState {
  if (!isObject(v) || ![1, 2, 3].includes(v.slide as number)) return { slide: 1 };
  const w: WizardState = { slide: v.slide as 1 | 2 | 3 };
  if (PIZZA_SIZES.includes(v.size as PizzaSize)) w.size = v.size as PizzaSize;
  if (isInt(v.count) && v.count >= 1 && v.count <= 12) w.count = v.count;
  if (isString(v.day) && /^\d{4}-\d{2}-\d{2}$/.test(v.day)) w.day = v.day;
  if (TIME_CHOICES.some((t) => t.id === v.time)) w.time = v.time as TimeChoiceId;
  if (v.later === true) w.later = true;
  return w;
}

function readPlan(v: unknown): SavedPlan | undefined {
  if (!isObject(v) || !isObject(v.request) || !isInstant(v.bakeAt) || !isInt(v.longRestMinutes)) return undefined;
  if (v.recipe !== undefined && !isString(v.recipe)) return undefined;
  const recipe = recipeById(v.recipe ?? DEFAULT_RECIPE.id);
  if (recipe === null) return undefined;
  const r = v.request;
  const okRequest =
    PIZZA_SIZES.includes(r.size as PizzaSize) &&
    isInt(r.pizzas) &&
    r.pizzas >= 1 &&
    r.pizzas <= 12 &&
    isString(r.day) &&
    TIME_CHOICES.some((t) => t.id === r.time);
  if (!okRequest) return undefined;
  const rest = longRestStep(recipe);
  const [low, high] = rest?.range ?? [0, 0];
  if (v.longRestMinutes < low || v.longRestMinutes > high) return undefined;
  const plan: SavedPlan = {
    request: { size: r.size as PizzaSize, pizzas: r.pizzas as number, day: r.day as string, time: r.time as TimeChoiceId },
    bakeAt: v.bakeAt,
    longRestMinutes: v.longRestMinutes,
  };
  return v.recipe === undefined ? plan : { recipe: v.recipe, ...plan };
}

function readRunning(r: unknown, stepId: string): Running | undefined {
  if (!isObject(r) || r.stepId !== stepId || !isInstant(r.startedAt) || !isInstant(r.alarmAt) || !isInt(r.snoozes)) {
    return undefined;
  }
  const running: Running = { stepId, startedAt: r.startedAt, alarmAt: r.alarmAt, snoozes: r.snoozes };
  if (isInstant(r.rangAt)) running.rangAt = r.rangAt;
  return running;
}

function readWorkTimer(t: unknown, stepId: string): WorkTimerRun | undefined {
  if (!isObject(t) || t.stepId !== stepId || !isInstant(t.startedAt) || !isInstant(t.endAt) || t.endAt <= t.startedAt) {
    return undefined;
  }
  const timer: WorkTimerRun = { stepId, startedAt: t.startedAt, endAt: t.endAt };
  if (isInstant(t.rangAt)) timer.rangAt = t.rangAt;
  if (t.quiet === true) timer.quiet = true;
  return timer;
}

function readProgress(v: unknown, plan: Plan, now: Instant): Progress | undefined {
  if (!isObject(v) || !isInt(v.current) || v.current < 0 || v.current >= plan.steps.length || !isObject(v.doneAt)) {
    return undefined;
  }
  const ids = new Set(plan.steps.map((s) => s.id));
  const doneAt: Record<string, Instant> = {};
  for (const [id, at] of Object.entries(v.doneAt)) if (ids.has(id) && isInstant(at)) doneAt[id] = at;
  const progress: Progress = { current: v.current, doneAt };

  const u = v.undo;
  if (isObject(u) && isString(u.stepId) && ids.has(u.stepId) && isInstant(u.until) && u.until >= now) {
    progress.undo = { stepId: u.stepId, until: u.until };
    const restore = readRunning(u.restore, u.stepId);
    if (restore !== undefined) progress.undo.restore = restore;
  }

  const onScreen = plan.steps[v.current]!;
  if (onScreen.kind === 'wait') {
    const running = readRunning(v.running, onScreen.id);
    if (running !== undefined) progress.running = running;
  } else if (workTimerOffer(plan, v.current) !== null) {
    const workTimer = readWorkTimer(v.workTimer, onScreen.id);
    if (workTimer !== undefined) progress.workTimer = workTimer;
  }
  return progress;
}

/** The saved document made safe to use: anything it cannot trust is dropped (data-model.md §2). */
export function parseState(text: string | null, now: Instant): AppState {
  let raw: unknown;
  try {
    raw = text === null ? null : JSON.parse(text);
  } catch {
    return freshState();
  }
  if (!isObject(raw) || raw.version !== 1) return freshState();

  const state = freshState();
  state.wizard = readWizard(raw.wizard);
  if (SCREENS.includes(raw.screen as Screen)) state.screen = raw.screen as Screen;
  if (Array.isArray(raw.ticked)) state.ticked = raw.ticked.filter(isString);
  state.permissionsExplained = raw.permissionsExplained === true;
  if (isInt(raw.journalSeq) && raw.journalSeq >= 0) state.journalSeq = raw.journalSeq;

  const plan = readPlan(raw.plan);
  if (plan !== undefined) {
    state.plan = plan;
    const built = planOf(state, now)!;
    const progress = readProgress(raw.progress, built, now);
    if (progress !== undefined) state.progress = progress;
    // Spec 008's `reminder` (Remind me) is no longer read: spec 011's start alarm replaces it.
    const alarm = raw.startAlarm;
    if (isObject(alarm) && isString(alarm.planId) && isInstant(alarm.at)) {
      state.startAlarm = { planId: alarm.planId, at: alarm.at };
      if (alarm.blocked === true) state.startAlarm.blocked = true;
    }
  } else if (state.screen === 'schedule' || state.screen === 'steps') {
    state.screen = 'wizard';
  }
  return state;
}

/** The saved plan rebuilt by the engine, or null with no plan. */
export function planOf(state: AppState, now: Instant): Plan | null {
  if (state.plan === undefined) return null;
  const recipe = recipeById(state.plan.recipe ?? DEFAULT_RECIPE.id);
  if (recipe === null) return null;
  const { request, bakeAt, longRestMinutes } = state.plan;
  return planFromSaved({ recipe, request, bakeAt, longRestMinutes }, now, state.progress !== undefined);
}
