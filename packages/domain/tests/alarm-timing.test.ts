import { describe, expect, it } from 'vitest';
import { alarmAt, restAlarmRule, restChain, ringTimes, snoozeAllowed } from '../src/alarm-timing';
import { POOLISH } from '../src/recipes';
import { buildPlan, type Plan } from '../src/schedule';
import { SAMPLE, SAMPLE_WITH_LONG_REST } from './helpers/sample-recipe';

// Spec 008 FR-015 to FR-017, SC-004: when each rest's alarm rings, with the clock passed in.
declare const process: { env: Record<string, string | undefined> };
process.env.TZ = 'Australia/Sydney';

const MIN = 60_000;
const NOW = new Date(2026, 10, 15, 10, 0).getTime(); // Sun 15 Nov 2026, 10:00
const plan = buildPlan(POOLISH, { size: 14, pizzas: 4, day: '2026-11-21', time: 'dinner' }, NOW);
const idx = (id: string, p: Plan = plan): number => p.steps.findIndex((s) => s.id === id);
const FIXED = ['poolish-rest-open', 'poolish-rest-sealed', 'poolish-warm', 'final-oil-rest', 'final-bulk'];

describe('restAlarmRule', () => {
  it('gives each fixed rest its recipe length and no target', () => {
    for (const id of FIXED) {
      const minutes = POOLISH.steps.find((s) => s.id === id)!.minutes;
      expect(restAlarmRule(plan, idx(id))).toEqual({ stepId: id, minMs: minutes * MIN, maxMs: minutes * MIN, ranged: false });
    }
  });

  it('aims the fridge at the bake time minus the planned lengths after it, within 16 to 24 hours', () => {
    const after = POOLISH.steps.slice(idx('poolish-fridge') + 1).reduce((sum, s) => sum + s.minutes, 0);
    expect(after).toBe(275);
    expect(restAlarmRule(plan, idx('poolish-fridge'))).toEqual({
      stepId: 'poolish-fridge',
      target: plan.bakeAt - after * MIN,
      minMs: 960 * MIN,
      maxMs: 1440 * MIN,
      ranged: true,
    });
  });

  it('aims the final proof at the bake time, within 1 to 2 hours', () => {
    expect(restAlarmRule(plan, idx('final-proof'))).toEqual({
      stepId: 'final-proof',
      target: plan.bakeAt,
      minMs: 60 * MIN,
      maxMs: 120 * MIN,
      ranged: true,
    });
  });

  it('covers all 7 poolish rests and refuses an active step', () => {
    const rests = plan.steps.map((s, i) => (s.kind === 'wait' ? restAlarmRule(plan, i).stepId : null)).filter(Boolean);
    expect(rests).toHaveLength(7);
    expect(() => restAlarmRule(plan, 0)).toThrow(/poolish-mix/);
  });

  it('reads ranges from the recipe, not from poolish step ids', () => {
    const p = buildPlan(SAMPLE_WITH_LONG_REST, { size: 14, pizzas: 2, day: '2026-11-21', time: 'dinner' }, NOW);
    expect(restAlarmRule(p, idx('rise', p))).toMatchObject({ minMs: 90 * MIN, maxMs: 180 * MIN, ranged: true, target: p.steps[1]!.endAt });
    const q = buildPlan(SAMPLE, { size: 14, pizzas: 2, day: '2026-11-21', time: 'dinner' }, NOW);
    expect(restAlarmRule(q, idx('rise', q))).toEqual({ stepId: 'rise', minMs: 120 * MIN, maxMs: 120 * MIN, ranged: false });
  });
});

