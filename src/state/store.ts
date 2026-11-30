import { defaultDraft, type Draft, type Slide } from '@pizza/domain/wizard';

// Core app state. Story actions live in src/state/actions/*; this file only holds the shape,
// the defaults and the get/subscribe/update mechanics.

export type Screen = 'plan' | 'schedule' | 'steps';
export type TimerState = 'idle' | 'running' | 'paused' | 'finished';

/** The user's choices (data-model.md, Request). */
export interface RequestState {
  size: 12 | 14 | 16;
  pizzas: number;
  day: string; // YYYY-MM-DD
  time: 'lunch' | 'early' | 'dinner';
}

export interface TimerData {
  stepId: string;
  state: TimerState;
  endAt: number;
  remainingMs: number;
  alerted: boolean;
  ack?: boolean;
}

export interface Preferences {
  /** Timer notifications. Absent means off. */
  notify?: 'on';
}

export interface Progress {
  screen: Screen;
  currentStepId: string | null;
}

/** Feature 003: the plan screen's wizard, the slide it is on and the answers so far. */
export interface WizardState {
  slide: Slide;
  draft: Draft;
}

export interface AppState {
  request: RequestState | null;
  bakeAt: number | null;
  /** Spec 007: the recipe the plan was made from; null with no plan. */
  recipeId: string | null;
  /** Minutes of the recipe's long rest (the fridge, for poolish); named after the saved-data key. */
  fridgeMinutes: number | null;
  /** The derived Plan. Typed by the domain lane (packages/domain/src/schedule.ts); opaque to the shell. */
  plan: unknown | null;
  ticked: Record<string, boolean>;
  doneAt: Record<string, number>;
  /** "Remind me in 15 min" on a long wait: step id to the instant the alert comes back. */
  snoozes: Record<string, number>;
  timer: TimerData | null;
  preferences: Preferences;
  progress: Progress;
  wizard: WizardState;
  /** Spec 005: the planId the too-early calendar reminder was added for, or null. */
  reminderFor: string | null;
}

export type Listener = (state: AppState) => void;

export interface Store {
  getState(): AppState;
  subscribe(fn: Listener): () => void;
  update(patch: Partial<AppState>): void;
}

export function initialState(): AppState {
  return {
    request: null,
    bakeAt: null,
    recipeId: null,
    fridgeMinutes: null,
    plan: null,
    ticked: {},
    doneAt: {},
    snoozes: {},
    timer: null,
    preferences: {},
    progress: { screen: 'plan', currentStepId: null },
    wizard: { slide: 1, draft: defaultDraft() },
    reminderFor: null,
  };
}

export function createStore(initial: AppState = initialState()): Store {
  let state = initial;
  const listeners = new Set<Listener>();
  return {
    getState: () => state,
    subscribe(fn) {
      listeners.add(fn);
      return () => {
        listeners.delete(fn);
      };
    },
    update(patch) {
      state = { ...state, ...patch };
      for (const fn of [...listeners]) fn(state);
    },
  };
}

/** The app-wide store. Tests create their own with createStore(). */
export const store: Store = createStore();
export const getState = store.getState;
export const subscribe = store.subscribe;
export const update = store.update;
