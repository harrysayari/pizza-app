// Spec 010: the optional timer of a hands-on step (Android app only). Which steps offer one, how
// long it runs and every word the step screen and the alarm say, from recipe data (FR-001, FR-003,
// FR-006, FR-011). Pure: the clock is passed in, and no step id is named here (constitution XI).
// Nothing in the schedule or the ready estimate reads it (FR-009).

import { formatSpokenDuration } from './alarm-copy';
import type { AlertLevel } from './alarm-timing';
import type { RecipeStep } from './recipe';
import { formatClock, type Plan } from './schedule';
import type { Instant } from './time';

const MINUTE_MS = 60_000;

/** "About 2 minutes or more" (spec Assumptions): shorter hands-on steps offer no timer. */
export const WORK_TIMER_MIN_MINUTES = 2;

/** True for a hands-on step whose planned length is 2 minutes or more; never for a rest. */
export function offersWorkTimer(step: Pick<RecipeStep, 'kind' | 'minutes'>): boolean {
  return step.kind === 'active' && step.minutes >= WORK_TIMER_MIN_MINUTES;
}

/** What the step screen offers and the alarm says for one hands-on step. */
export interface WorkTimerOffer {
  stepId: string;
  /** The step's planned length: for a range in the instruction, its top (FR-003). */
  minutes: number;
  ms: number;
  /** The button: "Set a timer for 15 minutes". */
  label: string;
  /** The alarm's first line, from the recipe ("Mixing time is up."). */
  title: string;
  /** Its second line ("Tap Done when the dough has come together."). */
  body: string;
  /** The lock-screen countdown's title: the step's title. */
  countdownText: string;
  /** Its text: "Timer for 15 minutes." */
  countdownBody: string;
}

/** The timer the step at `index` offers, or null (a rest, a short step, or no step there). */
export function workTimerOffer(plan: Plan, index: number): WorkTimerOffer | null {
  const step = plan.recipe.steps[index];
  if (step === undefined || !offersWorkTimer(step)) return null;
  if (step.timer === undefined) throw new RangeError(`step "${step.id}" offers a timer but has no timer words`);
  const duration = formatSpokenDuration(step.minutes);
  return {
    stepId: step.id,
    minutes: step.minutes,
    ms: step.minutes * MINUTE_MS,
    label: `Set a timer for ${duration}`,
    title: step.timer.endText,
    body: step.timer.doneText,
    countdownText: step.title,
    countdownBody: `Timer for ${duration}.`,
  };
}

/** When a timer set at `startedAt` rings. */
export function workTimerEnd(offer: Pick<WorkTimerOffer, 'ms'>, startedAt: Instant): Instant {
  return startedAt + offer.ms;
}

/** The step screen's words while it runs, at the phone's alert level (as the rest sentence). */
export function workTimerSentence(endAt: Instant, now: Instant, level: AlertLevel = 'full'): string {
  const clock = formatClock(endAt);
  if (level === 'none') return `Keep the app open: it rings at ${clock}.`;
  const verb = level === 'full' ? "I'll ring you" : "I'll send you an alert";
  const minutes = Math.max(1, Math.ceil((endAt - now) / MINUTE_MS));
  return `${verb} in ${formatSpokenDuration(minutes)}, at ${clock}.`;
}

/** What the dough-alarm module needs (contracts/work-timer-module.md). */
export interface WorkTimerAlarm {
  stepId: string;
  startedAt: Instant;
  endAt: Instant;
  title: string;
  body: string;
  countdownText: string;
  countdownBody: string;
}

export function workTimerAlarm(offer: WorkTimerOffer, startedAt: Instant): WorkTimerAlarm {
  return {
    stepId: offer.stepId,
    startedAt,
    endAt: workTimerEnd(offer, startedAt),
    title: offer.title,
    body: offer.body,
    countdownText: offer.countdownText,
    countdownBody: offer.countdownBody,
  };
}
