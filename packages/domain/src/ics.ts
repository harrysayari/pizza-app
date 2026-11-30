// iCalendar (RFC 5545) export of a plan: one event per rest end (spec 006), and the spec 005 start reminder.
// Pure: the export instant is a parameter. See specs/006-kitchen-simplification/contracts/rest-end-ics.md.

import { formatGrams } from './amounts';
import type { Plan, Step } from './schedule';
import type { Instant } from './time';

const CRLF = '\r\n';
const MINUTE_MS = 60_000;
const REST_END_EVENT_MINUTES = 5;
const MAX_OCTETS = 75;
const START_REMINDER_MINUTES = 15;
const START_REMINDER_EARLY_MINUTES = 30;

/** 32-bit FNV-1a with a seed, as 8 hex digits. */
function fnv1a(text: string, seed: number): string {
  let h = seed >>> 0;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h.toString(16).padStart(8, '0');
}

/** Stable id for a request and bake time, so re-adding the same plan updates events. */
export function planId(plan: Plan): string {
  const r = plan.request;
  const key = `${r.size}|${r.pizzas}|${r.day}|${r.time}|${plan.bakeAt}`;
  return fnv1a(key, 0x811c9dc5) + fnv1a(key, 0x01234567);
}

/** 20261121T193000Z */
function utc(instant: Instant): string {
  return new Date(instant).toISOString().replace(/[-:]/g, '').replace(/\.\d{3}Z$/, 'Z');
}

function escapeText(text: string): string {
  return text
    .replace(/\\/g, '\\\\')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,')
    .replace(/\r\n|\r|\n/g, '\\n');
}

/** UTF-8 octets of one code point. A lone surrogate counts 3, as TextEncoder writes it as U+FFFD. */
function octetsOf(ch: string): number {
  const cp = ch.codePointAt(0)!;
  return cp < 0x80 ? 1 : cp < 0x800 ? 2 : cp < 0x10000 ? 3 : 4;
}

/** Fold one logical line at 75 octets, never splitting a character. */
function fold(line: string): string {
  const parts: string[] = [];
  let cur = '';
  let octets = 0;
  let limit = MAX_OCTETS;
  for (const ch of line) {
    const n = octetsOf(ch);
    if (octets + n > limit) {
      parts.push(cur);
      cur = '';
      octets = 0;
      limit = MAX_OCTETS - 1; // the continuation space counts
    }
    cur += ch;
    octets += n;
  }
  parts.push(cur);
  return parts.join(CRLF + ' ');
}

function amountsText(step: Step): string {
  return step.amounts.map((a) => `${formatGrams(a.grams)} ${a.name.toLowerCase()}`).join(', ');
}

/** Spec 006: "Rest over. Next: <instruction>" with that step's amounts, or "Rest over. Time to bake." */
function describe(next: Step | undefined): string {
  if (!next) return 'Rest over. Time to bake.';
  const text = [`Rest over. Next: ${next.instruction}`];
  if (next.amounts.length > 0) text.push(amountsText(next));
  return text.join('\n');
}

/** One event when a rest ends: the moment the cook has to come back (spec 006 FR-016 to FR-018). */
function restEndLines(rest: Step, next: Step | undefined, id: string, stamp: string): string[] {
  const what = next ? next.title : 'time to bake';
  return [
    'BEGIN:VEVENT',
    `UID:${id}-${rest.id}@pizza-dough-planner`,
    `DTSTAMP:${stamp}`,
    `DTSTART:${utc(rest.endAt)}`,
    `DTEND:${utc(rest.endAt + REST_END_EVENT_MINUTES * MINUTE_MS)}`,
    `SUMMARY:${escapeText(`Pizza dough: ${what}`)}`,
    `DESCRIPTION:${escapeText(describe(next))}`,
    'TRANSP:TRANSPARENT',
    'BEGIN:VALARM',
    'ACTION:DISPLAY',
    `DESCRIPTION:${escapeText(next ? next.title : 'Time to bake')}`,
    'TRIGGER;RELATED=START:PT0S',
    'END:VALARM',
    'END:VEVENT',
  ];
}

/**
 * Add to calendar (spec 006, contracts/rest-end-ics.md): one event per rest, at the moment it ends, each with one
 * alert then. Active steps get no event: the cook is already in the kitchen for them.
 */
export function buildIcs(plan: Plan, exportedAt: Instant): string {
  const id = planId(plan);
  const stamp = utc(exportedAt);
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Pizza Dough Planner//EN',
    'CALSCALE:GREGORIAN',
    ...plan.steps.flatMap((s, i) => (s.kind === 'wait' ? restEndLines(s, plan.steps[i + 1], id, stamp) : [])),
    'END:VCALENDAR',
  ];
  return lines.map(fold).join(CRLF) + CRLF;
}

/**
 * Spec 005: one event at the plan's first step with alerts 30 min before and at the start, the reminder offered when it is too early to
 * start. Its UID ends in "-start", so it never clashes with the per-step events and adding it twice updates it.
 * See specs/005-too-early-reminder/contracts/start-reminder-ics.md.
 */
export function buildStartReminderIcs(plan: Plan, exportedAt: Instant): string {
  const first = plan.steps[0];
  if (!first) throw new RangeError('plan has no steps');
  const start = first.startAt;
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Pizza Dough Planner//EN',
    'CALSCALE:GREGORIAN',
    'BEGIN:VEVENT',
    `UID:${planId(plan)}-start@pizza-dough-planner`,
    `DTSTAMP:${utc(exportedAt)}`,
    `DTSTART:${utc(start)}`,
    `DTEND:${utc(start + START_REMINDER_MINUTES * MINUTE_MS)}`,
    `SUMMARY:${escapeText('Pizza dough: time to start')}`,
    `DESCRIPTION:${escapeText(`Open Pizza Dough Planner and start with: ${first.title}.`)}`,
    // Two alerts, written relative to the start (the most widely honoured form): 30 min ahead, then on time.
    'BEGIN:VALARM',
    'ACTION:DISPLAY',
    `DESCRIPTION:${escapeText('Pizza dough: start in 30 minutes.')}`,
    `TRIGGER;RELATED=START:-PT${START_REMINDER_EARLY_MINUTES}M`,
    'END:VALARM',
    'BEGIN:VALARM',
    'ACTION:DISPLAY',
    `DESCRIPTION:${escapeText('Time to start your pizza dough.')}`,
    'TRIGGER;RELATED=START:PT0S',
    'END:VALARM',
    'END:VEVENT',
    'END:VCALENDAR',
  ];
  return lines.map(fold).join(CRLF) + CRLF;
}
