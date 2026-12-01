// Spec 008 T029: the AppState document in expo-sqlite's key-value store, read synchronously at
// start-up and written after every change. A store that cannot be read starts fresh.
import type { Instant } from '@pizza/domain/time';
import { parseState, type AppState } from './state';

export const STATE_KEY = 'dough-planner/state';

/** The part of expo-sqlite/kv-store the app uses (an in-memory one in tests). */
export interface KeyValue {
  getItemSync(key: string): string | null;
  setItemSync(key: string, value: string): void;
  removeItemSync(key: string): boolean;
}

export interface Persistence {
  load(now: Instant): AppState;
  save(state: AppState): void;
  /** Clear saved data (FR-035): everything the app saved goes. */
  clear(): void;
}

export function createPersistence(kv: KeyValue): Persistence {
  return {
    load(now) {
      let text: string | null = null;
      try {
        text = kv.getItemSync(STATE_KEY);
      } catch {
        text = null;
      }
      return parseState(text, now);
    },
    save(state) {
      kv.setItemSync(STATE_KEY, JSON.stringify(state));
    },
    clear() {
      kv.removeItemSync(STATE_KEY);
    },
  };
}

/** The phone's store. Loaded lazily so tests never touch the native module. */
export function devicePersistence(): Persistence {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const Storage = (require('expo-sqlite/kv-store') as { default: KeyValue }).default;
  return createPersistence(Storage);
}
