// Spec 008 T033: the app's one home for emoji (as src/ui/components/decor.ts is the web's;
// scripts/check-style.mjs enforces it). Decoration only: hidden from screen readers, and the
// sentence around it must make full sense without it.
import { Text } from 'react-native';

const DECOR = {
  pizza: '🍕',
  tomato: '🍅',
  olive: '🫒',
  basil: '🌿',
  oil: '🫗',
  flour: '🌾',
  fire: '🔥',
} as const;

export type DecorName = keyof typeof DECOR;

export function Decor({ name, size = 24 }: { name: DecorName; size?: number }) {
  return (
    <Text
      testID={`decor-${name}`}
      accessible={false}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={{ fontSize: size }}
    >
      {DECOR[name]}
    </Text>
  );
}
