import { describe, expect, it } from 'vitest';
import { POOLISH } from '../../src/domain/recipes';
import { progressCrumbs, restLabel, stepTimeText } from '../../src/domain/progress';
import { buildPlan } from '../../src/domain/schedule';

const MIN = 60_000;
const NOW = new Date(2026, 10, 15, 10, 0).getTime();
const plan = buildPlan(POOLISH, { size: 14, pizzas: 4, day: '2026-11-21', time: 'dinner' }, NOW);
const at = (id: string): number => plan.steps.findIndex((s) => s.id === id);

describe('progressCrumbs (the breadcrumb on the step screen)', () => {
  it('names the four parts of the schedule: Poolish, Rest, Final dough, Final rest', () => {
    expect(progressCrumbs(plan, 0).map((c) => c.label)).toEqual(['Poolish', 'Rest', 'Final dough', 'Final rest']);
  });

  it('marks the first part as now and the others as next on the first step', () => {
    expect(progressCrumbs(plan, 0).map((c) => c.state)).toEqual(['now', 'next', 'next', 'next']);
  });

  it('marks earlier parts done and later ones next, following the current step', () => {
    expect(progressCrumbs(plan, at('poolish-fridge')).map((c) => c.state)).toEqual(['done', 'now', 'next', 'next']);
    expect(progressCrumbs(plan, at('final-mix')).map((c) => c.state)).toEqual(['done', 'done', 'now', 'next']);
    expect(progressCrumbs(plan, at('final-proof')).map((c) => c.state)).toEqual(['done', 'done', 'done', 'now']);
  });

  it('marks every part done once all steps are finished', () => {
    expect(progressCrumbs(plan, plan.steps.length).map((c) => c.state)).toEqual(['done', 'done', 'done', 'done']);
  });
});

describe('stepTimeText (the time shown on the current part)', () => {
  it('shows the planned length before the step starts', () => {
    expect(stepTimeText({ plannedMinutes: 15, timer: 'idle', remainingMs: 15 * MIN })).toBe('15 min');
    expect(stepTimeText({ plannedMinutes: 1080, timer: 'idle', remainingMs: 0 })).toBe('18 hr');
  });
  it('shows the time left while a timer runs or is paused, rounded up to whole minutes', () => {
    expect(stepTimeText({ plannedMinutes: 15, timer: 'running', remainingMs: 10 * MIN })).toBe('10 min more');
    expect(stepTimeText({ plannedMinutes: 15, timer: 'running', remainingMs: 9 * MIN + 1 })).toBe('10 min more');
    expect(stepTimeText({ plannedMinutes: 15, timer: 'paused', remainingMs: 4 * MIN })).toBe('4 min more');
  });
  it('says "under 1 min more" in the last minute and "Time is up" when finished', () => {
    expect(stepTimeText({ plannedMinutes: 15, timer: 'running', remainingMs: 20_000 })).toBe('under 1 min more');
    expect(stepTimeText({ plannedMinutes: 15, timer: 'finished', remainingMs: 0 })).toBe('Time is up');
  });
});

// ---- Spec 006 FR-014: the step label instead of "Step N of 14" ----


describe('restLabel', () => {
  const idle = { state: 'idle' as const, remainingMs: 0 };

  it('counts this active step and the active steps after it up to the next rest', () => {
    expect(restLabel(plan, at('poolish-mix'), null)).toBe('1 step until the rest');
    expect(restLabel(plan, at('final-flours'), null)).toBe('4 steps until the rest');
    expect(restLabel(plan, at('final-work'), null)).toBe('1 step until the rest');
    expect(restLabel(plan, at('final-form'), null)).toBe('1 step until the rest');
    expect(restLabel(plan, at('final-portion'), null)).toBe('1 step until the rest');
  });

  it('on a timed rest: Resting, then time left while running or paused, then Rest over', () => {
    const i = at('poolish-rest-open');
    expect(restLabel(plan, i, null)).toBe('Resting');
    expect(restLabel(plan, i, idle)).toBe('Resting');
    expect(restLabel(plan, i, { state: 'running', remainingMs: 15 * MIN })).toBe('Resting: 15 min left');
    expect(restLabel(plan, i, { state: 'paused', remainingMs: 61 * 60_000 })).toBe('Resting: 1 hr 1 min left');
    expect(restLabel(plan, i, { state: 'running', remainingMs: 30_000 })).toBe('Resting: 1 min left');
    expect(restLabel(plan, i, { state: 'finished', remainingMs: 0 })).toBe('Rest over');
  });

  it('on the fridge rest (no timer): Resting until its end', () => {
    const fridge = plan.steps[at('poolish-fridge')]!;
    const d = new Date(fridge.endAt);
    const day = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][d.getDay()];
    expect(restLabel(plan, at('poolish-fridge'), null)).toMatch(new RegExp(`^Resting until ${day} \\d{1,2}:\\d{2} (am|pm)$`));
  });

  it('gives a label for every one of the 14 steps (SC-004)', () => {
    const labels = plan.steps.map((_, i) => restLabel(plan, i, null));
    expect(labels).toHaveLength(14);
    for (const l of labels) expect(l).toMatch(/^(\d+ steps? until the rest|Resting( until .+)?)$/);
  });
});
