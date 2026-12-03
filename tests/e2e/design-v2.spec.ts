import { expect, test, type Page } from '@playwright/test';
import { expectNoAxeViolations, expectTapTargets, expectTextSizes, useFakeClock } from './helpers';
import { NOW, answerWizard, goToWhen, nextButton, tile } from './steps-helpers';

// Feature 004 T020: the minimalist planning slides (FR-002, FR-003, FR-005 to FR-008, SC-001).
async function open(page: Page, width = 360, height = 640): Promise<void> {
  await page.setViewportSize({ width, height });
  // Measure the settled layout, not a slide halfway through its slide-in.
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await useFakeClock(page, NOW);
  await page.goto('/');
  await expect(page.locator('[data-screen="plan"][data-slide="1"]')).toBeVisible();
}

/** What a slide shows: questions, choice groups, primary buttons and other controls outside the allowed set. */
async function inventory(page: Page) {
  return page.locator('.slide').evaluate((slide) => {
    const allowed = '.wizard-actions .btn-secondary, .field, .field *, [data-slot="menu"], [data-slot="menu"] *, .banner, .banner *';
    const groups = slide.querySelectorAll('fieldset.tileset');
    const primaries = slide.querySelectorAll('.btn-primary');
    const extra = [...slide.querySelectorAll<HTMLElement>('button, input, select, textarea, a[href]')].filter(
      (el) => !el.closest('fieldset.tileset') && !el.matches('.btn-primary') && !el.matches(allowed),
    );
    return {
      questions: slide.querySelectorAll('h2').length,
      groups: groups.length,
      primaries: primaries.length,
      extra: extra.map((e) => e.outerHTML.slice(0, 80)),
    };
  });
}

test('FR-002: each slide shows one question, its group(s) of choices and one main button', async ({ page }) => {
  await open(page);
  expect(await inventory(page)).toEqual({ questions: 1, groups: 1, primaries: 1, extra: [] });
  await nextButton(page).click();
  expect(await inventory(page)).toEqual({ questions: 1, groups: 1, primaries: 1, extra: [] });
  await nextButton(page).click();
  expect(await inventory(page)).toEqual({ questions: 1, groups: 2, primaries: 1, extra: [] });
});

test('SC-001: on 360 by 640, the question, the tiles and the main button need no scrolling (slides 1 and 2)', async ({ page }) => {
  await open(page);
  for (const slide of [1, 2]) {
    if (slide === 2) await nextButton(page).click();
    const fits = await page.evaluate(() => {
      const bottom = (sel: string) => Math.max(...[...document.querySelectorAll(sel)].map((e) => e.getBoundingClientRect().bottom));
      return { tiles: bottom('.slide fieldset.tileset'), button: bottom('.wizard-actions .btn-primary'), heading: bottom('.slide h2'), vh: window.innerHeight };
    });
    expect(fits.heading).toBeLessThanOrEqual(fits.vh);
    expect(fits.tiles).toBeLessThanOrEqual(fits.vh);
    expect(fits.button, `slide ${slide}: main button below the fold`).toBeLessThanOrEqual(fits.vh);
  }
});

test('FR-003: groups are at least 32px apart and the side margins at least 24px at 360px', async ({ page }) => {
  await open(page);
  await nextButton(page).click();
  await nextButton(page).click();
  const m = await page.evaluate(() => {
    const groups = [...document.querySelectorAll('.slide fieldset.tileset')].map((e) => e.getBoundingClientRect());
    const slide = document.querySelector('.slide')!.getBoundingClientRect();
    return { gap: groups[1]!.top - groups[0]!.bottom, left: slide.left, right: window.innerWidth - slide.right };
  });
  expect(m.gap).toBeGreaterThanOrEqual(32);
  expect(m.left).toBeGreaterThanOrEqual(24);
  expect(m.right).toBeGreaterThanOrEqual(24);
});

test('FR-005: three size tiles with round drawings that grow with the size', async ({ page }) => {
  await open(page);
  const r = await page.locator('input[name="size"]').evaluateAll((els) =>
    els.map((e) => Number(e.closest('label')!.querySelector('svg circle')!.getAttribute('r'))),
  );
  expect(r).toEqual([24, 28, 32]);
  await expect(tile(page, '12"')).toContainText('280 g ball');
});

test('FR-006 and FR-007: no plus or minus; time tiles carry a sun high, a sun low and a moon', async ({ page }) => {
  await open(page);
  await nextButton(page).click();
  await expect(page.locator('.stepper, [aria-label*="One more"], [aria-label*="One fewer"]')).toHaveCount(0);
  await nextButton(page).click();
  for (const t of ['Lunch', 'Early dinner', 'Dinner']) await expect(tile(page, t).locator('svg[aria-hidden="true"]')).toHaveCount(1);
  await expect(tile(page, 'Lunch')).toContainText('12:30');
});

test('FR-008: a selected tile shows a tick as well as colour', async ({ page }) => {
  await open(page);
  const tickShown = (text: string) => tile(page, text).locator('.tile-check').evaluate((e) => getComputedStyle(e).display !== 'none');
  expect(await tickShown('14"')).toBe(true);
  expect(await tickShown('12"')).toBe(false);
  await tile(page, '12"').click();
  expect(await tickShown('12"')).toBe(true);
  const edge = await tile(page, '12"').locator('.tile-face').evaluate((e) => parseFloat(getComputedStyle(e).borderTopWidth));
  expect(edge).toBeGreaterThanOrEqual(2);
});

