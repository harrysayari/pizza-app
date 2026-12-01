import { render, screen } from '@testing-library/react-native';
import App from '../src/app';

// Spec 008 T012: the test setup works and the app renders the first question from @pizza/domain.
test('renders the first planning question', async () => {
  await render(<App />);
  expect(screen.getByRole('header')).toHaveTextContent('What size are you making?');
});
