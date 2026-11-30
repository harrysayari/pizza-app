import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { POOLISH } from '../../src/domain/recipes';
import { buildPlan } from '../../src/domain/schedule';
import { planFromSaved, stepsFromSaved } from '../../src/domain/saved';
import { clearAll, clearPlan, flush, load, save, STORAGE_KEY } from '../../src/state/persistence';
import { clearSavedData, startNewPlan } from '../../src/state/hydrate';
import { createStore, initialState, type AppState } from '../../src/state/store';

const NOW = new Date(2026, 10, 15, 10, 0).getTime();
const clock = { now: () => NOW };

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

class ThrowingStorage {
  getItem(): string | null {
    throw new Error('blocked');
  }
  setItem(): void {
    throw new Error('quota');
  }
  removeItem(): void {
    throw new Error('blocked');
  }
}

const request = { size: 14 as const, pizzas: 4, day: '2026-11-21', time: 'dinner' as const };

function fullState(): AppState {
  const plan = buildPlan(POOLISH, request, NOW);
  return {
    ...initialState(),
    request,
    bakeAt: plan.bakeAt,
    fridgeMinutes: plan.longRestMinutes,
    plan,
    ticked: { 'p-water': true, 'f-salt': true },
    doneAt: { 'poolish-mix': NOW + 60_000 },
    timer: { stepId: 'poolish-rest-open', state: 'running', endAt: NOW + 900_000, remainingMs: 900_000, alerted: false },
    preferences: { notify: 'on' },
    progress: { screen: 'steps', currentStepId: 'poolish-rest-open' },
  };
}

let storage: MemoryStorage;
const env = () => ({ storage, clock });

beforeEach(() => {
  storage = new MemoryStorage();
});
afterEach(() => {
  vi.useRealTimers();
});

describe('save and load', () => {
  it('round-trips a full state', () => {
    const s = fullState();
    save(s, env());
    flush();
    const loaded = load(env());
    expect(loaded).not.toBeNull();
    expect(loaded!.request).toEqual(s.request);
    expect(loaded!.bakeAt).toBe(s.bakeAt);
    expect(loaded!.fridgeMinutes).toBe(s.fridgeMinutes);
    expect(loaded!.ticked).toEqual(s.ticked);
    expect(loaded!.doneAt).toEqual(s.doneAt);
    expect(loaded!.timer).toEqual(s.timer);
    expect(loaded!.preferences).toEqual(s.preferences);
    expect(loaded!.progress).toEqual(s.progress);
  });

  it('writes the contract shape under pdp:v1, with ISO instants and no step list', () => {
    save(fullState(), env());
    flush();
    expect(STORAGE_KEY).toBe('pdp:v1');
    const raw = JSON.parse(storage.getItem('pdp:v1')!);
    expect(raw.version).toBe(1);
    expect(raw.request).toEqual(request);
    expect(typeof raw.bakeAt).toBe('string');
    expect(new Date(raw.bakeAt).getTime()).toBe(fullState().bakeAt);
    expect(raw.savedAt).toBe(new Date(NOW).toISOString());
    expect([...raw.ticked].sort()).toEqual(['f-salt', 'p-water']);
    expect(raw.steps).toBeUndefined();
    expect(raw.plan).toBeUndefined();
  });

  it('debounces: nothing is written until the delay passes or flush is called', () => {
    vi.useFakeTimers();
    save(fullState(), env());
    expect(storage.getItem('pdp:v1')).toBeNull();
    vi.advanceTimersByTime(1000);
    expect(storage.getItem('pdp:v1')).not.toBeNull();
  });

  it('loads as empty when missing, invalid, or of an unknown version', () => {
    expect(load(env())).toBeNull();
    storage.setItem('pdp:v1', '{not json');
    expect(load(env())).toBeNull();
    storage.setItem('pdp:v1', '"a string"');
    expect(load(env())).toBeNull();
    storage.setItem(
      'pdp:v1',
      JSON.stringify({ version: 2, preferences: { muted: false, keepScreenOn: true, theme: 'system' } }),
    );
    expect(load(env())).toBeNull();
    storage.setItem('pdp:v1', JSON.stringify({ version: 1 }));
    expect(load(env())).toBeNull();
  });

  it('drops invalid sections but keeps the valid ones, and ignores unknown fields', () => {
    storage.setItem(
      'pdp:v1',
      JSON.stringify({
        version: 1,
        future: { anything: true },
        request: { size: 13, pizzas: 4, day: '2026-11-21', time: 'dinner' },
        bakeAt: 'not a date',
        timer: { stepId: 5, state: 'running' },
        ticked: ['p-water', 7],
        preferences: { muted: true, keepScreenOn: true, theme: 'dark', extra: 1 }, // old fields: ignored (spec 006)
      }),
    );
    const loaded = load(env());
    expect(loaded).not.toBeNull();
    expect(loaded!.request).toBeNull();
    expect(loaded!.bakeAt).toBeNull();
    expect(loaded!.timer).toBeNull();
    expect(loaded!.ticked).toEqual({ 'p-water': true });
    expect(loaded!.preferences).toEqual({});
  });

  it('survives a storage that throws on every call', () => {
    const bad = { storage: new ThrowingStorage(), clock };
    expect(() => save(fullState(), bad)).not.toThrow();
    expect(() => flush()).not.toThrow();
    expect(load(bad)).toBeNull();
    expect(() => clearPlan(bad)).not.toThrow();
    expect(() => clearAll(bad)).not.toThrow();
  });

  it('survives no storage at all', () => {
    const none = { storage: null, clock };
    expect(() => save(fullState(), none)).not.toThrow();
    expect(() => flush()).not.toThrow();
    expect(load(none)).toBeNull();
  });

  it('an empty state with default preferences stores nothing', () => {
    save(fullState(), env());
    flush();
    save(initialState(), env());
    flush();
    expect(storage.getItem('pdp:v1')).toBeNull();
  });
});