test('FR-015: with normal motion a new slide slides in, and with reduced motion it does not move', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await useFakeClock(page, NOW);
  await page.goto('/');
  await nextButton(page).click();
  const animation = () => page.locator('.slide').evaluate((e) => getComputedStyle(e).animationName);
  expect(await animation()).toBe('slide-in-forward');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.reload();
  await nextButton(page).click();
  expect(await animation()).toBe('none');
});

// T033 (FR-014): the lighter look keeps the rules on the other screens, and nothing overflows when the
// screen is narrow. Text sizes are fixed in px, so "large text" is checked as reflow at 320px (WCAG 1.4.10).
test('FR-014: schedule, steps and settings keep tap, text and contrast rules in the v2 look', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await useFakeClock(page, NOW);
  await page.goto('/');
  await answerWizard(page);
  for (const check of [expectTapTargets, expectTextSizes, expectNoAxeViolations]) await check(page);
  await page.clock.fastForward((3 * 60 + 37) * 60_000);
  await page.getByRole('button', { name: 'Start step-by-step' }).click();
  for (const check of [expectTapTargets, expectTextSizes, expectNoAxeViolations]) await check(page);
});

test('reflow: at 320px nothing scrolls sideways on any question or the schedule', async ({ page }) => {
  await open(page, 320, 640);
  const sideways = () => page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
  expect(await sideways()).toBe(false);
  await nextButton(page).click();
  await page.getByRole('button', { name: 'More' }).click();
  expect(await sideways()).toBe(false);
  await nextButton(page).click();
  expect(await sideways()).toBe(false);
  await tile(page, 'Tomorrow').click();
  await tile(page, 'Dinner').click();
  await page.getByRole('button', { name: 'Make my plan' }).click();
  expect(await sideways()).toBe(false);
});

// Enlarged phone text (or a zoomed display) works like a much narrower screen. 260px is about 390px with text
// at 150%. Nothing may stick out of its tile or button, and no button may be squeezed onto several lines.
test('enlarged text: at 260px every tile and button holds its content', async ({ page }) => {
  await open(page, 260, 640);
  const problems = () =>
    page.evaluate(() => {
      const out: string[] = [];
      document.querySelectorAll<HTMLElement>('.tile-face, .btn').forEach((box) => {
        const b = box.getBoundingClientRect();
        box.querySelectorAll<HTMLElement>('*').forEach((child) => {
          const c = child.getBoundingClientRect();
          if (c.width > 0 && (c.left < b.left - 1 || c.right > b.right + 1)) out.push(`"${(child.textContent ?? '').trim() || child.tagName}" sticks out of "${(box.textContent ?? '').trim()}"`);
        });
        if (box.matches('.btn') && b.height > 80) out.push(`button "${(box.textContent ?? '').trim()}" is ${Math.round(b.height)}px tall`);
      });
      if (document.documentElement.scrollWidth > window.innerWidth) out.push('the page scrolls sideways');
      return out;
    });
  expect(await problems()).toEqual([]);
  await nextButton(page).click();
  await page.getByRole('button', { name: 'More' }).click();
  expect(await problems()).toEqual([]);
  await nextButton(page).click();
  expect(await problems()).toEqual([]);
});

// ---- Spec 006 FR-011: icons are drawn in token colours, and never carry meaning alone ----

test('time-of-day icons use their token colours and sit next to their words', async ({ page }) => {
  await open(page);
  await nextButton(page).click();
  await nextButton(page).click();
  const want: Record<string, string> = { 'sun-high': '--semolina-text', 'sun-low': '--tomato', moon: '--basil' };
  for (const [name, token] of Object.entries(want)) {
    const svg = page.locator(`.tile svg.icon[data-icon="${name}"]`);
    await expect(svg).toHaveCount(1);
    const { got, expected } = await svg.evaluate((e, t) => {
      const probe = document.createElement('i');
      probe.style.color = getComputedStyle(document.documentElement).getPropertyValue(t);
      document.body.append(probe);
      const expected = getComputedStyle(probe).color;
      probe.remove();
      return { got: getComputedStyle(e).color, expected };
    }, token);
    expect(got, name).toBe(expected);
    await expect(svg).toHaveAttribute('aria-hidden', 'true');
    // The tile's own words name the choice, so the icon is never the only carrier of meaning.
    expect((await svg.locator('xpath=ancestor::label[1]').innerText()).trim().length).toBeGreaterThan(0);
  }
});

// Found on the iPhone simulator (spec 004 T039, V1): late in the evening "Tomorrow" is chosen and says
// "Too soon", which puts its label at the top of the tile, where the tick covered "Tomorro|w".
test('V1: the tick never covers a day tile\'s label, even with "Too soon" under it', async ({ page }) => {
  await useFakeClock(page, '2026-11-19T21:55:00');
  await page.goto('/');
  await goToWhen(page);
  await tile(page, 'Tomorrow').click();
  const face = page.locator('.tiles-row .tile-face').filter({ hasText: 'Tomorrow' });
  await expect(face.locator('.tile-sub')).toHaveText('Too soon');
  const label = await face.locator('.tile-main').boundingBox();
  const check = await face.locator('.tile-check').boundingBox();
  expect(label && check).toBeTruthy();
  const overlaps =
    label!.x < check!.x + check!.width && check!.x < label!.x + label!.width &&
    label!.y < check!.y + check!.height && check!.y < label!.y + label!.height;
  expect(overlaps).toBe(false);
});