describe('alarmAt', () => {
  it('rings a fixed rest its length after it started, however late or early the Done', () => {
    for (const id of FIXED) {
      const rule = restAlarmRule(plan, idx(id));
      for (let shift = -8 * 60; shift <= 8 * 60; shift += 37) {
        const startedAt = plan.steps[idx(id)]!.startAt + shift * MIN;
        expect(alarmAt(rule, startedAt)).toBe(startedAt + rule.minMs);
      }
    }
  });

  it('rings the fridge at its target when started on time', () => {
    const i = idx('poolish-fridge');
    const rule = restAlarmRule(plan, i);
    expect(alarmAt(rule, plan.steps[i]!.startAt)).toBe(plan.steps[i]!.endAt);
  });

  it('keeps the fridge at its target when Done is up to 8 hours late, within 16 hours at least', () => {
    const i = idx('poolish-fridge');
    const rule = restAlarmRule(plan, i);
    const planned = plan.steps[i]!.startAt;
    // Planned fridge is 24 hours here (spec 009), so lateness up to 8 hours still meets the target.
    expect(alarmAt(rule, planned + 8 * 60 * MIN)).toBe(rule.target);
    // Later than that, it rings 16 hours after the start, after the target.
    expect(alarmAt(rule, planned + 9 * 60 * MIN)).toBe(planned + 9 * 60 * MIN + 960 * MIN);
  });

  it('never lets the fridge run past 24 hours when started early', () => {
    const i = idx('poolish-fridge');
    const rule = restAlarmRule(plan, i);
    const startedAt = plan.steps[i]!.startAt - 3 * 60 * MIN;
    expect(alarmAt(rule, startedAt)).toBe(startedAt + 1440 * MIN);
  });

  it('rings the final proof at the bake time, limited to 1 to 2 hours', () => {
    const i = idx('final-proof');
    const rule = restAlarmRule(plan, i);
    const planned = plan.steps[i]!.startAt; // 90 minutes before the bake
    expect(alarmAt(rule, planned)).toBe(plan.bakeAt);
    expect(alarmAt(rule, planned + 20 * MIN)).toBe(plan.bakeAt);
    expect(alarmAt(rule, planned + 45 * MIN)).toBe(planned + 45 * MIN + 60 * MIN);
    expect(alarmAt(rule, planned - 45 * MIN)).toBe(planned - 45 * MIN + 120 * MIN);
  });

  it('stays within the rest range on every step for Done up to 8 hours early or late', () => {
    plan.steps.forEach((s, i) => {
      if (s.kind !== 'wait') return;
      const rule = restAlarmRule(plan, i);
      for (let shift = -8 * 60; shift <= 8 * 60; shift += 1) {
        const startedAt = s.startAt + shift * MIN;
        const at = alarmAt(rule, startedAt);
        expect(at - startedAt).toBeGreaterThanOrEqual(rule.minMs);
        expect(at - startedAt).toBeLessThanOrEqual(rule.maxMs);
      }
    });
  });
});

describe('restChain', () => {
  it('lists the rests that follow directly, stopping before the next active step', () => {
    expect(restChain(plan, idx('poolish-rest-open')).map((c) => c.stepId)).toEqual([
      'poolish-rest-sealed',
      'poolish-fridge',
      'poolish-warm',
    ]);
    expect(restChain(plan, idx('poolish-warm'))).toEqual([]);
    expect(restChain(plan, idx('final-proof'))).toEqual([]);
  });

  it('carries each rest rule, its alarm words and whether a rest follows it', () => {
    const chain = restChain(plan, idx('poolish-rest-open'));
    expect(chain[0]).toEqual({
      ...restAlarmRule(plan, idx('poolish-rest-sealed')),
      title: 'Sealed rest is over.',
      body: 'Next: put it in the fridge.',
      nextIsRest: true,
    });
    expect(chain[1]).toMatchObject({ stepId: 'poolish-fridge', ranged: true, nextIsRest: true });
    expect(chain[2]).toMatchObject({ stepId: 'poolish-warm', body: 'Next: add the flours.', nextIsRest: false });
  });
});

describe('snoozeAllowed', () => {
  const fridge = restAlarmRule(plan, idx('poolish-fridge'));
  const startedAt = plan.steps[idx('poolish-fridge')]!.startAt;

  it('allows 5 more minutes on a ranged rest while it stays within the longest length', () => {
    expect(snoozeAllowed(fridge, startedAt, startedAt + 1435 * MIN)).toBe(true);
    expect(snoozeAllowed(fridge, startedAt, startedAt + 1436 * MIN)).toBe(false);
  });

  it('never allows it on a fixed rest', () => {
    const open = restAlarmRule(plan, idx('poolish-rest-open'));
    expect(snoozeAllowed(open, startedAt, startedAt + 15 * MIN)).toBe(false);
  });
});

describe('ringTimes', () => {
  it('rings for 2 minutes, repeats 5 minutes later for 2 minutes, then counts as missed', () => {
    const a = new Date(2026, 10, 16, 14, 55).getTime();
    expect(ringTimes(a)).toEqual({ first: [a, a + 2 * MIN], repeat: [a + 7 * MIN, a + 9 * MIN], missedAt: a + 9 * MIN });
  });
});
