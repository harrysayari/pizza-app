// Spec 008 T061 (spec 003 FR-003, spec 004 number tiles): how many pizzas, 1 to 12 by taps. 1 to 6
// show with a "More" tile that opens 7 to 12; no plus and minus, no typing. A chosen number above 6
// keeps "More" open so the choice stays in sight.
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Icon } from '../components/icons';
import { Tile } from '../components/tile';
import { GridSpan, TileGrid } from '../components/tile-grid';
import { colors, radius, spacing, type } from '../theme/tokens';

const FIRST_ROW = 6;
const MAX = 12;

export function CountQuestion({ value, onChoose }: { value: number; onChoose: (n: number) => void }) {
  const [more, setMore] = useState(false);
  const open = more || value > FIRST_ROW;
  const tile = (n: number) => <Tile key={n} label={String(n)} selected={n === value} onPress={() => onChoose(n)} />;
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel="Number of pizzas" style={styles.wrap}>
      <TileGrid columns={4}>
        {Array.from({ length: FIRST_ROW }, (_, i) => tile(i + 1))}
        {/* Two columns wide (the row's last cell is otherwise empty), so "More" fits whole at the
            largest text size (FR-040) instead of breaking as "Mo / re". */}
        <GridSpan key="more" span={2}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="More"
            accessibilityState={{ expanded: open }}
            onPress={() => setMore(!open || value > FIRST_ROW)}
            style={({ pressed }) => [styles.more, pressed && styles.pressed]}
          >
            <Icon name="more" color={colors.ink} />
            <Text style={styles.moreText}>More</Text>
          </Pressable>
        </GridSpan>
      </TileGrid>
      {open && <TileGrid columns={4}>{Array.from({ length: MAX - FIRST_ROW }, (_, i) => tile(FIRST_ROW + 1 + i))}</TileGrid>}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: spacing.tapGap },
  more: {
    minHeight: spacing.tileMd,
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
  pressed: { transform: [{ scale: 0.97 }] },
  moreText: { ...type.label, color: colors.ink },
});