describe('clearing', () => {
  it('clearPlan keeps preferences and drops everything else', () => {
    save(fullState(), env());
    flush();
    clearPlan(env());
    const loaded = load(env());
    expect(loaded).not.toBeNull();
    expect(loaded!.preferences).toEqual({ notify: 'on' });
    expect(loaded!.request).toBeNull();
    expect(loaded!.bakeAt).toBeNull();
    expect(loaded!.fridgeMinutes).toBeNull();
    expect(loaded!.ticked).toEqual({});
    expect(loaded!.doneAt).toEqual({});
    expect(loaded!.timer).toBeNull();
    expect(loaded!.progress.screen).toBe('plan');
  });

  it('clearAll removes everything including preferences', () => {
    save(fullState(), env());
    flush();
    clearAll(env());
    expect(storage.getItem('pdp:v1')).toBeNull();
    expect(load(env())).toBeNull();
  });

  it('a pending debounced save does not come back after a clear', () => {
    vi.useFakeTimers();
    save(fullState(), env());
    clearAll(env());
    vi.advanceTimersByTime(2000);
    expect(storage.getItem('pdp:v1')).toBeNull();
  });

  it('startNewPlan clears the plan and keeps preferences in the store', () => {
    const store = createStore(fullState());
    startNewPlan(store, env());
    const s = store.getState();
    expect(s.request).toBeNull();
    expect(s.plan).toBeNull();
    expect(s.bakeAt).toBeNull();
    expect(s.fridgeMinutes).toBeNull();
    expect(s.ticked).toEqual({});
    expect(s.doneAt).toEqual({});
    expect(s.timer).toBeNull();
    expect(s.progress).toEqual({ screen: 'plan', currentStepId: null });
    expect(s.preferences).toEqual({ notify: 'on' });
  });

  it('clearSavedData resets the store and removes the stored object when notifications are off', () => {
    const store = createStore({ ...fullState(), preferences: {} });
    save(store.getState(), env());
    flush();
    clearSavedData(store, env());
    expect(store.getState()).toEqual(initialState());
    expect(storage.getItem('pdp:v1')).toBeNull();
  });
});

