// Spec 005: whether the too-early calendar reminder was added for the plan on screen (FR-009, research R4).
// Stored as the plan's id, so any different plan (new choices, a shared link, Start a new plan) reads as not added.

import { planId } from '@pizza/domain/ics';
import type { Plan } from '@pizza/domain/schedule';
import { store as appStore, type Store } from '../store';

export function markReminderAdded(plan: Plan, store: Store = appStore): void {
  store.update({ reminderFor: planId(plan) });
}

export function reminderAdded(plan: Plan, store: Store = appStore): boolean {
  return store.getState().reminderFor === planId(plan);
}
