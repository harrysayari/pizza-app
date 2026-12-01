// Spec 008 T034: the app shell. It reads the saved state once, renders the current screen from
// state.screen (no navigation library), handles Android's back action and ends every screen with
// the footer. The fonts are built in by the expo-font plugin (app.json), so nothing loads first.
// The screens are placeholders until their stories (US1 steps, US4 wizard and schedule, US5
// permissions) replace them.
import { SLIDE_TITLES } from '@pizza/domain/wizard';
import Constants from 'expo-constants';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useMemo } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { initialWindowMetrics, SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
import { clearSavedData, goBack, startNewPlan, type Deps } from './actions';
import { Footer } from './components/footer';
import { onBack } from './platform/back';
import { systemClock, type Clock } from './platform/clock';
import { devicePersistence } from './store/persistence';
import { planOf, type AppState } from './store/state';
import { createStore, useAppState } from './store/store';
import { colors, spacing, type } from './theme/tokens';

export interface AppProps {
  deps: Deps;
  clock: Clock;
}

function Heading({ children }: { children: string }) {
  return (
    <Text accessibilityRole="header" style={styles.question}>
      {children}
    </Text>
  );
}

function CurrentScreen({ state, clock }: { state: AppState; clock: Clock }) {
  switch (state.screen) {
    case 'wizard':
      return <Heading>{SLIDE_TITLES[state.wizard.slide - 1]!}</Heading>;
    case 'schedule':
      return <Heading>Your plan</Heading>;
    case 'steps': {
      const plan = planOf(state, clock.now());
      const step = plan?.steps[state.progress?.current ?? 0];
      return <Heading>{step?.title ?? 'Your plan'}</Heading>;
    }
    case 'permissions':
      return <Heading>Alarms and alerts</Heading>;
  }
}

export function AppShell({ deps, clock }: AppProps) {
  const { store } = deps;
  const state = useAppState(store, (s) => s);
  const insets = useSafeAreaInsets();
  useEffect(() => onBack(() => goBack(store)), [store]);
  return (
    <View style={styles.root}>
      <ScrollView
        contentContainerStyle={[
          styles.content,
          { paddingTop: insets.top + spacing.space5, paddingBottom: insets.bottom + spacing.space5 },
        ]}
      >
        <View style={styles.screen}>
          <CurrentScreen state={state} clock={clock} />
        </View>
        <Footer
          hasPlan={state.plan !== undefined}
          version={Constants.expoConfig?.version ?? 'dev'}
          year={new Date(clock.now()).getFullYear()}
          onNewPlan={() => void startNewPlan(deps)}
          onClear={() => void clearSavedData(deps)}
        />
      </ScrollView>
      <StatusBar style="dark" />
    </View>
  );
}

/** The real app: the phone's store, clock and alarm module. */
export default function App() {
  const props = useMemo<AppProps>(() => {
    // Loaded here, not at import, so tests can render AppShell with their own deps.
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { alarm } = require('./platform/alarm') as typeof import('./platform/alarm');
    const persistence = devicePersistence();
    const store = createStore(persistence.load(systemClock.now()), persistence);
    return { deps: { store, persistence, alarm }, clock: systemClock };
  }, []);
  return (
    <SafeAreaProvider initialMetrics={initialWindowMetrics}>
      <AppShell {...props} />
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.surfaceGround },
  content: { flexGrow: 1, paddingHorizontal: spacing.space4 },
  screen: { flexGrow: 1, justifyContent: 'center', minHeight: 320 },
  question: { ...type.question, color: colors.ink, textAlign: 'center' },
});
