import { buildPlan } from '@pizza/domain/schedule';
import { POOLISH } from '@pizza/domain/recipes';
import { createPersistence, STATE_KEY, type KeyValue } from '../src/store/persistence';
import { freshState, parseState, planOf, type AppState } from '../src/store/state';

// Spec 008 T028, data-model.md §2: the AppState document under `dough-planner/state`.
const MIN = 60_000;
const NOW = new Date(2026, 10, 15, 10, 0).getTime();
const request = { size: 14 as const, pizzas: 4, day: '2026-11-21', time: 'dinner' as const };
const built = buildPlan(POOLISH, request, NOW);
const fridge = built.steps.findIndex((s) => s.id === 'poolish-fridge');

function memoryKv(initial: Record<string, string> = {}): KeyValue & { data: Record<string, string> } {
  const data = { ...initial };
  return {
    data,
    getItemSync: (k) => data[k] ?? null,
    setItemSync: (k, v) => {
      data[k] = v;
    },
    removeItemSync: (k) => {
      const had = k in data;
      delete data[k];
      return had;
    },
  };
}

function stateWithPlan(over: Partial<AppState> = {}): AppState {
  return {
    ...freshState(),
    plan: { recipe: 'poolish', request, bakeAt: built.bakeAt, longRestMinutes: built.longRestMinutes },
    screen: 'steps',
    ticked: ['p-water'],
    progress: {
      current: fridge,
      doneAt: { 'poolish-mix': NOW },
      running: { stepId: 'poolish-fridge', startedAt: NOW, alarmAt: NOW + 1440 * MIN, snoozes: 0 },
      undo: { stepId: 'poolish-rest-sealed', until: NOW + 60_000 },
    },
    ...over,
  };
}

const roundTrip = (s: AppState, now = NOW): AppState => parseState(JSON.stringify(s), now);

