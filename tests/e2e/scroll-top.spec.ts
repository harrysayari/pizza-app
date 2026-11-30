import { expect, test, type Page } from '@playwright/test';
import { useFakeClock } from './helpers';
import { NOW, TO_FIRST_STEP, answerWizard, backButton, done, goToWhen, nextButton, stubBrowser, tile } from './steps-helpers';

// Moving to a new screen or a new step always starts at the top of the page.
const scrollDown = (page: Page) => page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
const scrollY = (page: Page) => page.evaluate(() => Math.round(window.scrollY));

test.beforeEach(async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 420 });
  await stubBrowser(page);
  await useFakeClock(page, NOW);
  await page.goto('/');
});

test('Make my plan, Start step-by-step, Done and Back each land at the top', async ({ page }) => {
  await goToWhen(page);
  await tile(page, 'Tomorrow').click();
  await tile(page, 'Dinner').click();
  await scrollDown(page);
  expect(await scrollY(page)).toBeGreaterThan(0);
  await page.getByRole('button', { name: 'Make my plan' }).click();
  await expect(page.locator('[data-screen="schedule"]')).toBeVisible();
  expect(await scrollY(page)).toBe(0);

  await page.clock.fastForward(TO_FIRST_STEP);
  await page.getByRole('button', { name: 'Start step-by-step' }).scrollIntoViewIfNeeded();
  expect(await scrollY(page)).toBeGreaterThan(0);
  await page.getByRole('button', { name: 'Start step-by-step' }).click();
  await expect(page.locator('[data-screen="steps"]')).toBeVisible();
  expect(await scrollY(page)).toBe(0);

  await scrollDown(page);
  expect(await scrollY(page)).toBeGreaterThan(0);
  await done(page).click();
  await expect(page.locator('article[data-step="2"]')).toBeVisible();
  expect(await scrollY(page)).toBe(0);

  await scrollDown(page);
  await page.getByRole('button', { name: 'Back', exact: true }).click();
  await expect(page.locator('article[data-step="1"]')).toBeVisible();
  expect(await scrollY(page)).toBe(0);
});

test('New plan lands at the top, but ticking an ingredient does not move the page', async ({ page }) => {
  await answerWizard(page, { day: 'Tomorrow', time: 'Dinner' });
  await expect(page.locator('[data-screen="schedule"]')).toBeVisible();

  await page.locator('label.ing').first().scrollIntoViewIfNeeded();
  const before = await scrollY(page);
  expect(before).toBeGreaterThan(0);
  await page.locator('label.ing').first().click();
  expect(await scrollY(page)).toBe(before); // a redraw on the same screen keeps the place

  const footer = page.locator('[data-slot="footer"]');
  await footer.getByRole('button', { name: 'New plan' }).click();
  await footer.getByRole('button', { name: 'Start a new plan' }).click();
  await expect(page.locator('[data-screen="plan"][data-slide="1"]')).toBeVisible();
  expect(await scrollY(page)).toBe(0);
});

test('Change choices returns to the top of the plan screen', async ({ page }) => {
  await answerWizard(page, { day: 'Tomorrow', time: 'Dinner' });
  await expect(page.locator('[data-screen="schedule"]')).toBeVisible();
  await scrollDown(page);
  await page.getByRole('button', { name: 'Change choices' }).scrollIntoViewIfNeeded();
  await page.getByRole('button', { name: 'Change choices' }).click();
  await expect(page.locator('[data-screen="plan"]')).toBeVisible();
  expect(await scrollY(page)).toBe(0);
});

test('Done on the last step lands at the top of "Your dough is ready"', async ({ page }) => {
  await answerWizard(page, { day: 'Tomorrow', time: 'Dinner' });
  await page.clock.fastForward(TO_FIRST_STEP);
  await page.getByRole('button', { name: 'Start step-by-step' }).click();
  for (let n = 1; n < 14; n++) {
    await done(page).click();
    await expect(page.locator(`article[data-step="${n + 1}"]`)).toBeVisible();
  }
  await scrollDown(page);
  expect(await scrollY(page)).toBeGreaterThan(0);
  await done(page).click();
  await expect(page.getByRole('heading', { name: 'Your dough is ready' })).toBeVisible();
  expect(await scrollY(page)).toBe(0);
});