describe('rebuilding the plan from saved inputs', () => {
  it('rebuilds the same steps as buildPlan from request, bakeAt and fridgeMinutes', () => {
    const plan = buildPlan(POOLISH, request, NOW);
    const steps = stepsFromSaved({ recipe: POOLISH, request, bakeAt: plan.bakeAt, longRestMinutes: plan.longRestMinutes });
    expect(steps).toEqual(plan.steps);
  });

  it('is identical after a reload with a later clock, and keeps a shortened fridge time', () => {
    // Friday 20 Nov 8:30 pm for a Saturday 7:30 pm bake: the fridge rest is shortened.
    const tight = buildPlan(POOLISH, request, new Date(2026, 10, 20, 20, 30).getTime());
    expect(tight.longRestMinutes).toBeLessThan(1080);
    const s = { ...initialState(), request, bakeAt: tight.bakeAt, fridgeMinutes: tight.longRestMinutes, plan: tight };
    save(s, env());
    flush();
    const loaded = load(env())!;
    const later = new Date(2026, 10, 22, 9, 0).getTime(); // the request's day is now past
    const rebuilt = planFromSaved(
      { recipe: POOLISH, request: loaded.request!, bakeAt: loaded.bakeAt!, longRestMinutes: loaded.fridgeMinutes! },
      later,
    );
    expect(rebuilt.steps).toEqual(tight.steps);
    expect(rebuilt.longRestMinutes).toBe(tight.longRestMinutes);
    expect(rebuilt.bakeAt).toBe(tight.bakeAt);
    expect(rebuilt.request).toEqual(request);
  });
});

describe('timer notifications (spec 002)', () => {
  const stateWith = (patch: Partial<AppState>): AppState => ({ ...fullState(), ...patch });

  it('"notify on" is saved with the preferences and read back', () => {
    const s = stateWith({ preferences: { notify: 'on' } });
    save(s, env());
    flush();
    expect(load(env())!.preferences.notify).toBe('on');
  });
  it('older saved data without the field reads as off', () => {
    storage.setItem(STORAGE_KEY, JSON.stringify({ version: 1, preferences: { muted: false, keepScreenOn: true, theme: 'system' } }));
    expect(load(env())!.preferences.notify).toBeUndefined();
  });
  it('a bad value falls back to off', () => {
    storage.setItem(STORAGE_KEY, JSON.stringify({ version: 1, preferences: { muted: false, keepScreenOn: true, theme: 'system', notify: 'yes' } }));
    expect(load(env())!.preferences.notify).toBeUndefined();
  });
  it('the choice is kept by Start a new plan and by Clear saved data (spec 006 FR-006)', () => {
    const store = createStore(stateWith({ preferences: { notify: 'on' } }));
    startNewPlan(store, env());
    expect(store.getState().preferences.notify).toBe('on');
    clearSavedData(store, env());
    expect(store.getState().preferences.notify).toBe('on');
    // Saved too, so it survives reopening the app.
    expect(JSON.parse(storage.getItem(STORAGE_KEY)!)).toMatchObject({ version: 1, preferences: { notify: 'on' } });
    expect(JSON.parse(storage.getItem(STORAGE_KEY)!).request).toBeUndefined();
  });
  it('a snooze and an acknowledged timer round trip', () => {
    const s = stateWith({
      snoozes: { 'poolish-fridge': NOW + 900_000 },
      timer: { stepId: 'poolish-rest-open', state: 'finished', endAt: NOW, remainingMs: 0, alerted: true, ack: true },
    });
    save(s, env());
    flush();
    const loaded = load(env())!;
    expect(loaded.snoozes).toEqual({ 'poolish-fridge': NOW + 900_000 });
    expect(loaded.timer!.ack).toBe(true);
  });
  it('Start a new plan clears snoozes', () => {
    const store = createStore(stateWith({ snoozes: { 'poolish-fridge': NOW } }));
    startNewPlan(store, env());
    expect(store.getState().snoozes).toEqual({});
  });
});

