// @ts-nocheck -- imports the plain-Node style check
import { describe, expect, it } from 'vitest';
import { DECOR_NAMES, decor } from '../../src/ui/components/decor';
import { findEmoji } from '../../scripts/check-style.mjs';

// Feature 004 FR-011, SC-006: emojis are decoration only, and live in one place.
describe('decor', () => {
  it('wraps one named emoji in a span hidden from screen readers', () => {
    expect(decor('pizza')).toBe('<span class="emoji" aria-hidden="true">🍕</span>');
    expect(decor('tomato')).toBe('<span class="emoji" aria-hidden="true">🍅</span>');
  });

  it('refuses a name it does not know', () => {
    expect(() => decor('anchovy' as never)).toThrow(/anchovy/);
  });

  it('keeps every emoji in this one file, one emoji per name', () => {
    for (const name of DECOR_NAMES) expect(findEmoji(decor(name))).toHaveLength(1);
  });
});

describe('findEmoji', () => {
  it('finds an emoji and its position', () => {
    expect(findEmoji('Make dough 🍕 now')).toEqual([{ emoji: '🍕', index: 11 }]);
  });

  it('ignores digits, symbols and plain text', () => {
    expect(findEmoji('© 2026 Design & Inspire Lab · 14" × 4 #1 *')).toEqual([]);
    expect(findEmoji('Time is up')).toEqual([]);
  });
});
