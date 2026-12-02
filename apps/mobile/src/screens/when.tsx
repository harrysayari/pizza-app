// Spec 011 FR-001 to FR-004 (Stories 1 and 2): when to eat, as one list of meals. The next three
// meals that are not too soon, then Later, which opens every meal up to the end of the 5th day after
// today under day headings, with Fewer days to go back. Each tile says what choosing it means. No
// day row, no time row, no date picker, nothing too soon. The lists come from the engine (meals.ts).
import { mealDayLabel, type MealOption } from '@pizza/domain/meals';
import type { TimeChoiceId } from '@pizza/domain/choices';
import type { Instant } from '@pizza/domain/time';
import { StyleSheet, Text, View } from 'react-native';
import { Button } from '../components/button';
import { LaterTile, MealTile } from '../components/meal-tile';
import { mealsNow } from '../store/actions/plan';
import { colors, spacing, type } from '../theme/tokens';

export interface WhenQuestionProps {
  /** The chosen meal, if it is still offered. */
  chosen: MealOption | null;
  later: boolean;
  now: Instant;
  onChoose: (day: string, time: TimeChoiceId) => void;
  onLater: () => void;
  onFewer: () => void;
}

/** The later meals, one group per day, in time order. */
function byDay(meals: readonly MealOption[]): MealOption[][] {
  const groups: MealOption[][] = [];
  for (const m of meals) {
    const last = groups[groups.length - 1];
    if (last !== undefined && last[0]!.day === m.day) last.push(m);
    else groups.push([m]);
  }
  return groups;
}

export function WhenQuestion({ chosen, later, now, onChoose, onLater, onFewer }: WhenQuestionProps) {
  const lists = mealsNow(now);
  const tile = (m: MealOption) => (
    <MealTile
      key={`${m.day} ${m.time.id}`}
      meal={m}
      now={now}
      selected={chosen !== null && chosen.day === m.day && chosen.time.id === m.time.id}
      onPress={() => onChoose(m.day, m.time.id)}
    />
  );
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel="Meal" style={styles.stack}>
      {lists.first.map(tile)}
      {!later && <LaterTile onPress={onLater} />}
      {later &&
        byDay(lists.later).map((group) => (
          <View key={group[0]!.day} style={styles.group}>
            <Text accessibilityRole="header" style={styles.day}>
              {mealDayLabel(group[0]!)}
            </Text>
            {group.map(tile)}
          </View>
        ))}
      {later && <Button label="Fewer days" onPress={onFewer} />}
    </View>
  );
}

const styles = StyleSheet.create({
  stack: { gap: spacing.tapGap },
  group: { gap: spacing.tapGap, paddingTop: spacing.space3 },
  day: { ...type.label, color: colors.ink },
});
