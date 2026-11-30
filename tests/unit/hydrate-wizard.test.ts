import { beforeEach, describe, expect, it } from 'vitest';
import { POOLISH } from '../../src/domain/recipes';
import { buildPlan } from '../../src/domain/schedule';
import { defaultDraft } from '../../src/domain/wizard';
import { clearSavedData, getPendingShare, hydrate, resolveShare, startNewPlan } from '../../src/state/hydrate';
import { flush, STORAGE_KEY } from '../../src/state/persistence';
import { createStore, initialState } from '../../src/state/store';

// Feature 003 T010: start-up, resets and shared links fill the wizard.
const NOW = new Date(2026, 10, 15, 10, 0).getTime(); // Sunday 15 Nov 2026
const clock = { now: () => NOW };
const SAT = '2026-11-21';
const PREFS = {};

class MemoryStorage {
  data = new Map<string, string>();
  getItem(k: string): string | null {
    return this.data.get(k) ?? null;
  }
  setItem(k: string, v: string): void {
    this.data.set(k, v);
  }
  removeItem(k: string): void {
    this.data.delete(k);
  }
}

let storage: MemoryStorage;
const env = (url = 'https://example.test/pizza/') => ({ storage, clock, url });
const store0 = () => createStore(initialState());

beforeEach(() => {
  storage = new MemoryStorage();
  resolveShare(false, store0(), env()); // forget any waiting link from another test
});

describe('hydrate and the wizard', () => {
  it('with nothing saved: slide 1 with the defaults', () => {
    const store = store0();
    hydrate(store, env());
    expect(store.getState().wizard).toEqual({ slide: 1, draft: defaultDraft() });
    expect(store.getState().progress.screen).toBe('plan');
  });

  it('a half-answered wizard comes back on its slide with its answers', () => {
    storage.setItem(STORAGE_KEY, JSON.stringify({ version: 1, preferences: PREFS, wizard: { slide: 2, size: 12, pizzas: 6 } }));
    const store = store0();
    hydrate(store, env());
    expect(store.getState().wizard).toEqual({ slide: 2, draft: { size: 12, pizzas: 6, day: null, time: null } });
  });

  it('a saved day that is no longer offered is cleared and the rest kept', () => {
    storage.setItem(
      STORAGE_KEY,
      JSON.stringify({ version: 1, preferences: PREFS, wizard: { slide: 3, size: 16, pizzas: 5, day: '2026-11-14', time: 'dinner' } }),
    );
    const store = store0();
    hydrate(store, env());
    expect(store.getState().wizard).toEqual({ slide: 3, draft: { size: 16, pizzas: 5, day: null, time: 'dinner' } });
  });

  it('a saved plan reopens on its screen; the wizard holds the plan answers', () => {
    const request = { size: 16 as const, pizzas: 9, day: SAT, time: 'lunch' as const };
    const plan = buildPlan(POOLISH, request, NOW);
    storage.setItem(
      STORAGE_KEY,
      JSON.stringify({
        version: 1,
        preferences: PREFS,
        request,
        bakeAt: new Date(plan.bakeAt).toISOString(),
        fridgeMinutes: plan.longRestMinutes,
        progress: { screen: 'steps', currentStepId: plan.steps[2]!.id },
      }),
    );
    const store = store0();
    hydrate(store, env());
    expect(store.getState().progress).toEqual({ screen: 'steps', currentStepId: plan.steps[2]!.id });
    expect(store.getState().wizard).toEqual({ slide: 1, draft: request });
  });

  it('a shared link with all four answers lands on slide 3, filled', () => {
    const store = store0();
    hydrate(store, env(`https://example.test/pizza/?s=14&n=6&d=${SAT}&t=dinner`));
    expect(store.getState().wizard).toEqual({ slide: 3, draft: { size: 14, pizzas: 6, day: SAT, time: 'dinner' } });
    expect(store.getState().plan).toBeNull();
  });

  it('a link with some answers fills them and lands on slide 3', () => {
    const store = store0();
    hydrate(store, env('https://example.test/pizza/?s=12&n=2'));
    expect(store.getState().wizard).toEqual({ slide: 3, draft: { size: 12, pizzas: 2, day: null, time: null } });
  });

  it('a link while a plan is saved still asks first', () => {
    const request = { size: 14 as const, pizzas: 4, day: SAT, time: 'dinner' as const };
    const plan = buildPlan(POOLISH, request, NOW);
    storage.setItem(
      STORAGE_KEY,
      JSON.stringify({ version: 1, preferences: PREFS, request, bakeAt: new Date(plan.bakeAt).toISOString(), fridgeMinutes: plan.longRestMinutes, progress: { screen: 'schedule', currentStepId: null } }),
    );
    const store = store0();
    hydrate(store, env(`https://example.test/pizza/?s=16&n=2&d=${SAT}&t=lunch`));
    expect(getPendingShare()).not.toBeNull();
    resolveShare(true, store, env());
    expect(store.getState().plan).toBeNull();
    expect(store.getState().wizard).toEqual({ slide: 3, draft: { size: 16, pizzas: 2, day: SAT, time: 'lunch' } });
  });

  it('Start a new plan and Clear saved data reset the wizard to slide 1 with the defaults', () => {
    for (const reset of [startNewPlan, clearSavedData]) {
      const store = store0();
      hydrate(store, env());
      store.update({ wizard: { slide: 3, draft: { size: 16, pizzas: 9, day: SAT, time: 'lunch' } } });
      reset(store, env());
      flush();
      expect(store.getState().wizard).toEqual({ slide: 1, draft: defaultDraft() });
      expect(store.getState().progress.screen).toBe('plan');
    }
  });
});
