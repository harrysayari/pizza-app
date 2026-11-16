// @ts-nocheck -- runs public/sw.js in a node:vm sandbox with a fake worker scope (no new dependencies)
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { createContext, runInContext } from 'node:vm';
import { describe, expect, it } from 'vitest';

// Spec 002 T046/T047: the service worker's push handler. The page keeps the wait ends it wants in
// IndexedDB ('pdp-live' / 'kv' / 'ends'); a push for an end that is not there shows nothing.

const SRC = readFileSync(join(process.cwd(), 'public', 'sw.js'), 'utf8');

interface Setup {
  windows?: { visibilityState: string }[];
  live?: { stepId: string; endAt: number }[] | null;
}

function load({ windows = [], live = null }: Setup) {
  const handlers: Record<string, (e: unknown) => void> = {};
  const shown: { title: string; options: Record<string, unknown> }[] = [];
  const posted: unknown[] = [];
  const clients = windows.map((w) => ({ ...w, postMessage: (m: unknown) => posted.push(m) }));
  const indexedDB = {
    open() {
      const req: Record<string, unknown> = { result: { createObjectStore() {}, close() {}, transaction: () => ({ objectStore: () => ({ get: () => {
        const get: Record<string, unknown> = { result: live };
        setTimeout(() => (get.onsuccess as () => void)?.(), 0);
        return get;
      } }) }) } };
      setTimeout(() => (req.onsuccess as () => void)?.(), 0);
      return req;
    },
  };
  const self = {
    addEventListener: (type: string, fn: (e: unknown) => void) => (handlers[type] = fn),
    clients: { matchAll: async () => clients, claim: async () => {}, openWindow: async () => {} },
    registration: { showNotification: async (title: string, options: Record<string, unknown>) => void shown.push({ title, options }) },
    location: { origin: 'http://x' },
  };
  runInContext(SRC, createContext({ self, indexedDB, caches: {}, URL, Response, Promise, setTimeout, console }));
  return { handlers, shown, posted, self };
}

async function push(setup: Setup, msg: unknown) {
  const sw = load(setup);
  let done: Promise<unknown> = Promise.resolve();
  sw.handlers.push({ data: { json: () => msg }, waitUntil: (p: Promise<unknown>) => (done = p) });
  await done;
  return sw;
}

const msg = (extra = {}) => ({ v: 1, kind: 'end', stepId: 'poolish-rest-open', title: 'Poolish rest', silent: false, ...extra });
const live = [{ stepId: 'poolish-rest-open', endAt: 1 }];

describe('service worker push handler', () => {
  it('shows one "Time is up" notification tagged with the step when no page is visible', async () => {
    const sw = await push({ windows: [{ visibilityState: 'hidden' }], live }, msg());
    expect(sw.shown).toHaveLength(1);
    expect(sw.shown[0]).toMatchObject({ title: 'Time is up', options: { body: 'Poolish rest', tag: 'pdp-poolish-rest-open', silent: false, renotify: false } });
  });

  it('a repeat reuses the tag and asks to alert again, unless the user muted the sound', async () => {
    const loud = await push({ live }, msg({ kind: 'repeat' }));
    expect(loud.shown[0].options).toMatchObject({ tag: 'pdp-poolish-rest-open', renotify: true });
    const quiet = await push({ live }, msg({ kind: 'repeat', silent: true }));
    expect(quiet.shown[0].options).toMatchObject({ silent: true, renotify: false });
  });

  it('tells a visible page and shows no notification', async () => {
    const sw = await push({ windows: [{ visibilityState: 'visible' }], live }, msg());
    expect(sw.shown).toEqual([]);
    expect(sw.posted).toEqual([{ type: 'pdp-timer-ended', stepId: 'poolish-rest-open' }]);
  });

  it('shows nothing for an end the page cancelled (paused or finished early)', async () => {
    expect((await push({ live: [] }, msg())).shown).toEqual([]);
    expect((await push({ live: [{ stepId: 'other', endAt: 1 }] }, msg())).shown).toEqual([]);
  });

  it('shows the notification when the page never wrote a record', async () => {
    expect((await push({ live: null }, msg())).shown).toHaveLength(1);
  });

  it('ignores a message that is not the fixed shape', async () => {
    expect((await push({ live }, { v: 2, stepId: 'poolish-rest-open' })).shown).toEqual([]);
    expect((await push({ live }, { v: 1, stepId: 5 })).shown).toEqual([]);
  });
});
