// Spec 008 FR-040 (found in the T083 rehearsal at the largest font and display size): the "More"
// tile on "How many pizzas?" broke its word as "Mo / re" in a quarter-width cell. It now takes the
// row's two last columns, and the grid keeps every column the same width.
import { render, screen } from '@testing-library/react-native';
import { StyleSheet, Text } from 'react-native';
import { GridSpan, TileGrid } from '../src/components/tile-grid';
import { CountQuestion } from '../src/screens/count';
import { spacing } from '../src/theme/tokens';

const cellOf = (label: string) => screen.getByText(label).parent!;

describe('TileGrid', () => {
  it('lets one item span columns, with the gaps it covers, and fills no empty cell after it', async () => {
    await render(
      <TileGrid columns={4}>
        {['1', '2', '3', '4', '5', '6'].map((n) => (
          <Text key={n}>{n}</Text>
        ))}
        <GridSpan key="more" span={2}>
          <Text>More</Text>
        </GridSpan>
      </TileGrid>,
    );
    const wide = StyleSheet.flatten(cellOf('More').props.style);
    expect(wide).toMatchObject({ flexGrow: 2, flexBasis: spacing.tapGap });
    // Row 2 is 5, 6 and More: three cells, no filler.
    expect(cellOf('5').parent!.children).toHaveLength(3);
  });

  it('wraps a span that does not fit onto the next row', async () => {
    await render(
      <TileGrid columns={4}>
        {['1', '2', '3'].map((n) => (
          <Text key={n}>{n}</Text>
        ))}
        <GridSpan key="wide" span={2}>
          <Text>Wide</Text>
        </GridSpan>
      </TileGrid>,
    );
    // 1, 2, 3 and an empty cell; then Wide and two empty cells.
    expect(cellOf('1').parent!.children).toHaveLength(4);
    expect(cellOf('Wide').parent!.children).toHaveLength(3);
  });
});

describe('How many pizzas?', () => {
  it('gives More two columns', async () => {
    await render(<CountQuestion value={4} onChoose={() => undefined} />);
    const more = screen.getByRole('button', { name: 'More' });
    expect(StyleSheet.flatten(more.parent!.props.style)).toMatchObject({ flexGrow: 2 });
  });
});
