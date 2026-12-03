// Spec 011 FR-010, FR-011 (replacing spec 008's Remind me, FR-030): on the schedule of a too-early
// plan, directly under "Ready to bake …". With the start alarm set: when it rings, with Cancel alarm.
// Asked for but alerts are off: the app can't ring, when to come back, Turn on alerts (and the alarm
// is set on coming back with alerts on). Otherwise: why it is too early, the suggested start and
// Set an alarm. Copy: contracts/meal-copy.md (draft).
import { formatDayWords } from '@pizza/domain/alarm-copy';
import { planPrepMinutes } from '@pizza/domain/earliest';
import { formatClock, type Plan } from '@pizza/domain/schedule';
import type { Instant } from '@pizza/domain/time';
import { useEffect } from 'react';
import { AppState as PhoneApp } from 'react-native';
import { cancelStartAlarm, setStartAlarm, startAlarmFor, tooEarlyStart, type AskForAlerts } from '../store/actions/start-alarm';
import type { StepDeps } from '../store/actions/steps';
import { useAppState } from '../store/store';
import { Banner } from './banner';
import { dayName } from './meal-words';

export interface TooEarlyNoteProps {
  deps: StepDeps;
  plan: Plan;
  now: Instant;
  /** Story 5 seam: how Set an alarm asks for alerts (the explanation screen, once). */
  ask?: AskForAlerts;
}

export function TooEarlyNote({ deps, plan, now, ask }: TooEarlyNoteProps) {
  const alarm = useAppState(deps.store, (s) => startAlarmFor(s, plan, now));
  const blocked = alarm?.blocked === true;

  // Back from the phone's settings with alerts on: set the alarm the cook asked for.
  useEffect(() => {
    if (!blocked) return;
    const sub = PhoneApp.addEventListener('change', (s) => {
      if (s === 'active') void setStartAlarm(deps, ({ alarm: a }) => a.getPermissions());
    });
    return () => sub.remove();
  }, [blocked, deps]);

  const start = alarm?.at ?? tooEarlyStart(plan, now);
  if (start === null) return null;
  const clock = formatClock(start);

  if (alarm !== null && !blocked) {
    return (
      <Banner
        variant="ok"
        title={`Start alarm set for ${dayName(start, now)} at ${clock}`}
        body={`It rings even with your phone locked. Open it to begin: ${plan.recipe.steps[0]!.title}.`}
        action={{ label: 'Cancel alarm', onPress: () => void cancelStartAlarm(deps) }}
      />
    );
  }
  if (alarm !== null && blocked) {
    return (
      <Banner
        title="Too early to start"
        body={`The app can't ring without alerts. Come back ${formatDayWords(start, now)} at ${clock} to start.`}
        action={{ label: 'Turn on alerts', onPress: () => void deps.alarm.openNotificationSettings() }}
      />
    );
  }
  const hours = Math.round(planPrepMinutes(plan) / 60); // spec 009 FR-005: "about 30 hours"
  return (
    <Banner
      title="Too early to start"
      body={`This dough takes about ${hours} hours, so starting now would leave it resting too long. Start ${formatDayWords(start, now)} at ${clock}.`}
      action={{ label: `Set an alarm for ${clock}`, onPress: () => void setStartAlarm(deps, ask) }}
    />
  );
}
