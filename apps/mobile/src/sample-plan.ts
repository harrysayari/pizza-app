// A ready-made plan to try the steps and alarms before the planning questions exist (Story 4).
// Shown only in builds made with EXPO_PUBLIC_SAMPLE_PLAN=1; it goes when the wizard arrives.
import { POOLISH } from '@pizza/domain/recipes';
import { buildPlan } from '@pizza/domain/schedule';
import { localDateOf } from '@pizza/domain/time';
import type { StepDeps } from './store/actions/steps';
import { startSteps } from './store/actions/steps';

export const SAMPLE_PLAN_ENABLED = process.env.EXPO_PUBLIC_SAMPLE_PLAN === '1';

/** 4 pizzas of 14 in for dinner the day after tomorrow, steps started. */
export function loadSamplePlan(deps: StepDeps): void {
  const now = deps.clock.now();
  const d = new Date(now);
  const day = localDateOf(new Date(d.getFullYear(), d.getMonth(), d.getDate() + 2, 12).getTime());
  const plan = buildPlan(POOLISH, { size: 14, pizzas: 4, day, time: 'dinner' }, now);
  deps.store.dispatch((s) => ({
    ...s,
    plan: { recipe: POOLISH.id, request: plan.request, bakeAt: plan.bakeAt, longRestMinutes: plan.longRestMinutes },
  }));
  startSteps(deps);
}
