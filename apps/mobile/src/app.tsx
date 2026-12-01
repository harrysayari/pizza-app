// Spec 008 T009: the app's skeleton. It shows the first planning question, read from the shared
// recipe engine (@pizza/domain), to prove the engine runs on the phone. Later tasks replace this
// with the real screens, the theme generated from design/tokens.json (T016) and the bundled fonts.
import { SLIDE_TITLES } from '@pizza/domain/wizard';
import { StatusBar } from 'expo-status-bar';
import { StyleSheet, Text, View } from 'react-native';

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
  screen: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 16 },
  question: { fontSize: 24, fontWeight: '700', textAlign: 'center' },
});
