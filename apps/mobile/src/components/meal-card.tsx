// Spec 011 FR-005, FR-012: the one result card under the meals. A meal that fits: when the dough is
// ready and Make my plan. A too-early meal: the suggested start, how long until then and why, Set an
// alarm for <time> as the main action and Make my plan without an alarm as the smaller one. A polite
// live region, and announced when the chosen meal changes.
import type { MealOption } from '@pizza/domain/meals';
import { formatClock } from '@pizza/domain/schedule';
import type { Instant } from '@pizza/domain/time';
import { useEffect, useRef } from 'react';
import { AccessibilityInfo, StyleSheet, Text, View } from 'react-native';
import { colors, radius, spacing, type } from '../theme/tokens';
import { Button } from './button';
import { cardWords } from './meal-words';

export interface MealCardProps {
  meal: MealOption;
  now: Instant;
  onMake: () => void;
  onSetAlarm: () => void;
}

export function MealCard({ meal, now, onMake, onSetAlarm }: MealCardProps) {
  const { title, text } = cardWords(meal, now);
  const tooEarly = meal.status === 'tooEarly' && meal.startAt !== null;
  const key = `${meal.day} ${meal.time.id} ${meal.status}`;
  const shown = useRef<string | null>(null);
  useEffect(() => {
    if (shown.current !== null && shown.current !== key) AccessibilityInfo.announceForAccessibility(`${title}. ${text}`);
    shown.current = key;
  }, [key, title, text]);

  return (
    <View testID="meal-card" accessibilityLiveRegion="polite" style={styles.card}>
      <Text accessibilityRole="header" style={styles.title}>
        {title}
      </Text>
      <Text style={styles.text}>{text}</Text>
      {tooEarly ? (
        <View style={styles.actions}>
          <Button kind="primary" label={`Set an alarm for ${formatClock(meal.startAt!)}`} onPress={onSetAlarm} />
          <Button label="Make my plan without an alarm" onPress={onMake} />
        </View>
      ) : (
        <Button kind="primary" label="Make my plan" onPress={onMake} />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: spacing.space3,
    padding: spacing.space4,
    borderWidth: 2,
    borderColor: colors.border,
    borderRadius: radius.radiusLg,
    backgroundColor: colors.surfaceRaised,
  },
  title: { ...type.h3, color: colors.ink },
  text: { ...type.body, color: colors.ink },
  actions: { gap: spacing.tapGap },
});