describe('the wizard (feature 003, contracts/saved-wizard.md)', () => {
  const onPlan = (wizard: AppState['wizard']): AppState => ({ ...initialState(), wizard });
  const saved = () => JSON.parse(storage.getItem(STORAGE_KEY) ?? '{}');

  it('round-trips the slide and the answers so far while the plan screen is showing', () => {
    save(onPlan({ slide: 2, draft: { size: 16, pizzas: 6, day: '2026-11-21', time: null } }), env());
    flush();
    expect(saved().version).toBe(1);
    expect(saved().wizard).toEqual({ slide: 2, size: 16, pizzas: 6, day: '2026-11-21' });
    expect(load(env())!.wizard).toEqual({ slide: 2, draft: { size: 16, pizzas: 6, day: '2026-11-21', time: null } });
  });

  it('is not written once the user is on the schedule or the steps', () => {
    save({ ...fullState(), wizard: { slide: 3, draft: { size: 16, pizzas: 6, day: null, time: null } } }, env());
    flush();
    expect(saved().wizard).toBeUndefined();
  });

  it('the default wizard alone stores nothing', () => {
    save(initialState(), env());
    flush();
    expect(storage.getItem(STORAGE_KEY)).toBeNull();
  });

  it('reads bad parts as their defaults and keeps the good ones', () => {
    storage.setItem(
      STORAGE_KEY,
      JSON.stringify({
        version: 1,
        preferences: { muted: false, keepScreenOn: true, theme: 'system' },
        wizard: { slide: 7, size: 13, pizzas: 40, day: 'Saturday', time: 'brunch' },
      }),
    );
    expect(load(env())!.wizard).toEqual({ slide: 1, draft: { size: 14, pizzas: 4, day: null, time: null } });
    storage.setItem(
      STORAGE_KEY,
      JSON.stringify({ version: 1, preferences: { muted: false, keepScreenOn: true, theme: 'system' }, wizard: { slide: 3, pizzas: 9, time: 'lunch' } }),
    );
    expect(load(env())!.wizard).toEqual({ slide: 3, draft: { size: 14, pizzas: 9, day: null, time: 'lunch' } });
  });

  it('an older save without the field, or an unreadable field, loads with no wizard', () => {
    storage.setItem(STORAGE_KEY, JSON.stringify({ version: 1, preferences: { muted: false, keepScreenOn: true, theme: 'system' } }));
    expect(load(env())!.wizard).toBeNull();
    storage.setItem(STORAGE_KEY, JSON.stringify({ version: 1, preferences: { muted: false, keepScreenOn: true, theme: 'system' }, wizard: 'slide 2' }));
    expect(load(env())!.wizard).toBeNull();
  });
});

describe('the too-early reminder (spec 005, contracts/saved-state-reminder.md)', () => {
  const ID = '0123456789abcdef';
  const raw = () => JSON.parse(storage.getItem(STORAGE_KEY)!) as Record<string, unknown>;

  it('writes reminderFor with a saved plan and reads it back', () => {
    save({ ...fullState(), reminderFor: ID }, env());
    flush();
    expect(raw().reminderFor).toBe(ID);
    expect(load(env())!.reminderFor).toBe(ID);
  });

  it('does not write it when it is null or when there is no plan', () => {
    save(fullState(), env());
    flush();
    expect('reminderFor' in raw()).toBe(false);
    save({ ...initialState(), preferences: { notify: 'on' }, reminderFor: ID }, env());
    flush();
    expect('reminderFor' in raw()).toBe(false);
  });

  it('reads a save from before this feature, and bad values, as not added', () => {
    save(fullState(), env());
    flush();
    expect(load(env())!.reminderFor).toBeNull();
    for (const bad of [42, 'ABCDEF0123456789', '0123', `${ID}0`, null]) {
      storage.setItem(STORAGE_KEY, JSON.stringify({ ...raw(), reminderFor: bad }));
      expect(load(env())!.reminderFor).toBeNull();
    }
  });

  it('ignores it when the saved plan is incomplete', () => {
    save({ ...fullState(), reminderFor: ID }, env());
    flush();
    const { bakeAt: _drop, ...noPlan } = raw();
    storage.setItem(STORAGE_KEY, JSON.stringify(noPlan));
    expect(load(env())!.reminderFor).toBeNull();
  });

  it('is removed by clearPlan and by clearAll', () => {
    save({ ...fullState(), reminderFor: ID }, env());
    flush();
    clearPlan(env());
    expect('reminderFor' in raw()).toBe(false);
    save({ ...fullState(), reminderFor: ID }, env());
    flush();
    clearAll(env());
    expect(storage.getItem(STORAGE_KEY)).toBeNull();
  });
});

describe('the too-early reminder on start-up and reset (spec 005)', () => {
  it('Start a new plan forgets it', () => {
    const store = createStore({ ...fullState(), reminderFor: '0123456789abcdef' });
    startNewPlan(store, env());
    expect(store.getState().reminderFor).toBeNull();
  });

  it('Clear saved data forgets it', () => {
    const store = createStore({ ...fullState(), reminderFor: '0123456789abcdef' });
    clearSavedData(store, env());
    expect(store.getState().reminderFor).toBeNull();
  });
});

