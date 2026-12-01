// Spec 008 T061 (spec 003 FR-002): the size question. 12", 14" and 16" as large tiles, each with its
// ball weight and a pizza drawn to its size; 14" is chosen until the cook picks another.
import { PIZZA_SIZES, type PizzaSize } from '@pizza/domain/choices';
import { DEFAULT_RECIPE } from '@pizza/domain/recipes';
import { View } from 'react-native';
import { PizzaOfSize } from '../components/icons';
import { Tile } from '../components/tile';
import { TileGrid } from '../components/tile-grid';

export function SizeQuestion({ selected, onChoose }: { selected: PizzaSize; onChoose: (size: PizzaSize) => void }) {
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel="Pizza size">
      <TileGrid columns={3}>
        {PIZZA_SIZES.map((inches) => (
          <Tile
            key={inches}
            size="lg"
            label={`${inches}"`}
            sub={`${DEFAULT_RECIPE.ballGrams[inches]} g ball`}
            art={<PizzaOfSize inches={inches} />}
            selected={inches === selected}
            onPress={() => onChoose(inches)}
          />
        ))}
      </TileGrid>
    </View>
  );
}
