import { describe, expect, it } from 'vitest';
import { readyMessage } from '../src/alarm-copy';
import { alarmAt, estimateReadyWithAlarms, restAlarmRule, type ProgressSoFar } from '../src/alarm-timing';
import { estimateReady } from '../src/estimate';
import { POOLISH } from '../src/recipes';
import { planFromSaved } from '../src/saved';
import { buildPlan, type Plan } from '../src/schedule';
import type { Instant } from '../src/time';

// Spec 008 FR-018, SC-004 (T054): the ready time from the actual Done times and the alarm rules,
// and the message that appears only when it is 5 minutes or more from the plan.
declare const process: { env: Record<string, string | undefined> };
process.env.TZ = 'Australia/Sydney';

const MIN = 60_000;
const NOW = new Date(2026, 10, 15, 10, 0).getTime(); // Sun 15 Nov 2026, 10:00
const request = { size: 14 as const, pizzas: 4, day: '2026-11-21', time: 'dinner' as const };
const longest = buildPlan(POOLISH, request, NOW); // fridge as long as the bake allows (spec 009)
const withFridge = (minutes: number): Plan =>
  planFromSaved({ recipe: POOLISH, request, bakeAt: longest.bakeAt, longRestMinutes: minutes }, NOW, true);
const eighteen = withFridge(1080); // the spec's Story 3 example
const idx = (id: string, p: Plan = eighteen): number => p.steps.findIndex((s) => s.id === id);
const length = (p: Plan, i: number): number => p.steps[i]!.endAt - p.steps[i]!.startAt;

interface Walk {
  /** Progress right after step k was marked Done, as the app holds it. */
  after: ProgressSoFar;
  doneK: Instant;
  readyAt: Instant;
  /** Each rest's length, by index, as its alarm set it. */
  restMs: Map<number, number>;
}

/**
 * A cook who taps Done when each alarm rings and after each active step's planned length, except
 * on step k, which is marked Done `offsetMs` later (negative: earlier, but never before it began).
 */
function walk(plan: Plan, k: number, offsetMs: number): Walk {
  const doneAt: Record<string, Instant> = {};
  const restMs = new Map<number, number>();
  let start = plan.steps[0]!.startAt;
  let after: ProgressSoFar | undefined;
  let doneK = start;
  for (let i = 0; i < plan.steps.length; i++) {
    const step = plan.steps[i]!;
    let end = step.kind === 'wait' ? alarmAt(restAlarmRule(plan, i), start) : start + length(plan, i);
    if (step.kind === 'wait') restMs.set(i, end - start);
    if (i === k) {
      end = i === 0 ? end + offsetMs : Math.max(start, end + offsetMs);
      doneK = end;
    }
    doneAt[step.id] = end;
    if (i === k) {
      const next = plan.steps[i + 1];
      after = { current: i + 1, doneAt: { ...doneAt } };
      if (next?.kind === 'wait') after.running = { startedAt: end, alarmAt: alarmAt(restAlarmRule(plan, i + 1), end) };
    }
    start = end;
  }
  return { after: after!, doneK, readyAt: start, restMs };
}

const OFFSETS = [-480, -180, -60, -31, -25, -5, -4, 0, 4, 5, 25, 31, 60, 180, 480];

