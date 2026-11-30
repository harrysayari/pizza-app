import { expect, test, type Page } from '@playwright/test';
import { expectNoAxeViolations, expectTapTargets, useFakeClock } from './helpers';
import { answerWizard, goToWhen, tile } from './steps-helpers';

// Spec 005. Sunday 15 Nov 2026, 10:00 local. Saturday dinner (19:30) is 6 days away; its plan starts Fri 1:37 pm (spec 009: 24-hour fridge; was 7:37 pm).
const SUNDAY = '2026-11-15T10:00:00';

const startButton = (page: Page) => page.getByRole('button', { name: 'Start step-by-step' });
const note = (page: Page) => page.locator('[data-slot="too-early"]');
const line = (page: Page) => page.locator('[data-slot="too-early-line"]');

async function planSaturdayDinner(page: Page, now = SUNDAY): Promise<void> {
  await useFakeClock(page, now);
  await page.goto('/');
  // On a Friday, Saturday's tile reads "Tomorrow".
  await answerWizard(page, { day: new Date(now).getDay() === 5 ? 'Tomorrow' : 'Sat', time: 'Dinner' });
}

// ---- US1: told it is too early, and when to come back ----

test('US1: the "when" question says when to come back, and never blocks Make my plan', async ({ page }) => {
  await useFakeClock(page, SUNDAY);
  await page.goto('/');
  await goToWhen(page);
  await tile(page, 'Sat').click();
  await tile(page, 'Dinner').click();
  // Spec 006 FR-012: a warning, with an icon and the word "Warning" for screen readers.
  await expect(line(page)).toHaveText('Warning: Too early to start now: come back on Friday at 1:37 pm.');
  await expect(line(page)).toHaveClass(/warning-line/);
  await expect(line(page).locator('svg')).toHaveAttribute('aria-hidden', 'true');
  await expect(line(page).locator('.sr-only')).toHaveText('Warning: ');
  const colours = await line(page).evaluate((e) => {
    const root = getComputedStyle(document.documentElement);
    const probe = document.createElement('i');
    document.body.append(probe);
    probe.style.background = root.getPropertyValue('--semolina-soft');
    const want = getComputedStyle(probe).backgroundColor;
    probe.remove();
    return { got: getComputedStyle(e).backgroundColor, want };
  });
  expect(colours.got).toBe(colours.want);
  await expect(page.getByRole('button', { name: 'Make my plan' })).toBeEnabled();

  // Mon 12:30 is 26 hr 30 min away: inside the window, no line.
  await tile(page, 'Tomorrow').click();
  await tile(page, 'Lunch').click();
  await expect(line(page)).toHaveCount(0);

  // Mon 19:30 is 33 hr 30 min away: too early again, with its own come-back time.
  await tile(page, 'Dinner').click();
  await expect(line(page)).toHaveText('Warning: Too early to start now: come back on Sunday at 1:37 pm.');
});

test('US1: the schedule note sits under the bake time and keeps the rest of the schedule', async ({ page }) => {
  await planSaturdayDinner(page);
  const ready = page.getByText('Ready to bake Sat 7:30 pm');
  await expect(ready).toBeVisible();
  // Directly after the "Ready to bake" line (FR-003).
  await expect(page.locator('p:has-text("Ready to bake Sat 7:30 pm") + [data-slot="too-early"]')).toHaveCount(1);
  await expect(note(page).locator('.banner-title')).toHaveText('Too early to start');
  await expect(note(page)).toContainText(
    'This dough takes about 30 hours, so starting now would leave it resting too long. Come back on Friday at 1:37 pm to start. Do you want a calendar reminder?',
  );
  await expect(page.locator('li.tl-item')).toHaveCount(14);
  await expect(page.getByRole('button', { name: 'Add to calendar' })).toBeVisible();
  await expectTapTargets(page);
  await expectNoAxeViolations(page);
});

test('US1: no note when the bake is within the longest preparation time', async ({ page }) => {
  // Fri 20 Nov 10:00: Sat 12:30 is 26 hr 30 min away.
  await useFakeClock(page, '2026-11-20T10:00:00');
  await page.goto('/');
  await answerWizard(page, { day: 'Tomorrow', time: 'Lunch' });
  await expect(page.getByText('Ready to bake Sat 12:30 pm')).toBeVisible();
  await expect(note(page)).toHaveCount(0);
});

