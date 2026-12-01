import { fireEvent, render, screen } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';
import { Button } from '../src/components/button';
import { ConfirmSheet } from '../src/components/confirm-sheet';
import { Decor } from '../src/components/decor';
import { Footer } from '../src/components/footer';
import { Icon, iconXml } from '../src/components/icons';
import { Tile } from '../src/components/tile';
import { spacing, type } from '../src/theme/tokens';

// Spec 008 T033: labels on every control, tap targets at least 48 dp, 8 dp apart, text from the tokens.
const flat = (el: { props: { style?: unknown } }) => StyleSheet.flatten(el.props.style as never) ?? {};

describe('Button', () => {
  it('is a labelled button at least 48 dp tall', async () => {
    const onPress = jest.fn();
    await render(<Button label="New plan" onPress={onPress} />);
    const b = screen.getByRole('button', { name: 'New plan' });
    expect(flat(b).minHeight).toBeGreaterThanOrEqual(spacing.tapMin);
    await fireEvent.press(b);
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it('says why it is disabled and ignores taps', async () => {
    const onPress = jest.fn();
    await render(<Button label="New plan" onPress={onPress} disabled hint="No saved plan yet" />);
    const b = screen.getByRole('button', { name: 'New plan' });
    expect(b.props.accessibilityState).toMatchObject({ disabled: true });
    expect(b.props.accessibilityHint).toBe('No saved plan yet');
    await fireEvent.press(b);
    expect(onPress).not.toHaveBeenCalled();
  });

  it('uses the label type style', async () => {
    await render(<Button label="Done" onPress={() => undefined} />);
    expect(flat(screen.getByText('Done'))).toMatchObject({ fontFamily: type.label.fontFamily, fontSize: type.label.fontSize });
  });
});

describe('Tile', () => {
  it('is a radio with its selected state, not shown by colour alone', async () => {
    await render(<Tile label="14 in" selected onPress={() => undefined} />);
    const t = screen.getByRole('radio', { name: '14 in' });
    expect(t.props.accessibilityState).toMatchObject({ checked: true });
    expect(flat(t).minHeight).toBeGreaterThanOrEqual(spacing.tapMin);
    expect(flat(t).minWidth).toBeGreaterThanOrEqual(spacing.tapMin);
    expect(screen.getByTestId('tile-tick')).toBeTruthy();
  });

  it('shows no tick when not selected', async () => {
    await render(<Tile label="12 in" selected={false} onPress={() => undefined} />);
    expect(screen.getByRole('radio', { name: '12 in' }).props.accessibilityState).toMatchObject({ checked: false });
    expect(screen.queryByTestId('tile-tick')).toBeNull();
  });
});

describe('Icon', () => {
  it('turns the web icon into SVG React Native can draw', () => {
    const xml = iconXml('pizza');
    expect(xml).not.toMatch(/class=|aria-|focusable/);
    expect(xml).toMatch(/fill="#[0-9A-F]{6}"/i);
    expect(xml).toContain('stroke="currentColor"');
  });

  it('is hidden from screen readers unless it has a label', async () => {
    await render(<Icon name="tick" />);
    expect(screen.queryByRole('image')).toBeNull();
    await render(<Icon name="back" label="Back" />);
    expect(screen.getByRole('image', { name: 'Back' })).toBeTruthy();
  });
});

describe('Decor', () => {
  it('is hidden from screen readers', async () => {
    await render(<Decor name="pizza" />);
    const d = screen.getByTestId('decor-pizza', { includeHiddenElements: true });
    expect(d.props.accessibilityElementsHidden).toBe(true);
    expect(d.props.importantForAccessibility).toBe('no-hide-descendants');
  });
});

describe('ConfirmSheet', () => {
  it('asks one question with two labelled answers; back counts as cancel', async () => {
    const onConfirm = jest.fn();
    const onCancel = jest.fn();
    await render(
      <ConfirmSheet visible title="Start a new plan?" text="Your choices are cleared." confirmLabel="Start a new plan" cancelLabel="Not now" onConfirm={onConfirm} onCancel={onCancel} />,
    );
    expect(screen.getByRole('header', { name: 'Start a new plan?' })).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Start a new plan' }));
    expect(onConfirm).toHaveBeenCalledTimes(1);
    await fireEvent(screen.getByTestId('confirm-sheet'), 'requestClose');
    expect(onCancel).toHaveBeenCalledTimes(1);
  });
});

describe('Footer', () => {
  const props = { hasPlan: true, version: '0.1.0', year: 2026, onNewPlan: jest.fn(), onClear: jest.fn() };

  it('ends every screen with New plan, Clear saved data, the copyright and the version', async () => {
    await render(<Footer {...props} />);
    expect(screen.getByRole('button', { name: 'New plan' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Clear saved data' })).toBeTruthy();
    expect(screen.getByText('© 2026 Design & Inspire Lab')).toBeTruthy();
    expect(screen.getByText('Version 0.1.0')).toBeTruthy();
    expect(flat(screen.getByTestId('footer-actions')).gap).toBeGreaterThanOrEqual(spacing.tapGap);
  });

  it('disables New plan with no saved plan', async () => {
    await render(<Footer {...props} hasPlan={false} />);
    expect(screen.getByRole('button', { name: 'New plan' }).props.accessibilityState).toMatchObject({ disabled: true });
  });

  it('asks before starting a new plan', async () => {
    const onNewPlan = jest.fn();
    await render(<Footer {...props} onNewPlan={onNewPlan} />);
    await fireEvent.press(screen.getByRole('button', { name: 'New plan' }));
    expect(screen.getByText('Your choices, ticked ingredients, steps and timers are cleared.')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Start a new plan' }));
    expect(onNewPlan).toHaveBeenCalledTimes(1);
  });

  it('asks before clearing saved data, and Not now does nothing', async () => {
    const onClear = jest.fn();
    await render(<Footer {...props} onClear={onClear} />);
    await fireEvent.press(screen.getByRole('button', { name: 'Clear saved data' }));
    expect(screen.getByText('Everything this app remembers on this phone is removed.')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Not now' }));
    expect(onClear).not.toHaveBeenCalled();
    await fireEvent.press(screen.getByRole('button', { name: 'Clear saved data' }));
    await fireEvent.press(screen.getAllByRole('button', { name: 'Clear saved data' }).at(-1)!);
    expect(onClear).toHaveBeenCalledTimes(1);
  });
});
