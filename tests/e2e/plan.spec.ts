import { expect, test, type Page } from '@playwright/test';
import { expectNoAxeViolations, expectTapTargets, expectTextSizes, useFakeClock } from './helpers';
import { answerWizard, backButton, goToWhen, nextButton, tile } from './steps-helpers';

// Sunday 15 Nov 2026, 10:00 local. Saturday is the sixth day after tomorrow's tile.
const NOW = '2026-11-15T10:00:00';

async function start(page: Page): Promise<void> {
  await useFakeClock(page, NOW);
  await page.goto('/');
  await expect(page.locator('[data-screen="plan"]')).toBeVisible();
}

const makePlan = (page: Page) => page.getByRole('button', { name: 'Make my plan' });

/** The chosen number of pizzas, read from the number tiles on question 2. */
const chosenCount = (page: Page) => page.locator('input[name="pizzas"]:checked');

async function planSaturdayDinner(page: Page): Promise<void> {
  await start(page);
  await answerWizard(page, { day: 'Sat', time: 'Dinner' });
}

test('Make my plan stays disabled until a day and time are chosen, with defaults 14" and 4', async ({ page }) => {
  await start(page);
  await expect(tile(page, '14"').locator('input')).toBeChecked();
  await nextButton(page).click();
  await expect(chosenCount(page)).toHaveValue('4');
  await nextButton(page).click();
  await expect(makePlan(page)).toBeDisabled();
  await expect(page.getByText('Choose a day and a time')).toBeVisible();
  await tile(page, 'Sat').click();
  await expect(makePlan(page)).toBeDisabled();
  await tile(page, 'Dinner').click();
  await expect(makePlan(page)).toBeEnabled();
});

