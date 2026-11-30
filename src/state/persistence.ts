// Saved state under the key `pdp:v1` (contracts/saved-state.schema.json). Every storage access is
// wrapped: with no storage, a blocked one or a full one, the app keeps working and just forgets.
// The step list is never stored; see packages/domain/src/saved.ts.

import { longRestStep } from '@pizza/domain/recipe';
import { DEFAULT_RECIPE, recipeById } from '@pizza/domain/recipes';
import { clampSlide, defaultDraft } from '@pizza/domain/wizard';
import { systemClock, type Clock } from '../platform/clock';
import {
  initialState,
  type AppState,
  type Preferences,
  type Progress,
  type RequestState,
  type Screen,
  type TimerData,
  type WizardState,
} from './store';

export const STORAGE_KEY = 'pdp:v1';
const SAVE_DELAY_MS = 300;

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export interface PersistEnv {
  /** Omit for localStorage; null for no storage at all. */
  storage?: StorageLike | null;
  clock?: Clock;
}

/** What a valid saved object gives back. Instants are milliseconds, as in the store. */
export interface Loaded {
  request: RequestState | null;
  bakeAt: number | null;
  /** Spec 007: a recipe the app knows; saved data from before spec 007 names none and is poolish. Null with no plan. */
  recipeId: string | null;
  fridgeMinutes: number | null;
  ticked: Record<string, boolean>;
  doneAt: Record<string, number>;
  snoozes: Record<string, number>;
  timer: TimerData | null;
  preferences: Preferences;
  progress: Progress;
  /** Feature 003: the wizard as saved; days are checked against the offered days on restore. */
  wizard: WizardState | null;
  /** Spec 005: the planId the too-early reminder was added for; only kept with a complete plan. */
  reminderFor: string | null;
}

function storageOf(env: PersistEnv): StorageLike | null {
  if (env.storage !== undefined) return env.storage;
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

// ---- Validation (the schema's shape; anything else is ignored) ----

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);

function instant(v: unknown): number | null {
  if (typeof v !== 'string') return null;
  const t = Date.parse(v);
  return Number.isFinite(t) ? t : null;
}

function readRequest(v: unknown): RequestState | null {
  if (!isObject(v)) return null;
  const { size, pizzas, day, time } = v;
  if (size !== 12 && size !== 14 && size !== 16) return null;
  if (typeof pizzas !== 'number' || !Number.isInteger(pizzas) || pizzas < 1 || pizzas > 12) return null;
  if (typeof day !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(day)) return null;
  if (time !== 'lunch' && time !== 'early' && time !== 'dinner') return null;
  return { size, pizzas, day, time };
}

function readPreferences(v: unknown): Preferences | null {
  if (!isObject(v)) return null;
  // Spec 006: muted, keepScreenOn and theme from older saves are ignored (contracts/saved-preferences.md).
  return v.notify === 'on' ? { notify: 'on' } : {};
}

function readTimer(v: unknown): TimerData | null {
  if (!isObject(v) || typeof v.stepId !== 'string') return null;
  const state = v.state;
  if (state !== 'idle' && state !== 'running' && state !== 'paused' && state !== 'finished') return null;
  const endAt = v.endAt === undefined ? 0 : instant(v.endAt);
  if (endAt === null) return null;
  const remaining = v.remainingMs === undefined ? 0 : v.remainingMs;
  if (typeof remaining !== 'number' || !Number.isInteger(remaining) || remaining < 0) return null;
  if (state === 'running' && endAt === 0) return null;
  return { stepId: v.stepId, state, endAt, remainingMs: remaining, alerted: v.alerted === true, ...(v.ack === true ? { ack: true } : {}) };
}

