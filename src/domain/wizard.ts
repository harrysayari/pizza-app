// Feature 003: the pure rules of the guided plan wizard. No DOM, no storage, no clock: the offered days are
// passed in. The draft has the same shape as the plan screen's choices; it becomes a request when day and
// time are both set and the user taps "Make my plan".

import { PIZZA_SIZES, type PizzaSize, type TimeChoiceId } from './choices';

export type Slide = 1 | 2 | 3;

export interface Draft {
  size: PizzaSize;
  pizzas: number;
  day: string | null;
  time: TimeChoiceId | null;
}

export const SLIDE_COUNT = 3;
export const SLIDE_TITLES = ['What size are you making?', 'How many pizzas?', 'When do you want to eat?'] as const;

export function defaultDraft(): Draft {
  return { size: 14, pizzas: 4, day: null, time: null };
}

export function clampSlide(value: unknown): Slide {
  return value === 1 || value === 2 || value === 3 ? value : 1;
}

export function nextSlide(slide: Slide): Slide {
  return clampSlide(Math.min(SLIDE_COUNT, slide + 1));
}

export function prevSlide(slide: Slide): Slide {
  return clampSlide(Math.max(1, slide - 1));
}

export function draftFromRequest(r: { size: PizzaSize; pizzas: number; day: string; time: TimeChoiceId }): Draft {
  return { size: r.size, pizzas: r.pizzas, day: r.day, time: r.time };
}

const SIZES: readonly unknown[] = PIZZA_SIZES;
const TIMES: readonly unknown[] = ['lunch', 'early', 'dinner'];

/** Keep each answer only if it is still valid; a bad one goes back to its default, the others stay (FR-013). */
export function sanitizeDraft(d: Partial<Record<keyof Draft, unknown>>, offeredDays: readonly string[]): Draft {
  const p = d.pizzas;
  return {
    size: SIZES.includes(d.size) ? (d.size as PizzaSize) : 14,
    pizzas: typeof p === 'number' && Number.isInteger(p) && p >= 1 && p <= 12 ? p : 4,
    day: typeof d.day === 'string' && offeredDays.includes(d.day) ? d.day : null,
    time: TIMES.includes(d.time) ? (d.time as TimeChoiceId) : null,
  };
}

/** What the disabled "Make my plan" button says is missing; empty when day and time are both set. */
export function readyHint(d: Draft): string {
  if (d.day === null && d.time === null) return 'Choose a day and a time';
  if (d.day === null) return 'Choose a day';
  if (d.time === null) return 'Choose a time';
  return '';
}
