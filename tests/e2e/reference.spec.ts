// @ts-nocheck -- reads the preview files with node:fs (no Node type packages are installed; no new dependencies)
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, test } from '@playwright/test';
import { expectNoAxeViolations } from './helpers';

// Feature 004 FR-016 (T028): every design-system preview renders with the real tokens and component styles,
// passes axe in light and dark, and logs no errors. The previews are fragments (design-system cards), so each
// is placed in a page that carries design/tokens.css and design/components.css.

declare const process: { cwd(): string };
const ROOT = process.cwd();
const DIR = join(ROOT, 'design', 'reference', 'components');
const css = ['tokens.css', 'components.css'].map((f) => readFileSync(join(ROOT, 'design', f), 'utf8')).join('\n');
const names = readdirSync(DIR).filter((n) => !n.startsWith('.'));

function page(fragment: string): string {
  // Web fonts are left out: the test runs offline and checks structure and contrast, not the typeface.
  const body = fragment.replace(/<link[^>]+fonts\.googleapis[^>]*>/g, '');
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Preview</title><style>${css}</style></head><body><main><h1 class="sr-only">Design system preview</h1><h2 class="sr-only">Component</h2>${body}</main></body></html>`;
}

test.describe('design system reference previews', () => {
  test.skip(({ browserName }) => browserName !== 'chromium', 'static previews; one browser is enough');

  for (const name of names) {
    test(`${name} preview passes axe in light and dark`, async ({ page: p }) => {
      const errors: string[] = [];
      p.on('pageerror', (e) => errors.push(e.message));
      p.on('console', (m) => {
        if (m.type() === 'error') errors.push(m.text());
      });
      await p.setContent(page(readFileSync(join(DIR, name, 'preview.html'), 'utf8')));
      await expectNoAxeViolations(p);
      expect(errors).toEqual([]);
    });
  }

  test('Tile preview shows all five states, both sizes and the number group open and closed', async ({ page: p }) => {
    await p.setContent(page(readFileSync(join(DIR, 'Tile', 'preview.html'), 'utf8')));
    for (const s of ['is-pressed', 'is-selected', 'is-disabled', 'is-focus']) await expect(p.locator(`.tile-face.${s}`)).toHaveCount(1);
    await expect(p.locator('.tile-lg')).toHaveCount(3);
    await expect(p.locator('button.tile-more[aria-expanded="false"]')).toHaveCount(1);
    await expect(p.locator('button.tile-more[aria-expanded="true"]')).toHaveCount(1);
  });

  test('Icons preview lists every icon the app draws', async ({ page: p }) => {
    await p.setContent(page(readFileSync(join(DIR, 'Icons', 'preview.html'), 'utf8')));
    for (const n of ['pizza-slice', 'pizza', 'tomato', 'olive', 'basil', 'oil-drop', 'sun-high', 'sun-low', 'moon', 'tick', 'back', 'more']) {
      await expect(p.locator('th code', { hasText: new RegExp(`^${n}$`) })).toHaveCount(1);
    }
  });
});
