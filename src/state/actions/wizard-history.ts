// Feature 003 FR-017: the phone's or browser's back action moves one question back inside the wizard
// instead of leaving the page. Each Next adds a history entry holding { pdpSlide } with no address change,
// so nothing changes under the /pizza/ sub-path and shared links stay as they are.

import { clampSlide, type Slide } from '../../domain/wizard';
import { goToSlide, prevSlide } from './plan';
import { store as appStore, type Store } from '../store';

export interface HistoryLike {
  readonly state: unknown;
  pushState(state: unknown, title: string, url?: string): void;
  replaceState(state: unknown, title: string, url?: string): void;
  back(): void;
}

function browserHistory(): HistoryLike | null {
  try {
    return window.history;
  } catch {
    return null;
  }
}

function slideIn(state: unknown): Slide | null {
  const n = (state as { pdpSlide?: unknown } | null)?.pdpSlide;
  return n === 1 || n === 2 || n === 3 ? clampSlide(n) : null;
}

/** A new entry for the question the user is moving to. */
export function pushSlide(slide: Slide, h: HistoryLike | null = browserHistory()): void {
  try {
    h?.pushState({ pdpSlide: slide }, '');
  } catch {
    // Without history the in-page Back button still works.
  }
}

/** Mark the entry the user is on, so going back to it lands on this question. */
export function markCurrent(slide: Slide, h: HistoryLike | null = browserHistory()): void {
  try {
    h?.replaceState({ pdpSlide: slide }, '');
  } catch {
    // As above.
  }
}

/** The in-page Back button: use the browser history when it holds this question, else just move back. */
export function back(store: Store = appStore, h: HistoryLike | null = browserHistory()): void {
  const slide = store.getState().wizard.slide;
  if (h !== null && slide > 1 && slideIn(h.state) === slide) {
    try {
      h.back(); // the popstate handler moves the wizard
      return;
    } catch {
      // fall through
    }
  }
  prevSlide(store);
}

let installed = false;

/** Listen for the back and forward actions. Call once at start-up. */
export function installWizardHistory(store: Store = appStore, target: EventTarget = window): void {
  if (target === window && installed) return;
  if (target === window) {
    installed = true;
    // Each question starts at the top (FR-019); the browser must not restore an old scroll position on back.
    try {
      window.history.scrollRestoration = 'manual';
    } catch {
      // Older browsers keep their default.
    }
  }
  target.addEventListener('popstate', (e) => {
    const slide = slideIn((e as PopStateEvent).state);
    if (slide === null || store.getState().progress.screen !== 'plan') return;
    goToSlide(slide, store);
  });
}
