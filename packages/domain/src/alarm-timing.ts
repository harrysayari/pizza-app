// Spec 008 FR-015 to FR-019: when a rest's alarm rings, and the small rules around it. Pure: the
// clock is passed in. Ranges and lengths come from plan.recipe; no step id is named here
// (constitution XI). The Android module evaluates only `alarmAt` for chained rests (research R7).

import { alarmText, type AlarmText } from './alarm-copy';
import type { Plan } from './schedule';
import type { Instant } from './time';

const MINUTE_MS = 60_000;
/** "5 more minutes" on a ranged rest's alarm (FR-011). */
export const ALARM_SNOOZE_MS = 5 * MINUTE_MS;

export interface RestAlarmRule {
  stepId: string;
  /** Ranged rests only: the rest's planned end in the plan. */
  target?: Instant;
  /** Fixed rest: both equal its recipe length. Ranged rest: its range. */
  minMs: number;
  maxMs: number;
  ranged: boolean;
}

function waitingStep(plan: Plan, index: number) {
  const step = plan.recipe.steps[index];
  if (step === undefined || step.kind !== 'wait') {
    throw new RangeError(`step ${index} ("${step?.id ?? 'none'}") is not a rest`);
  }
  return step;
}

/** The alarm rule of the rest at `index` (data-model.md §1.2). */
export function restAlarmRule(plan: Plan, index: number): RestAlarmRule {
  const step = waitingStep(plan, index);
  if (step.range === undefined) {
    const ms = step.minutes * MINUTE_MS;
    return { stepId: step.id, minMs: ms, maxMs: ms, ranged: false };
  }
  return {
    stepId: step.id,
    target: plan.steps[index]!.endAt,
    minMs: step.range[0] * MINUTE_MS,
    maxMs: step.range[1] * MINUTE_MS,
    ranged: true,
  };
}

/** clamp(target ?? startedAt + minMs, startedAt + minMs, startedAt + maxMs) */
export function alarmAt(rule: RestAlarmRule, startedAt: Instant): Instant {
  const aim = rule.target ?? startedAt + rule.minMs;
  return Math.min(startedAt + rule.maxMs, Math.max(startedAt + rule.minMs, aim));
}

/** One rest the native module may start by itself when Done is tapped on the previous alarm. */
export type ChainLink = RestAlarmRule & AlarmText & { nextIsRest: boolean };

/** The rests that directly follow `fromIndex`, stopping before the next active step (§1.3). */
export function restChain(plan: Plan, fromIndex: number): ChainLink[] {
  const steps = plan.recipe.steps;
  const chain: ChainLink[] = [];
  for (let i = fromIndex + 1; i < steps.length && steps[i]!.kind === 'wait'; i++) {
    chain.push({ ...restAlarmRule(plan, i), ...alarmText(plan, i), nextIsRest: steps[i + 1]?.kind === 'wait' });
  }
  return chain;
}

/** True when the rest is ranged and 5 more minutes keeps it within its longest length. */
export function snoozeAllowed(rule: RestAlarmRule, startedAt: Instant, at: Instant): boolean {
  return rule.ranged && at + ALARM_SNOOZE_MS <= startedAt + rule.maxMs;
}

export interface RingTimes {
  first: [Instant, Instant];
  repeat: [Instant, Instant];
  missedAt: Instant;
}

/** Rings for 2 minutes, again 5 minutes later for 2 minutes, then counts as missed. */
export function ringTimes(at: Instant): RingTimes {
  return { first: [at, at + 2 * MINUTE_MS], repeat: [at + 7 * MINUTE_MS, at + 9 * MINUTE_MS], missedAt: at + 9 * MINUTE_MS };
}

export interface AlarmPermissions {
  notifications: 'granted' | 'denied' | 'not-asked';
  exactAlarms: boolean;
  fullScreen: boolean;
}

export type AlertLevel = 'full' | 'alerts' | 'none';

/** Research R6: the full-screen permission does not lower the level. */
export function alertLevel(perms: AlarmPermissions): AlertLevel {
  if (perms.notifications !== 'granted') return 'none';
  return perms.exactAlarms ? 'full' : 'alerts';
}

/** Story 6: 30 minutes before the come-back time, and at it. */
export function startReminderTimes(comeBackAt: Instant): [Instant, Instant] {
  return [comeBackAt - 30 * MINUTE_MS, comeBackAt];
}
