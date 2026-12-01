// Spec 008 T041 (FR-010): the time left on a rest of 2 hours or less, in 48 sp-plus digits from
// the timer type token, or for a longer rest the day and time it ends. Nothing moves but the
// digits, so reduced motion needs nothing extra.
import { formatDayWords, formatSpokenDuration } from '@pizza/domain/alarm-copy';
import { LONG_WAIT_OVER_MINUTES } from '@pizza/domain/recipe';
import { formatClock } from '@pizza/domain/schedule';
import { StyleSheet, Text } from 'react-native';
import { colors, type } from '../theme/tokens';

export interface CountdownProps {
  startedAt: number;
  alarmAt: number;
  now: number;
}

/** "15:00", "1:05:09". */
export function clockDigits(ms: number): string {
  const total = Math.max(0, Math.ceil(ms / 1000));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = String(total % 60).padStart(2, '0');
  return h > 0 ? `${h}:${String(m).padStart(2, '0')}:${s}` : `${m}:${s}`;
}

export function Countdown({ startedAt, alarmAt, now }: CountdownProps) {
  if (alarmAt - startedAt > LONG_WAIT_OVER_MINUTES * 60_000) {
    return <Text style={styles.ends}>{`Ends ${formatDayWords(alarmAt, now)} at ${formatClock(alarmAt)}`}</Text>;
  }
  const left = alarmAt - now;
  // T081 (FR-040): the digits grow with the phone's text size; at the largest sizes "1:59:59" would
  // be wider than the screen and break mid-number, so they shrink only as far as one line needs
  // (still well over 48 sp on a phone-width screen). The only line limit in the app.
  return (
    <Text
      accessibilityRole="timer"
      accessibilityLabel={`${formatSpokenDuration(Math.max(1, Math.ceil(left / 60_000)))} left`}
      numberOfLines={1}
      adjustsFontSizeToFit
      style={styles.digits}
    >
      {clockDigits(left)}
    </Text>
  );
}

const styles = StyleSheet.create({
  digits: { ...type.timer, color: colors.ink, textAlign: 'center' },
  ends: { ...type.h3, color: colors.ink, textAlign: 'center' },
});
