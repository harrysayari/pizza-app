// Progress for the step screen: which part of the plan you are in, and how long this step takes.
// Pure: no DOM and no clock. It reuses planParts, so the breadcrumb always agrees with the schedule.

import { formatDuration, planParts, type PartId, type Plan } from './schedule';

export type CrumbState = 'done' | 'now' | 'next';

export interface Crumb {
  id: PartId;
  label: string;
  state: CrumbState;
}

const LABELS: Readonly<Record<PartId, string>> = {
  poolish: 'Poolish',
  'rest-poolish': 'Rest',
  'make-dough': 'Final dough',
  'rest-dough': 'Final rest',
};

/** One crumb per part. `currentIndex` is the 0-based step; pass the step count for "all done". */
export function progressCrumbs(plan: Plan, currentIndex: number): Crumb[] {
  const parts = planParts(plan);
  const currentId = plan.steps[currentIndex]?.id;
  const now = parts.findIndex((p) => p.steps.some((s) => s.id === currentId));
  return parts.map((p, i) => ({
    id: p.id,
    label: LABELS[p.id],
    state: now === -1 || i < now ? 'done' : i === now ? 'now' : 'next',
  }));
}

export interface StepTimeInput {
  plannedMinutes: number;
  timer: 'idle' | 'running' | 'paused' | 'finished';
  remainingMs: number;
}

/** "15 min" before the step starts, "10 min more" while a timer runs, "Time is up" at the end. */
export function stepTimeText(i: StepTimeInput): string {
  if (i.timer === 'finished') return 'Time is up';
  if (i.timer === 'idle') return formatDuration(i.plannedMinutes);
  if (i.remainingMs < 60_000) return 'under 1 min more';
  return `${formatDuration(Math.ceil(i.remainingMs / 60_000))} more`;
}

export interface RestLabelTimer {
  state: 'idle' | 'running' | 'paused' | 'finished';
  remainingMs: number;
}

const SHORT_DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const;

function clock(instant: number): string {
  const d = new Date(instant);
  const h = d.getHours();
  return `${h % 12 === 0 ? 12 : h % 12}:${String(d.getMinutes()).padStart(2, '0')} ${h < 12 ? 'am' : 'pm'}`;
}

/**
 * Spec 006 FR-014: the step screen's label, instead of "Step N of 14". On an active step, how many active steps
 * are left before the next rest (this one included). On a rest: its state, or when it ends for the long fridge
 * rest that has no timer. `timer` is the timer for this step, or null when it has none.
 */
export function restLabel(plan: Plan, index: number, timer: RestLabelTimer | null): string {
  const step = plan.steps[index];
  if (!step) return '';
  if (step.kind === 'wait') {
    if (step.long) return `Resting until ${SHORT_DAYS[new Date(step.endAt).getDay()]} ${clock(step.endAt)}`;
    if (timer === null || timer.state === 'idle') return 'Resting';
    if (timer.state === 'finished') return 'Rest over';
    return `Resting: ${formatDuration(Math.max(1, Math.ceil(timer.remainingMs / 60_000)))} left`;
  }
  let n = 0;
  for (let i = index; i < plan.steps.length && plan.steps[i]!.kind === 'active'; i++) n++;
  return `${n} ${n === 1 ? 'step' : 'steps'} until the rest`;
}