describe('estimateReadyWithAlarms', () => {
  it('is the planned bake time when everything runs to plan', () => {
    for (const plan of [eighteen, longest]) {
      expect(estimateReadyWithAlarms(plan, { current: 0, doneAt: {} }, plan.steps[0]!.startAt).readyAt).toBe(plan.bakeAt);
      expect(walk(plan, 0, 0).readyAt).toBe(plan.bakeAt);
    }
  });

  it('absorbs Done on "Mix the poolish" 25 minutes late in the fridge (Story 3)', () => {
    const w = walk(eighteen, 0, 25 * MIN);
    const est = estimateReadyWithAlarms(eighteen, w.after, w.doneK);
    expect(est.readyAt).toBe(eighteen.bakeAt);
    expect(w.restMs.get(idx('poolish-fridge'))).toBe((1080 - 25) * MIN);
    expect(readyMessage(est, eighteen)).toBeNull();
  });

  it('says 30 minutes later when the poolish goes into the fridge 3 hours late (Story 3)', () => {
    const w = walk(eighteen, idx('poolish-rest-sealed'), 180 * MIN);
    const est = estimateReadyWithAlarms(eighteen, w.after, w.doneK);
    expect(est.readyAt).toBe(eighteen.bakeAt + 30 * MIN);
    expect(est.minutesBehind).toBe(30);
    expect(w.restMs.get(idx('poolish-fridge'))).toBe(960 * MIN);
    expect(w.restMs.get(idx('final-proof'))).toBe(60 * MIN);
    expect(readyMessage(est, eighteen)).toBe('Your dough will now be ready at 8:00 pm, 30 minutes later than planned.');
  });

  it('uses the running rest’s alarm time, which already includes each 5 more minutes', () => {
    const f = idx('poolish-fridge');
    const startedAt = eighteen.steps[f]!.startAt + 150 * MIN; // 2 hr 30 min late: just absorbed
    const base = alarmAt(restAlarmRule(eighteen, f), startedAt);
    const progress = (snoozes: number): ProgressSoFar => ({
      current: f,
      doneAt: {},
      running: { startedAt, alarmAt: base + snoozes * 5 * MIN },
    });
    expect(estimateReadyWithAlarms(eighteen, progress(0), startedAt).readyAt).toBe(eighteen.bakeAt);
    expect(estimateReadyWithAlarms(eighteen, progress(1), startedAt).readyAt).toBe(eighteen.bakeAt + 5 * MIN);
    expect(estimateReadyWithAlarms(eighteen, progress(2), startedAt).readyAt).toBe(eighteen.bakeAt + 10 * MIN);
  });

  it('never ends the step on screen before now', () => {
    const p = idx('final-portion');
    const prev = eighteen.steps[p]!.startAt;
    const onScreen = { current: p, doneAt: { [eighteen.steps[p - 1]!.id]: prev } };
    expect(estimateReadyWithAlarms(eighteen, onScreen, prev).readyAt).toBe(eighteen.bakeAt);
    // 50 minutes on a 10-minute step: the final proof absorbs 30 of the 40.
    expect(estimateReadyWithAlarms(eighteen, onScreen, prev + 50 * MIN).readyAt).toBe(eighteen.bakeAt + 10 * MIN);
    // A rest that rang and is still on screen ends no earlier than now.
    const w = idx('final-bulk');
    const running = { startedAt: eighteen.steps[w]!.startAt, alarmAt: eighteen.steps[w]!.endAt };
    const rang = { current: w, doneAt: {}, running };
    expect(estimateReadyWithAlarms(eighteen, rang, running.alarmAt).readyAt).toBe(eighteen.bakeAt);
    expect(estimateReadyWithAlarms(eighteen, rang, running.alarmAt + 45 * MIN).readyAt).toBe(eighteen.bakeAt + 15 * MIN);
  });

  it('is the last Done once every step is done', () => {
    const last = eighteen.steps[eighteen.steps.length - 1]!;
    const progress = { current: eighteen.steps.length, doneAt: { [last.id]: eighteen.bakeAt + 7 * MIN } };
    expect(estimateReadyWithAlarms(eighteen, progress, eighteen.bakeAt + 9 * MIN).readyAt).toBe(eighteen.bakeAt + 7 * MIN);
  });

  it('leaves the web app’s estimateReady on planned lengths', () => {
    const doneAt = { [eighteen.steps[idx('poolish-rest-sealed')]!.id]: eighteen.steps[idx('poolish-rest-sealed')]!.endAt + 180 * MIN };
    expect(estimateReady(eighteen, doneAt, NOW).readyAt).toBe(eighteen.bakeAt + 180 * MIN);
  });

  // SC-004: late and early Dones of up to 8 hours on every step, for a plan with room in the
  // fridge (18 hours) and one with the longest fridge rest (spec 009).
  for (const [name, plan] of [
    ['18-hour fridge', eighteen],
    ['longest fridge', longest],
  ] as const) {
    describe(`SC-004, ${name}`, () => {
      it('predicts the ready time a cook following the alarms reaches, from every Done', () => {
        for (let k = 0; k < plan.steps.length; k++) {
          for (const offset of OFFSETS) {
            const w = walk(plan, k, offset * MIN);
            const est = estimateReadyWithAlarms(plan, w.after, w.doneK);
            expect({ k, offset, readyAt: est.readyAt }).toEqual({ k, offset, readyAt: w.readyAt });
            const shown = readyMessage(est, plan) !== null;
            expect({ k, offset, shown }).toEqual({ k, offset, shown: Math.abs(w.readyAt - plan.bakeAt) >= 5 * MIN });
          }
        }
      });

      it('keeps every rest its alarm sets within its recipe range', () => {
        for (let k = 0; k < plan.steps.length; k++) {
          for (const offset of OFFSETS) {
            for (const [i, ms] of walk(plan, k, offset * MIN).restMs) {
              const step = plan.recipe.steps[i]!;
              const [low, high] = step.range ?? [step.minutes, step.minutes];
              expect(ms).toBeGreaterThanOrEqual(low * MIN);
              expect(ms).toBeLessThanOrEqual(high * MIN);
            }
          }
        }
      });
    });
  }

  it('absorbs up to 30 minutes early in the final proof, and says so beyond', () => {
    // The longest fridge cannot grow, so an early start reaches the final proof.
    const at = (offset: number) => {
      const w = walk(longest, 0, offset * MIN);
      return estimateReadyWithAlarms(longest, w.after, w.doneK);
    };
    expect(at(-30).readyAt).toBe(longest.bakeAt);
    expect(readyMessage(at(-34), longest)).toBeNull();
    expect(readyMessage(at(-40), longest)).toBe('Your dough will now be ready at 7:20 pm, 10 minutes earlier than planned.');
  });
});

describe('readyMessage', () => {
  const bakeAt = eighteen.bakeAt; // Sat 7:30 pm
  const msg = (readyAt: Instant) => readyMessage({ readyAt }, eighteen);

  it('says nothing within 5 minutes either way', () => {
    for (const ms of [0, MIN, 4 * MIN, 5 * MIN - 1, -4 * MIN, -(5 * MIN - 1)]) expect(msg(bakeAt + ms)).toBeNull();
  });

  it('gives the new clock time and the difference spelled out from 5 minutes', () => {
    expect(msg(bakeAt + 5 * MIN)).toBe('Your dough will now be ready at 7:35 pm, 5 minutes later than planned.');
    expect(msg(bakeAt - 5 * MIN)).toBe('Your dough will now be ready at 7:25 pm, 5 minutes earlier than planned.');
    expect(msg(bakeAt + 61 * MIN)).toBe('Your dough will now be ready at 8:31 pm, 1 hour 1 minute later than planned.');
    expect(msg(bakeAt - 120 * MIN)).toBe('Your dough will now be ready at 5:30 pm, 2 hours earlier than planned.');
  });

  it('agrees with the clock it shows when the Done times carry seconds', () => {
    expect(msg(bakeAt + 5 * MIN + 40_000)).toBe('Your dough will now be ready at 7:35 pm, 5 minutes later than planned.');
    expect(msg(bakeAt - 5 * MIN - 20_000)).toBe('Your dough will now be ready at 7:24 pm, 6 minutes earlier than planned.');
  });
});
