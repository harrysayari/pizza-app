// Spec 008 T052 (research R7, contracts/alarm-module.md, contracts/deep-links.md): what the alarm
// did while the app was closed or in the background, replayed into the store. Done on an alarm
// started the next rest at the tap (the module set its alarm with the engine's clamp), 5 more
// minutes moved the alarm, and the ring cycle rang or ended missed. Each entry changes `progress`
// exactly as the in-app action would, nothing is scheduled again, and the applied entries are
// cleared. Links from the alarm and its notifications drain the journal before they open a screen.
import { alarmAt, restAlarmRule } from '@pizza/domain/alarm-timing';
import type { Plan } from '@pizza/domain/schedule';
import type { Instant } from '@pizza/domain/time';
import type { JournalEntry } from '../../../modules/dough-alarm';
import { planOf, type AppState, type Progress } from '../state';
import { openStartRoute } from './start-alarm';
import { markRang, UNDO_MS, type StepDeps } from './steps';

function applyEntry(plan: Plan, progress: Progress, e: JournalEntry): Progress {
  const step = plan.steps[progress.current];
  const running = progress.running;
  if (step === undefined || step.id !== e.stepId || running === undefined || running.stepId !== e.stepId) return progress;
  switch (e.type) {
    case 'rang':
    case 'missed':
      // As markRang: the rest rang at that moment.
      return running.rangAt === undefined ? { ...progress, running: { ...running, rangAt: e.at } } : progress;
    case 'snooze':
      // As moreMinutes: the alarm moved, not rung yet.
      return {
        ...progress,
        running: { stepId: running.stepId, startedAt: running.startedAt, alarmAt: e.alarmAt, snoozes: running.snoozes + 1 },
      };
    case 'done': {
      // As done at the tap: the step marked, the next rest running from the tap, Undo for 60 s.
      const index = progress.current + 1;
      const next: Progress = { current: index, doneAt: { ...progress.doneAt, [e.stepId]: e.at } };
      const nextStep = plan.steps[index];
      if (nextStep?.kind === 'wait') {
        next.running = { stepId: nextStep.id, startedAt: e.at, alarmAt: alarmAt(restAlarmRule(plan, index), e.at), snoozes: 0 };
      }
      next.undo = { stepId: e.stepId, until: e.at + UNDO_MS, restore: running };
      return next;
    }
  }
}

/** The state with every entry after `journalSeq` applied in order; the same state when none is new. */
export function applyJournal(state: AppState, entries: readonly JournalEntry[], now: Instant): AppState {
  const fresh = entries.filter((e) => e.seq > state.journalSeq).sort((a, b) => a.seq - b.seq);
  if (fresh.length === 0) return state;
  const plan = planOf(state, now);
  let progress = state.progress;
  if (plan !== null && progress !== undefined) for (const e of fresh) progress = applyEntry(plan, progress, e);
  const next: AppState = { ...state, journalSeq: fresh[fresh.length - 1]!.seq };
  if (progress !== undefined) next.progress = progress;
  return next;
}

/** On start, on resume and on each journal event: read, apply, clear. Safe to run twice at once. */
export async function drainJournal(deps: StepDeps): Promise<void> {
  const entries = await deps.alarm.readJournal(deps.store.getState().journalSeq);
  if (entries.length === 0) return;
  deps.store.dispatch((s) => applyJournal(s, entries, deps.clock.now()));
  await deps.alarm.clearJournal(deps.store.getState().journalSeq);
}

/** FR-025 on screen, unless the alarm already rang for this rest (the journal says so). */
export async function markRangAfterJournal(deps: StepDeps): Promise<void> {
  await drainJournal(deps);
  await markRang(deps);
}

type Route = { kind: 'step'; stepId: string } | { kind: 'schedule' } | { kind: 'start' };

function parseLink(url: string): Route | null {
  const step = /^doughplanner:\/\/step\/([^/?#]+)\/?$/.exec(url);
  if (step !== null) return { kind: 'step', stepId: decodeURIComponent(step[1]!) };
  if (/^doughplanner:\/\/schedule\/?$/.test(url)) return { kind: 'schedule' };
  if (/^doughplanner:\/\/start\/?$/.test(url)) return { kind: 'start' };
  return null;
}

function routeTo(s: AppState, route: Exclude<Route, { kind: 'start' }>, now: Instant): AppState {
  const firstQuestion: AppState = { ...s, screen: 'wizard', wizard: { ...s.wizard, slide: 1 } };
  const plan = planOf(s, now);
  if (plan === null) return firstQuestion;
  if (route.kind === 'schedule') return { ...s, screen: 'schedule' };
  if (!plan.steps.some((step) => step.id === route.stepId)) return firstQuestion;
  // Steps before the current one are done and none after it is, so the linked step is the current
  // one unless it is done: either way the steps screen opens on the current step.
  if (s.progress === undefined) return { ...s, screen: 'schedule' };
  return { ...s, screen: 'steps' };
}

/** contracts/deep-links.md: `doughplanner://step/<stepId>`, `doughplanner://schedule` and (spec 011) `doughplanner://start`. */
export async function openLink(deps: StepDeps, url: string): Promise<void> {
  const route = parseLink(url);
  if (route === null) return;
  await drainJournal(deps);
  if (route.kind === 'start') return openStartRoute(deps);
  deps.store.dispatch((s) => routeTo(s, route, deps.clock.now()));
}