/** Feature 003 (contracts/saved-wizard.md): each bad part falls back to its default; a non-object is absent. */
function readWizard(v: unknown): WizardState | null {
  if (!isObject(v)) return null;
  const d = defaultDraft();
  const p = v.pizzas;
  return {
    slide: clampSlide(v.slide),
    draft: {
      size: v.size === 12 || v.size === 14 || v.size === 16 ? v.size : d.size,
      pizzas: typeof p === 'number' && Number.isInteger(p) && p >= 1 && p <= 12 ? p : d.pizzas,
      day: typeof v.day === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v.day) ? v.day : null,
      time: v.time === 'lunch' || v.time === 'early' || v.time === 'dinner' ? v.time : null,
    },
  };
}

function isDefaultWizard(w: WizardState): boolean {
  const d = defaultDraft();
  return w.slide === 1 && w.draft.size === d.size && w.draft.pizzas === d.pizzas && w.draft.day === null && w.draft.time === null;
}

function readProgress(v: unknown): Progress {
  const out: Progress = { screen: 'plan', currentStepId: null };
  if (!isObject(v)) return out;
  if (v.screen === 'plan' || v.screen === 'schedule' || v.screen === 'steps') out.screen = v.screen as Screen;
  if (typeof v.currentStepId === 'string') out.currentStepId = v.currentStepId;
  return out;
}

function parse(raw: string | null): Loaded | null {
  if (raw === null) return null;
  let obj: unknown;
  try {
    obj = JSON.parse(raw);
  } catch {
    return null;
  }
  if (!isObject(obj) || obj.version !== 1) return null;
  const preferences = readPreferences(obj.preferences);
  if (preferences === null) return null;

  const request = readRequest(obj.request);
  const bakeAt = request ? instant(obj.bakeAt) : null;
  // Spec 007: no recipe named means poolish; one the app does not know drops the plan like a malformed one.
  const recipe = obj.recipe === undefined ? DEFAULT_RECIPE : typeof obj.recipe === 'string' ? recipeById(obj.recipe) : null;
  const rest = recipe === null ? null : longRestStep(recipe);
  const [lo, hi] = rest?.range ?? [0, 0];
  const f = obj.fridgeMinutes;
  const fridgeOk = typeof f === 'number' && Number.isInteger(f) && f >= lo && f <= hi;
  const planOk = recipe !== null && request !== null && bakeAt !== null && fridgeOk;

  const ticked: Record<string, boolean> = {};
  if (Array.isArray(obj.ticked)) for (const id of obj.ticked) if (typeof id === 'string') ticked[id] = true;

  const doneAt: Record<string, number> = {};
  if (isObject(obj.doneAt)) {
    for (const [id, v] of Object.entries(obj.doneAt)) {
      const t = instant(v);
      if (t !== null) doneAt[id] = t;
    }
  }

  const snoozes: Record<string, number> = {};
  if (isObject(obj.snoozes)) {
    for (const [id, v] of Object.entries(obj.snoozes)) {
      const t = instant(v);
      if (t !== null) snoozes[id] = t;
    }
  }

  return {
    request,
    bakeAt: planOk ? bakeAt : null,
    recipeId: planOk ? recipe.id : null,
    fridgeMinutes: planOk ? (f as number) : null,
    ticked,
    doneAt,
    snoozes,
    timer: readTimer(obj.timer),
    preferences,
    progress: readProgress(obj.progress),
    wizard: readWizard(obj.wizard),
    reminderFor: planOk && typeof obj.reminderFor === 'string' && /^[0-9a-f]{16}$/.test(obj.reminderFor) ? obj.reminderFor : null,
  };
}

/** The saved state, or null when nothing usable is saved. */
export function load(env: PersistEnv = {}): Loaded | null {
  try {
    const storage = storageOf(env);
    return storage === null ? null : parse(storage.getItem(STORAGE_KEY));
  } catch {
    return null;
  }
}

// ---- Writing ----

const iso = (t: number): string => new Date(t).toISOString();

function isEmpty(s: AppState): boolean {
  const d = initialState().preferences;
  const p = s.preferences;
  return (
    s.request === null &&
    s.bakeAt === null &&
    Object.keys(s.ticked).length === 0 &&
    Object.keys(s.doneAt).length === 0 &&
    Object.keys(s.snoozes).length === 0 &&
    s.timer === null &&
    (s.progress.screen !== 'plan' || isDefaultWizard(s.wizard)) &&
    p.notify === undefined
  );
}

