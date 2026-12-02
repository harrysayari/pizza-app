/// <reference types="node" />
// Spec 008 T080 and T081 (FR-040, FR-041, SC-009; constitution II): every screen, walked as TalkBack
// and a large-text phone would meet it. Each rendered screen is audited from its host tree:
//   - every pressable has a role and a name;
//   - every pressable is at least tap-min (48 dp) tall, and at least 48 dp wide when it sits in a row;
//   - pressables next to each other are at least tap-gap (8 dp) apart (gap, margin or padding);
//   - state is never colour alone: a chosen tile carries a tick and accessibilityState, a ticked
//     ingredient a tick, a done part a tick;
//   - text follows the phone's text size: no allowFontScaling={false}, no maxFontSizeMultiplier, no
//     line limit (except the countdown digits, which shrink to stay on one line), nothing under
//     14 sp, and no fixed height or maxHeight on any Text or on a container that holds Text.
// Then: headings are headers, a new step and a finished rest are announced, and the one animation
// (the confirm sheet's fade) is off with reduced motion. The press feedback (scale 0.97/0.98) is a
// style while pressed, not an animation, so it stays.
process.env.TZ = 'Australia/Sydney';

import { readdirSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { act, fireEvent, screen } from '@testing-library/react-native';
import { POOLISH } from '@pizza/domain/recipes';
import { buildPlan, type Request } from '@pizza/domain/schedule';
import { AccessibilityInfo, Dimensions, StyleSheet } from 'react-native';
import type { TestInstance } from 'test-renderer';
import { spacing } from '../src/theme/tokens';
import { freshState, type AppState, type Progress } from '../src/store/state';
import * as mock from './__mocks__/alarm';
import { renderApp } from './helpers';

jest.mock('../src/platform/back', () => ({ onBack: () => () => undefined }));

const MIN = 60_000;
const NOW = new Date(2026, 10, 19, 19, 40).getTime(); // Thu 19 Nov 2026, 7:40 pm
const SAT_DINNER: Request = { size: 14, pizzas: 4, day: '2026-11-21', time: 'dinner' };
const built = buildPlan(POOLISH, SAT_DINNER, NOW);
const firstRest = built.steps.findIndex((s) => s.kind === 'wait');

const announce = AccessibilityInfo.announceForAccessibility as jest.Mock;
const reduceMotion = AccessibilityInfo.isReduceMotionEnabled as jest.Mock;

function withPlan(over: Partial<AppState>, request: Request = SAT_DINNER): AppState {
  const p = buildPlan(POOLISH, request, NOW);
  return {
    ...freshState(),
    plan: { recipe: 'poolish', request, bakeAt: p.bakeAt, longRestMinutes: p.longRestMinutes },
    permissionsExplained: true,
    ...over,
  };
}

const steps = (progress: Progress) => withPlan({ screen: 'steps', progress });
/** The last step, a rest, just rang: Done on it ends the plan (the all-done screen is not restored). */
function lastRestOver(): AppState {
  const last = built.steps.length - 1;
  const step = built.steps[last]!;
  const doneAt = Object.fromEntries(built.steps.slice(0, last).map((s) => [s.id, NOW - 2 * 60 * MIN]));
  return steps({ current: last, doneAt, running: { stepId: step.id, startedAt: NOW - 60 * MIN, alarmAt: NOW - MIN, snoozes: 0 } });
}

async function show(saved?: AppState) {
  jest.useFakeTimers({ now: NOW });
  const app = await renderApp(NOW, saved);
  await act(async () => undefined); // permissions and reduced motion arrive
  const tick = async (ms: number) => {
    app.clock.advance(ms);
    await act(async () => {
      jest.advanceTimersByTime(ms);
    });
  };
  return { ...app, tick };
}

beforeEach(() => {
  mock.reset();
  announce.mockClear();
  reduceMotion.mockImplementation(() => Promise.resolve(false));
});
afterEach(() => jest.useRealTimers());

// ---- The audit ----

type Style = Record<string, unknown>;
const styleOf = (n: TestInstance): Style => (StyleSheet.flatten(n.props.style as never) ?? {}) as Style;
const num = (v: unknown): number => (typeof v === 'number' ? v : 0);
const isPressable = (n: TestInstance) => typeof n.props.onClick === 'function' || typeof n.props.onResponderRelease === 'function';
const isText = (n: TestInstance) => n.type === 'Text';
const kids = (n: TestInstance) => n.children.filter((c): c is TestInstance => typeof c !== 'string');
const any = (n: TestInstance, pred: (x: TestInstance) => boolean): boolean => pred(n) || kids(n).some((c) => any(c, pred));
const textOf = (n: TestInstance): string => n.children.map((c) => (typeof c === 'string' ? c : textOf(c))).join('');
const name = (n: TestInstance) => String(n.props.accessibilityLabel ?? n.props.testID ?? (textOf(n) || n.type)).slice(0, 60);

/** Space a container leaves between two children it stacks (gap, the edges' margins and padding). */
function between(parent: Style, a: TestInstance, b: TestInstance, row: boolean): number {
  const gap = num(row ? (parent.columnGap ?? parent.gap) : (parent.rowGap ?? parent.gap));
  const sa = styleOf(a);
  const sb = styleOf(b);
  const [end, start] = row ? (['Right', 'Left'] as const) : (['Bottom', 'Top'] as const);
  const edge = (s: Style, side: 'Top' | 'Bottom' | 'Left' | 'Right', node: TestInstance) =>
    num(s[`margin${side}`] ?? s[row ? 'marginHorizontal' : 'marginVertical'] ?? s.margin) +
    // Padding only separates when the pressable is inside the child, not the child itself.
    (isPressable(node) ? 0 : num(s[`padding${side}`] ?? s[row ? 'paddingHorizontal' : 'paddingVertical'] ?? s.padding));
  return gap + edge(sa, end, a) + edge(sb, start, b);
}

function audit(root: TestInstance): string[] {
  const out: string[] = [];
  const walk = (n: TestInstance, parentRow: boolean) => {
    const s = styleOf(n);
    const row = s.flexDirection === 'row' || s.flexDirection === 'row-reverse';

    if (isPressable(n)) {
      if (!n.props.accessibilityRole) out.push(`${name(n)}: no accessibilityRole`);
      if (typeof n.props.accessibilityLabel !== 'string' || n.props.accessibilityLabel.trim() === '') out.push(`${name(n)}: no accessibilityLabel`);
      const tall = Math.max(num(s.minHeight), num(s.height));
      if (tall < spacing.tapMin) out.push(`${name(n)}: ${tall} dp tall`);
      const wide = Math.max(num(s.minWidth), num(s.width));
      if (typeof s.width === 'number' && s.width < spacing.tapMin) out.push(`${name(n)}: ${s.width} dp wide`);
      if (parentRow && wide < spacing.tapMin && s.flex === undefined && s.flexGrow === undefined) out.push(`${name(n)}: ${wide} dp wide in a row`);
    }

    // Neighbouring tap targets: consecutive children that hold one.
    const withTargets = kids(n).filter((c) => any(c, isPressable));
    // Exception: the ingredient list's rows touch, split by a 1 dp line, as the web's list does; each row is 56 dp tall.
    const listRows = withTargets.length > 1 && withTargets.every((c) => c.props.accessibilityRole === 'checkbox');
    if (!isPressable(n) && !listRows) {
      for (let i = 1; i < withTargets.length; i++) {
        const space = between(s, withTargets[i - 1]!, withTargets[i]!, row);
        if (space < spacing.tapGap) out.push(`${name(withTargets[i - 1]!)} and ${name(withTargets[i]!)}: ${space} dp apart`);
      }
    }

    if (isText(n)) {
      if (n.props.allowFontScaling === false) out.push(`"${name(n)}": allowFontScaling={false}`);
      if (n.props.maxFontSizeMultiplier !== undefined) out.push(`"${name(n)}": maxFontSizeMultiplier`);
      if (n.props.numberOfLines !== undefined && n.props.adjustsFontSizeToFit !== true) out.push(`"${name(n)}": numberOfLines cuts text`);
      if (typeof s.fontSize === 'number' && s.fontSize < 14) out.push(`"${name(n)}": ${s.fontSize} sp`);
    }
    if ((s.height !== undefined || s.maxHeight !== undefined) && any(n, isText)) {
      out.push(`${name(n)}: fixed height ${String(s.height ?? s.maxHeight)} on text, which clips at large sizes`);
    }

    // Never colour alone.
    const state = n.props.accessibilityState as { checked?: boolean } | undefined;
    if (n.props.accessibilityRole === 'radio') {
      const ticked = any(n, (x) => x.props.testID === 'tile-tick');
      if (state?.checked !== ticked) out.push(`${name(n)}: checked=${String(state?.checked)} but tick=${ticked}`);
    }
    if (n.props.accessibilityRole === 'checkbox') {
      const box = n.queryAll((x) => x.props.testID === 'ing-box-checked');
      if ((state?.checked === true) !== (box.length === 1 && kids(box[0]!).length > 0)) out.push(`${name(n)}: checked without a tick`);
    }

    for (const c of kids(n)) walk(c, row);
  };
  walk(root, false);
  return out;
}

const headers = () => screen.getAllByRole('header').map((h) => textOf(h));
function expectClean() {
  expect(screen.root!.queryAll(isPressable).length).toBeGreaterThan(0); // the audit sees the controls
  expect(audit(screen.root!)).toEqual([]);
}

// ---- Every screen ----

describe('the wizard', () => {
  it('the size question', async () => {
    await show();
    expectClean();
    expect(headers()).toEqual(['Pizza Dough Planner', 'What size are you making?']);
  });

  it('how many, with More open', async () => {
    await show({ ...freshState(), wizard: { slide: 2 } });
    await fireEvent.press(screen.getByRole('button', { name: 'More' }));
    await fireEvent.press(screen.getByRole('radio', { name: '9' }));
    expectClean();
    expect(headers()).toContain('How many pizzas?');
  });

  it('when (spec 011): the meal list with a meal that fits chosen, and its card', async () => {
    await show({ ...freshState(), wizard: { slide: 3, day: '2026-11-20', time: 'dinner' } });
    expectClean();
    expect(screen.getByRole('radio', { name: 'Tomorrow dinner, 7:30 pm, start now' }).props.accessibilityState).toMatchObject({
      checked: true,
    });
    expect(screen.getByTestId('meal-card').props.accessibilityLiveRegion).toBe('polite');
  });

  it('when (spec 011): Later open with a too-early meal chosen, and its card with two buttons', async () => {
    await show({ ...freshState(), wizard: { slide: 3, day: '2026-11-24', time: 'dinner', later: true } });
    expect(screen.getByRole('button', { name: 'Set an alarm for 1:37 pm' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Fewer days' })).toBeTruthy();
    expectClean();
  });

  it('when (spec 011): a new meal’s card is announced', async () => {
    await show({ ...freshState(), wizard: { slide: 3 } });
    await fireEvent.press(screen.getByRole('radio', { name: 'Tomorrow dinner, 7:30 pm, start now' }));
    announce.mockClear();
    await fireEvent.press(screen.getByRole('radio', { name: 'Saturday lunch, 12:30 pm, start tomorrow at 7:00 am' }));
    expect(announce).toHaveBeenCalledWith("Start tomorrow at 7:00 am. That's in 11 hours 20 minutes. Starting now would leave the dough resting too long.");
  });

  it('announces each new question', async () => {
    await show();
    await fireEvent.press(screen.getByRole('button', { name: 'Next' }));
    expect(announce).toHaveBeenCalledWith('How many pizzas?');
  });
});

describe('the schedule', () => {
  it('with an ingredient ticked and every part open', async () => {
    await show(withPlan({ screen: 'schedule' }));
    await fireEvent.press(screen.getAllByRole('checkbox')[0]!);
    for (const part of screen.getAllByRole('button').filter((b) => b.props.accessibilityState?.expanded === false)) {
      await fireEvent.press(part);
    }
    expectClean();
    expect(headers()).toEqual(expect.arrayContaining(['Your schedule', 'Ingredients', 'Your steps']));
  });

  it('too early, with Set an alarm and the start-anyway question open', async () => {
    const far: Request = { ...SAT_DINNER, day: '2026-11-25' };
    await show(withPlan({ screen: 'schedule' }, far));
    expect(screen.getByRole('button', { name: 'Set an alarm for 1:37 pm' })).toBeTruthy();
    expectClean();
    await fireEvent.press(screen.getByRole('button', { name: 'Start step-by-step' }));
    expect(screen.getByRole('header', { name: 'It is too early to start. Start anyway?' })).toBeTruthy();
    expectClean();
  });
});

describe('the steps', () => {
  it('an active step', async () => {
    await show(steps({ current: 0, doneAt: {} }));
    expectClean();
    expect(screen.getByRole('header', { name: built.steps[0]!.title })).toBeTruthy();
  });

  it('a running rest, then the same rest finished', async () => {
    const { tick } = await show(steps({ current: 0, doneAt: {} }));
    await fireEvent.press(screen.getByRole('button', { name: 'Done' }));
    await act(async () => undefined);
    expect(screen.getByRole('timer')).toBeTruthy();
    expectClean();

    const rest = built.steps[firstRest]!;
    await tick(rest.endAt - rest.startAt + 1000);
    expect(screen.getByText(/rest is over/i)).toBeTruthy();
    expectClean();
  });

  it('a running rest with alerts off (the alert level line)', async () => {
    mock.setPermissions({ notifications: 'denied', exactAlarms: false, fullScreen: false });
    await show(steps({ current: 0, doneAt: {} }));
    await fireEvent.press(screen.getByRole('button', { name: 'Done' }));
    await act(async () => undefined);
    expect(screen.getByTestId('alert-level')).toBeTruthy();
    expectClean();
  });

  it('a long rest (its end day and time)', async () => {
    const long = built.steps.findIndex((s) => s.long);
    const step = built.steps[long]!;
    await show(steps({ current: long, doneAt: {}, running: { stepId: step.id, startedAt: NOW, alarmAt: NOW + 20 * 60 * MIN, snoozes: 0 } }));
    expect(screen.getByText(/^Ends /)).toBeTruthy();
    expectClean();
  });

  it('all done, with the back question open', async () => {
    await show(lastRestOver());
    await fireEvent.press(screen.getByRole('button', { name: 'Done' }));
    await act(async () => undefined);
    expect(screen.getByRole('header', { name: 'Your dough is ready' })).toBeTruthy();
    expectClean();
    await fireEvent.press(screen.getByRole('button', { name: 'Back one step' }));
    expect(screen.getByRole('header', { name: 'Back one step' })).toBeTruthy();
    expectClean();
  });

  it('announces a new step, a finished rest and the end', async () => {
    const { tick } = await show(steps({ current: 0, doneAt: {} }));
    expect(announce).not.toHaveBeenCalled(); // the screen's own header is read on arrival
    await fireEvent.press(screen.getByRole('button', { name: 'Done' }));
    await act(async () => undefined);
    expect(announce).toHaveBeenCalledWith(built.steps[firstRest]!.title);

    const rest = built.steps[firstRest]!;
    await tick(rest.endAt - rest.startAt + 1000);
    expect(announce).toHaveBeenCalledWith('The rest is over.');

    announce.mockClear();
    await fireEvent.press(screen.getByRole('button', { name: 'Done' }));
    await act(async () => undefined);
    expect(announce).toHaveBeenCalledWith(built.steps[firstRest + 1]!.title);
  });

  it('announces the end when the last step is done', async () => {
    await show(lastRestOver());
    await fireEvent.press(screen.getByRole('button', { name: 'Done' }));
    await act(async () => undefined);
    expect(announce).toHaveBeenCalledWith('Your dough is ready');
  });
});

describe('the explanation', () => {
  it('is a header with two named buttons', async () => {
    await show(withPlan({ screen: 'permissions', permissionsExplained: false }));
    expectClean();
    expect(headers()[0]).toMatch(/^To ring you when each rest is over/);
  });
});

describe('the footer', () => {
  it('the clear question', async () => {
    await show(withPlan({ screen: 'schedule' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Clear saved data' }));
    expect(screen.getByRole('header', { name: 'Clear saved data?' })).toBeTruthy();
    expectClean();
  });
});

describe('reduced motion', () => {
  const modals = () => screen.root!.queryAll((n) => n.props.testID === 'confirm-sheet' && n.props.animationType !== undefined);

  it('the confirm sheet fades in normally', async () => {
    await show(withPlan({ screen: 'schedule' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Clear saved data' }));
    expect(modals()[0]!.props.animationType).toBe('fade');
  });

  it('appears without the fade when the phone asks for reduced motion', async () => {
    reduceMotion.mockImplementation(() => Promise.resolve(true));
    await show(withPlan({ screen: 'schedule' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Clear saved data' }));
    expect(modals()[0]!.props.animationType).toBe('none');
  });
});

// ---- T081: the largest font and display size ----

describe('large text', () => {
  const setFontScale = (fontScale: number) =>
    act(() => {
      Dimensions.set({ window: { ...Dimensions.get('window'), fontScale }, screen: { ...Dimensions.get('screen'), fontScale } });
    });
  afterEach(() => setFontScale(2)); // the React Native test default

  it('the plan summary stacks its three figures above a text size of 1.3', async () => {
    await setFontScale(1);
    await show(withPlan({ screen: 'schedule' }));
    expect(StyleSheet.flatten(screen.getByTestId('plan-summary').props.style).flexDirection).toBe('row');
    await setFontScale(2);
    expect(StyleSheet.flatten(screen.getByTestId('plan-summary').props.style).flexDirection).toBe('column');
    expectClean();
  });

  it('the countdown digits stay on one line by shrinking, never by cutting', async () => {
    await show(steps({ current: 0, doneAt: {} }));
    await fireEvent.press(screen.getByRole('button', { name: 'Done' }));
    await act(async () => undefined);
    const digits = screen.getByRole('timer');
    expect(digits.props).toMatchObject({ numberOfLines: 1, adjustsFontSizeToFit: true });
    expect(digits.props.allowFontScaling).not.toBe(false);
  });

  // The render audit above checks every screen's tree; this reads the source, so a style on a path no
  // test renders cannot clip text either.
  const SRC = join(__dirname, '../src');
  const files = (dir: string): string[] =>
    readdirSync(dir, { withFileTypes: true }).flatMap((d) =>
      d.isDirectory() ? files(join(dir, d.name)) : /\.tsx?$/.test(d.name) ? [join(dir, d.name)] : [],
    );
  const source = files(SRC).map((f) => ({ file: relative(SRC, f), text: readFileSync(f, 'utf8') }));

  it('nothing turns off or caps the phone’s text size', () => {
    for (const { file, text } of source) {
      expect([file, /allowFontScaling|maxFontSizeMultiplier/.test(text)]).toEqual([file, false]);
      // Only the countdown digits have a line limit, and they shrink to fit it (above).
      expect([file, /numberOfLines/.test(text)]).toEqual([file, file === join('components', 'countdown.tsx')]);
    }
  });

  // Fixed heights are allowed only on these boxes, none of which holds Text (the render audit fails
  // any fixed height above a Text). Everything else uses minHeight and grows with its words.
  const FIXED_HEIGHT: Record<string, number> = {
    [join('components', 'icons.tsx')]: 2, // the drawn icon and the size question's pizza: SVG only
    [join('components', 'meal-tile.tsx')]: 1, // the chosen meal's tick badge: holds the tick icon
    [join('components', 'progress-dots.tsx')]: 1, // a part dot: holds the tick icon
    [join('components', 'tile.tsx')]: 1, // the chosen tile's tick badge: holds the tick icon
    [join('components', 'wizard-progress.tsx')]: 2, // the dough-ball dots: empty, hidden from TalkBack
    [join('screens', 'schedule.tsx')]: 1, // the ingredient's tick box: holds the tick icon
  };

  it('no container that holds text has a fixed height', () => {
    const found: Record<string, number> = {};
    for (const { file, text } of source) {
      const n = (text.match(/\b(height|maxHeight)\s*:/g) ?? []).length;
      if (n > 0) found[file] = n;
    }
    expect(found).toEqual(FIXED_HEIGHT);
  });
});

// ---- Spec 010: a hands-on step's timer (FR-012) ----

describe('the hands-on timer', () => {
  const mix = built.steps.findIndex((s) => s.id === 'final-mix');

  it('offered, running at the largest text with alerts off, then over: every state passes the audit', async () => {
    mock.setPermissions({ notifications: 'denied', exactAlarms: false, fullScreen: false });
    const { tick } = await show(steps({ current: mix, doneAt: {} }));
    expectClean();
    await fireEvent.press(screen.getByRole('button', { name: 'Set a timer for 15 minutes' }));
    await act(async () => undefined);
    expect(announce).toHaveBeenCalledWith('Timer set for 15 minutes.');
    expect(screen.getByRole('timer')).toBeTruthy();
    expect(screen.getByTestId('alert-level')).toBeTruthy();
    expectClean();
    await tick(15 * MIN);
    expect(screen.getByText('Mixing time is up.')).toBeTruthy();
    expect(announce).toHaveBeenCalledWith('Mixing time is up.');
    expectClean();
  });
});