test('offers Tomorrow plus six weekday names, never dates', async ({ page }) => {
  await start(page);
  await goToWhen(page);
  const labels = await page.locator('input[name="day"]').evaluateAll((els) =>
    els.map((e) => e.closest('label')!.querySelector('.tile-main')!.textContent!.trim()),
  );
  expect(labels).toEqual(['Tomorrow', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']);
  await expect(page.locator('input[type=date]')).toHaveCount(0);
});

test('scenario 1: 14", 4 pizzas, Saturday dinner', async ({ page }) => {
  await planSaturdayDinner(page);
  const summary = page.getByRole('group', { name: 'Plan summary' });
  await expect(summary).toContainText('4 × 14"');
  await expect(summary).toContainText('310 g');
  await expect(summary).toContainText('1,240 g');
  await expect(page.getByRole('heading', { name: 'Poolish', exact: true })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Final dough', exact: true })).toBeVisible();
  await expect(page.locator('.ing-list')).toHaveCount(2);
  await expect(page.locator('.ing-list').nth(0).locator('label.ing', { hasText: 'Water' })).toContainText('202 g');
  await expect(page.getByText('Ready to bake Sat 7:30 pm')).toBeVisible();

  const items = page.locator('li.tl-item');
  await expect(items).toHaveCount(14);
  await expect(items.first().locator('.clock')).toHaveText('1:37 pm');
  await expect(items.first().locator('.tl-day')).toHaveText('Fri');
  await expect(items.first().locator('.tl-title')).toHaveText('Mix the poolish');
  await expect(items.last().locator('.clock')).toHaveText('6:00 pm');
  await expect(items.last().locator('.tl-day')).toHaveText('Sat');
});

test('scenario 2 and US1.2: changing size and count updates amounts without restarting', async ({ page }) => {
  await planSaturdayDinner(page);
  await page.getByRole('button', { name: 'Change choices' }).click();
  await expect(page.locator('[data-screen="plan"][data-slide="1"]')).toBeVisible();
  // Choices are kept.
  await expect(tile(page, '14"').locator('input')).toBeChecked();
  await tile(page, '16"').click();
  await nextButton(page).click();
  await expect(chosenCount(page)).toHaveValue('4');
  await tile(page, '6').click();
  await nextButton(page).click();
  await expect(tile(page, 'Sat').locator('input')).toBeChecked();
  await expect(tile(page, 'Dinner').locator('input')).toBeChecked();
  await expect(makePlan(page)).toBeEnabled();
  await makePlan(page).click();
  const summary = page.getByRole('group', { name: 'Plan summary' });
  await expect(summary).toContainText('6 × 16"');
  await expect(summary).toContainText('350 g');
  await expect(summary).toContainText('2,100 g');
});

test('US1.3: a different time tile shifts every step and the last still ends at the bake time', async ({ page }) => {
  await planSaturdayDinner(page);
  await page.getByRole('button', { name: 'Change choices' }).click();
  await goToWhen(page);
  await tile(page, 'Lunch').click();
  await makePlan(page).click();
  await expect(page.getByText('Ready to bake Sat 12:30 pm')).toBeVisible();
  const items = page.locator('li.tl-item');
  await expect(items.first().locator('.clock')).toHaveText('6:37 am'); // spec 009: 24-hour fridge (was 12:37 pm)
  await expect(items.first().locator('.tl-day')).toHaveText('Fri');
  await expect(items.last().locator('.clock')).toHaveText('11:00 am');
  await expect(items.last().locator('.tl-day')).toHaveText('Sat');
});

test('US1.4: a ticked ingredient stays ticked while the time changes', async ({ page }) => {
  await planSaturdayDinner(page);
  const water = () => page.locator('.ing-list').nth(0).locator('label.ing', { hasText: 'Water' }).locator('input');
  await water().check();
  await expect(water()).toBeChecked();
  await page.getByRole('button', { name: 'Change choices' }).click();
  await goToWhen(page);
  await tile(page, 'Early dinner').click();
  await makePlan(page).click();
  await expect(water()).toBeChecked();
  await water().uncheck();
  await expect(water()).not.toBeChecked();
});

test('spec 003: choices on the plan screen change nothing until Make my plan', async ({ page }) => {
  await planSaturdayDinner(page);
  await page.getByRole('button', { name: 'Change choices' }).click();
  await tile(page, '16"').click();
  await page.waitForTimeout(500); // the save is debounced
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('pdp:v1') ?? '{}'));
  expect(saved.request.size).toBe(14);
  expect(saved.wizard.size).toBe(16);
});

test('scenario 2: 12" and 1 pizza show one decimal for yeast and honey, whole grams for flour', async ({ page }) => {
  await start(page);
  await answerWizard(page, { size: '12"', pizzas: 1, day: 'Sat', time: 'Dinner' });
  const poolish = page.locator('.ing-list').nth(0);
  await expect(poolish.locator('label.ing', { hasText: 'Yeast' })).toContainText('1.1 g');
  await expect(poolish.locator('label.ing', { hasText: 'Honey' })).toContainText('1.1 g');
  await expect(poolish.locator('label.ing', { hasText: '00 flour' })).toContainText('46 g');
  await expect(page.getByRole('group', { name: 'Plan summary' })).toContainText('280 g');
});

// Added by lane J (T071): FR-001 and FR-002 had no direct test of the bounds.
test('FR-001: exactly three sizes are offered, one tap each, and each sets the ball weight', async ({ page }) => {
  await start(page);
  const sizes = page.locator('input[name="size"]');
  await expect(sizes).toHaveCount(3);
  for (const [label, grams] of [['12"', '280 g'], ['16"', '350 g'], ['14"', '310 g']] as const) {
    await tile(page, label).click();
    await expect(tile(page, label).locator('input')).toBeChecked();
    await expect(tile(page, label)).toContainText(grams);
  }
});

// FR-002 (amended by feature 004): number tiles, 1 to 12 by taps, no plus or minus, no typing.
test('FR-002: the number tiles offer 1 to 6 and More for 7 to 12, by taps, with no typing', async ({ page }) => {
  await start(page);
  await nextButton(page).click();
  const values = () => page.locator('input[name="pizzas"]').evaluateAll((els) => els.map((e) => (e as HTMLInputElement).value));
  expect(await values()).toEqual(['1', '2', '3', '4', '5', '6']);
  await expect(page.getByRole('button', { name: /one more|one fewer/i })).toHaveCount(0);
  await expect(page.locator('input[type=text], input[type=number]').filter({ hasNot: page.locator('#type-it') })).toHaveCount(0);
  await tile(page, '1').click();
  await expect(chosenCount(page)).toHaveValue('1');
  const more = page.getByRole('button', { name: 'More' });
  await expect(more).toHaveAttribute('aria-expanded', 'false');
  await more.click();
  await expect(more).toHaveAttribute('aria-expanded', 'true');
  expect(await values()).toEqual(['1', '2', '3', '4', '5', '6', '7', '8', '9', '10', '11', '12']);
  await tile(page, '12').click();
  await expect(chosenCount(page)).toHaveValue('12');
});

test('a number above 6 stays visible and chosen after a reload', async ({ page }) => {
  await start(page);
  await nextButton(page).click();
  await page.getByRole('button', { name: 'More' }).click();
  await tile(page, '9').click();
  await page.waitForTimeout(500); // the save is debounced
  await page.reload();
  await expect(page.locator('[data-screen="plan"][data-slide="2"]')).toBeVisible();
  await expect(page.getByRole('button', { name: 'More' })).toHaveAttribute('aria-expanded', 'true');
  await expect(chosenCount(page)).toHaveValue('9');
});

// FR-041: the steps are grouped in four collapsible parts with their hours.
test('FR-041: the steps come in four parts, each with its hours', async ({ page }) => {
  await planSaturdayDinner(page);
  const parts = page.locator('details.tl-group');
  await expect(parts).toHaveCount(4);
  const expected = [
    ['Part 1: Poolish', '3 min', 1],
    ['Part 2: Rest', '26 hr 15 min', 4], // spec 009: 24-hour fridge (was 20 hr 15 min)
    ['Part 3: Make the final dough', '35 min', 4],
    ['Part 4: Rest', '3 hr', 5],
  ] as const;
  for (const [i, [title, hours, count]] of expected.entries()) {
    await expect(parts.nth(i).locator('summary')).toContainText(title);
    await expect(parts.nth(i).locator('.tl-group-hours')).toHaveText(hours);
    await expect(parts.nth(i).locator('li.tl-item')).toHaveCount(count);
  }
  await expect(parts.nth(1).locator('summary')).toContainText('On the counter, in the fridge, then out for 1 hr');
  await expect(parts.nth(1).locator('li.tl-item').nth(2).locator('.tl-title')).toHaveText('Into the fridge');
  await expect(page.locator('li.tl-item')).toHaveCount(14);
  await expect(page.getByText('Total 29 hr 53 min')).toBeVisible(); // spec 009 (was 23 hr 53 min)
});

test('FR-041: each part opens and closes with a tap or the keyboard, and stays that way when the screen redraws', async ({ page }) => {
  await planSaturdayDinner(page);
  const parts = page.locator('details.tl-group');
  const first = parts.nth(0);
  await expect(first).not.toHaveAttribute('open', ''); // every part starts closed
  await expect(first.locator('li.tl-item').first()).toBeHidden();
  await first.locator('summary').click();
  await expect(first).toHaveAttribute('open', '');
  await first.locator('summary').click();
  await expect(first).not.toHaveAttribute('open', '');
  // Ticking an ingredient redraws the whole screen; the closed part must stay closed.
  await page.locator('label.ing').first().click();
  await expect(page.locator('details.tl-group').nth(0)).not.toHaveAttribute('open', '');
  // Keyboard: focus the summary and press Enter.
  await page.locator('details.tl-group').nth(0).locator('summary').focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('details.tl-group').nth(0)).toHaveAttribute('open', '');
});

