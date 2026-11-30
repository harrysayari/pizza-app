import { beforeEach, describe, expect, it } from 'vitest';
import { POOLISH } from '../../src/domain/recipes';
import { buildPlan, type Plan } from '../../src/domain/schedule';
import { hydrate } from '../../src/state/hydrate';
import { STORAGE_KEY } from '../../src/state/persistence';
import { createStore, initialState } from '../../src/state/store';

// Spec 007 US2 / SC-003: a bake in progress saved by the current release reopens exactly where it was.
const MADE = new Date(2026, 10, 15, 10, 0).getTime(); // Sunday 15 Nov 2026, plan made
const request = { size: 14 as const, pizzas: 4, day: '2026-11-21', time: 'dinner' as const };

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
beforeEach(() => {
  storage = new MemoryStorage();
});

describe('hydrating saved data from before spec 007', () => {
  it('restores the plan, step, ticks and running timer mid-bake', () => {
    const plan = buildPlan(POOLISH, request, MADE);
    const rest = plan.steps[1]!; // Rest uncovered, 15 min
    const now = rest.startAt + 5 * 60_000; // five minutes into the rest
    const timerEnd = rest.endAt;
    storage.setItem(
      STORAGE_KEY,
      JSON.stringify({
        version: 1,
        savedAt: new Date(now).toISOString(),
        preferences: {},
        request,
        bakeAt: new Date(plan.bakeAt).toISOString(),
        fridgeMinutes: plan.longRestMinutes,
        ticked: ['p-water', 'p-flour'],
        doneAt: { 'poolish-mix': new Date(rest.startAt).toISOString() },
        timer: { stepId: rest.id, state: 'running', endAt: new Date(timerEnd).toISOString(), remainingMs: 900_000, alerted: false },
        progress: { screen: 'steps', currentStepId: rest.id },
      }),
    );
    const store = createStore(initialState());
    hydrate(store, { storage, clock: { now: () => now }, url: 'https://example.test/pizza/' });
    const s = store.getState();
    const restored = s.plan as Plan;
    expect(s.recipeId).toBe('poolish');
    expect(restored.recipe).toBe(POOLISH);
    expect(restored.steps).toEqual(plan.steps);
    expect(s.progress).toEqual({ screen: 'steps', currentStepId: rest.id });
    expect(s.ticked).toEqual({ 'p-water': true, 'p-flour': true });
    expect(s.doneAt).toEqual({ 'poolish-mix': rest.startAt });
    expect(s.timer).toMatchObject({ stepId: rest.id, state: 'running', endAt: timerEnd });
  });
});
