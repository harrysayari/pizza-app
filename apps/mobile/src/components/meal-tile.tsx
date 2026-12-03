// Spec 011 FR-004, FR-012: one meal as a full-width radio row: its name ("Tomorrow dinner"), its
// clock time and what choosing it means ("Start now" or "Start today 1:37 pm"), read by a screen
// reader as one sentence. Chosen: heavier tomato edge, soft fill AND a tick, never colour alone.
import type { MealOption } from '@pizza/domain/meals';
import { formatClock } from '@pizza/domain/schedule';
import type { Instant } from '@pizza/domain/time';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { colors, radius, spacing, type } from '../theme/tokens';
import { Icon } from './icons';
import { mealName, mealSentence, tileStart } from './meal-words';

export interface MealTileProps {
  meal: MealOption;
  now: Instant;
  selected: boolean;
  onPress: () => void;
}

export function MealTile({ meal, now, selected, onPress }: MealTileProps) {
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityLabel={mealSentence(meal, now)}
      accessibilityState={{ checked: selected }}
      onPress={onPress}
      style={({ pressed }) => [styles.face, selected && styles.selected, pressed && styles.pressed]}
    >
      <View style={styles.words}>
        <View style={styles.top}>
          <Text style={styles.name}>{mealName(meal)}</Text>
          <Text style={styles.clock}>{formatClock(meal.bakeAt)}</Text>
        </View>
        <Text style={styles.start}>{tileStart(meal, now)}</Text>
      </View>
      {selected && (
        <View testID="tile-tick" style={styles.check}>
          <Icon name="tick" color={colors.onTomato} />
        </View>
      )}
    </Pressable>
  );
}

/** Later and its second line, as a tile that opens more days (a button, not a choice). */
export function LaterTile({ onPress }: { onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Later"
      accessibilityHint="Shows the meals of the next five days"
      accessibilityState={{ expanded: false }}
      onPress={onPress}
      style={({ pressed }) => [styles.face, styles.later, pressed && styles.pressed]}
    >
      <View style={styles.words}>
        <Text style={styles.name}>Later</Text>
        <Text style={styles.start}>More days</Text>
      </View>
      <Icon name="more" />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  face: {
    minHeight: spacing.tileMd,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.space3,
    paddingVertical: spacing.space3,
    paddingHorizontal: spacing.space4,
    borderWidth: 1.5,
    borderColor: colors.borderStrong,
    borderRadius: radius.radiusXl,
    backgroundColor: colors.surfaceRaised,
  },
  later: { backgroundColor: colors.surfaceSunken },
  selected: { borderWidth: 2, borderColor: colors.tomato, backgroundColor: colors.tomatoSoft },
  pressed: { transform: [{ scale: 0.98 }] },
  words: { flex: 1, gap: spacing.space1 },
  top: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', columnGap: spacing.space3 },
  name: { ...type.bodyLg, fontFamily: type.label.fontFamily, color: colors.ink, flexShrink: 1 },
  clock: { ...type.body, color: colors.ink },
  start: { ...type.body, color: colors.inkMuted },
  check: {
    width: spacing.iconSm,
    height: spacing.iconSm,
    borderRadius: radius.radiusPill,
    backgroundColor: colors.tomato,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
