// Spec 008 T061: tiles in equal columns, as the web's .tiles-3 and .tiles-4 grids. A short last row
// keeps the column width (empty cells), so every tile in a group is the same size, 8 dp apart.
// GridSpan lets one item take several columns (the "More" tile, so its word fits at the largest
// text size, FR-040).
import { Children, isValidElement, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { spacing } from '../theme/tokens';

export function GridSpan({ children }: { span: number; children: ReactNode }) {
  return <>{children}</>;
}

const spanOf = (item: ReactNode): number =>
  isValidElement<{ span: number }>(item) && item.type === GridSpan ? Math.max(1, item.props.span) : 1;

export function TileGrid({ columns, children }: { columns: number; children: ReactNode }) {
  const rows: ReactNode[][] = [[]];
  let used = 0;
  for (const item of Children.toArray(children)) {
    const span = Math.min(spanOf(item), columns);
    if (used + span > columns) {
      rows.push([]);
      used = 0;
    }
    rows[rows.length - 1]!.push(item);
    used += span;
  }
  return (
    <View style={styles.grid}>
      {rows.map((row, r) => {
        const filled = row.reduce<number>((n, item) => n + Math.min(spanOf(item), columns), 0);
        return (
          <View key={r} style={styles.row}>
            {row.map((item, c) => {
              const span = Math.min(spanOf(item), columns);
              // A cell of n columns is as wide as n cells and the n - 1 gaps between them, so the
              // columns line up with the rows above and below.
              const style =
                span === 1
                  ? styles.cell
                  : [
                      styles.cell,
                      {
                        flexGrow: span,
                        flexShrink: 1,
                        flexBasis: (span - 1) * spacing.tapGap,
                      },
                    ];
              return (
                <View key={c} style={style}>
                  {item}
                </View>
              );
            })}
            {Array.from({ length: columns - filled }, (_, k) => (
              <View key={`gap-${k}`} style={styles.cell} />
            ))}
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  grid: { gap: spacing.tapGap },
  row: { flexDirection: 'row', gap: spacing.tapGap },
  cell: { flex: 1, minWidth: 0 },
});
