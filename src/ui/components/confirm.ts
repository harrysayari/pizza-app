// Confirm: a small modal question with two buttons (spec 005 FR-008a, research R5). A native <dialog> opened with
// showModal() keeps focus inside and is announced as a dialog. It is attached to <body>, outside the screen the
// shell rebuilds on every change, so a redraw never closes it. The phone's back action closes it as "cancel":
// opening pushes a history entry with no address change, and every close goes through that entry's popstate.

export type ConfirmResult = 'start' | 'cancel';

export interface ConfirmProps {
  title: string;
  text: string;
  cancelLabel: string;
  confirmLabel: string;
  /** Gets focus back when the question closes (or the control with its data-key, if the screen was rebuilt). */
  returnFocusTo: HTMLElement;
}

export interface ConfirmHistory {
  pushState(state: unknown, title: string): void;
  back(): void;
}

export interface ConfirmEnv {
  history: ConfirmHistory | null;
  /** Where popstate arrives (the window in the app). */
  target: EventTarget;
}

/** If the browser never reports the back step, close anyway after this long. */
const BACK_FALLBACK_MS = 600;

let seq = 0;

function browserEnv(): ConfirmEnv {
  try {
    return { history: window.history, target: window };
  } catch {
    return { history: null, target: window };
  }
}

function btn(label: string, kind: 'btn-primary' | 'btn-secondary', key: string): HTMLButtonElement {
  const b = document.createElement('button');
  b.type = 'button';
  b.className = `btn ${kind} btn-block`;
  b.dataset.key = key;
  b.textContent = label;
  return b;
}

export function confirm(props: ConfirmProps, env: ConfirmEnv = browserEnv()): Promise<ConfirmResult> {
  return new Promise((resolve) => {
    const id = `confirm-title-${++seq}`;
    const dialog = document.createElement('dialog');
    dialog.className = 'confirm';
    dialog.setAttribute('aria-labelledby', id);
    const title = document.createElement('h2');
    title.id = id;
    title.textContent = props.title;
    const text = document.createElement('p');
    text.textContent = props.text;
    const cancelBtn = btn(props.cancelLabel, 'btn-secondary', 'confirm:cancel');
    const confirmBtn = btn(props.confirmLabel, 'btn-primary', 'confirm:confirm');
    const actions = document.createElement('div');
    actions.className = 'confirm-actions';
    actions.append(cancelBtn, confirmBtn);
    dialog.append(title, text, actions);
    document.body.append(dialog);

    let pushed = false;
    let pending: ConfirmResult | null = null;
    let done = false;
    let fallback: ReturnType<typeof setTimeout> | null = null;

    const close = (result: ConfirmResult): void => {
      if (done) return;
      done = true;
      if (fallback !== null) clearTimeout(fallback);
      env.target.removeEventListener('popstate', onPop);
      try {
        dialog.close();
      } catch {
        // already closed
      }
      dialog.remove();
      const back = props.returnFocusTo;
      const key = back.dataset.key;
      const live = back.isConnected || !key ? back : document.querySelector<HTMLElement>(`[data-key="${CSS.escape(key)}"]`);
      live?.focus({ preventScroll: true });
      resolve(result);
    };

    // The entry this question pushed is gone: by our own back() after a choice, or by the phone's back action.
    function onPop(): void {
      pushed = false;
      close(pending ?? 'cancel');
    }

    const choose = (result: ConfirmResult): void => {
      if (done || pending !== null) return;
      pending = result;
      if (pushed && env.history) {
        try {
          env.history.back();
          fallback = setTimeout(() => close(result), BACK_FALLBACK_MS);
          return;
        } catch {
          // fall through and close here
        }
      }
      close(result);
    };

    cancelBtn.addEventListener('click', () => choose('cancel'));
    confirmBtn.addEventListener('click', () => choose('start'));
    dialog.addEventListener('cancel', (e) => {
      e.preventDefault(); // close through choose(), so the history entry is consumed too
      choose('cancel');
    });

    if (env.history) {
      try {
        env.history.pushState({ pdpConfirm: true }, '');
        pushed = true;
      } catch {
        // without history the buttons and Escape still work
      }
    }
    env.target.addEventListener('popstate', onPop);
    dialog.showModal();
    cancelBtn.focus();
  });
}
