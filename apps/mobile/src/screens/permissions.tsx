// Spec 008 T068 (Story 5, FR-026): the one explanation before the phone's own prompts, shown once,
// on the first Start step-by-step or Set an alarm (spec 011). Words from contracts/alarm-copy.md, word for word.
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Button } from '../components/button';
import { allowPermissions, notNow } from '../store/actions/permissions';
import type { StepDeps } from '../store/actions/steps';
import { colors, spacing, type } from '../theme/tokens';

export const EXPLANATION =
  'To ring you when each rest is over, even with your phone locked, the app needs to send alerts and ring alarms.';

export function PermissionsScreen({ deps }: { deps: StepDeps }) {
  const [busy, setBusy] = useState(false);
  const act = (fn: (d: StepDeps) => Promise<void>) => () => {
    if (busy) return;
    setBusy(true);
    void fn(deps).finally(() => setBusy(false));
  };
  return (
    <View style={styles.stack}>
      <Text accessibilityRole="header" style={styles.text}>
        {EXPLANATION}
      </Text>
      <View style={styles.actions}>
        <Button kind="primary" label="Allow" onPress={act(allowPermissions)} />
        <Button label="Not now" onPress={act(notNow)} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  stack: { gap: spacing.space5 },
  text: { ...type.h2, color: colors.ink, textAlign: 'center' },
  actions: { gap: spacing.tapGap },
});
