// Spec 008 T029: the single store. State changes only through `dispatch`, each change is saved,
// and screens read it with `useAppState`. No navigation library: the screen is part of the state.
import { useSyncExternalStore } from 'react';
import type { Persistence } from './persistence';
import type { AppState } from './state';

export type Update = (state: AppState) => AppState;

export interface Store {
  getState(): AppState;
  dispatch(update: Update): void;
  /** Replaces the state without saving it (after Clear saved data, nothing is saved until the next change). */
  reset(state: AppState): void;
  subscribe(listener: () => void): () => void;
}

export function createStore(initial: AppState, persistence?: Pick<Persistence, 'save'>): Store {
  let state = initial;
  const listeners = new Set<() => void>();
  return {
    getState: () => state,
    dispatch(update) {
      const next = update(state);
      if (next === state) return;
      state = next;
      persistence?.save(state);
      for (const l of [...listeners]) l();
    },
    reset(next) {
      state = next;
      for (const l of [...listeners]) l();
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
}

/** The part of the state a component needs; it re-renders when that part changes. `select` must
 * return a stored value (or a primitive), not a new object, or React re-renders forever. */
export function useAppState<T>(store: Store, select: (s: AppState) => T): T {
  return useSyncExternalStore(store.subscribe, () => select(store.getState()));
}
