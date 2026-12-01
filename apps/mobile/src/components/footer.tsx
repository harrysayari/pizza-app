// Spec 008 FR-005 (spec 006): the bottom of every screen. New plan (disabled with no saved plan)
// and Clear saved data, each asking first, then the copyright line and the app's version.
// Copy: specs/006-kitchen-simplification/contracts/ui-copy.md, with "this app" and "this phone".
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { colors, spacing, type } from '../theme/tokens';
import { Button } from './button';
import { ConfirmSheet } from './confirm-sheet';

export interface FooterProps {
  hasPlan: boolean;
  version: string;
  year: number;
  onNewPlan: () => void;
  onClear: () => void;
}

export function Footer({ hasPlan, version, year, onNewPlan, onClear }: FooterProps) {
  const [asking, setAsking] = useState<'new' | 'clear' | null>(null);
  const close = () => setAsking(null);
  return (
    <View style={styles.footer}>
      <View testID="footer-actions" style={styles.actions}>
        <Button label="New plan" onPress={() => setAsking('new')} disabled={!hasPlan} hint={hasPlan ? undefined : 'No saved plan yet'} />
        <Button label="Clear saved data" onPress={() => setAsking('clear')} />
      </View>
      <Text style={styles.small}>{`© ${year} Design & Inspire Lab`}</Text>
      <Text style={styles.small}>{`Version ${version}`}</Text>
      <ConfirmSheet
        visible={asking === 'new'}
        title="Start a new plan?"
        text="Your choices, ticked ingredients, steps and timers are cleared."
        confirmLabel="Start a new plan"
        cancelLabel="Not now"
        onConfirm={() => {
          close();
          onNewPlan();
        }}
        onCancel={close}
      />
      <ConfirmSheet
        visible={asking === 'clear'}
        title="Clear saved data?"
        text="Everything this app remembers on this phone is removed."
        confirmLabel="Clear saved data"
        cancelLabel="Not now"
        onConfirm={() => {
          close();
          onClear();
        }}
        onCancel={close}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  footer: { gap: spacing.space3, paddingTop: spacing.space6 },
  actions: { gap: spacing.tapGap },
  small: { ...type.caption, color: colors.inkMuted, textAlign: 'center' },
});
