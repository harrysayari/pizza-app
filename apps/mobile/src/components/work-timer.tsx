// Spec 010 (FR-001, FR-004, FR-007, FR-012, research R4): the optional timer on a hands-on step's
// screen. With no timer, one button naming its length; while it runs, when it rings, the countdown,
// the alert-level line when alarms are off, and Stop timer; when it is over, the alarm's words, with
// Stop timer while it rings in the app or Set a timer again once it has stopped or was missed.
// Nothing here marks the step done: Done stays the screen's own primary button.
import { formatSpokenDuration, missedTitle } from '@pizza/domain/alarm-copy';
import { alertLevel, ringTimes } from '@pizza/domain/alarm-timing';
import type { Plan } from '@pizza/domain/schedule';
import { workTimerSentence } from '@pizza/domain/work-timer';
import { useEffect } from 'react';
import { AccessibilityInfo, StyleSheet, Text, View } from 'react-native';
import type { Permissions } from '../../modules/dough-alarm';
import { markWorkRang, setWorkTimer, stopWorkTimer, workTimerOn } from '../store/actions/work-timer';
import type { StepDeps } from '../store/actions/steps';
import type { AppState } from '../store/state';
import { colors, spacing, type } from '../theme/tokens';
import { AlertLevelLine } from './alert-level';
import { Button } from './button';
import { Countdown } from './countdown';

export const STOP_TIMER = 'Stop timer';

export interface WorkTimerPanelProps {
  deps: StepDeps;
  plan: Plan;
  state: AppState;
  now: number;
  permissions: Permissions;
  onPermissions: (p: Permissions) => void;
}

export function WorkTimerPanel({ deps, plan, state, now, permissions, onPermissions }: WorkTimerPanelProps) {
  const offer = workTimerOn(plan, state);
  const timer = state.progress?.workTimer;
  const over = timer !== undefined && now >= timer.endAt;
  const missed = timer !== undefined && now >= ringTimes(timer.endAt).missedAt;
  const title = offer?.title;

  useEffect(() => {
    if (over && !missed && timer?.rangAt === undefined && title !== undefined) {
      void markWorkRang(deps);
      AccessibilityInfo.announceForAccessibility(title);
    }
  }, [over, missed, timer?.rangAt, title, deps]);

  if (offer === null) return null;

  const set = async () => {
    await setWorkTimer(deps);
    AccessibilityInfo.announceForAccessibility(`Timer set for ${formatSpokenDuration(offer.minutes)}.`);
  };
  const stop = async () => {
    await stopWorkTimer(deps);
    AccessibilityInfo.announceForAccessibility('Timer stopped.');
  };
  const setButton = <Button label={offer.label} hint="Rings when the time is up. Done works at any time." onPress={() => void set()} />;
  const stopButton = <Button label={STOP_TIMER} onPress={() => void stop()} />;

  if (timer === undefined) return <View style={styles.stack}>{setButton}</View>;

  if (!over) {
    return (
      <View testID="work-timer" style={styles.stack}>
        <Text style={styles.text}>{workTimerSentence(timer.endAt, now, alertLevel(permissions))}</Text>
        <Countdown startedAt={timer.startedAt} alarmAt={timer.endAt} now={now} />
        <AlertLevelLine permissions={permissions} alarm={deps.alarm} onChange={onPermissions} />
        {stopButton}
      </View>
    );
  }

  return (
    <View testID="work-timer" style={styles.stack}>
      <Text accessibilityLiveRegion="polite" style={styles.over}>
        {missed ? missedTitle(offer.title, timer.endAt, now) : offer.title}
      </Text>
      <Text style={styles.next}>{offer.body}</Text>
      {timer.rangAt !== undefined && timer.quiet !== true && !missed ? stopButton : setButton}
    </View>
  );
}

const styles = StyleSheet.create({
  stack: { gap: spacing.space4 },
  text: { ...type.bodyLg, color: colors.ink },
  over: { ...type.h2, color: colors.tomato },
  next: { ...type.bodyLg, fontFamily: type.label.fontFamily, color: colors.ink },
});
