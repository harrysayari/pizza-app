// @ts-nocheck -- reads design/tokens.json and the token build script (plain Node, no type packages)
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { buildCss, checkContrast } from '../../scripts/build-tokens.mjs';

// Feature 004 (design system v2): the new and changed tokens, and contrast still passing.
const tokens = JSON.parse(readFileSync(join(process.cwd(), 'design', 'tokens.json'), 'utf8'));
const plain = (group: string, name: string) => tokens[group].tokens.find((t) => t.name === name)?.value;
const style = (name: string) => tokens.type.groups.flatMap((g) => g.styles.map((s) => ({ ...s, family: g.family }))).find((s) => s.name === name);
const alphas = (shadow: string) => [...shadow.matchAll(/#[0-9a-f]{6}([0-9a-f]{2})/gi)].map((m) => parseInt(m[1], 16));

describe('design tokens v2', () => {
  it('is version 2.0.0', () => {
    expect(tokens.version).toBe('2.0.0');
  });

  it('adds the spacing, tile and icon sizes', () => {
    expect(plain('spacing', 'space-9')).toBe('96px');
    expect(plain('spacing', 'tile-md')).toBe('64px');
    expect(plain('spacing', 'tile-lg')).toBe('112px');
    expect(plain('spacing', 'icon-sm')).toBe('24px');
    expect(plain('spacing', 'icon-md')).toBe('48px');
    expect(plain('spacing', 'icon-lg')).toBe('96px');
    expect(plain('radius', 'radius-xl')).toBe('28px');
  });

  it('adds the question and eyebrow text styles', () => {
    expect(style('question')).toMatchObject({ family: 'display', fontSize: '32px', lineHeight: '40px', fontWeight: 500 });
    expect(style('eyebrow')).toMatchObject({ family: 'sans', fontSize: '16px', lineHeight: '24px', fontWeight: 700 });
    const css = buildCss(tokens);
    expect(css).toContain('.question {');
    expect(css).toContain('--space-9: 96px;');
  });

  it('makes the raised shadow lighter than v1 in both themes', () => {
    const v = plain('shadow', 'shadow-raised');
    expect(Math.max(...alphas(v.light))).toBeLessThan(0x1f); // v1 light peaked at 1F
    expect(Math.max(...alphas(v.dark))).toBeLessThan(0x80); // v1 dark peaked at 80
  });

  it('adds no colour token (tomato stays the one accent)', () => {
    expect(tokens.color.tokens.map((t) => t.name)).toEqual([
      'surface-ground', 'surface-raised', 'surface-sunken', 'ink', 'ink-muted', 'border', 'border-strong',
      'tomato', 'tomato-pressed', 'tomato-soft', 'on-tomato', 'basil', 'basil-soft', 'on-basil',
      'semolina-soft', 'semolina-text', 'dough', 'focus-ring',
    ]);
  });

  it('still passes every contrast pair in light and dark', () => {
    const failing = checkContrast(tokens).filter((r) => !r.ok);
    expect(failing).toEqual([]);
  });
});
