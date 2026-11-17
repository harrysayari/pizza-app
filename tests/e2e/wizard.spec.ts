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

// ---------- US2: returning visit (scenarios 9 to 11) ----------

test('scenario 9: a saved plan on a step reloads onto that step, with no wizard', async ({ page }) => {
  await open(page);
  await answerWizard(page);
  await page.clock.fastForward((9 * 60 + 37) * 60_000);
  await page.getByRole('button', { name: 'Start step-by-step' }).click();
  await page.getByRole('article').getByRole('button', { name: 'Done, next step' }).click();
  await expect(page.getByText('Step 2 of 14')).toBeVisible();
  await page.waitForTimeout(500);
  await page.reload();
  await expect(page.getByText('Step 2 of 14')).toBeVisible();
  await expect(page.locator('[data-screen="plan"]')).toHaveCount(0);
});

test('scenario 10: a half-answered wizard comes back on its question with its answers', async ({ page }) => {
  await open(page);
  await nextButton(page).click();
  await tile(page, '6').click();
  await page.waitForTimeout(500); // the save is debounced
  await page.reload();
  await expect(slide(page, 2)).toBeVisible();
  await expect(tile(page, '6').locator('input')).toBeChecked();
});

test('scenario 11: a saved day that has passed is cleared and asked again; size and count are kept', async ({ page }) => {
  await open(page);
  await tile(page, '16"').click();
  await nextButton(page).click();
  await tile(page, '5').click();
  await nextButton(page).click();
  await tile(page, 'Tomorrow').click();
  await page.waitForTimeout(500);
  await page.clock.fastForward(2 * 24 * 60 * 60_000);
  await page.reload();
  await expect(slide(page, 3)).toBeVisible();
  await expect(page.locator('input[name="day"]:checked')).toHaveCount(0);
  await backButton(page).click();
  await expect(tile(page, '5').locator('input')).toBeChecked();
  await backButton(page).click();
  await expect(tile(page, '16"').locator('input')).toBeChecked();
});

// ---------- US3: moving back and forth (scenarios 6 to 8 and 17) ----------

test('scenario 6: Back keeps the answers, and changing the size does not reset the count', async ({ page }) => {
  await open(page);
  await nextButton(page).click();
  await tile(page, '3').click();
  await nextButton(page).click();
  await tile(page, 'Sat').click();
  await backButton(page).click();
  await expect(tile(page, '3').locator('input')).toBeChecked();
  await backButton(page).click();
  await expect(backButton(page)).toHaveCount(0);
  await tile(page, '12"').click();
  await nextButton(page).click();
  await expect(tile(page, '3').locator('input')).toBeChecked();
  await nextButton(page).click();
  await expect(tile(page, 'Sat').locator('input')).toBeChecked();
});

test('scenario 7: the browser back action moves one question back and stays on the page', async ({ page }) => {
  await open(page);
  await nextButton(page).click();
  await nextButton(page).click();
  await expect(slide(page, 3)).toBeVisible();
  await page.goBack();
  await expect(slide(page, 2)).toBeVisible();
  await page.goBack();
  await expect(slide(page, 1)).toBeVisible();
  await page.goForward();
  await expect(slide(page, 2)).toBeVisible();
});

test('scenario 8: moving to a new question puts focus on its heading', async ({ page }) => {
  await open(page);
  await nextButton(page).focus();
  await page.keyboard.press('Enter');
  await expect(slide(page, 2)).toBeVisible();
  await expect(page.locator('h2.question')).toBeFocused();
  await expect(page.locator('h2.question')).toHaveText('How many pizzas?');
});

test('scenario 17: each new question starts at the top of the page', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 420 });
  await open(page);
  await nextButton(page).click();
  await nextButton(page).click();
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  expect(await page.evaluate(() => window.scrollY)).toBeGreaterThan(0);
  await backButton(page).click();
  await expect(slide(page, 2)).toBeVisible();
  expect(await page.evaluate(() => window.scrollY)).toBe(0);
});

// ---------- US5: changing later (scenarios 14 to 16) ----------

test('scenario 14: Change choices keeps done steps and the running timer, and only later times move', async ({ page }) => {
  await open(page);
  await answerWizard(page);
  await page.clock.fastForward((9 * 60 + 37) * 60_000);
  await page.getByRole('button', { name: 'Start step-by-step' }).click();
  await page.getByRole('article').getByRole('button', { name: 'Done, next step' }).click();
  await page.getByRole('button', { name: 'Start 15 min' }).click();
  await page.getByRole('button', { name: 'Back to schedule' }).click();
  await page.getByRole('button', { name: 'Change choices' }).click();
  await expect(slide(page, 1)).toBeVisible();
  await expect(tile(page, '14"').locator('input')).toBeChecked();
  await goToWhen(page);
  await tile(page, 'Tue').click(); // a later bake day: every step not done moves later
  await makePlan(page).click();
  await expect(page.locator('[data-screen="schedule"]')).toBeVisible();
  await expect(page.locator('li.tl-item.is-done')).toHaveCount(1);
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('pdp:v1') ?? '{}'));
  expect(saved.timer?.state).toBe('running');
  expect(Object.keys(saved.doneAt)).toEqual(['poolish-mix']);
});

test('scenario 15: Start a new plan goes back to the first question with the defaults', async ({ page }) => {
  await open(page);
  await answerWizard(page, { size: '16"', pizzas: 9 });
  await page.getByRole('button', { name: 'Settings' }).click();
  await page.getByRole('button', { name: 'Start a new plan' }).click();
  await page.getByRole('button', { name: 'Yes, start a new plan' }).click();
  await expect(slide(page, 1)).toBeVisible();
  await expect(tile(page, '14"').locator('input')).toBeChecked();
  await nextButton(page).click();
  await expect(tile(page, '4').locator('input')).toBeChecked();
  await expect(page.getByRole('button', { name: 'More' })).toHaveAttribute('aria-expanded', 'false');
});

test('scenario 16: a shared link with all four answers opens the last question, ready to plan', async ({ page }) => {
  await useFakeClock(page, NOW);
  await page.goto('/?s=12&n=3&d=2026-11-21&t=lunch');
  await expect(slide(page, 3)).toBeVisible();
  await expect(tile(page, 'Sat').locator('input')).toBeChecked();
  await expect(tile(page, 'Lunch').locator('input')).toBeChecked();
  await expect(makePlan(page)).toBeEnabled();
  await makePlan(page).click();
  await expect(page.getByRole('group', { name: 'Plan summary' })).toContainText('3 × 12"');
});

test('Back to my plan leaves Change choices without changing the plan, and is absent before a plan exists', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await open(page);
  await expect(page.getByRole('button', { name: 'Back to my plan' })).toHaveCount(0);
  await answerWizard(page, { day: 'Tomorrow', time: 'Dinner' });
  const before = await page.locator('[data-screen="schedule"]').innerText();
  await page.getByRole('button', { name: 'Change choices' }).click();
  await tile(page, '16"').click();
  await page.getByRole('button', { name: 'Back to my plan' }).click();
  await expect(page.locator('[data-screen="schedule"]')).toBeVisible();
  expect(await page.locator('[data-screen="schedule"]').innerText()).toBe(before);
});
