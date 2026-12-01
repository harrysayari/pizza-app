// Spec 008 T033: the app's button, as the web's .btn: a pill at least 56 dp tall (tap-comfort),
// primary in tomato, secondary outlined; disabled is dashed and says why (accessibilityHint).
import { Pressable, StyleSheet, Text } from 'react-native';
import { colors, radius, spacing, type } from '../theme/tokens';
import { Icon, type IconName } from './icons';

export interface ButtonProps {
  label: string;
  onPress: () => void;
  kind?: 'primary' | 'secondary';
  disabled?: boolean;
  /** Read after the label: why it is disabled, or what it does when that is not obvious. */
  hint?: string;
  /** A drawn icon before the label (decoration only, e.g. the arrow on Back). */
  icon?: IconName;
}

export function Button({ label, onPress, kind = 'secondary', disabled = false, hint, icon }: ButtonProps) {
  const ink = disabled ? colors.inkMuted : kind === 'primary' ? colors.onTomato : colors.ink;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint={hint}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.base,
        kind === 'primary' ? styles.primary : styles.secondary,
        pressed && (kind === 'primary' ? styles.primaryPressed : styles.secondaryPressed),
        icon !== undefined && styles.withIcon,
        disabled && styles.disabled,
      ]}
    >
      {icon !== undefined && <Icon name={icon} color={ink} />}
      <Text style={[styles.text, { color: ink }]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    minHeight: spacing.tapComfort,
    minWidth: spacing.tapMin,
    paddingHorizontal: spacing.space5,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.radiusPill,
    borderWidth: 2,
  },
  withIcon: { flexDirection: 'row', gap: spacing.space2 },
  primary: { backgroundColor: colors.tomato, borderColor: colors.tomato },
  primaryPressed: { backgroundColor: colors.tomatoPressed, borderColor: colors.tomatoPressed, transform: [{ scale: 0.98 }] },
  secondary: { backgroundColor: 'transparent', borderColor: colors.borderStrong, borderWidth: 1.5 },
  secondaryPressed: { backgroundColor: colors.surfaceSunken, transform: [{ scale: 0.98 }] },
  disabled: { backgroundColor: colors.surfaceSunken, borderColor: colors.borderStrong, borderStyle: 'dashed' },
  text: { ...type.label, textAlign: 'center' },
});
