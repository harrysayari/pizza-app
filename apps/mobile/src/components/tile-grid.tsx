// Spec 008 T061: tiles in equal columns, as the web's .tiles-3 and .tiles-4 grids. A short last row
// keeps the column width (empty cells), so every tile in a group is the same size, 8 dp apart.
import { Children, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { spacing } from '../theme/tokens';

export function TileGrid({ columns, children }: { columns: number; children: ReactNode }) {
  const items = Children.toArray(children);
  const rows: ReactNode[][] = [];
  for (let i = 0; i < items.length; i += columns) rows.push(items.slice(i, i + columns));
  return (
    <View style={styles.grid}>
      {rows.map((row, r) => (
        <View key={r} style={styles.row}>
          {row.map((item, c) => (
            <View key={c} style={styles.cell}>
              {item}
            </View>
          ))}
          {Array.from({ length: columns - row.length }, (_, k) => (
            <View key={`gap-${k}`} style={styles.cell} />
          ))}
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  grid: { gap: spacing.tapGap },
  row: { flexDirection: 'row', gap: spacing.tapGap },
  cell: { flex: 1, minWidth: 0 },
});
