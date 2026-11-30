// The plan wizard's choices that belong to the cook, not to a dough (spec 007 research R6).

export type PizzaSize = 12 | 14 | 16;
export type TimeChoiceId = 'lunch' | 'early' | 'dinner';

/** Every size the wizard offers. Each recipe gives a ball weight for each of them. */
export const PIZZA_SIZES: readonly PizzaSize[] = [12, 14, 16];

export interface TimeChoice {
  id: TimeChoiceId;
  label: string;
  /** Local time, HH:MM. */
  time: string;
}

export const TIME_CHOICES: readonly TimeChoice[] = [
  { id: 'lunch', label: 'Lunch', time: '12:30' },
  { id: 'early', label: 'Early dinner', time: '18:00' },
  { id: 'dinner', label: 'Dinner', time: '19:30' },
];
