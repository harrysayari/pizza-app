// Spec 011 contracts/meal-copy.md (draft, owner to approve): the words of the meal tiles and the
// result card, from the engine's meal options. Pure: `now` is passed in. Sentences spell durations
// and days out (spec 008 contracts/alarm-copy.md); tiles use the short forms.
import { formatDayWords, formatSpokenDuration } from '@pizza/domain/alarm-copy';
import { mealDayLabel, type MealOption } from '@pizza/domain/meals';
import { formatClock } from '@pizza/domain/schedule';
import type { Instant } from '@pizza/domain/time';

const MINUTE_MS = 60_000;
export const REASON = 'Starting now would leave the dough resting too long.';

/** "today", "tomorrow" or "Friday": the day words without "on" (after "for", or on a tile). */
export function dayName(instant: Instant, now: Instant): string {
  return formatDayWords(instant, now).replace(/^on /, '');
}

/** "Tomorrow early dinner" */
export function mealName(o: MealOption): string {
  return `${mealDayLabel(o)} ${o.time.label.toLowerCase()}`;
}

/** The tile's third line: "Start now" or "Start today 1:37 pm". */
export function tileStart(o: MealOption, now: Instant): string {
  if (o.status !== 'tooEarly' || o.startAt === null) return 'Start now';
  return `Start ${dayName(o.startAt, now)} ${formatClock(o.startAt)}`;
}

/** FR-012: the tile as one sentence, "Tomorrow dinner, 7:30 pm, start today at 1:37 pm". */
export function mealSentence(o: MealOption, now: Instant): string {
  const start =
    o.status === 'tooEarly' && o.startAt !== null ? `start ${formatDayWords(o.startAt, now)} at ${formatClock(o.startAt)}` : 'start now';
  return `${mealName(o)}, ${formatClock(o.bakeAt)}, ${start}`;
}

export interface CardWords {
  title: string;
  text: string;
}

/** "4 hours 37 minutes" under a day; "about 4 days" beyond (a sentence, not a countdown). */
export function untilWords(minutes: number): string {
  if (minutes < 24 * 60) return formatSpokenDuration(minutes);
  const days = Math.round(minutes / (24 * 60));
  return `about ${days} ${days === 1 ? 'day' : 'days'}`;
}

/** FR-005: the result card's title and sentence for the chosen meal. */
export function cardWords(o: MealOption, now: Instant): CardWords {
  if (o.status !== 'tooEarly' || o.startAt === null) {
    return { title: 'Start now', text: `Your dough will be ready ${formatDayWords(o.bakeAt, now)} at ${formatClock(o.bakeAt)}.` };
  }
  const minutes = Math.max(1, Math.ceil((o.startAt - now) / MINUTE_MS));
  if (minutes < 30) return { title: `Start in ${formatSpokenDuration(minutes)}`, text: REASON };
  return {
    title: `Start ${formatDayWords(o.startAt, now)} at ${formatClock(o.startAt)}`,
    text: `That's in ${untilWords(minutes)}. ${REASON}`,
  };
}
