import { describe, expect, it } from 'vitest';
import { planId } from '../../src/domain/ics';
import type { Plan } from '../../src/domain/schedule';
import { changeChoices, getPlan, makePlan, setRequest } from '../../src/state/actions/plan';
import { markReminderAdded, reminderAdded } from '../../src/state/actions/reminder';
import { createStore, initialState } from '../../src/state/store';

// Spec 005 FR-009, research R4: "added" is the planId the reminder was added for.
const NOW = new Date(2026, 10, 15, 10, 0).getTime(); // Sunday 15 Nov 2026, 10:00
const clock = { now: () => NOW };

function planFor(day: string, time: 'lunch' | 'dinner') {
  const store = createStore(initialState());
  setRequest({ day, time }, store, clock);
  makePlan(store, clock);
  return { store, plan: getPlan(store) as Plan };
}

describe('reminder state', () => {
  it('starts as not added', () => {
    const { store, plan } = planFor('2026-11-21', 'dinner');
    expect(store.getState().reminderFor).toBeNull();
    expect(reminderAdded(plan, store)).toBe(false);
  });

  it('is added for the plan it was marked on', () => {
    const { store, plan } = planFor('2026-11-21', 'dinner');
    markReminderAdded(plan, store);
    expect(store.getState().reminderFor).toBe(planId(plan));
    expect(reminderAdded(plan, store)).toBe(true);
  });

  it('is not added once a different plan is made', () => {
    const { store, plan } = planFor('2026-11-21', 'dinner');
    markReminderAdded(plan, store);
    changeChoices(store);
    setRequest({ day: '2026-11-22', time: 'dinner' }, store, clock);
    makePlan(store, clock);
    expect(reminderAdded(getPlan(store) as Plan, store)).toBe(false);
  });
});
