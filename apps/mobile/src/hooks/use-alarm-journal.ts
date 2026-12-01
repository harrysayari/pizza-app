// Spec 008 T052 (research R7, contracts/deep-links.md): while the app runs, replay what the alarm
// did (on start, on each journal event and on coming back to the front) and open the screens the
// alarm's links name, both the link that started the app and links that arrive while it runs.
import { useEffect } from 'react';
import { AppState, Linking } from 'react-native';
import type { DoughAlarm } from '../../modules/dough-alarm';
import type { Clock } from '../platform/clock';
import { drainJournal, openLink } from '../store/actions/journal';
import { restoreOnOpen } from '../store/actions/restore';
import type { Store } from '../store/store';

export function useAlarmJournal(store: Store, alarm: DoughAlarm, clock: Clock): void {
  useEffect(() => {
    const deps = { store, alarm, clock };
    let live = true;
    void restoreOnOpen(deps); // Story 7: the journal, then the running rest's alarm again
    void Linking.getInitialURL().then((url) => {
      if (live && url) void openLink(deps, url);
    });
    const link = Linking.addEventListener('url', ({ url }) => void openLink(deps, url));
    const journal = alarm.addJournalListener(() => void drainJournal(deps));
    const resume = AppState.addEventListener('change', (s) => {
      if (s === 'active') void drainJournal(deps);
    });
    return () => {
      live = false;
      link.remove();
      journal.remove();
      resume.remove();
    };
  }, [store, alarm, clock]);
}
