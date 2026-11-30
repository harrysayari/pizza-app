import { describe, expect, it } from 'vitest';
import { POOLISH } from '@pizza/domain/recipes';
import { buildPlan } from '@pizza/domain/schedule';
import { defaultDraft } from '@pizza/domain/wizard';
import {
  cancelChange,
  changeChoices,
  comeBackAt,
  currentChoices,
  draftIsTooSoon,
  goToSlide,
  makePlan,
  nextSlide,
  prevSlide,
  setRequest,
} from '../../src/state/actions/plan';
import { createStore, initialState } from '../../src/state/store';

// Feature 003: while the plan screen shows the wizard, choices edit a draft; only "Make my plan" builds.
const NOW = new Date(2026, 10, 15, 10, 0).getTime(); // Sunday 15 Nov 2026, 10:00
const clock = { now: () => NOW };
const SAT = '2026-11-21';

function fresh() {
  return createStore(initialState());
}

describe('the draft on the plan screen', () => {
  it('setRequest only edits the draft: no request and no plan', () => {
    const store = fresh();
    setRequest({ size: 16, day: SAT, time: 'dinner' }, store, clock);
    const s = store.getState();
    expect(s.wizard.draft).toEqual({ size: 16, pizzas: 4, day: SAT, time: 'dinner' });
    expect(s.request).toBeNull();
    expect(s.plan).toBeNull();
  });

  it('currentChoices returns the draft, with a day that is no longer offered cleared', () => {
    const store = fresh();
    store.update({ wizard: { slide: 3, draft: { size: 12, pizzas: 6, day: '2026-11-14', time: 'lunch' } } });
    expect(currentChoices(store, NOW)).toEqual({ size: 12, pizzas: 6, day: null, time: 'lunch' });
  });

  it('makePlan builds from the draft, shows the schedule and resets the wizard', () => {
    const store = fresh();
    setRequest({ pizzas: 6, day: SAT, time: 'dinner' }, store, clock);
    makePlan(store, clock);
    const s = store.getState();
    const expected = buildPlan(POOLISH, { size: 14, pizzas: 6, day: SAT, time: 'dinner' }, NOW);
    expect(s.request).toEqual({ size: 14, pizzas: 6, day: SAT, time: 'dinner' });
    expect(s.bakeAt).toBe(expected.bakeAt);
    expect(s.fridgeMinutes).toBe(expected.longRestMinutes);
    expect(s.progress.screen).toBe('schedule');
    expect(s.wizard).toEqual({ slide: 1, draft: defaultDraft() });
  });

  it('makePlan does nothing until a day and a time are chosen', () => {
    const store = fresh();
    makePlan(store, clock);
    expect(store.getState().plan).toBeNull();
    expect(store.getState().progress.screen).toBe('plan');
  });

  it('makePlan does nothing while the choice is too soon', () => {
    const store = fresh();
    const evening = { now: () => new Date(2026, 10, 15, 20, 0).getTime() }; // Sunday 8:00 pm
    setRequest({ day: '2026-11-16', time: 'lunch' }, store, evening); // Monday 12:30: 16.5 hours away
    expect(draftIsTooSoon(store, evening)).toBe(true);
    makePlan(store, evening);
    expect(store.getState().plan).toBeNull();
    setRequest({ day: SAT }, store, evening);
    expect(draftIsTooSoon(store, evening)).toBe(false);
  });
});

