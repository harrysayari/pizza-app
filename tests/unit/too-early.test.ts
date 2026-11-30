import { describe, expect, it } from 'vitest';
import { POOLISH } from '@pizza/domain/recipes';
import { isTooEarly, longestPrepMinutes, minimumLeadMinutes, planPrepMinutes, plannedPrepMinutes, shortestPrepMinutes } from '@pizza/domain/earliest';
import { buildPlan } from '@pizza/domain/schedule';
import { buildIcs, buildStartReminderIcs, planId } from '@pizza/domain/ics';

const MIN = 60_000;
const at = (d: number, h: number, m = 0) => new Date(2026, 10, d, h, m).getTime();

describe('preparation time (spec 005)', () => {
  it('is 1283 min (21 hr 23 min) at the shortest: fridge 16 hr, proof 1 hr', () => {
    expect(shortestPrepMinutes(POOLISH)).toBe(1283);
  });

  it('is 1823 min (30 hr 23 min) at the longest: fridge 24 hr, proof 2 hr', () => {
    expect(longestPrepMinutes(POOLISH)).toBe(1823);
  });

  it('keeps the too-soon minimum and the planned length inside the range', () => {
    const plan = buildPlan(POOLISH, { size: 14, pizzas: 4, day: '2026-11-21', time: 'dinner' }, at(15, 10));
    const planned = (plan.bakeAt - plan.steps[0]!.startAt) / MIN;
    expect(planned).toBe(1793); // spec 009: a too-early plan uses the 24-hour fridge (was 1433)
    expect(shortestPrepMinutes(POOLISH)).toBeLessThanOrEqual(minimumLeadMinutes(POOLISH));
    expect(minimumLeadMinutes(POOLISH)).toBeLessThanOrEqual(planned);
    expect(planned).toBeLessThanOrEqual(longestPrepMinutes(POOLISH));
  });
});

describe('plannedPrepMinutes (spec 006 FR-013)', () => {
  it('is 1433 min, the planned preparation of the recipe', () => {
    expect(plannedPrepMinutes(POOLISH)).toBe(1433);
  });

  it('differs from the figure in the note since spec 009: a too-early plan takes 1793 min, about 30 hours', () => {
    const plan = buildPlan(POOLISH, { size: 14, pizzas: 4, day: '2026-11-21', time: 'dinner' }, at(15, 10));
    expect(planPrepMinutes(plan)).toBe(1793);
    expect(Math.round(planPrepMinutes(plan) / 60)).toBe(30);
  });
});

describe('isTooEarly (spec 005 FR-002)', () => {
  const bake = at(21, 19, 30);

  it('is false at exactly the longest preparation time and true one minute more', () => {
    expect(isTooEarly(POOLISH, bake - 1823 * MIN, bake)).toBe(false);
    expect(isTooEarly(POOLISH, bake - 1824 * MIN, bake)).toBe(true);
  });

  it('is false inside the window and true six days ahead', () => {
    expect(isTooEarly(POOLISH, bake - 1433 * MIN, bake)).toBe(false);
    expect(isTooEarly(POOLISH, at(15, 10), bake)).toBe(true);
  });

  it('counts real elapsed time, so a clock change does not move the boundary', () => {
    // Whatever the runner's zone, the test is on milliseconds: 1823 min of real time is never too early.
    const dstBake = new Date(2026, 2, 29, 19, 30).getTime();
    expect(isTooEarly(POOLISH, dstBake - 1823 * MIN, dstBake)).toBe(false);
    expect(isTooEarly(POOLISH, dstBake - 1823 * MIN - 1, dstBake)).toBe(true);
  });
});

// ---- US2: the start reminder file (contracts/start-reminder-ics.md) ----

const utc = (t: number): string => new Date(t).toISOString().replace(/[-:]/g, '').replace(/\.\d{3}Z$/, 'Z');
const unfold = (ics: string): string[] => ics.replace(/\r\n[ \t]/g, '').split('\r\n');

describe('buildStartReminderIcs (spec 005 FR-005, FR-006)', () => {
  const plan = buildPlan(POOLISH, { size: 14, pizzas: 4, day: '2026-11-21', time: 'dinner' }, at(15, 10));
  const exported = Date.UTC(2026, 10, 15, 10);
  const ics = buildStartReminderIcs(plan, exported);
  const lines = unfold(ics);
  const start = plan.steps[0]!.startAt;

  it('has exactly one event, at the first step, 15 min long', () => {
    expect(lines.filter((l) => l === 'BEGIN:VEVENT')).toHaveLength(1);
    expect(lines).toContain(`DTSTAMP:${utc(exported)}`);
    expect(lines).toContain(`DTSTART:${utc(start)}`);
    expect(lines).toContain(`DTEND:${utc(start + 15 * MIN)}`);
    expect(start).toBe(at(20, 13, 37)); // spec 009: Fri 1:37 pm (was 7:37 pm)
  });

  it('has two alerts relative to the start: 30 min before, then at the start', () => {
    const alarms = lines.join('\n').split('BEGIN:VALARM').slice(1).map((a) => a.split('END:VALARM')[0]!.split('\n'));
    expect(alarms).toHaveLength(2);
    expect(alarms[0]).toContain('TRIGGER;RELATED=START:-PT30M');
    expect(alarms[0]).toContain('DESCRIPTION:Pizza dough: start in 30 minutes.');
    expect(alarms[1]).toContain('TRIGGER;RELATED=START:PT0S');
    expect(alarms[1]).toContain('DESCRIPTION:Time to start your pizza dough.');
    for (const a of alarms) expect(a).toContain('ACTION:DISPLAY');
    // No fixed clock-time triggers: some calendars drop them on import.
    expect(lines.some((l) => l.includes('VALUE=DATE-TIME'))).toBe(false);
  });

  it('has the agreed summary, description and alarm text, and is not transparent', () => {
    expect(lines).toContain('SUMMARY:Pizza dough: time to start');
    expect(lines).toContain('DESCRIPTION:Open Pizza Dough Planner and start with: Mix the poolish.');
    expect(lines).toContain('DESCRIPTION:Time to start your pizza dough.');
    expect(lines.some((l) => l.startsWith('TRANSP'))).toBe(false);
  });

  it('has a stable UID that differs from every full-plan event UID', () => {
    const uid = `UID:${planId(plan)}-start@pizza-dough-planner`;
    expect(lines).toContain(uid);
    expect(unfold(buildStartReminderIcs(plan, exported + 60_000))).toContain(uid);
    const planUids = unfold(buildIcs(plan, exported)).filter((l) => l.startsWith('UID:'));
    expect(planUids).toHaveLength(7); // one per rest since spec 006
    expect(planUids).not.toContain(uid);
  });

  it('uses CRLF line endings, ends with one, and keeps lines within 75 octets', () => {
    expect(ics.endsWith('\r\n')).toBe(true);
    expect(ics.replace(/\r\n/g, '')).not.toMatch(/[\r\n]/);
    const enc = new TextEncoder();
    for (const l of ics.split('\r\n')) expect(enc.encode(l).length).toBeLessThanOrEqual(75);
    expect(lines[0]).toBe('BEGIN:VCALENDAR');
    expect(lines.at(-2)).toBe('END:VCALENDAR');
  });
});
