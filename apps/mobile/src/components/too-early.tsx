// Spec 008 T073 (FR-029, FR-030; specs 005, 006 and 009): the bake is further away than the longest
// the dough can take, so starting now would over-rest it. A warning line on the "when" question, and
// a note on the schedule that says when to come back and offers Remind me instead of the web's
// calendar file. Copy: the web's src/ui/slots/too-early.ts and contracts/alarm-copy.md.
import { planPrepMinutes } from '@pizza/domain/earliest';
import type { Plan } from '@pizza/domain/schedule';
import type { Instant } from '@pizza/domain/time';
import { useEffect, useState } from 'react';
import { AppState as PhoneApp, StyleSheet, Text, View } from 'react-native';
import { comeBackText, remindMe, reminderSet, tooEarlyStart, turnOnAlerts, type AskForAlerts } from '../store/actions/reminder';
import type { StepDeps } from '../store/actions/steps';
import { useAppState } from '../store/store';
import { colors, radius, spacing, type } from '../theme/tokens';
import { Banner } from './banner';
import { Icon } from './icons';

/** Under the time tiles: one line, no button, never blocks Make my plan (spec 005 FR-003a, spec 006 FR-012). */
export function TooEarlyLine({ at }: { at: Instant }) {
  const text = `Too early to start now: come back on ${comeBackText(at)}.`;
  return (
    <View
      testID="too-early-line"
      accessible
      accessibilityLabel={`Warning: ${text}`}
      accessibilityLiveRegion="polite"
      style={styles.line}
    >
      <Icon name="warning" />
      <Text style={styles.lineText}>{text}</Text>
    </View>
  );
}

export interface TooEarlyNoteProps {
  deps: StepDeps;
  plan: Plan;
  now: Instant;
  /** Story 5 seam: how Remind me asks for alerts (the explanation screen, once). */
  ask?: AskForAlerts;
}

/** On the schedule, directly under "Ready to bake …" (spec 005 FR-003, FR-005; spec 008 FR-029, FR-030). */
export function TooEarlyNote({ deps, plan, now, ask }: TooEarlyNoteProps) {
  const set = useAppState(deps.store, (s) => reminderSet(s, plan));
  const [noAlerts, setNoAlerts] = useState(false);
  const start = tooEarlyStart(plan, now);

  // Back from the phone's settings with alerts on: set the reminders the cook asked for.
  useEffect(() => {
    if (!noAlerts) return;
    const sub = PhoneApp.addEventListener('change', (s) => {
      if (s !== 'active') return;
      void remindMe(deps, ({ alarm }) => alarm.getPermissions()).then((r) => r !== 'no-alerts' && setNoAlerts(false));
    });
    return () => sub.remove();
  }, [noAlerts, deps]);

  if (start === null) return null;
  const when = comeBackText(start);

  if (set) return <Banner variant="ok" title="Reminder set" body={`Come back on ${when} to start your dough.`} />;
  if (noAlerts) {
    return (
      <Banner
        title="Too early to start"
        body={`The app can't remind you without alerts. Come back on ${when}.`}
        action={{ label: 'Turn on alerts', onPress: () => void turnOnAlerts(deps) }}
      />
    );
  }
  const hours = Math.round(planPrepMinutes(plan) / 60); // spec 009 FR-005: "about 30 hours"
  return (
    <Banner
      title="Too early to start"
      body={`This dough takes about ${hours} hours, so starting now would leave it resting too long. Come back on ${when} to start. Do you want a reminder?`}
      action={{
        label: 'Remind me',
        onPress: () => void remindMe(deps, ask).then((r) => setNoAlerts(r === 'no-alerts')),
      }}
    />
  );
}

const styles = StyleSheet.create({
  line: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.space2,
    padding: spacing.space3,
    borderRadius: radius.radiusMd,
    backgroundColor: colors.semolinaSoft,
  },
  lineText: { ...type.body, flex: 1, color: colors.semolinaText },
});
