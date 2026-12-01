// Shared by the Story 4 screen tests: the whole app shell with a fake clock, a memory store and the
// recording alarm, and a walk over the rendered host tree.
import { render } from '@testing-library/react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { AppShell } from '../src/app';
import { fakeClock } from '../src/platform/clock';
import { createPersistence, STATE_KEY, type KeyValue } from '../src/store/persistence';
import type { AppState } from '../src/store/state';
import { createStore } from '../src/store/store';
import * as mock from './__mocks__/alarm';

const METRICS = { frame: { x: 0, y: 0, width: 390, height: 844 }, insets: { top: 0, left: 0, right: 0, bottom: 0 } };

export function memoryKv(initial?: AppState): KeyValue & { data: Record<string, string> } {
  const data: Record<string, string> = initial ? { [STATE_KEY]: JSON.stringify(initial) } : {};
  return {
    data,
    getItemSync: (k) => data[k] ?? null,
    setItemSync: (k, v) => void (data[k] = v),
    removeItemSync: (k) => delete data[k],
  };
}

export async function renderApp(now: number, saved?: AppState) {
  const kv = memoryKv(saved);
  const persistence = createPersistence(kv);
  const clock = fakeClock(now);
  const store = createStore(persistence.load(clock.now()), persistence);
  const result = await render(
    <SafeAreaProvider initialMetrics={METRICS}>
      <AppShell deps={{ store, persistence, alarm: mock.alarm }} clock={clock} />
    </SafeAreaProvider>,
  );
  return { store, kv, clock, ...result };
}

interface Node {
  type: string;
  props: Record<string, unknown>;
  children: (Node | string)[] | null;
}

/** Every host element type in the rendered tree. */
export function hostTypes(json: unknown): string[] {
  const out: string[] = [];
  const walk = (n: unknown) => {
    if (n === null || typeof n !== 'object') return;
    if (Array.isArray(n)) return n.forEach(walk);
    const node = n as Node;
    out.push(node.type);
    node.children?.forEach(walk);
  };
  walk(json);
  return out;
}

