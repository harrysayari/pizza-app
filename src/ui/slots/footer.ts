// Spec 006: the bottom of every screen. "New plan" (disabled with no saved plan) and "Clear saved data", each
// asking first. They replace the Settings page. Copy: specs/006-kitchen-simplification/contracts/ui-copy.md.

import { clearSavedData, startNewPlan } from '../../state/hydrate';
import { store, type AppState } from '../../state/store';
import { resetNumberTiles } from '../components/tile';

type Confirming = 'new' | 'clear' | null;

// Which question is open survives the shell's redraws; any action closes it.
let confirming: Confirming = null;

function set(next: Confirming): void {
  confirming = next;
  store.update({}); // the shell redraws on every update
}

function el<K extends keyof HTMLElementTagNameMap>(tag: K, className?: string, text?: string): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  if (className) e.className = className;
  if (text !== undefined) e.textContent = text;
  return e;
}

function button(text: string, className: string, key: string, onClick: () => void): HTMLButtonElement {
  const b = el('button', className, text);
  b.type = 'button';
  b.dataset.key = key;
  b.addEventListener('click', onClick);
  return b;
}

function confirmBox(title: string, text: string, yes: HTMLButtonElement, no: HTMLButtonElement): HTMLElement {
  const box = el('section', 'banner');
  box.setAttribute('aria-label', title);
  box.style.gridTemplateColumns = '1fr';
  const body = el('div', 'banner-body');
  body.append(el('p', 'banner-title', title), el('p', undefined, text), yes, no);
  box.append(body);
  return box;
}

export function renderFooter(state: AppState): HTMLElement {
  const wrap = el('footer', 'stack app-footer');
  wrap.dataset.slot = 'footer';
  const hasPlan = state.request !== null;

  if (confirming === 'new' && hasPlan) {
    wrap.append(
      confirmBox(
        'Start a new plan?',
        'Your choices, ticked ingredients, steps and timers are cleared.',
        button('Start a new plan', 'btn btn-primary', 'new-yes', () => {
          resetNumberTiles();
          confirming = null;
          startNewPlan();
        }),
        button('Not now', 'btn btn-secondary', 'new-no', () => set(null)),
      ),
    );
    return wrap;
  }
  if (confirming === 'clear') {
    const notifyOn = state.preferences.notify === 'on';
    wrap.append(
      confirmBox(
        'Clear saved data?',
        `Everything this page remembers on this device is removed.${notifyOn ? ' Timer notifications stay on.' : ''}`,
        button('Clear saved data', 'btn btn-primary', 'clear-yes', () => {
          resetNumberTiles();
          confirming = null;
          clearSavedData();
        }),
        button('Not now', 'btn btn-secondary', 'clear-no', () => set(null)),
      ),
    );
    return wrap;
  }

  const newPlan = button('New plan', 'btn btn-secondary btn-block', 'footer:new', () => set('new'));
  if (!hasPlan) {
    newPlan.disabled = true;
    const why = el('span', 'sr-only', 'No saved plan yet');
    why.id = 'footer-new-why';
    newPlan.setAttribute('aria-describedby', why.id);
    wrap.append(why);
  }
  wrap.append(newPlan, button('Clear saved data', 'btn btn-secondary btn-block', 'footer:clear', () => set('clear')));
  return wrap;
}