test('US1: Start step-by-step asks first while it is too early', async ({ page }) => {
  await planSaturdayDinner(page);
  const dialog = page.getByRole('dialog', { name: 'It is too early to start. Start anyway?' });

  // Escape: closes, focus back on the button, still on the schedule.
  await startButton(page).click();
  await expect(dialog).toBeVisible();
  await expect(dialog).toContainText('Come back on Friday at 1:37 pm for the best dough.');
  await expect(dialog.getByRole('button', { name: 'Not yet' })).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(dialog).toHaveCount(0);
  await expect(startButton(page)).toBeFocused();
  await expect(page.locator('[data-screen="schedule"]')).toBeVisible();

  // Not yet: same.
  await startButton(page).click();
  await dialog.getByRole('button', { name: 'Not yet' }).click();
  await expect(dialog).toHaveCount(0);
  await expect(page.locator('[data-screen="schedule"]')).toBeVisible();

  // The phone's back action: closes, and the schedule stays.
  await startButton(page).click();
  await expect(dialog).toBeVisible();
  await page.goBack();
  await expect(dialog).toHaveCount(0);
  await expect(page.locator('[data-screen="schedule"]')).toBeVisible();

  // Start anyway: the steps open on the first step.
  await startButton(page).click();
  await dialog.getByRole('button', { name: 'Start anyway' }).click();
  await expect(page.locator('[data-screen="steps"]')).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Mix the poolish' })).toBeVisible();
});

test('US1: at exactly the longest preparation time, Start step-by-step does not ask', async ({ page }) => {
  // Sat 19:30 minus 1823 min is Fri 13:07: not too early.
  await planSaturdayDinner(page, '2026-11-20T13:07:00');
  await expect(note(page)).toHaveCount(0);
  await startButton(page).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(page.locator('[data-screen="steps"]')).toBeVisible();
});

// ---- US2: yes, add a calendar reminder ----

test('US2: Yes hands over one calendar event at the come-back time and confirms', async ({ page }) => {
  await planSaturdayDinner(page);
  const downloadPromise = page.waitForEvent('download');
  await note(page).getByRole('button', { name: 'Yes, add a reminder' }).click();
  const download = await downloadPromise;
  expect(download.suggestedFilename()).toBe('pizza-dough-start-2026-11-20.ics');
  let text = '';
  for await (const chunk of await download.createReadStream()) text += String(chunk);
  expect(text.match(/BEGIN:VEVENT/g)).toHaveLength(1);
  expect(text).toContain('SUMMARY:Pizza dough: time to start');

  await expect(note(page).locator('.banner-ok .banner-title')).toHaveText('Reminder added to your calendar');
  await expect(note(page)).toContainText('Come back on Friday at 1:37 pm to start your dough.');
  await expect(note(page).getByRole('button')).toHaveCount(0);
});

test('US2: when the device does not take the file, it says so and offers Try again', async ({ page }) => {
  await page.addInitScript(() => {
    URL.createObjectURL = () => {
      throw new Error('blocked');
    };
    Object.defineProperty(navigator, 'share', { value: undefined, configurable: true });
  });
  await planSaturdayDinner(page);
  await note(page).getByRole('button', { name: 'Yes, add a reminder' }).click();
  await expect(note(page)).toContainText(
    'Your device did not open the calendar file. Come back on Friday at 1:37 pm to start your dough.',
  );
  await expect(note(page).getByRole('button', { name: 'Try again' })).toBeVisible();
  await expect(page.locator('li.tl-item')).toHaveCount(14);
  await expect(page.getByText('Reminder added to your calendar')).toHaveCount(0);
});

// ---- US3: remembered across visits, and gone when the time comes ----

test('US3: "Reminder added" survives a reload and resets for a different plan', async ({ page }) => {
  await planSaturdayDinner(page);
  const downloadPromise = page.waitForEvent('download');
  await note(page).getByRole('button', { name: 'Yes, add a reminder' }).click();
  await downloadPromise;
  await expect(note(page)).toContainText('Reminder added to your calendar');

  await page.reload();
  await expect(note(page).locator('.banner-title')).toHaveText('Reminder added to your calendar');
  await expect(note(page).getByRole('button')).toHaveCount(0);

  // A different plan, also too early: asked again.
  await page.getByRole('button', { name: 'Change choices' }).click();
  await answerWizard(page, { day: 'Sun', time: 'Dinner' });
  await expect(page.getByText('Ready to bake Sun 7:30 pm')).toBeVisible();
  await expect(note(page).getByRole('button', { name: 'Yes, add a reminder' })).toBeVisible();
});

test('US3: a saved too-early plan shows no note once the bake is within reach', async ({ page }) => {
  await planSaturdayDinner(page);
  await expect(note(page)).toHaveCount(1);
  // Jump to Fri 20 Nov 13:07, exactly 30 hr 23 min before the bake, and open the app again.
  await page.clock.setSystemTime(new Date('2026-11-20T13:07:00'));
  await page.reload();
  await expect(page.getByText('Ready to bake Sat 7:30 pm')).toBeVisible();
  await expect(note(page)).toHaveCount(0);
});
