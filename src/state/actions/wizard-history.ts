// Feature 003 FR-017: the phone's or browser's back action moves one question back inside the wizard
// instead of leaving the page. Each Next adds a history entry holding { pdpSlide } with no address change,
// so nothing changes under the /pizza/ sub-path and shared links stay as they are.

import { clampSlide, type Slide } from '@pizza/domain/wizard';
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

/** How many wizard entries this session pushed below the current one (0 when it is the first). */
function depthIn(state: unknown): number {
  const d = (state as { pdpDepth?: unknown } | null)?.pdpDepth;
  return typeof d === 'number' && Number.isInteger(d) && d > 0 ? d : 0;
}

/** A new entry for the question the user is moving to. */
export function pushSlide(slide: Slide, h: HistoryLike | null = browserHistory()): void {
  try {
    if (h) h.pushState({ pdpSlide: slide, pdpDepth: depthIn(h.state) + 1 }, '');
  } catch {
    // Without history the in-page Back button still works.
  }
}

/** Mark the entry the user is on, so going back to it lands on this question. */
export function markCurrent(slide: Slide, h: HistoryLike | null = browserHistory()): void {
  try {
    if (h) h.replaceState({ pdpSlide: slide, pdpDepth: depthIn(h.state) }, '');
  } catch {
    // As above.
  }
}

/**
 * The in-page Back button. When the entry below this one is the previous question (this session pushed it),
 * go back in the browser history so the phone's back action and this button agree. Otherwise (for example a
 * shared link that opened on the last question) move back in place: the browser's back would leave the page.
 */
export function back(store: Store = appStore, h: HistoryLike | null = browserHistory()): void {
  const slide = store.getState().wizard.slide;
  if (h !== null && slide > 1 && slideIn(h.state) === slide && depthIn(h.state) > 0) {
    try {
      h.back(); // the popstate handler moves the wizard
      return;
    } catch {
      // fall through
    }
  }
  prevSlide(store);
  markCurrent(store.getState().wizard.slide, h);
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
