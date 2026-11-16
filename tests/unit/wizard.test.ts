import { describe, expect, it } from 'vitest';
import {
  SLIDE_COUNT,
  SLIDE_TITLES,
  clampSlide,
  defaultDraft,
  draftFromRequest,
  nextSlide,
  prevSlide,
  readyHint,
  sanitizeDraft,
} from '../../src/domain/wizard';

// Feature 003: the pure rules of the guided plan wizard.
const OFFERED = ['2026-11-16', '2026-11-17', '2026-11-18', '2026-11-19', '2026-11-20', '2026-11-21', '2026-11-22'];

describe('wizard rules', () => {
  it('starts with 14 inch, 4 pizzas and no day or time', () => {
    expect(defaultDraft()).toEqual({ size: 14, pizzas: 4, day: null, time: null });
  });

  it('has three slides with the spec titles', () => {
    expect(SLIDE_COUNT).toBe(3);
    expect(SLIDE_TITLES).toEqual(['What size are you making?', 'How many pizzas?', 'When do you want to eat?']);
  });

  it('moves between slides 1 and 3 and no further', () => {
    expect(nextSlide(1)).toBe(2);
    expect(nextSlide(3)).toBe(3);
    expect(prevSlide(2)).toBe(1);
    expect(prevSlide(1)).toBe(1);
  });

  it('reads anything that is not 1, 2 or 3 as slide 1', () => {
    expect(clampSlide(2)).toBe(2);
    for (const bad of [0, 4, 1.5, '2', null, undefined, NaN]) expect(clampSlide(bad)).toBe(1);
  });

  it('copies the four answers from a request', () => {
    expect(draftFromRequest({ size: 16, pizzas: 9, day: '2026-11-21', time: 'dinner' })).toEqual({
      size: 16,
      pizzas: 9,
      day: '2026-11-21',
      time: 'dinner',
    });
  });

  it('keeps good answers and resets only the bad ones', () => {
    expect(sanitizeDraft({ size: 16, pizzas: 9, day: '2026-11-21', time: 'early' }, OFFERED)).toEqual({
      size: 16,
      pizzas: 9,
      day: '2026-11-21',
      time: 'early',
    });
    expect(sanitizeDraft({ size: 13, pizzas: 9, day: '2026-11-21', time: 'early' } as never, OFFERED).size).toBe(14);
    expect(sanitizeDraft({ size: 16, pizzas: 0, day: '2026-11-21', time: 'early' }, OFFERED).pizzas).toBe(4);
    expect(sanitizeDraft({ size: 16, pizzas: 13, day: null, time: null }, OFFERED).pizzas).toBe(4);
    expect(sanitizeDraft({ size: 16, pizzas: 2.5, day: null, time: null }, OFFERED).pizzas).toBe(4);
    expect(sanitizeDraft({ size: 16, pizzas: 9, day: 'brunch' } as never, OFFERED).time).toBeNull();
  });

  it('clears a day that is no longer offered and keeps the rest (FR-013)', () => {
    expect(sanitizeDraft({ size: 12, pizzas: 6, day: '2026-11-15', time: 'dinner' }, OFFERED)).toEqual({
      size: 12,
      pizzas: 6,
      day: null,
      time: 'dinner',
    });
  });

  it('says what is still missing before a plan can be made', () => {
    expect(readyHint({ size: 14, pizzas: 4, day: null, time: null })).toBe('Choose a day and a time');
    expect(readyHint({ size: 14, pizzas: 4, day: null, time: 'lunch' })).toBe('Choose a day');
    expect(readyHint({ size: 14, pizzas: 4, day: '2026-11-21', time: null })).toBe('Choose a time');
    expect(readyHint({ size: 14, pizzas: 4, day: '2026-11-21', time: 'lunch' })).toBe('');
  });
});