describe('preferences after spec 006 (contracts/saved-preferences.md)', () => {
  const raw = () => JSON.parse(storage.getItem(STORAGE_KEY)!) as Record<string, unknown>;

  it('defaults to empty preferences', () => {
    expect(initialState().preferences).toEqual({});
  });

  it('loads an old save with muted, keepScreenOn and theme, and drops them on the next save', () => {
    storage.setItem(STORAGE_KEY, JSON.stringify({ version: 1, preferences: { muted: true, keepScreenOn: false, theme: 'dark', notify: 'on' } }));
    const loaded = load(env())!;
    expect(loaded.preferences).toEqual({ notify: 'on' });
    save({ ...initialState(), preferences: loaded.preferences }, env());
    flush();
    expect(raw().preferences).toEqual({ notify: 'on' });
  });

  it('loads a save whose preferences lack the old fields (previously rejected)', () => {
    storage.setItem(STORAGE_KEY, JSON.stringify({ version: 1, preferences: {}, request }));
    expect(load(env())).not.toBeNull();
    expect(load(env())!.request).toEqual(request);
  });

  it('an empty state stores nothing', () => {
    storage.setItem(STORAGE_KEY, 'x');
    save(initialState(), env());
    flush();
    expect(storage.getItem(STORAGE_KEY)).toBeNull();
  });
});

describe('the recipe in saved data (spec 007 US2, data-model.md)', () => {
  it('saved data from before spec 007 (no recipe named) loads as poolish', () => {
    const plan = buildPlan(POOLISH, request, NOW);
    storage.setItem(
      STORAGE_KEY,
      JSON.stringify({ version: 1, preferences: {}, request, bakeAt: new Date(plan.bakeAt).toISOString(), fridgeMinutes: plan.longRestMinutes }),
    );
    const loaded = load(env())!;
    expect(loaded.recipeId).toBe('poolish');
    expect(loaded.request).toEqual(request);
    expect(loaded.bakeAt).toBe(plan.bakeAt);
    expect(loaded.fridgeMinutes).toBe(plan.longRestMinutes);
  });

  it('a saved plan names its recipe, keeps version 1 and the fridgeMinutes key', () => {
    save({ ...fullState(), recipeId: 'poolish' }, env());
    flush();
    const raw = JSON.parse(storage.getItem(STORAGE_KEY)!) as Record<string, unknown>;
    expect(raw.version).toBe(1);
    expect(raw.recipe).toBe('poolish');
    expect(typeof raw.fridgeMinutes).toBe('number');
    expect(raw).not.toHaveProperty('longRestMinutes');
  });

  it('a recipe the app does not know drops the plan, keeps the rest and does not throw', () => {
    const plan = buildPlan(POOLISH, request, NOW);
    storage.setItem(
      STORAGE_KEY,
      JSON.stringify({
        version: 1,
        preferences: { notify: 'on' },
        recipe: 'sourdough',
        request,
        bakeAt: new Date(plan.bakeAt).toISOString(),
        fridgeMinutes: plan.longRestMinutes,
      }),
    );
    const loaded = load(env())!;
    expect(loaded).not.toBeNull();
    expect(loaded.recipeId).toBeNull();
    expect(loaded.bakeAt).toBeNull();
    expect(loaded.fridgeMinutes).toBeNull();
    expect(loaded.preferences).toEqual({ notify: 'on' });
  });

  it('what the new code writes still has every key the current release reads, unchanged', () => {
    const s = fullState();
    save(s, env());
    flush();
    const raw = JSON.parse(storage.getItem(STORAGE_KEY)!) as Record<string, unknown>;
    // The current release accepts version 1 and ignores keys it does not know (schema additionalProperties: true).
    const { recipe: _recipe, ...asBefore } = raw;
    storage.setItem(STORAGE_KEY, JSON.stringify(asBefore));
    const old = load(env())!;
    storage.setItem(STORAGE_KEY, JSON.stringify(raw));
    const now = load(env())!;
    expect(now).toEqual(old);
  });
});
