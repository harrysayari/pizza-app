// Spec 008 T033: the one modal question, as the web's confirm (spec 005). Android's back action
// closes it as Cancel. It fades in, unless the phone asks for reduced motion (FR-041).
import { Modal, StyleSheet, Text, View } from 'react-native';
import { useReduceMotion } from '../hooks/use-reduce-motion';
import { colors, radius, spacing, type } from '../theme/tokens';
import { Button } from './button';

export interface ConfirmSheetProps {
  visible: boolean;
  title: string;
  text: string;
  confirmLabel: string;
  cancelLabel: string;
  onConfirm: () => void;
  onCancel: () => void;
}

export function ConfirmSheet(p: ConfirmSheetProps) {
  const reduceMotion = useReduceMotion();
  return (
    <Modal
      testID="confirm-sheet"
      visible={p.visible}
      transparent
      animationType={reduceMotion ? 'none' : 'fade'}
      onRequestClose={p.onCancel}
    >
      <View style={styles.backdrop}>
        <View style={styles.scrim} />
        <View style={styles.sheet} accessibilityViewIsModal>
          <Text accessibilityRole="header" style={styles.title}>
            {p.title}
          </Text>
          <Text style={styles.text}>{p.text}</Text>
          <View style={styles.actions}>
            <Button kind="primary" label={p.confirmLabel} onPress={p.onConfirm} />
            <Button label={p.cancelLabel} onPress={p.onCancel} />
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, justifyContent: 'flex-end' },
  /** The screen behind, dimmed with the ink token (no literal colour). */
  scrim: { ...StyleSheet.absoluteFill, backgroundColor: colors.ink, opacity: 0.4 },
  sheet: {
    backgroundColor: colors.surfaceRaised,
    borderTopLeftRadius: radius.radiusXl,
    borderTopRightRadius: radius.radiusXl,
    padding: spacing.space5,
    gap: spacing.space3,
  },
  title: { ...type.h2, color: colors.ink },
  text: { ...type.body, color: colors.ink },
  actions: { gap: spacing.tapGap, marginTop: spacing.space2 },
});