describe('parseState', () => {
  it('round-trips a full state', () => {
    const s = stateWithPlan({ startAlarm: { planId: 'p1', at: NOW + 30 * MIN }, permissionsExplained: true, journalSeq: 7 });
    expect(roundTrip(s)).toEqual(s);
    const blocked = stateWithPlan({ startAlarm: { planId: 'p1', at: NOW + 30 * MIN, blocked: true } });
    expect(roundTrip(blocked)).toEqual(blocked);
  });

  // Spec 011 FR-013, research R5: state saved before the meal list still loads.
  it('keeps a saved wizard day and time (the chosen meal) and the Later list when open', () => {
    const wizard = { slide: 3 as const, size: 16 as const, count: 6, day: '2026-11-17', time: 'early' as const };
    expect(roundTrip({ ...freshState(), wizard }).wizard).toEqual(wizard);
    expect(roundTrip({ ...freshState(), wizard: { ...wizard, later: true } }).wizard).toEqual({ ...wizard, later: true });
    const raw = JSON.stringify({ ...freshState(), wizard: { ...wizard, later: 'yes' } });
    expect(parseState(raw, NOW).wizard).toEqual(wizard);
  });

  it('drops spec 008’s saved Remind me reminder', () => {
    const raw = JSON.stringify({ ...stateWithPlan(), reminder: { planId: 'p1', at: [NOW, NOW + 30 * MIN] } });
    expect(parseState(raw, NOW)).toEqual(stateWithPlan());
  });

  it('drops a start alarm that is not well formed', () => {
    for (const startAlarm of [{ planId: 1, at: NOW }, { planId: 'p1' }, { planId: 'p1', at: 'soon' }, 'p1']) {
      const raw = JSON.stringify({ ...stateWithPlan(), startAlarm });
      expect(parseState(raw, NOW).startAlarm).toBeUndefined();
    }
  });

  it('starts fresh with nothing saved, bad JSON or an unknown version', () => {
    expect(parseState(null, NOW)).toEqual(freshState());
    expect(parseState('{not json', NOW)).toEqual(freshState());
    expect(parseState(JSON.stringify({ ...stateWithPlan(), version: 2 }), NOW)).toEqual(freshState());
    expect(parseState('42', NOW)).toEqual(freshState());
  });

  it('reads a plan with no recipe as poolish', () => {
    const s = stateWithPlan();
    const { recipe: _r, ...plan } = s.plan!;
    const back = parseState(JSON.stringify({ ...s, plan }), NOW);
    expect(back.plan).toEqual(plan);
    expect(planOf(back, NOW)!.recipe).toBe(POOLISH);
  });

  it('drops a plan whose recipe is unknown, with its progress and start alarm', () => {
    const s = stateWithPlan({ startAlarm: { planId: 'p1', at: NOW } });
    const back = roundTrip({ ...s, plan: { ...s.plan!, recipe: 'sourdough' } });
    expect(back.plan).toBeUndefined();
    expect(back.progress).toBeUndefined();
    expect(back.startAlarm).toBeUndefined();
    expect(back.screen).toBe('wizard');
  });

  it('drops a plan whose long rest is outside its range', () => {
    const s = stateWithPlan();
    expect(roundTrip({ ...s, plan: { ...s.plan!, longRestMinutes: 2000 } }).plan).toBeUndefined();
  });

  it('drops a running rest that is not the waiting step on screen', () => {
    const s = stateWithPlan();
    const p = s.progress!;
    expect(roundTrip({ ...s, progress: { ...p, current: fridge + 2 } }).progress!.running).toBeUndefined();
    expect(roundTrip({ ...s, progress: { ...p, running: { ...p.running!, stepId: 'poolish-warm' } } }).progress!.running).toBeUndefined();
    const active = built.steps.findIndex((st) => st.id === 'final-flours');
    expect(
      roundTrip({ ...s, progress: { ...p, current: active, running: { ...p.running!, stepId: 'final-flours' } } }).progress!.running,
    ).toBeUndefined();
  });

  it('drops an undo whose minute has passed', () => {
    const s = stateWithPlan();
    expect(roundTrip(s, NOW + 59_000).progress!.undo).toEqual(s.progress!.undo);
    expect(roundTrip(s, NOW + 61_000).progress!.undo).toBeUndefined();
  });

  it('drops progress pointing past the last step', () => {
    const s = stateWithPlan();
    expect(roundTrip({ ...s, progress: { ...s.progress!, current: 99 } }).progress).toBeUndefined();
  });

  it('keeps the wizard answers but not an impossible slide', () => {
    const s = { ...freshState(), wizard: { slide: 2 as const, size: 16 as const, count: 3 } };
    expect(roundTrip(s).wizard).toEqual(s.wizard);
    expect(parseState(JSON.stringify({ ...s, wizard: { slide: 9 } }), NOW).wizard).toEqual(freshState().wizard);
  });

  it('opens the wizard when a plan screen has no plan', () => {
    expect(roundTrip({ ...freshState(), screen: 'schedule' }).screen).toBe('wizard');
  });
});

describe('planOf', () => {
  it('rebuilds the plan the cook saved, never re-planned against a later clock', () => {
    const plan = planOf(stateWithPlan(), NOW + 3 * 60 * MIN)!;
    expect(plan.steps.map((s) => s.startAt)).toEqual(built.steps.map((s) => s.startAt));
    expect(plan.longRestMinutes).toBe(built.longRestMinutes);
  });

  it('is null with no plan', () => {
    expect(planOf(freshState(), NOW)).toBeNull();
  });
});

describe('persistence', () => {
  it('saves under dough-planner/state and loads it back', () => {
    const kv = memoryKv();
    const p = createPersistence(kv);
    const s = stateWithPlan();
    p.save(s);
    expect(Object.keys(kv.data)).toEqual([STATE_KEY]);
    expect(STATE_KEY).toBe('dough-planner/state');
    expect(p.load(NOW)).toEqual(s);
  });

  it('clear removes everything it saved', () => {
    const kv = memoryKv();
    const p = createPersistence(kv);
    p.save(stateWithPlan({ permissionsExplained: true }));
    p.clear();
    expect(kv.data).toEqual({});
    expect(p.load(NOW)).toEqual(freshState());
  });

  it('starts fresh when the store cannot be read', () => {
    const p = createPersistence({
      getItemSync: () => {
        throw new Error('disk');
      },
      setItemSync: () => undefined,
      removeItemSync: () => false,
    });
    expect(p.load(NOW)).toEqual(freshState());
  });
});
