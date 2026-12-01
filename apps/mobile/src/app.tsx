// Spec 008: the app's skeleton. It shows the first planning question, read from the shared recipe
// engine (@pizza/domain), in the theme generated from design/tokens.json and the bundled fonts
// (built in by the expo-font plugin in app.json, so there is no loading step). Later tasks replace
// this screen with the real ones (T034).
import { SLIDE_TITLES } from '@pizza/domain/wizard';
import { StatusBar } from 'expo-status-bar';
import { StyleSheet, Text, View } from 'react-native';
import { colors, spacing, type } from './theme/tokens';

export default function App() {
  return (
    <View style={styles.screen}>
      <Text accessibilityRole="header" style={styles.question}>
        {SLIDE_TITLES[0]}
      </Text>
      <StatusBar style="dark" />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.space4,
    backgroundColor: colors.surfaceGround,
  },
  question: { ...type.question, color: colors.ink, textAlign: 'center' },
});