function serialise(s: AppState, now: number): string {
  const out: Record<string, unknown> = { version: 1, savedAt: iso(now) };
  if (s.request !== null) out.request = s.request;
  if (s.request !== null && s.bakeAt !== null && s.fridgeMinutes !== null) {
    out.recipe = s.recipeId ?? DEFAULT_RECIPE.id; // spec 007; older builds ignore it
    out.bakeAt = iso(s.bakeAt);
    out.fridgeMinutes = s.fridgeMinutes;
    if (s.reminderFor !== null) out.reminderFor = s.reminderFor; // spec 005
  }
  out.ticked = Object.keys(s.ticked).filter((id) => s.ticked[id]);
  out.doneAt = Object.fromEntries(Object.entries(s.doneAt).map(([id, t]) => [id, iso(t)]));
  if (Object.keys(s.snoozes).length > 0) {
    out.snoozes = Object.fromEntries(Object.entries(s.snoozes).map(([id, t]) => [id, iso(t)]));
  }
  if (s.timer !== null) {
    const t = s.timer;
    out.timer = {
      stepId: t.stepId,
      state: t.state,
      ...(t.endAt > 0 ? { endAt: iso(t.endAt) } : {}),
      remainingMs: Math.max(0, Math.round(t.remainingMs)),
      alerted: t.alerted,
      ...(t.ack === true ? { ack: true } : {}),
    };
  }
  out.preferences = s.preferences;
  out.progress = s.progress;
  // Feature 003: the wizard is saved only while the plan screen shows it.
  if (s.progress.screen === 'plan' && !isDefaultWizard(s.wizard)) {
    const { size, pizzas, day, time } = s.wizard.draft;
    out.wizard = { slide: s.wizard.slide, size, pizzas, ...(day !== null ? { day } : {}), ...(time !== null ? { time } : {}) };
  }
  return JSON.stringify(out);
}

let timer: ReturnType<typeof setTimeout> | null = null;
let pending: (() => void) | null = null;

function cancel(): void {
  if (timer !== null) clearTimeout(timer);
  timer = null;
  pending = null;
}

function write(state: AppState, env: PersistEnv): void {
  try {
    const storage = storageOf(env);
    if (storage === null) return;
    if (isEmpty(state)) storage.removeItem(STORAGE_KEY);
    else storage.setItem(STORAGE_KEY, serialise(state, (env.clock ?? systemClock).now()));
  } catch {
    // Storage is full or blocked: the app carries on without remembering.
  }
}

/** Save soon: calls within the delay collapse into one write of the latest state. */
export function save(state: AppState, env: PersistEnv = {}): void {
  pending = () => write(state, env);
  if (timer !== null) clearTimeout(timer);
  try {
    timer = setTimeout(flush, SAVE_DELAY_MS);
  } catch {
    flush();
  }
}

/** Write any save that is still waiting. Call when the page is hidden or closing. */
export function flush(): void {
  if (timer !== null) clearTimeout(timer);
  timer = null;
  const run = pending;
  pending = null;
  run?.();
}

/** Forget the plan, ticks, steps and timers; keep the preferences. */
export function clearPlan(env: PersistEnv = {}): void {
  cancel();
  try {
    const storage = storageOf(env);
    if (storage === null) return;
    const loaded = parse(storage.getItem(STORAGE_KEY));
    if (loaded === null) return;
    write({ ...initialState(), preferences: loaded.preferences }, env);
  } catch {
    // Nothing more can be done.
  }
}

/** Forget everything, preferences included. */
export function clearAll(env: PersistEnv = {}): void {
  cancel();
  try {
    storageOf(env)?.removeItem(STORAGE_KEY);
  } catch {
    // Nothing more can be done.
  }
}
