// Spec 008 T033 (research R13): the web's own drawn icons (src/ui/components/icons.ts), drawn with
// react-native-svg. The web colours them with CSS classes; here each icon's colours come from the
// same rules (design/components.css, "data-icon") written with the generated tokens.
import { View } from 'react-native';
import { SvgXml } from 'react-native-svg';
import { icon as webIcon, pizzaOfSize, type IconName } from '../../../../src/ui/components/icons';
import { colors, spacing } from '../theme/tokens';

export type { IconName };

const NONE = 'none';
/** [stroke colour, accent fill] per icon, as in design/components.css. */
const COLOURS: Record<IconName, [string, string]> = {
  pizza: [colors.tomato, colors.tomatoSoft],
  'pizza-slice': [colors.tomato, colors.tomatoSoft],
  tomato: [colors.tomato, colors.tomatoSoft],
  basil: [colors.basil, colors.basilSoft],
  olive: [colors.basil, colors.basilSoft],
  tick: [colors.basil, colors.basilSoft],
  'oil-drop': [colors.semolinaText, colors.semolinaSoft],
  'sun-high': [colors.semolinaText, colors.semolinaSoft],
  warning: [colors.semolinaText, colors.semolinaSoft],
  'sun-low': [colors.tomato, colors.semolinaSoft],
  moon: [colors.basil, colors.basilSoft],
  back: [colors.ink, NONE],
  more: [colors.ink, NONE],
};

const SIZES = { sm: spacing.iconSm, md: spacing.iconMd, lg: spacing.iconLg } as const;

/** The web icon's SVG with its CSS classes and web-only attributes replaced by plain fills. */
export function iconXml(name: IconName): string {
  const accent = COLOURS[name][1];
  return webIcon(name)
    .replace(/<svg [^>]*?viewBox="([^"]+)"[^>]*?(fill="none"[^>]*)>/, '<svg viewBox="$1" $2>')
    .replace(/class="i-accent"/g, `fill="${accent}"`)
    .replace(/class="i-solid"/g, 'fill="currentColor" stroke="none"')
    .replace(/class="i-dough"/g, `fill="${colors.dough}"`);
}

export interface IconProps {
  name: IconName;
  size?: keyof typeof SIZES;
  /** Only when the icon stands alone as a control or carries meaning; otherwise it is decoration. */
  label?: string;
  /** Overrides the stroke colour (e.g. on a tomato button). */
  color?: string;
}

export function Icon({ name, size = 'sm', label, color }: IconProps) {
  const px = SIZES[size];
  const a11y =
    label === undefined
      ? { accessible: false, accessibilityElementsHidden: true, importantForAccessibility: 'no-hide-descendants' as const }
      : { accessible: true, accessibilityRole: 'image' as const, accessibilityLabel: label };
  return (
    <View {...a11y} style={{ width: px, height: px }}>
      <SvgXml xml={iconXml(name)} width={px} height={px} color={color ?? COLOURS[name][0]} />
    </View>
  );
}

/** The size question's drawing: a pizza whose size grows with the inches (the web's pizzaOfSize). */
export function pizzaOfSizeXml(inches: 12 | 14 | 16): string {
  return pizzaOfSize(inches)
    .replace(/<svg [^>]*?viewBox="([^"]+)"[^>]*?(fill="none"[^>]*)>/, '<svg viewBox="$1" $2>')
    .replace(/class="i-dough"/g, `fill="${colors.dough}"`)
    .replace(/class="i-accent"/g, `fill="${colors.tomatoSoft}"`);
}

/** Decoration beside the size label: hidden from screen readers. */
export function PizzaOfSize({ inches }: { inches: 12 | 14 | 16 }) {
  const px = 72;
  return (
    <View accessible={false} accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={{ width: px, height: px }}>
      <SvgXml testID={`pizza-${inches}`} xml={pizzaOfSizeXml(inches)} width={px} height={px} color={colors.ink} />
    </View>
  );
}
