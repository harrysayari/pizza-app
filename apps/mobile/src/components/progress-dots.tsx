// Spec 008 T041 (spec 006 FR-015): one dot per part of the plan, from the engine's progressCrumbs.
// Done parts carry a tick, the current part is larger and named underneath: never colour alone.
import type { Crumb } from '@pizza/domain/progress';
import { StyleSheet, Text, View } from 'react-native';
import { colors, radius, spacing, type } from '../theme/tokens';
import { Icon } from './icons';

const SPOKEN = { done: 'done', now: 'now', next: 'still to come' } as const;

export function ProgressDots({ crumbs }: { crumbs: Crumb[] }) {
  const at = crumbs.findIndex((c) => c.state === 'now');
  return (
    <View style={styles.wrap}>
      <View style={styles.row}>
        {crumbs.map((c) => (
          <View
            key={c.id}
            accessible
            accessibilityLabel={`${c.label}, ${SPOKEN[c.state]}`}
            style={[styles.dot, c.state === 'done' && styles.done, c.state === 'now' && styles.now]}
          >
            {c.state === 'done' && <Icon name="tick" color={colors.onBasil} />}
          </View>
        ))}
      </View>
      {at >= 0 && <Text style={styles.caption}>{`Part ${at + 1} of ${crumbs.length}: ${crumbs[at]!.label}`}</Text>}
    </View>
  );
}

const DOT = spacing.space5;

const styles = StyleSheet.create({
  wrap: { alignItems: 'center', gap: spacing.space2 },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.space3 },
  dot: {
    width: DOT,
    height: DOT,
    borderRadius: radius.radiusPill,
    borderWidth: 2,
    borderColor: colors.borderStrong,
    backgroundColor: colors.surfaceRaised,
    alignItems: 'center',
    justifyContent: 'center',
    transform: [{ scale: 0.8 }],
  },
  done: { backgroundColor: colors.basil, borderColor: colors.basil },
  now: { backgroundColor: colors.tomato, borderColor: colors.tomato, transform: [{ scale: 1 }] },
  caption: { ...type.caption, color: colors.inkMuted },
});
