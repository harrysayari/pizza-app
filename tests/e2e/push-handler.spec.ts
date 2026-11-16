import { expect, test, type BrowserContext, type Page } from '@playwright/test';

// Spec 002 T046/T047 (visible-window case): the service worker's push handler, driven by a fake push through the debugging
// protocol (headless Chromium has no push service). The fixed message is { v, kind, stepId, title, silent }.

test.skip(({ browserName }) => browserName !== 'chromium', 'fake push uses the Chromium debugging protocol');

const STEP = 'poolish-rest-open';

async function ready(context: BrowserContext, baseURL: string): Promise<{ page: Page; push: (msg: object) => Promise<void> }> {
  await context.grantPermissions(['notifications'], { origin: new URL(baseURL).origin });
  const page = await context.newPage();
  await page.goto('/');
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => undefined));
  const holder = await context.newPage(); // a blank page that owns the debugging session, so the app page can close
  const cdp = await context.newCDPSession(holder);
  const ids: string[] = [];
  cdp.on('ServiceWorker.workerRegistrationUpdated', (e: { registrations: { registrationId: string; scopeURL: string }[] }) => {
    for (const r of e.registrations) if (!ids.includes(r.registrationId)) ids.push(r.registrationId);
  });
  await cdp.send('ServiceWorker.enable');
  await expect.poll(() => ids.length).toBeGreaterThan(0);
  const origin = new URL(page.url()).origin;
  const push = async (msg: object): Promise<void> => {
    await cdp.send('ServiceWorker.deliverPushMessage', { origin, registrationId: ids[0]!, data: JSON.stringify(msg) });
  };
  return { page, push };
}

const shown = (page: Page) =>
  page.evaluate(() =>
    navigator.serviceWorker.ready.then((r) => r.getNotifications().then((list) => list.map((n) => ({ tag: n.tag, body: n.body, silent: n.silent })))),
  );

const message = (extra: object = {}) => ({ v: 1, kind: 'end', stepId: STEP, title: 'Poolish rest', silent: false, ...extra });

test('a visible page gets a message and no notification', async ({ context, baseURL }) => {
  const { page, push } = await ready(context, baseURL!);
  await page.evaluate(() => {
    (window as unknown as { got: unknown[] }).got = [];
    navigator.serviceWorker.addEventListener('message', (e) => (window as unknown as { got: unknown[] }).got.push(e.data));
  });
  await push(message());
  await expect.poll(() => page.evaluate(() => (window as unknown as { got: unknown[] }).got)).toEqual([{ type: 'pdp-timer-ended', stepId: STEP }]);
  expect(await shown(page)).toEqual([]);
});

// The cases that need a displayed notification (no page open, a repeat, a cancelled end, silent) live in
// tests/unit/push-handler.test.ts: headless Chromium reports notification permission as denied.
