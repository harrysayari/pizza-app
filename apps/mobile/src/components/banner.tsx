// Spec 008 T061: the web's Banner (src/ui/components/banner.ts): an inline note with a clock icon (or a
// check for `ok`), a title, one sentence and at most one button. Semolina warning colours, AA contrast;
// the title says what it is, so colour is never the only signal.
import { StyleSheet, Text, View } from 'react-native';
import { SvgXml } from 'react-native-svg';
import { colors, radius, spacing, type } from '../theme/tokens';
import { Button } from './button';

export interface BannerProps {
  title: string;
  body: string;
  action?: { label: string; onPress: () => void };
  variant?: 'info' | 'ok';
}

const CLOCK =
  '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>';
const CHECK =
  '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M8 12.5l3 3 5-6"/></svg>';

export function Banner({ title, body, action, variant = 'info' }: BannerProps) {
  const ok = variant === 'ok';
  const tone = ok ? colors.basil : colors.semolinaText;
  return (
    <View testID="banner" accessibilityRole="summary" style={[styles.box, ok && styles.ok]}>
      <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        <SvgXml xml={ok ? CHECK : CLOCK} width={28} height={28} color={tone} />
      </View>
      <View style={styles.body}>
        <Text style={[styles.title, { color: tone }]}>{title}</Text>
        <Text style={styles.text}>{body}</Text>
        {action !== undefined && <Button kind="primary" label={action.label} onPress={action.onPress} />}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  box: {
    flexDirection: 'row',
    gap: spacing.space3,
    padding: spacing.space4,
    borderWidth: 2,
    borderColor: colors.semolinaText,
    borderRadius: radius.radiusLg,
    backgroundColor: colors.semolinaSoft,
  },
  ok: { borderColor: colors.basil, backgroundColor: colors.basilSoft },
  body: { flex: 1, gap: spacing.space2 },
  title: { ...type.label, fontSize: type.body.fontSize, lineHeight: type.body.lineHeight },
  text: { ...type.body, color: colors.ink },
});