describe('making the plan again (clarification A)', () => {
  function withProgress() {
    const store = fresh();
    setRequest({ day: SAT, time: 'dinner' }, store, clock);
    makePlan(store, clock);
    store.update({
      ticked: { 'p-water': true },
      doneAt: { 'poolish-mix': NOW },
      snoozes: { 'final-rest': NOW + 1 },
      timer: { stepId: 'poolish-rest-open', state: 'running', endAt: NOW + 900_000, remainingMs: 900_000, alerted: false },
    });
    return store;
  }

  it('keeps done steps, the timer and snoozes; ticks stay when size and count are unchanged', () => {
    const store = withProgress();
    changeChoices(store);
    setRequest({ time: 'early' }, store, clock);
    makePlan(store, clock);
    const s = store.getState();
    expect(s.request!.time).toBe('early');
    expect(s.doneAt).toEqual({ 'poolish-mix': NOW });
    expect(s.timer!.stepId).toBe('poolish-rest-open');
    expect(s.snoozes).toEqual({ 'final-rest': NOW + 1 });
    expect(s.ticked).toEqual({ 'p-water': true });
  });

  it('resets ticks only when the size or count changed', () => {
    const store = withProgress();
    changeChoices(store);
    setRequest({ pizzas: 8 }, store, clock);
    makePlan(store, clock);
    expect(store.getState().ticked).toEqual({});
  });

  it('does not touch the plan while the answers are being changed', () => {
    const store = withProgress();
    const before = store.getState().plan;
    changeChoices(store);
    setRequest({ time: 'lunch' }, store, clock);
    expect(store.getState().plan).toBe(before);
    expect(store.getState().request!.time).toBe('dinner');
  });
});

describe('moving between slides', () => {
  it('changeChoices opens slide 1 with the plan answers', () => {
    const store = fresh();
    setRequest({ size: 16, pizzas: 9, day: SAT, time: 'lunch' }, store, clock);
    makePlan(store, clock);
    changeChoices(store);
    expect(store.getState().progress.screen).toBe('plan');
    expect(store.getState().wizard).toEqual({ slide: 1, draft: { size: 16, pizzas: 9, day: SAT, time: 'lunch' } });
  });

  it('cancelChange returns to the schedule with the plan untouched and the edits dropped', () => {
    const store = fresh();
    setRequest({ size: 16, pizzas: 9, day: SAT, time: 'lunch' }, store, clock);
    makePlan(store, clock);
    const before = store.getState().plan;
    changeChoices(store);
    setRequest({ size: 12, time: 'dinner' }, store, clock);
    cancelChange(store);
    const s = store.getState();
    expect(s.progress.screen).toBe('schedule');
    expect(s.plan).toBe(before);
    expect(s.request).toEqual({ size: 16, pizzas: 9, day: SAT, time: 'lunch' });
    expect(s.wizard).toEqual({ slide: 1, draft: { size: 16, pizzas: 9, day: SAT, time: 'lunch' } });
  });

  it('cancelChange does nothing when there is no plan yet', () => {
    const store = fresh();
    cancelChange(store);
    expect(store.getState().progress.screen).toBe('plan');
  });

  it('nextSlide, prevSlide and goToSlide change only the slide', () => {
    const store = fresh();
    setRequest({ pizzas: 7 }, store, clock);
    nextSlide(store);
    expect(store.getState().wizard.slide).toBe(2);
    nextSlide(store);
    nextSlide(store);
    expect(store.getState().wizard.slide).toBe(3);
    prevSlide(store);
    expect(store.getState().wizard.slide).toBe(2);
    goToSlide(1, store);
    expect(store.getState().wizard).toEqual({ slide: 1, draft: { ...defaultDraft(), pizzas: 7 } });
  });
});

describe('comeBackAt (spec 005 FR-003a, FR-004)', () => {
  it('is the first step of the plan the choices would give, when that bake is too early', () => {
    const store = fresh();
    setRequest({ day: SAT, time: 'dinner' }, store, clock);
    expect(comeBackAt(store, clock)).toBe(new Date(2026, 10, 20, 13, 37).getTime()); // Fri 1:37 pm (spec 009; was 7:37 pm)
  });

  it('is null when the bake is within the longest preparation time', () => {
    const store = fresh();
    setRequest({ day: '2026-11-16', time: 'lunch' }, store, clock); // Mon 12:30, 26 hr 30 min away
    expect(comeBackAt(store, clock)).toBeNull();
  });

  it('is null while the choices are incomplete', () => {
    const store = fresh();
    setRequest({ day: SAT }, store, clock);
    expect(comeBackAt(store, clock)).toBeNull();
  });
});