test('the Start step-by-step button sits at the top of the steps, above the first part', async ({ page }) => {
  await planSaturdayDinner(page);
  const start = page.getByRole('button', { name: 'Start step-by-step' });
  const firstPart = page.locator('details.tl-group').first();
  const a = (await start.boundingBox())!;
  const b = (await firstPart.boundingBox())!;
  expect(a.y).toBeLessThan(b.y);
  const heading = (await page.getByRole('heading', { name: 'Your steps' }).boundingBox())!;
  expect(a.y).toBeGreaterThan(heading.y);
});

test('FR-041: part headers are at least 48px tall, text is 16px or more, and axe is clean in both themes', async ({ page }) => {
  await planSaturdayDinner(page);
  const heads = page.locator('details.tl-group > summary');
  for (let i = 0; i < 4; i++) {
    const box = (await heads.nth(i).boundingBox())!;
    expect(box.height).toBeGreaterThanOrEqual(48);
  }
  const sizes = await page.locator('.tl-group-title, .tl-group-hours, .tl-group-window').evaluateAll(
    (els) => els.map((e) => parseFloat(getComputedStyle(e).fontSize)),
  );
  expect(sizes.length).toBeGreaterThan(0);
  for (const px of sizes) expect(px).toBeGreaterThanOrEqual(16);
  await expectNoAxeViolations(page);
});

// Added for the analysis findings C1 and C2.
test('C1: a batch over 3,000 g shows a plain note, a normal batch does not', async ({ page }) => {
  await start(page);
  await answerWizard(page, { size: '16"', pizzas: 12, day: 'Sat', time: 'Dinner' });
  const note = page.locator('[data-slot="large-batch"]');
  await expect(note).toBeVisible();
  await expect(note).toContainText('home mixer or bowl may not hold it');
  await expectNoAxeViolations(page);
});

test('C1: no large-batch note for 4 pizzas at 14"', async ({ page }) => {
  await planSaturdayDinner(page);
  await expect(page.locator('[data-slot="large-batch"]')).toHaveCount(0);
});

test('C2: size tile captions that carry ball weights are at least 16px', async ({ page }) => {
  await start(page);
  const sizes = await page.locator('fieldset', { hasText: 'Pizza size' }).locator('.tile-sub').evaluateAll(
    (els) => els.map((e) => parseFloat(getComputedStyle(e).fontSize)),
  );
  expect(sizes).toHaveLength(3);
  for (const px of sizes) expect(px).toBeGreaterThanOrEqual(16);
});

for (const width of [360, 430]) {
  test(`tap targets, text sizes and no overflow at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await start(page);
    const overflows = () => page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
    expect(await overflows()).toBe(false);
    await expectTapTargets(page);
    await expectTextSizes(page);
    await goToWhen(page);
    await tile(page, 'Sat').click();
    await tile(page, 'Dinner').click();
    expect(await overflows()).toBe(false);
    await expectTapTargets(page);
    await expectTextSizes(page);
    // Tiles fade their background; axe must not sample a theme switch mid-transition.
    await page.addStyleTag({ content: '*, *::before, *::after { transition: none !important; }' });
    await expectNoAxeViolations(page);
    await makePlan(page).click();
    await expect(page.locator('[data-screen="schedule"]')).toBeVisible();
    expect(await overflows()).toBe(false);
    await expectTapTargets(page);
    await expectTextSizes(page);
    await expectNoAxeViolations(page);
  });
}
