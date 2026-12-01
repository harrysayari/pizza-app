// Spec 008 T033: one tile for every single choice (size, number, day, time), as the web's .tile.
// Selected = heavier tomato edge, soft fill AND a tick, never colour alone.
import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { colors, radius, spacing, type } from '../theme/tokens';
import { Icon } from './icons';

export interface TileProps {
  label: string;
  selected: boolean;
  onPress: () => void;
  /** A second line ("7:30 pm"). */
  sub?: string;
  /** A drawing above the label. */
  art?: ReactNode;
  size?: 'md' | 'lg';
  disabled?: boolean;
  /** 'stack': a full-width row (drawing, name, second line, tick), as the web's .tiles-stack. */
  layout?: 'grid' | 'stack';
}

export function Tile({ label, selected, onPress, sub, art, size = 'md', disabled = false, layout = 'grid' }: TileProps) {
  const stack = layout === 'stack';
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityLabel={sub === undefined ? label : `${label}, ${sub}`}
      accessibilityState={{ checked: selected, disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.face,
        { minHeight: size === 'lg' ? spacing.tileLg : spacing.tileMd },
        stack && styles.stack,
        selected && styles.selected,
        disabled && styles.disabled,
        pressed && styles.pressed,
      ]}
    >
      {art}
      <Text style={[styles.main, size === 'lg' && styles.mainLg, stack && styles.mainStack]}>{label}</Text>
      {sub !== undefined && <Text style={styles.sub}>{sub}</Text>}
      {selected && (
        <View testID="tile-tick" style={[styles.check, stack && styles.checkStack]}>
          <Icon name="tick" color={colors.onTomato} />
        </View>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  face: {
    minWidth: spacing.tapMin,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.space1,
    paddingVertical: spacing.space3,
    paddingHorizontal: spacing.space2,
    borderWidth: 1.5,
    borderColor: colors.borderStrong,
    borderRadius: radius.radiusXl,
    backgroundColor: colors.surfaceRaised,
  },
  stack: { flexDirection: 'row', justifyContent: 'flex-start', gap: spacing.space4, paddingHorizontal: spacing.space4 },
  mainStack: { flex: 1, textAlign: 'left' },
  checkStack: { position: 'relative', top: 0, right: 0 },
  selected: { borderWidth: 2, borderColor: colors.tomato, backgroundColor: colors.tomatoSoft },
  disabled: { backgroundColor: colors.surfaceSunken, borderStyle: 'dashed' },
  pressed: { transform: [{ scale: 0.97 }] },
  main: { ...type.bodyLg, fontFamily: type.label.fontFamily, color: colors.ink, textAlign: 'center' },
  mainLg: { ...type.h3, fontSize: 22, lineHeight: 28 },
  sub: { ...type.body, color: colors.inkMuted, textAlign: 'center' },
  check: {
    position: 'absolute',
    top: spacing.space2,
    right: spacing.space2,
    width: spacing.iconSm,
    height: spacing.iconSm,
    borderRadius: radius.radiusPill,
    backgroundColor: colors.tomato,
    alignItems: 'center',
    justifyContent: 'center',
    transform: [{ scale: 0.75 }],
  },
});
