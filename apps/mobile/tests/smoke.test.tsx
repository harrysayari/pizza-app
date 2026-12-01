import { render, screen } from '@testing-library/react-native';
import App from '../src/app';

// Spec 008 T012/T034: the real app wiring (phone store, alarm wrapper, safe areas) renders the
// first planning question from @pizza/domain. The phone's key-value store is kept in memory here.
jest.mock('react-native-safe-area-context', () => require('react-native-safe-area-context/jest/mock').default);
jest.mock('expo-sqlite/kv-store', () => {
  const data: Record<string, string> = {};
  return {
    __esModule: true,
    default: {
      getItemSync: (k: string) => data[k] ?? null,
      setItemSync: (k: string, v: string) => void (data[k] = v),
      removeItemSync: (k: string) => delete data[k],
    },
  };
});

test('renders the first planning question', async () => {
  await render(<App />);
  expect(screen.getByRole('header', { name: 'What size are you making?' })).toBeTruthy();
});
