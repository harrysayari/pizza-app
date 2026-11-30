import { describe, expect, it } from 'vitest';
import { POOLISH } from '../../src/domain/recipes';
import { buildIcs } from '../../src/domain/ics';
import { buildPlan, type Plan, type Request } from '../../src/domain/schedule';

const MIN = 60_000;
const NOW = new Date(2026, 10, 15, 10, 0).getTime();
const EXPORTED = Date.UTC(2026, 10, 15, 10, 0, 0);
const REQ: Request = { size: 14, pizzas: 4, day: '2026-11-21', time: 'dinner' };

const unfold = (ics: string): string[] => ics.replace(/\r\n[ \t]/g, '').split('\r\n');
const utc = (t: number): string => new Date(t).toISOString().replace(/[-:]/g, '').replace(/\.\d{3}Z$/, 'Z');

function events(ics: string): string[][] {
  const lines = unfold(ics);
  const out: string[][] = [];
  let cur: string[] | null = null;
  for (const l of lines) {
    if (l === 'BEGIN:VEVENT') cur = [];
    else if (l === 'END:VEVENT') {
      out.push(cur!);
      cur = null;
    } else if (cur) cur.push(l);
  }
  return out;
}
const prop = (ev: string[], name: string): string | undefined =>
  ev.find((l) => l.startsWith(`${name}:`) || l.startsWith(`${name};`))?.replace(/^[^:]*:/, '');

describe('buildIcs', () => {
  const plan = buildPlan(POOLISH, REQ, NOW);
  const ics = buildIcs(plan, EXPORTED);

  it('uses CRLF line endings only and ends with a CRLF', () => {
    expect(ics.endsWith('\r\n')).toBe(true);
    expect(ics.replace(/\r\n/g, '')).not.toMatch(/[\r\n]/);
  });

  it('has the calendar header and footer', () => {
    const lines = ics.split('\r\n');
    expect(lines[0]).toBe('BEGIN:VCALENDAR');
    expect(lines).toContain('VERSION:2.0');
    expect(lines).toContain('PRODID:-//Pizza Dough Planner//EN');
    expect(lines).toContain('CALSCALE:GREGORIAN');
    expect(lines[lines.length - 2]).toBe('END:VCALENDAR');
  });

  it('folds lines at 75 octets and unfolding restores the text', () => {
    const long: Plan = {
      ...plan,
      steps: plan.steps.map((s) => (s.id === 'poolish-rest-sealed' ? { ...s, instruction: 'é'.repeat(200) } : s)),
    };
    const out = buildIcs(long, EXPORTED);
    const enc = new TextEncoder();
    for (const l of out.split('\r\n')) expect(enc.encode(l).length).toBeLessThanOrEqual(75);
    expect(out).toMatch(/\r\n /);
    expect(unfold(out).some((l) => l.includes('é'.repeat(200)))).toBe(true);
  });

  // Spec 006 FR-016 to FR-018 (contracts/rest-end-ics.md): one event per rest, at its end.
  const waits = plan.steps.filter((st) => st.kind === 'wait');
  const nextOf = (id: string) => plan.steps[plan.steps.findIndex((st) => st.id === id) + 1];

  it('has one VEVENT per rest step, in plan order, and none for active steps', () => {
    expect(waits.map((w) => w.id)).toEqual([
      'poolish-rest-open', 'poolish-rest-sealed', 'poolish-fridge', 'poolish-warm', 'final-oil-rest', 'final-bulk', 'final-proof',
    ]);
    expect(events(ics)).toHaveLength(7);
  });

  it('gives each event a stable UID from the plan and the rest, never the spec 005 "-start" one', () => {
    const again = events(buildIcs(buildPlan(POOLISH, REQ, NOW), EXPORTED + 5 * MIN));
    const uids = events(ics).map((e) => prop(e, 'UID')!);
    expect(uids).toEqual(again.map((e) => prop(e, 'UID')!));
    waits.forEach((w, i) => expect(uids[i]).toMatch(new RegExp(`^[0-9a-f]{16}-${w.id}@pizza-dough-planner$`)));
    expect(uids.some((u) => u.includes('-start@'))).toBe(false);
    const other = events(buildIcs(buildPlan(POOLISH, { ...REQ, pizzas: 5 }, NOW), EXPORTED));
    expect(prop(other[0]!, 'UID')).not.toBe(uids[0]);
  });

  it('starts each event when its rest ends and lasts 5 minutes, all in UTC', () => {
    const evs = events(ics);
    waits.forEach((w, i) => {
      expect(prop(evs[i]!, 'DTSTAMP')).toBe('20261115T100000Z');
      expect(prop(evs[i]!, 'DTSTART')).toBe(utc(w.endAt));
      expect(prop(evs[i]!, 'DTEND')).toBe(utc(w.endAt + 5 * MIN));
    });
  });

  it('names the next step, or "time to bake" after the final proof, and is transparent', () => {
    const evs = events(ics);
    waits.forEach((w, i) => {
      const next = nextOf(w.id);
      expect(prop(evs[i]!, 'SUMMARY')).toBe(next ? `Pizza dough: ${next.title}` : 'Pizza dough: time to bake');
      expect(evs[i]).toContain('TRANSP:TRANSPARENT');
    });
    expect(prop(evs[0]!, 'SUMMARY')).toBe('Pizza dough: Seal it and rest');
  });

  it('describes the rest as over, with the next step and its amounts', () => {
    const evs = events(ics);
    waits.forEach((w, i) => expect(prop(evs[i]!, 'DESCRIPTION')).toMatch(/^Rest over\. /));
    const warm = evs[waits.findIndex((w) => w.id === 'poolish-warm')]!;
    expect(prop(warm, 'DESCRIPTION')).toMatch(/Next: Add the Manitoba flour/);
    expect(prop(warm, 'DESCRIPTION')).toMatch(/\d+ g manitoba/);
    expect(prop(evs.at(-1)!, 'DESCRIPTION')).toBe('Rest over. Time to bake.');
  });

  it('has exactly one alert per event, at its start, written relative to it', () => {
    const evs = events(ics);
    for (const ev of evs) {
      expect(ev.filter((l) => l.startsWith('TRIGGER'))).toEqual(['TRIGGER;RELATED=START:PT0S']);
      expect(ev.filter((l) => l === 'BEGIN:VALARM')).toHaveLength(1);
      expect(ev).toContain('ACTION:DISPLAY');
    }
    expect(ics).not.toContain('VALUE=DATE-TIME');
  });

  it('puts the last alert at the bake time', () => {
    expect(prop(events(ics).at(-1)!, 'DTSTART')).toBe(utc(plan.bakeAt));
  });

  it('does not change with progress: the same plan gives the same file', () => {
    expect(buildIcs(plan, EXPORTED)).toBe(buildIcs({ ...plan }, EXPORTED));
  });
});
