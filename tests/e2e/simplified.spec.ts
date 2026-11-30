import { expect, test, type Page } from '@playwright/test';
import { expectNoAxeViolations, expectTapTargets, useFakeClock } from './helpers';
import { answerWizard, nextButton, tile } from './steps-helpers';

// Spec 006 US1: fewer controls. Sunday 15 Nov 2026, 10:00. Tomorrow lunch (26 hr 30 min away) is within reach,
// so Start step-by-step does not ask "Start anyway?" (spec 005).
const SUNDAY = '2026-11-15T10:00:00';

const REMOVED = ['Or type it', 'Settings', 'Share this plan', 'Mute sound', 'Unmute sound', 'Keep screen on', 'Sound and look'];

async function expectNothingRemoved(page: Page): Promise<void> {
  for (const text of REMOVED) await expect(page.getByText(text, { exact: true }), text).toHaveCount(0);
  await expect(page.getByRole('textbox')).toHaveCount(0);
  await expect(page.getByRole('radiogroup', { name: /theme/i })).toHaveCount(0);
}

const footer = (page: Page) => page.locator('[data-slot="footer"]');
const newPlan = (page: Page) => footer(page).getByRole('button', { name: 'New plan' });
const clearData = (page: Page) => footer(page).getByRole('button', { name: 'Clear saved data' });

/** The footer is the last block on the screen, New plan before Clear saved data. */
async function expectFooterLast(page: Page): Promise<void> {
  await expect(footer(page)).toHaveCount(1);
  await expect(page.locator('main > [data-slot="footer"]:last-child')).toHaveCount(1);
  const labels = await footer(page).getByRole('button').allTextContents();
  expect(labels).toEqual(['New plan', 'Clear saved data']);
}

test('no typed entry, Settings, Share, Mute, Keep screen on or theme on any screen', async ({ page }) => {
  await useFakeClock(page, SUNDAY);
  await page.goto('/');
  await expectNothingRemoved(page);
  await nextButton(page).click();
  await expectNothingRemoved(page);
  await nextButton(page).click();
  await expectNothingRemoved(page);
  await tile(page, 'Tomorrow').click();
  await tile(page, 'Lunch').click();
  await page.getByRole('button', { name: 'Make my plan' }).click();
  await expect(page.locator('[data-screen="schedule"]')).toBeVisible();
  await expectNothingRemoved(page);
  await page.getByRole('button', { name: 'Start step-by-step' }).click();
  await expect(page.locator('[data-screen="steps"]')).toBeVisible();
  await expectNothingRemoved(page);
});

test('the footer: New plan disabled with no plan, then New plan and Clear saved data with their confirmations', async ({ page }) => {
  await useFakeClock(page, SUNDAY);
  await page.goto('/');
  await expectFooterLast(page);
  await expect(newPlan(page)).toBeDisabled();
  await expect(newPlan(page)).toHaveAccessibleDescription('No saved plan yet');

  await answerWizard(page, { day: 'Tomorrow', time: 'Dinner' });
  await expectFooterLast(page);
  await expect(newPlan(page)).toBeEnabled();
  await expectTapTargets(page);
  await expectNoAxeViolations(page);

  // Not now keeps the plan.
  await newPlan(page).click();
  await expect(footer(page)).toContainText('Start a new plan?');
  await footer(page).getByRole('button', { name: 'Not now' }).click();
  await expect(page.locator('[data-screen="schedule"]')).toBeVisible();

  // Start a new plan clears it.
  await newPlan(page).click();
  await footer(page).getByRole('button', { name: 'Start a new plan' }).click();
  await expect(page.locator('[data-screen="plan"][data-slide="1"]')).toBeVisible();
  await expect(newPlan(page)).toBeDisabled();

  // Clear saved data, with its confirmation.
  await answerWizard(page, { day: 'Tomorrow', time: 'Dinner' });
  await clearData(page).click();
  await expect(footer(page)).toContainText('Clear saved data?');
  await expect(footer(page)).toContainText('Everything this page remembers on this device is removed.');
  await footer(page).getByRole('button', { name: 'Clear saved data' }).last().click();
  await expect(page.locator('[data-screen="plan"][data-slide="1"]')).toBeVisible();
  await expect(newPlan(page)).toBeDisabled();
  expect(await page.evaluate(() => localStorage.getItem('pdp:v1'))).toBeNull();
});

test('the footer is on the steps screen too', async ({ page }) => {
  await useFakeClock(page, SUNDAY);
  await page.goto('/');
  await answerWizard(page, { day: 'Tomorrow', time: 'Lunch' });
  await page.getByRole('button', { name: 'Start step-by-step' }).click();
  await expect(page.locator('[data-screen="steps"]')).toBeVisible();
  await expectFooterLast(page);
});

test('light theme only, even with the phone in dark mode', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'dark' });
  await useFakeClock(page, SUNDAY);
  await page.goto('/');
  await expect(page.locator('meta[name="color-scheme"]')).toHaveAttribute('content', 'light');
  const ground = await page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--surface-ground').trim());
  expect(ground.toUpperCase()).toBe('#FAF7F1');
  const body = () => page.evaluate(() => getComputedStyle(document.body).backgroundColor);
  expect(await body()).toBe('rgb(250, 247, 241)');
  await answerWizard(page, { day: 'Tomorrow', time: 'Dinner' });
  expect(await body()).toBe('rgb(250, 247, 241)');
});
