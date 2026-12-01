// Spec 008 T068 (Story 5, FR-027): while a rest runs, the step screen says in plain words what the
// phone will do when it ends, with one button to the right setting. Nothing at the "full" level.
// Words from contracts/alarm-copy.md, word for word; the line is text, never colour alone.
import { alertLevel } from '@pizza/domain/alarm-timing';
import { StyleSheet, Text, View } from 'react-native';
import type { DoughAlarm, Permissions } from '../../modules/dough-alarm';
import { turnOnAlarms, turnOnAlerts } from '../store/actions/permissions';
import { colors, radius, spacing, type } from '../theme/tokens';
import { Button } from './button';

export const LEVEL_WORDS = {
  alerts: { text: "Alerts may arrive a few minutes late and follow your phone's sound settings.", button: 'Turn on alarms' },
  none: { text: 'The app can only ring while it is open on your screen.', button: 'Turn on alerts' },
} as const;

export interface AlertLevelProps {
  permissions: Permissions;
  alarm: DoughAlarm;
  /** The permissions after Turn on alerts asked the phone. */
  onChange: (p: Permissions) => void;
}

export function AlertLevelLine({ permissions, alarm, onChange }: AlertLevelProps) {
  const level = alertLevel(permissions);
  if (level === 'full') return null;
  const words = LEVEL_WORDS[level];
  const onPress =
    level === 'alerts'
      ? () => void turnOnAlarms({ alarm })
      : () => void turnOnAlerts({ alarm }, permissions).then(onChange);
  return (
    <View testID="alert-level" style={styles.box}>
      <Text style={styles.text}>{words.text}</Text>
      <Button label={words.button} onPress={onPress} />
    </View>
  );
}

const styles = StyleSheet.create({
  box: {
    gap: spacing.space3,
    padding: spacing.space4,
    borderWidth: 2,
    borderColor: colors.semolinaText,
    borderRadius: radius.radiusLg,
    backgroundColor: colors.semolinaSoft,
  },
  text: { ...type.body, color: colors.ink },
});
