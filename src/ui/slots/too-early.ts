// Spec 005 slot: the bake is further away than the longest the dough can take (fridge 24 hr, proof 2 hr), so
// starting now would over-rest it. A short line on the "when" question, and a note on the schedule that says
// when to come back. Copy: specs/005-too-early-reminder/contracts/ui-copy.md.

import { isTooEarly, planPrepMinutes } from '@pizza/domain/earliest';
import { buildStartReminderIcs, planId } from '@pizza/domain/ics';
import { formatClock, type Plan } from '@pizza/domain/schedule';
import { deliver } from '../../platform/calendar-file';
import { localDateOf, systemClock } from '../../platform/clock';
import { comeBackAt, getPlan } from '../../state/actions/plan';
import { markReminderAdded, reminderAdded } from '../../state/actions/reminder';
import { renderBanner } from '../components/banner';
import { icon } from '../components/icons';

const DAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'] as const;

// A failed hand-over is kept for this session only (FR-009), by plan, so a redraw keeps the message.
let failedFor: string | null = null;

/** "Friday at 7:37 pm" */
export function comeBackText(instant: number): string {
  return `${DAY_NAMES[new Date(instant).getDay()]} at ${formatClock(instant)}`;
}

/** The plan on screen is too early to start: its first step's start, else null. */
export function tooEarlyStart(plan: Plan | null, now: number = systemClock.now()): number | null {
  const first = plan?.steps[0];
  return plan && first && isTooEarly(plan.recipe, now, plan.bakeAt) ? first.startAt : null;
}

/**
 * On the "when" question: one line, no button, never blocks Make my plan (spec 005 FR-003a). Spec 006 FR-012:
 * shown as a warning, with an icon and the word "Warning" for screen readers.
 */
export function renderTooEarlyLine(): string | Node {
  const at = comeBackAt();
  if (at === null) return '';
  const p = document.createElement('p');
  p.className = 'warning-line';
  p.setAttribute('role', 'status');
  p.dataset.slot = 'too-early-line';
  p.insertAdjacentHTML('afterbegin', icon('warning'));
  const text = document.createElement('span');
  const hidden = document.createElement('span');
  hidden.className = 'sr-only';
  hidden.textContent = 'Warning: ';
  text.append(hidden, `Too early to start now: come back on ${comeBackText(at)}.`);
  p.append(text);
  return p;
}

/** On the schedule, directly under "Ready to bake …" (FR-003, FR-005, FR-007, FR-008). */
export function renderTooEarly(): string | Node {
  const plan = getPlan();
  const start = tooEarlyStart(plan);
  if (plan === null || start === null) return '';

  const id = planId(plan);
  const wrap = document.createElement('div');
  wrap.className = 'stack';
  wrap.dataset.slot = 'too-early';
  const when = comeBackText(start);
  const hours = Math.round(planPrepMinutes(plan) / 60); // spec 009 FR-005: this plan's preparation, "about 30 hours"

  const draw = (): void => {
    wrap.replaceChildren();
    if (reminderAdded(plan)) {
      wrap.append(
        renderBanner({ variant: 'ok', title: 'Reminder added to your calendar', body: `Come back on ${when} to start your dough.` }),
      );
      return;
    }
    const failed = failedFor === id;
    wrap.append(
      renderBanner({
        title: 'Too early to start',
        body: failed
          ? `Your device did not open the calendar file. Come back on ${when} to start your dough.`
          : `This dough takes about ${hours} hours, so starting now would leave it resting too long. Come back on ${when} to start. Do you want a calendar reminder?`,
        action: { label: failed ? 'Try again' : 'Yes, add a reminder', onClick: () => void add() },
      }),
    );
  };

  async function add(): Promise<void> {
    let ok = false;
    try {
      const file = buildStartReminderIcs(plan!, systemClock.now());
      ok = (await deliver(file, `pizza-dough-start-${localDateOf(start!)}.ics`)) !== 'failed';
    } catch {
      ok = false;
    }
    if (ok) {
      failedFor = null;
      markReminderAdded(plan!); // the store change redraws the screen
    } else {
      failedFor = id;
      draw();
    }
  }

  draw();
  return wrap;
}
