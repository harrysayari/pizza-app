import { fireEvent, render, screen } from '@testing-library/react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { buildPlan } from '@pizza/domain/schedule';
import { POOLISH } from '@pizza/domain/recipes';
import { AppShell } from '../src/app';
import { fakeClock } from '../src/platform/clock';
import { createPersistence, STATE_KEY, type KeyValue } from '../src/store/persistence';
import { freshState, type AppState } from '../src/store/state';
import { createStore } from '../src/store/store';
import * as mock from './__mocks__/alarm';

let backHandler: (() => boolean) | null = null;
jest.mock('../src/platform/back', () => ({
  onBack: (h: () => boolean) => {
    backHandler = h;
    return () => {
      backHandler = null;
    };
  },
}));

// Spec 008 T034: the shell renders the saved screen, ends with the footer, and handles back.
const NOW = new Date(2026, 10, 15, 10, 0).getTime();
const request = { size: 14 as const, pizzas: 4, day: '2026-11-21', time: 'dinner' as const };
const built = buildPlan(POOLISH, request, NOW);

function kv(initial?: AppState): KeyValue & { data: Record<string, string> } {
  const data: Record<string, string> = initial ? { [STATE_KEY]: JSON.stringify(initial) } : {};
  return {
    data,
    getItemSync: (k) => data[k] ?? null,
    setItemSync: (k, v) => void (data[k] = v),
    removeItemSync: (k) => delete data[k],
  };
}

const METRICS = { frame: { x: 0, y: 0, width: 390, height: 844 }, insets: { top: 0, left: 0, right: 0, bottom: 0 } };

async function start(saved?: AppState) {
  const store_ = kv(saved);
  const persistence = createPersistence(store_);
  const clock = fakeClock(NOW);
  const store = createStore(persistence.load(clock.now()), persistence);
  await render(
    <SafeAreaProvider initialMetrics={METRICS}>
      <AppShell deps={{ store, persistence, alarm: mock.alarm }} clock={clock} />
    </SafeAreaProvider>,
  );
  return { store, kv: store_ };
}

const withPlan = (over: Partial<AppState> = {}): AppState => ({
  ...freshState(),
  plan: { recipe: 'poolish', request, bakeAt: built.bakeAt, longRestMinutes: built.longRestMinutes },
  screen: 'schedule',
  ...over,
});

beforeEach(() => mock.reset());

it('opens on the first question with nothing saved, with New plan disabled', async () => {
  await start();
  expect(screen.getByRole('header', { name: 'What size are you making?' })).toBeTruthy();
  expect(screen.getByRole('button', { name: 'New plan' }).props.accessibilityState).toMatchObject({ disabled: true });
});

it('opens the screen the cook left', async () => {
  await start(withPlan({ screen: 'steps', progress: { current: 5, doneAt: {} } }));
  expect(screen.getByRole('header', { name: 'Add the flours' })).toBeTruthy();
});

it('offers the sample plan only in builds that ask for it', async () => {
  await start();
  expect(screen.queryByRole('button', { name: 'Try a sample plan' })).toBeNull();
});

it('opens the wizard on the slide the cook left', async () => {
  await start({ ...freshState(), wizard: { slide: 2, size: 16 } });
  expect(screen.getByRole('header', { name: 'How many pizzas?' })).toBeTruthy();
});

it('New plan cancels every alarm and starts again, keeping the explanation seen', async () => {
  const { store } = await start(withPlan({ permissionsExplained: true }));
  await fireEvent.press(screen.getByRole('button', { name: 'New plan' }));
  await fireEvent.press(screen.getByRole('button', { name: 'Start a new plan' }));
  expect(mock.calls.map((c) => c.method)).toContain('cancelAll');
  expect(store.getState().plan).toBeUndefined();
  expect(store.getState().permissionsExplained).toBe(true);
  expect(screen.getByRole('header', { name: 'What size are you making?' })).toBeTruthy();
});

it('Clear saved data cancels every alarm and leaves nothing saved', async () => {
  const { kv: saved } = await start(withPlan({ permissionsExplained: true }));
  await fireEvent.press(screen.getByRole('button', { name: 'Clear saved data' }));
  await fireEvent.press(screen.getAllByRole('button', { name: 'Clear saved data' }).at(-1)!);
  expect(mock.calls.map((c) => c.method)).toContain('cancelAll');
  expect(saved.data).toEqual({});
  expect(screen.getByRole('header', { name: 'What size are you making?' })).toBeTruthy();
});

it('back moves one question back, and leaves the app from the first', async () => {
  const { store } = await start({ ...freshState(), wizard: { slide: 3 } });
  expect(backHandler!()).toBe(true);
  expect(store.getState().wizard.slide).toBe(2);
  expect(backHandler!()).toBe(true);
  expect(store.getState().wizard.slide).toBe(1);
  expect(backHandler!()).toBe(false);
});

it('back from the steps goes to the schedule', async () => {
  const { store } = await start(withPlan({ screen: 'steps', progress: { current: 0, doneAt: {} } }));
  expect(backHandler!()).toBe(true);
  expect(store.getState().screen).toBe('schedule');
});
