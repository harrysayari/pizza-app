// @ts-nocheck -- reads design/tokens.json and the token build script (plain Node, no type packages)
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { buildMobileTs, buildModuleXml, MOBILE_FONTS } from '../../scripts/build-tokens.mjs';

// Spec 008 T016 (research R13): the app's theme and the alarm module's resources come from
// design/tokens.json and are never hand-edited. Run `npm run tokens` after changing the tokens.
const root = process.cwd();
const tokens = JSON.parse(readFileSync(join(root, 'design', 'tokens.json'), 'utf8'));
const read = (p: string) => readFileSync(join(root, p), 'utf8');

describe('mobile tokens (spec 008)', () => {
  it('apps/mobile/src/theme/tokens.ts matches the tokens', () => {
    expect(read('apps/mobile/src/theme/tokens.ts')).toBe(buildMobileTs(tokens));
  });

  it("the alarm module's tokens.xml matches the tokens", () => {
    expect(read('apps/mobile/modules/dough-alarm/android/src/main/res/values/tokens.xml')).toBe(buildModuleXml(tokens));
  });

  it('gives tap sizes and text sizes in dp, 1 CSS px = 1 dp', () => {
    const ts = buildMobileTs(tokens);
    expect(ts).toContain('tapMin: 48,');
    expect(ts).toContain('tapGap: 8,');
    expect(ts).toMatch(/body: \{"fontFamily":"AtkinsonHyperlegible_400Regular","fontSize":16/);
    expect(buildModuleXml(tokens)).toContain('<dimen name="tap_min">48dp</dimen>');
  });

  it('bundles a font file for every family and weight', () => {
    for (const weights of Object.values(MOBILE_FONTS)) {
      for (const file of Object.values(weights)) {
        expect(existsSync(join(root, 'apps/mobile/assets/fonts', `${file}.ttf`))).toBe(true);
      }
    }
  });
});
