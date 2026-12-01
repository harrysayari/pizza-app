// Spec 008 T061 (spec 003 FR-014, spec 004 Progress): "Question 2 of 3" in words, with dough-ball dots
// that repeat it. The dots are hidden from screen readers and never the only signal: the current one
// is larger and outlined in ink, the done ones filled.
import { StyleSheet, Text, View } from 'react-native';
import { colors, spacing, type } from '../theme/tokens';

export interface WizardProgressProps {
  position: number;
  total: number;
}

export function WizardProgress({ position, total }: WizardProgressProps) {
  const words = `Question ${position} of ${total}`;
  return (
    <View testID="wizard-progress" accessible accessibilityLabel={words} style={styles.row}>
      <Text style={styles.text}>{words}</Text>
      <View style={styles.dots} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        {Array.from({ length: total }, (_, i) => i + 1).map((i) => (
          <View
            key={i}
            testID={i < position ? 'dot-done' : i === position ? 'dot-current' : 'dot-next'}
            style={[styles.dot, i < position && styles.done, i === position && styles.current]}
          />
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.space3 },
  text: { ...type.label, color: colors.inkMuted },
  dots: { flexDirection: 'row', alignItems: 'center', gap: spacing.space2 },
  // A dough ball: a little wider at the bottom than the top.
  dot: {
    width: 12,
    height: 12,
    borderWidth: 1.5,
    borderColor: colors.borderStrong,
    borderTopLeftRadius: 6,
    borderTopRightRadius: 6,
    borderBottomLeftRadius: 5.5,
    borderBottomRightRadius: 5.5,
  },
  done: { backgroundColor: colors.dough },
  current: { width: 18, height: 18, borderRadius: 9, backgroundColor: colors.dough, borderColor: colors.ink, borderWidth: 2 },
});
