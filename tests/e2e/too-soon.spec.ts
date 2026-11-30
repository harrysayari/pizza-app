import { expect, test, type Page } from '@playwright/test';
import { expectNoAxeViolations, expectTapTargets, useFakeClock } from './helpers';
import { answerWizard, backButton, goToWhen, nextButton, tile } from './steps-helpers';

// Friday 20 Nov 2026, 18:00 local (quickstart scenario 3).
const NOW = '2026-11-20T18:00:00';

const makePlan = (page: Page) => page.getByRole('button', { name: 'Make my plan' });

async function start(page: Page, now = NOW): Promise<void> {
  await useFakeClock(page, now);
  await page.goto('/');
  await expect(page.locator('[data-screen="plan"]')).toBeVisible();
}

test('scenario 3: Saturday lunch shows the earliest time and a button, never an error', async ({ page }) => {
  await start(page);
  await goToWhen(page);
  await tile(page, 'Tomorrow').click();
  await tile(page, 'Lunch').click();
  // Spec 003 FR-008: a too-soon plan is not made; the banner on the question offers the earliest time.
  await expect(makePlan(page)).toBeDisabled();

  const banner = page.locator('.banner[role=status]');
  await expect(banner).toHaveCount(1);
  await expect(banner.locator('.banner-title')).toHaveText('Not enough time for Saturday 12:30 pm');
  await expect(banner).toContainText('This dough needs about 22 hours. The earliest it can be ready is Saturday 6:00 pm.');
  await expect(page.getByText(/error/i)).toHaveCount(0);
  await expectTapTargets(page);
  await expectNoAxeViolations(page);

  await page.getByRole('button', { name: 'Use Saturday 6:00 pm' }).click();
  await expect(page.locator('[data-screen="schedule"]')).toBeVisible();
  await expect(page.locator('.banner')).toHaveCount(0);
  await expect(page.getByText('Ready to bake Sat 6:00 pm')).toBeVisible();
  // Spec 009: about 24 hours to the bake fits a 1086 or 1087-minute fridge, so the first step starts within the
  // minute (FR-002): 6:00 pm, or 6:01 pm once the running fake clock is past 18:00:00 (was 6:07 pm).
  await expect(page.locator('li.tl-item').first().locator('.clock')).toHaveText(/^6:0[01] pm$/);
});

test('the plan screen warns before making the plan, and labels the unworkable time tile', async ({ page }) => {
  await start(page);
  await goToWhen(page);
  await tile(page, 'Tomorrow').click();
  await tile(page, 'Lunch').click();
  await expect(page.locator('.banner .banner-title')).toHaveText('Not enough time for Saturday 12:30 pm');
  await expect(tile(page, 'Lunch').locator('.tile-sub')).toContainText('Too soon');
  await expect(tile(page, 'Early dinner').locator('.tile-sub')).not.toContainText('Too soon');
  await page.getByRole('button', { name: 'Use Saturday 6:00 pm' }).click();
  await expect(page.locator('[data-screen="schedule"]')).toBeVisible();
  await expect(page.locator('.banner')).toHaveCount(0);
});

test('a day with no workable time is labelled on its tile', async ({ page }) => {
  await start(page, '2026-11-20T23:30:00');
  await goToWhen(page);
  await expect(tile(page, 'Tomorrow').locator('.tile-sub')).toContainText('Too soon');
  await expect(tile(page, 'Mon').locator('.tile-sub')).toHaveCount(0);
});
