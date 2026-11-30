import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { confirm, type ConfirmHistory } from '../../src/ui/components/confirm';

// Spec 005 FR-008a: the "Start anyway?" question. jsdom has no showModal, so give it the minimum.
beforeAll(() => {
  const proto = HTMLDialogElement.prototype as HTMLDialogElement & { showModal?: () => void };
  if (typeof proto.showModal !== 'function') {
    proto.showModal = function (this: HTMLDialogElement) {
      this.setAttribute('open', '');
    };
    proto.close = function (this: HTMLDialogElement) {
      this.removeAttribute('open');
    };
  }
});

afterEach(() => document.body.replaceChildren());

/** A fake history: pushState adds an entry, back() pops it and fires popstate on `target`. */
function fakeHistory(target: EventTarget): ConfirmHistory & { depth: number } {
  return {
    depth: 0,
    pushState() {
      this.depth++;
    },
    back() {
      this.depth--;
      queueMicrotask(() => target.dispatchEvent(new Event('popstate')));
    },
  };
}

function setup() {
  const button = document.createElement('button');
  document.body.append(button);
  const target = new EventTarget();
  const history = fakeHistory(target);
  const result = confirm(
    { title: 'Start anyway?', text: 'Come back later.', cancelLabel: 'Not yet', confirmLabel: 'Start anyway', returnFocusTo: button },
    { history, target },
  );
  const dialog = document.querySelector('dialog')!;
  const buttons = [...dialog.querySelectorAll('button')];
  return { button, target, history, result, dialog, buttons };
}

describe('confirm', () => {
  it('opens a labelled modal dialog with Not yet first and focused', () => {
    const { dialog, buttons } = setup();
    expect(dialog.open).toBe(true);
    expect(dialog.getAttribute('aria-labelledby')).toBe(dialog.querySelector('h2')!.id);
    expect(dialog.querySelector('h2')!.textContent).toBe('Start anyway?');
    expect(buttons.map((b) => b.textContent)).toEqual(['Not yet', 'Start anyway']);
    expect(document.activeElement).toBe(buttons[0]);
  });

  it('resolves start on Start anyway, removes itself and gives focus back', async () => {
    const { buttons, result, button, history } = setup();
    expect(history.depth).toBe(1);
    buttons[1]!.click();
    await expect(result).resolves.toBe('start');
    expect(document.querySelector('dialog')).toBeNull();
    expect(document.activeElement).toBe(button);
    expect(history.depth).toBe(0);
  });

  it('resolves cancel on Not yet', async () => {
    const { buttons, result } = setup();
    buttons[0]!.click();
    await expect(result).resolves.toBe('cancel');
  });

  it('resolves cancel on Escape (the dialog cancel event)', async () => {
    const { dialog, result } = setup();
    dialog.dispatchEvent(new Event('cancel', { cancelable: true }));
    await expect(result).resolves.toBe('cancel');
    expect(document.querySelector('dialog')).toBeNull();
  });

  it('resolves cancel on the back action without going back again', async () => {
    const { target, result, history } = setup();
    history.depth--; // the browser already moved back
    target.dispatchEvent(new Event('popstate'));
    await expect(result).resolves.toBe('cancel');
    expect(history.depth).toBe(0);
  });

  it('still settles when there is no history', async () => {
    const button = document.createElement('button');
    document.body.append(button);
    const result = confirm(
      { title: 'T', text: 'x', cancelLabel: 'Not yet', confirmLabel: 'Start anyway', returnFocusTo: button },
      { history: null, target: new EventTarget() },
    );
    document.querySelectorAll('dialog button')[1]!.dispatchEvent(new MouseEvent('click'));
    await expect(result).resolves.toBe('start');
  });
});
