// Spec 008 T061 (spec 003 FR-004, FR-008): when to eat. Tomorrow and the next six days by name, then
// Lunch, Early dinner and Dinner, none chosen at first and no date picker. A day or time that cannot
// work says "Too soon" on its tile (in words, not colour).
import { TIME_CHOICES, type TimeChoiceId } from '@pizza/domain/choices';
import type { Instant } from '@pizza/domain/time';
import type { Draft } from '@pizza/domain/wizard';
import { StyleSheet, Text, View } from 'react-native';
import { Icon, type IconName } from '../components/icons';
import { Tile } from '../components/tile';
import { dayIsTooSoon, offeredDays, timeChoiceSub, timeIsTooSoon } from '../store/actions/plan';
import { colors, spacing, type } from '../theme/tokens';

const TIME_ICONS: Readonly<Record<TimeChoiceId, IconName>> = { lunch: 'sun-high', early: 'sun-low', dinner: 'moon' };
const TOO_SOON = 'Too soon';

export interface WhenQuestionProps {
  draft: Draft;
  now: Instant;
  onDay: (day: string) => void;
  onTime: (time: TimeChoiceId) => void;
}

export function WhenQuestion({ draft, now, onDay, onTime }: WhenQuestionProps) {
  return (
    <View style={styles.wrap}>
      <View accessibilityRole="radiogroup" accessibilityLabel="Day" style={styles.group}>
        <Text style={styles.legend}>Day</Text>
        <View style={styles.row}>
          {offeredDays(now).map((d) => (
            <View key={d.value} style={styles.dayCell}>
              <Tile
                label={d.label}
                sub={dayIsTooSoon(d.value, now) ? TOO_SOON : undefined}
                selected={draft.day === d.value}
                onPress={() => onDay(d.value)}
              />
            </View>
          ))}
        </View>
      </View>
      <View accessibilityRole="radiogroup" accessibilityLabel="Time" style={styles.group}>
        <Text style={styles.legend}>Time</Text>
        <View style={styles.stack}>
          {TIME_CHOICES.map((t) => (
            <Tile
              key={t.id}
              layout="stack"
              label={t.label}
              sub={draft.day !== null && timeIsTooSoon(draft.day, t.id, now) ? TOO_SOON : timeChoiceSub(t.id)}
              art={<Icon name={TIME_ICONS[t.id]} size="md" />}
              selected={draft.time === t.id}
              onPress={() => onTime(t.id)}
            />
          ))}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: spacing.space5 },
  group: { gap: spacing.space3 },
  legend: { ...type.label, color: colors.ink },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.tapGap },
  dayCell: { flexGrow: 1, flexShrink: 0, minWidth: 72 },
  stack: { gap: spacing.tapGap },
});
