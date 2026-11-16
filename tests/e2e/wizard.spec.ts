import { expect, test, type Page } from '@playwright/test';
import { useFakeClock } from './helpers';
import { NOW, answerWizard, backButton, goToWhen, nextButton, tile } from './steps-helpers';

// Feature 003, quickstart scenarios 1 to 5 (US1). Sunday 15 Nov 2026, 10:00 local.
const slide = (page: Page, n: number) => page.locator(`[data-screen="plan"][data-slide="${n}"]`);
const makePlan = (page: Page) => page.getByRole('button', { name: 'Make my plan' });

async function open(page: Page, now = NOW): Promise<void> {
  await useFakeClock(page, now);
  await page.goto('/');
}

test('scenario 1: a first visit shows only the size question, 14" chosen, question 1 of 3, no Back', async ({ page }) => {
  await open(page);
  await expect(slide(page, 1)).toBeVisible();
  await expect(page.getByRole('heading', { level: 2 })).toHaveText(/What size are you making\?/);
  await expect(tile(page, '14"').locator('input')).toBeChecked();
  await expect(page.getByRole('group', { name: 'Question 1 of 3' })).toBeVisible();
  await expect(backButton(page)).toHaveCount(0);
  await expect(page.locator('input[name="day"], input[name="time"], input[name="pizzas"]')).toHaveCount(0);
  await expect(page.locator('.stepper, .stepper-btn')).toHaveCount(0);
});

test('scenario 2: Next, Next, a day, a time and Make my plan (5 taps) shows the schedule', async ({ page }) => {
  await open(page);
  let taps = 0;
  const tap = async (l: ReturnType<Page['locator']>) => {
    await l.click();
    taps++;
  };
  await tap(nextButton(page));
  await expect(slide(page, 2)).toBeVisible();
  await expect(tile(page, '4').locator('input')).toBeChecked();
  await tap(nextButton(page));
  await expect(slide(page, 3)).toBeVisible();
  await tap(tile(page, 'Tomorrow'));
  await tap(tile(page, 'Dinner'));
  await tap(makePlan(page));
  await expect(page.locator('[data-screen="schedule"]')).toBeVisible();
  expect(taps).toBe(5);
});

test('scenario 3: Make my plan waits for a day and a time and says what is missing', async ({ page }) => {
  await open(page);
  await goToWhen(page);
  await expect(makePlan(page)).toBeDisabled();
  await expect(page.getByText('Choose a day and a time')).toBeVisible();
  await tile(page, 'Sat').click();
  await expect(page.getByText('Choose a time')).toBeVisible();
  await expect(makePlan(page)).toBeDisabled();
  await tile(page, 'Lunch').click();
  await expect(makePlan(page)).toBeEnabled();
});

test('scenario 4: the wizard makes the same plan as the answers give (Sat dinner, 16", 9 pizzas)', async ({ page }) => {
  await open(page);
  await answerWizard(page, { size: '16"', pizzas: 9, day: 'Sat', time: 'Dinner' });
  // 9 x 350 g = 3,150 g of dough; bake Saturday 7:30 pm.
  await expect(page.locator('[data-screen="schedule"]')).toContainText('3,150 g');
  await expect(page.locator('[data-screen="schedule"]')).toContainText('Sat');
  await expect(page.locator('[data-screen="schedule"]')).toContainText('7:30 pm');
});

test('scenario 5: too soon shows the banner, keeps Make my plan disabled, and one tap uses the earliest time', async ({ page }) => {
  await open(page, '2026-11-20T18:00:00'); // Friday 6:00 pm
  await goToWhen(page);
  await tile(page, 'Tomorrow').click();
  await tile(page, 'Lunch').click();
  await expect(page.locator('.banner .banner-title')).toHaveText('Not enough time for Saturday 12:30 pm');
  await expect(makePlan(page)).toBeDisabled();
  await page.getByRole('button', { name: 'Use Saturday 6:00 pm' }).click();
  await expect(page.locator('[data-screen="schedule"]')).toBeVisible();
});
