// Spec 008 contracts/alarm-copy.md (approved 2026-11-30): the sentences the rest screen and the
// alarm say, assembled from the recipe's rest words. Pure: the clock is passed in. Sentences spell
// durations and weekdays out; the schedule list keeps "15 min" and "Sat" (formatDuration).

import { LONG_WAIT_OVER_MINUTES, type RecipeStep } from './recipe';
import { formatClock, type Plan } from './schedule';
import { localDateOf, type Instant } from './time';
import type { AlertLevel } from './alarm-timing';
import type { ReadyEstimate } from './estimate';

const MINUTE_MS = 60_000;
const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'] as const;
const READY_TO_BAKE = 'Your dough is ready to bake.';

const unit = (n: number, word: string): string => `${n} ${word}${n === 1 ? '' : 's'}`;

/** "1 minute", "15 minutes", "1 hour", "1 hour 30 minutes" */
export function formatSpokenDuration(minutes: number): string {
  if (minutes < 60) return unit(minutes, 'minute');
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return m === 0 ? unit(h, 'hour') : `${unit(h, 'hour')} ${unit(m, 'minute')}`;
}

/** Whole local calendar days from `a` to `b`, safe across daylight-saving changes. */
function calendarDaysBetween(a: Instant, b: Instant): number {
  const noon = (t: Instant): number => {
    const [y, m, d] = localDateOf(t).split('-').map(Number) as [number, number, number];
    return Date.UTC(y, m - 1, d);
  };
  return Math.round((noon(b) - noon(a)) / (24 * 60 * MINUTE_MS));
}

/** "today", "tomorrow", or "on Saturday" beyond tomorrow, on the phone's local calendar. */
export function formatDayWords(instant: Instant, now: Instant): string {
  const days = calendarDaysBetween(now, instant);
  if (days <= 0) return 'today';
  if (days === 1) return 'tomorrow';
  return `on ${WEEKDAYS[new Date(instant).getDay()]!}`;
}

/** The rest screen's words when a rest starts (or is shown again while it runs). */
export function restScreenSentence(
  step: Pick<RecipeStep, 'id' | 'rest'>,
  alarmAt: Instant,
  now: Instant,
  level: AlertLevel = 'full',
): string {
  if (step.rest === undefined) throw new RangeError(`step "${step.id}" has no rest words`);
  const clock = formatClock(alarmAt);
  if (level === 'none') return `${step.rest.nowSentence} Keep the app open: it rings at ${clock}.`;
  const verb = level === 'full' ? "I'll ring you" : "I'll send you an alert";
  const minutes = Math.max(0, Math.ceil((alarmAt - now) / MINUTE_MS));
  const when =
    minutes <= LONG_WAIT_OVER_MINUTES
      ? `in ${formatSpokenDuration(minutes)}, at ${clock}`
      : `${formatDayWords(alarmAt, now)} at ${clock}`;
  return `${step.rest.nowSentence} ${verb} ${when}.`;
}

export interface AlarmText {
  title: string;
  body: string;
}

/** The alarm's title and body for the rest at `index`. */
export function alarmText(plan: Plan, index: number): AlarmText {
  const steps = plan.recipe.steps;
  const step = steps[index];
  if (step === undefined || step.kind !== 'wait' || step.rest === undefined) {
    throw new RangeError(`step ${index} ("${step?.id ?? 'none'}") is not a rest with rest words`);
  }
  const next = steps[index + 1];
  return { title: step.rest.endText, body: next === undefined ? READY_TO_BAKE : `Next: ${next.nextText ?? ''}.` };
}

/** The missed notice's first part (FR-034): "Uncovered rest is over (12 minutes ago)." */
export function missedTitle(title: string, alarmAt: Instant, now: Instant): string {
  const minutes = Math.max(1, Math.floor((now - alarmAt) / MINUTE_MS));
  return `${title.replace(/\.$/, '')} (${formatSpokenDuration(minutes)} ago).`;
}

/**
 * FR-018: nothing while the ready time is within 5 minutes of the plan; otherwise the new clock
 * time and the difference, counted in the whole minutes the clock shows.
 */
export function readyMessage(estimate: Pick<ReadyEstimate, 'readyAt'>, plan: Pick<Plan, 'bakeAt'>): string | null {
  if (Math.abs(estimate.readyAt - plan.bakeAt) < 5 * MINUTE_MS) return null;
  const diff = Math.floor(estimate.readyAt / MINUTE_MS) - Math.floor(plan.bakeAt / MINUTE_MS);
  const way = diff > 0 ? 'later' : 'earlier';
  return `Your dough will now be ready at ${formatClock(estimate.readyAt)}, ${formatSpokenDuration(Math.abs(diff))} ${way} than planned.`;
}
