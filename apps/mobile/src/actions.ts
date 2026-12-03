// Spec 008: the app-wide actions so far. Each one changes state through the store, and anything the
// native module holds is cancelled first (FR-035). Story tasks add the step actions.
import type { DoughAlarm } from '../modules/dough-alarm';
import type { Clock } from './platform/clock';
import { hideLater, laterOpen } from './store/actions/plan';
import type { Persistence } from './store/persistence';
import { freshState, type AppState, type WizardState } from './store/state';
import type { Store } from './store/store';

export interface Deps {
  store: Store;
  persistence: Persistence;
  alarm: DoughAlarm;
}

/** New plan: choices, ticks, steps and alarms go; the permission explanation stays seen. */
export async function startNewPlan({ store, alarm }: Deps): Promise<void> {
  await alarm.cancelAll();
  store.dispatch((s) => ({ ...freshState(), permissionsExplained: s.permissionsExplained, journalSeq: s.journalSeq }));
}

/** Clear saved data: everything the app saved is removed, including the explanation (FR-035). */
export async function clearSavedData({ store, persistence, alarm }: Deps): Promise<void> {
  await alarm.cancelAll();
  persistence.clear();
  store.reset(freshState());
}

/** Android back (FR-004): one question or one screen back; false on the first question lets Android leave.
 * Spec 011: on the "when" question an open Later list closes first. */
export function goBack(store: Store, clock?: Clock): boolean {
  const s = store.getState();
  if (clock !== undefined && s.screen === 'wizard' && s.wizard.slide === 3 && laterOpen(s, clock.now())) {
    hideLater({ store, clock });
    return true;
  }
  const back = backFrom(s);
  if (back === null) return false;
  store.dispatch(() => back);
  return true;
}

function backFrom(s: AppState): AppState | null {
  switch (s.screen) {
    case 'wizard':
      return s.wizard.slide === 1 ? null : { ...s, wizard: { ...s.wizard, slide: (s.wizard.slide - 1) as WizardState['slide'] } };
    case 'schedule': {
      // One screen back: the "when" question with the plan's answers chosen (Back to my plan returns).
      if (s.plan === undefined) return { ...s, screen: 'wizard' };
      const r = s.plan.request;
      return { ...s, screen: 'wizard', wizard: { slide: 3, size: r.size, count: r.pizzas, day: r.day, time: r.time } };
    }
    case 'steps':
      return { ...s, screen: 'schedule' };
    case 'permissions':
      return { ...s, screen: s.plan === undefined ? 'wizard' : 'steps' };
  }
}
