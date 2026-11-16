import { beforeEach, describe, expect, it } from 'vitest';
import { goToSlide } from '../../src/state/actions/plan';
import { back, installWizardHistory, markCurrent, pushSlide, type HistoryLike } from '../../src/state/actions/wizard-history';
import { createStore, initialState } from '../../src/state/store';

// Feature 003 FR-017 (T027): the phone's back action moves one question back instead of leaving the page.
class FakeHistory implements HistoryLike {
  entries: unknown[] = [null];
  index = 0;
  calls: string[] = [];
  get state(): unknown {
    return this.entries[this.index];
  }
  pushState(s: unknown, _t: string, url?: string): void {
    this.calls.push(`push:${JSON.stringify(s)}:${url ?? ''}`);
    this.entries = this.entries.slice(0, this.index + 1);
    this.entries.push(s);
    this.index++;
  }
  replaceState(s: unknown, _t: string, url?: string): void {
    this.calls.push(`replace:${JSON.stringify(s)}:${url ?? ''}`);
    this.entries[this.index] = s;
  }
  back(): void {
    this.calls.push('back');
    if (this.index > 0) this.index--;
  }
}

let h: FakeHistory;
beforeEach(() => {
  h = new FakeHistory();
});

describe('wizard history', () => {
  it('pushes one entry per question with no address change', () => {
    pushSlide(2, h);
    expect(h.calls).toEqual(['push:{"pdpSlide":2,"pdpDepth":1}:']);
    expect(h.state).toEqual({ pdpSlide: 2, pdpDepth: 1 });
  });

  it('marks the current entry with the slide', () => {
    markCurrent(1, h);
    expect(h.calls).toEqual(['replace:{"pdpSlide":1,"pdpDepth":0}:']);
  });

  it('Back uses the browser history when the entry holds the current slide', () => {
    const store = createStore(initialState());
    markCurrent(1, h);
    pushSlide(2, h);
    goToSlide(2, store);
    back(store, h);
    expect(h.calls.at(-1)).toBe('back');
  });

  it('Back sets the slide directly when the history does not hold it (for example after a reload)', () => {
    const store = createStore(initialState());
    goToSlide(3, store);
    back(store, h);
    expect(h.calls).not.toContain('back');
    expect(store.getState().wizard.slide).toBe(2);
  });

  it('Back never leaves the page from an entry with no wizard entry below it (a shared link opened on slide 3)', () => {
    const store = createStore(initialState());
    goToSlide(3, store);
    markCurrent(3, h);
    back(store, h);
    expect(h.calls).not.toContain('back');
    expect(store.getState().wizard.slide).toBe(2);
    expect(h.state).toEqual({ pdpSlide: 2, pdpDepth: 0 });
  });

  it('a popstate with a slide moves the wizard there, only while the plan screen shows', () => {
    const store = createStore(initialState());
    const target = new EventTarget();
    installWizardHistory(store, target);
    goToSlide(3, store);
    target.dispatchEvent(Object.assign(new Event('popstate'), { state: { pdpSlide: 2 } }));
    expect(store.getState().wizard.slide).toBe(2);
    store.update({ progress: { screen: 'schedule', currentStepId: null } });
    target.dispatchEvent(Object.assign(new Event('popstate'), { state: { pdpSlide: 1 } }));
    expect(store.getState().wizard.slide).toBe(2);
  });

  it('ignores a popstate that is not the wizard', () => {
    const store = createStore(initialState());
    const target = new EventTarget();
    installWizardHistory(store, target);
    goToSlide(3, store);
    target.dispatchEvent(Object.assign(new Event('popstate'), { state: null }));
    expect(store.getState().wizard.slide).toBe(3);
  });
});
