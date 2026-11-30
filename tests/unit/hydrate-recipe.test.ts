import { beforeEach, describe, expect, it } from 'vitest';
import { POOLISH } from '@pizza/domain/recipes';
import { buildPlan, type Plan } from '@pizza/domain/schedule';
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

describe('plans saved before spec 009 (FR-006, SC-005)', () => {
  it('restore with their saved 18-hour fridge, not the longer one a new plan would get', () => {
    // Monday lunch from Sunday 08:30 is 1680 min away: a new plan would use 1327 min in the fridge.
    const made = new Date(2026, 10, 15, 8, 30).getTime();
    const monday = { ...request, day: '2026-11-16', time: 'lunch' as const };
    const old = buildPlan(POOLISH, monday, made, { longRestMinutes: 1080 });
    expect(buildPlan(POOLISH, monday, made).longRestMinutes).toBe(1327);
    const rest = old.steps[1]!;
    const now = rest.startAt + 5 * 60_000;
    storage.setItem(
      STORAGE_KEY,
      JSON.stringify({
        version: 1,
        savedAt: new Date(now).toISOString(),
        preferences: {},
        request: monday,
        bakeAt: new Date(old.bakeAt).toISOString(),
        fridgeMinutes: 1080,
        ticked: [],
        doneAt: { 'poolish-mix': new Date(rest.startAt).toISOString() },
        timer: { stepId: rest.id, state: 'running', endAt: new Date(rest.endAt).toISOString(), remainingMs: 600_000, alerted: false },
        progress: { screen: 'steps', currentStepId: rest.id },
      }),
    );
    const store = createStore(initialState());
    hydrate(store, { storage, clock: { now: () => now }, url: 'https://example.test/pizza/' });
    const restored = store.getState().plan as Plan;
    expect(restored.longRestMinutes).toBe(1080);
    expect(restored.steps).toEqual(old.steps);
  });
});
