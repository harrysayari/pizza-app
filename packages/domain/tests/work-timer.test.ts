import { describe, expect, it } from 'vitest';
import { estimateReadyWithAlarms } from '../src/alarm-timing';
import type { RecipeStep } from '../src/recipe';
import { POOLISH } from '../src/recipes';
import { buildPlan } from '../src/schedule';
import {
  offersWorkTimer,
  WORK_TIMER_MIN_MINUTES,
  workTimerAlarm,
  workTimerEnd,
  workTimerOffer,
  workTimerSentence,
} from '../src/work-timer';
import { SAMPLE } from './helpers/sample-recipe';

// Spec 010 FR-001, FR-003, FR-006, FR-009, FR-011 and contracts/work-timer-copy.md (draft).
declare const process: { env: Record<string, string | undefined> };
process.env.TZ = 'Australia/Sydney';

const MIN = 60_000;
const at = (d: number, h: number, m: number): number => new Date(2026, 10, d, h, m).getTime(); // November 2026
const plan = buildPlan(POOLISH, { size: 14, pizzas: 4, day: '2026-11-21', time: 'dinner' }, at(15, 10, 0));
const idx = (id: string): number => plan.steps.findIndex((s) => s.id === id);

const step = (kind: RecipeStep['kind'], minutes: number): Pick<RecipeStep, 'kind' | 'minutes'> => ({ kind, minutes });

describe('offersWorkTimer', () => {
  it('offers a timer on hands-on steps of 2 minutes or more, never on a rest', () => {
    expect(WORK_TIMER_MIN_MINUTES).toBe(2);
    expect(offersWorkTimer(step('active', 2))).toBe(true);
    expect(offersWorkTimer(step('active', 15))).toBe(true);
    expect(offersWorkTimer(step('active', 1))).toBe(false);
    expect(offersWorkTimer(step('active', 0))).toBe(false);
    expect(offersWorkTimer(step('wait', 15))).toBe(false);
    expect(offersWorkTimer(step('wait', 1))).toBe(false);
  });
});

describe('workTimerOffer (poolish)', () => {
  it('offers a timer on exactly the 7 hands-on steps, each at its planned length (SC-001)', () => {
    const offers = plan.steps.map((_, i) => workTimerOffer(plan, i));
    const offered = offers.flatMap((o) => (o === null ? [] : [[o.stepId, o.minutes]]));
    expect(offered).toEqual([
      ['poolish-mix', 3],
      ['final-flours', 5],
      ['final-water', 5],
      ['final-mix', 15],
      ['final-work', 10],
      ['final-form', 5],
      ['final-portion', 10],
    ]);
    plan.steps.forEach((s, i) => {
      if (s.kind === 'wait') expect(workTimerOffer(plan, i)).toBeNull();
    });
  });

  it('times a range step at the top of its range: Mix the dough 15, Mix the poolish 3 (FR-003)', () => {
    expect(workTimerOffer(plan, idx('final-mix'))!.ms).toBe(15 * MIN);
    expect(workTimerOffer(plan, idx('poolish-mix'))!.ms).toBe(3 * MIN);
  });

  it('gives the label, alarm words and countdown words of contracts/work-timer-copy.md', () => {
    expect(workTimerOffer(plan, idx('final-mix'))).toEqual({
      stepId: 'final-mix',
      minutes: 15,
      ms: 15 * MIN,
      label: 'Set a timer for 15 minutes',
      title: 'Mixing time is up.',
      body: 'Tap Done when the dough has come together.',
      countdownText: 'Mix the dough',
      countdownBody: 'Timer for 15 minutes.',
    });
    expect(workTimerOffer(plan, idx('poolish-mix'))!.label).toBe('Set a timer for 3 minutes');
  });

  it('offers nothing past the last step or before the first', () => {
    expect(workTimerOffer(plan, plan.steps.length)).toBeNull();
    expect(workTimerOffer(plan, -1)).toBeNull();
  });

  it('refuses a step that offers a timer but has no words (a recipe that fails checkRecipe)', () => {
    const i = idx('final-mix');
    const broken = {
      ...plan,
      recipe: { ...plan.recipe, steps: plan.recipe.steps.map((s, j) => (j === i ? { ...s, timer: undefined } : s)) },
    };
    expect(() => workTimerOffer(broken, i)).toThrow(/final-mix/);
  });

  it('works for any recipe: the sample offers on its hands-on steps only', () => {
    const sample = buildPlan(SAMPLE, { size: 14, pizzas: 2, day: '2026-11-21', time: 'dinner' }, at(15, 10, 0));
    const offered = sample.steps.map((_, i) => workTimerOffer(sample, i)?.minutes ?? null);
    expect(offered).toEqual([10, null, 15, null, 5]);
  });
});

describe('workTimerEnd and workTimerAlarm', () => {
  const offer = workTimerOffer(plan, idx('final-mix'))!;
  const now = at(21, 15, 40);

  it('ends the planned length after the tap', () => {
    expect(workTimerEnd(offer, now)).toBe(now + 15 * MIN);
  });

  it('gives the module everything it says (contracts/work-timer-module.md)', () => {
    expect(workTimerAlarm(offer, now)).toEqual({
      stepId: 'final-mix',
      startedAt: now,
      endAt: now + 15 * MIN,
      title: 'Mixing time is up.',
      body: 'Tap Done when the dough has come together.',
      countdownText: 'Mix the dough',
      countdownBody: 'Timer for 15 minutes.',
    });
  });
});

describe('workTimerSentence', () => {
  const now = at(21, 19, 40);
  const end = now + 15 * MIN;

  it('says when it rings, at each alert level', () => {
    expect(workTimerSentence(end, now, 'full')).toBe("I'll ring you in 15 minutes, at 7:55 pm.");
    expect(workTimerSentence(end, now, 'alerts')).toBe("I'll send you an alert in 15 minutes, at 7:55 pm.");
    expect(workTimerSentence(end, now, 'none')).toBe('Keep the app open: it rings at 7:55 pm.');
  });

  it('counts whole minutes up, and never below 1 minute', () => {
    expect(workTimerSentence(end, now + 30_000, 'full')).toBe("I'll ring you in 15 minutes, at 7:55 pm.");
    expect(workTimerSentence(end, end - 1_000, 'full')).toBe("I'll ring you in 1 minute, at 7:55 pm.");
    expect(workTimerSentence(end, end, 'full')).toBe("I'll ring you in 1 minute, at 7:55 pm.");
  });
});

describe('FR-009: a hands-on timer never moves the plan', () => {
  it('leaves the ready estimate to Done times only', () => {
    const i = idx('final-mix');
    const progress = { current: i, doneAt: Object.fromEntries(plan.steps.slice(0, i).map((s) => [s.id, s.endAt])) };
    const now = plan.steps[i]!.startAt;
    const before = estimateReadyWithAlarms(plan, progress, now);
    // The app keeps the timer beside the progress the estimate reads; the estimate takes no timer.
    const withTimer = { ...progress, workTimer: { stepId: 'final-mix', startedAt: now, endAt: now + 15 * MIN } };
    expect(estimateReadyWithAlarms(plan, withTimer, now)).toEqual(before);
    expect(before.readyAt).toBe(plan.bakeAt);
  });
});
