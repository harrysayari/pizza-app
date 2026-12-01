import { describe, expect, it } from 'vitest';
import { alarmText, formatDayWords, formatSpokenDuration, missedTitle, restScreenSentence } from '../src/alarm-copy';
import { POOLISH } from '../src/recipes';
import { buildPlan } from '../src/schedule';
import { SAMPLE } from './helpers/sample-recipe';

// Spec 008 contracts/alarm-copy.md, as approved by the owner on 2026-11-30 (T019).
declare const process: { env: Record<string, string | undefined> };
process.env.TZ = 'Australia/Sydney';

const MIN = 60_000;
const at = (d: number, h: number, m: number): number => new Date(2026, 10, d, h, m).getTime(); // November 2026
const step = (id: string) => POOLISH.steps.find((s) => s.id === id)!;
const plan = buildPlan(POOLISH, { size: 14, pizzas: 4, day: '2026-11-21', time: 'dinner' }, at(15, 10, 0));
const idx = (id: string): number => plan.steps.findIndex((s) => s.id === id);

describe('formatSpokenDuration', () => {
  it('spells durations out for sentences and screen readers', () => {
    expect(formatSpokenDuration(1)).toBe('1 minute');
    expect(formatSpokenDuration(15)).toBe('15 minutes');
    expect(formatSpokenDuration(60)).toBe('1 hour');
    expect(formatSpokenDuration(61)).toBe('1 hour 1 minute');
    expect(formatSpokenDuration(90)).toBe('1 hour 30 minutes');
    expect(formatSpokenDuration(120)).toBe('2 hours');
    expect(formatSpokenDuration(1440)).toBe('24 hours');
    expect(formatSpokenDuration(80)).toBe('1 hour 20 minutes');
  });
});

describe('formatDayWords', () => {
  const now = at(20, 19, 40); // Friday
  it('says today, tomorrow, or the full weekday beyond tomorrow', () => {
    expect(formatDayWords(at(20, 23, 59), now)).toBe('today');
    expect(formatDayWords(at(21, 0, 0), now)).toBe('tomorrow');
    expect(formatDayWords(at(21, 14, 55), now)).toBe('tomorrow');
    expect(formatDayWords(at(22, 9, 0), now)).toBe('on Sunday');
    expect(formatDayWords(at(26, 9, 0), now)).toBe('on Thursday');
  });

  it('counts calendar days across the end of daylight saving', () => {
    // Sydney leaves daylight saving on Sun 4 Apr 2027 at 3:00 am.
    const sat = new Date(2027, 3, 3, 20, 0).getTime();
    expect(formatDayWords(new Date(2027, 3, 4, 23, 30).getTime(), sat)).toBe('tomorrow');
    expect(formatDayWords(new Date(2027, 3, 5, 0, 30).getTime(), sat)).toBe('on Monday');
  });
});

describe('restScreenSentence', () => {
  const now = at(20, 19, 40);

  it('gives the time left and the clock for rests of 2 hours or less', () => {
    expect(restScreenSentence(step('poolish-rest-open'), at(20, 19, 55), now)).toBe(
      "Leave it uncovered at room temperature. I'll ring you in 15 minutes, at 7:55 pm.",
    );
    expect(restScreenSentence(step('final-proof'), now + 120 * MIN, now)).toBe(
      "Leave the balls covered. I'll ring you in 2 hours, at 9:40 pm.",
    );
    expect(restScreenSentence(step('final-proof'), now + 90 * MIN, now)).toBe(
      "Leave the balls covered. I'll ring you in 1 hour 30 minutes, at 9:10 pm.",
    );
  });

  it('rounds the time left up to the whole minute', () => {
    expect(restScreenSentence(step('poolish-rest-open'), at(20, 19, 55), now + 30_000)).toMatch(/in 15 minutes, at 7:55 pm/);
  });

  it('gives the day and the clock for longer rests', () => {
    expect(restScreenSentence(step('poolish-fridge'), at(21, 14, 55), now)).toBe(
      "Put the sealed poolish in the fridge. I'll ring you tomorrow at 2:55 pm.",
    );
    expect(restScreenSentence(step('poolish-fridge'), at(20, 23, 0), at(20, 7, 0))).toBe(
      "Put the sealed poolish in the fridge. I'll ring you today at 11:00 pm.",
    );
    expect(restScreenSentence(step('poolish-fridge'), at(22, 9, 0), now)).toBe(
      "Put the sealed poolish in the fridge. I'll ring you on Sunday at 9:00 am.",
    );
  });

  it('says alert instead of ring at level "alerts"', () => {
    expect(restScreenSentence(step('poolish-rest-open'), at(20, 19, 55), now, 'alerts')).toBe(
      "Leave it uncovered at room temperature. I'll send you an alert in 15 minutes, at 7:55 pm.",
    );
    expect(restScreenSentence(step('poolish-fridge'), at(21, 14, 55), now, 'alerts')).toBe(
      "Put the sealed poolish in the fridge. I'll send you an alert tomorrow at 2:55 pm.",
    );
  });

  it('asks to keep the app open at level "none"', () => {
    expect(restScreenSentence(step('poolish-rest-open'), at(20, 19, 55), now, 'none')).toBe(
      'Leave it uncovered at room temperature. Keep the app open: it rings at 7:55 pm.',
    );
  });

  it('refuses a step with no rest words', () => {
    expect(() => restScreenSentence(step('poolish-mix'), at(20, 19, 55), now)).toThrow(/poolish-mix/);
  });
});

describe('alarmText', () => {
  it('gives every poolish rest its approved title and body', () => {
    const texts = plan.steps.map((s, i) => (s.kind === 'wait' ? [s.id, alarmText(plan, i)] : null)).filter(Boolean);
    expect(texts).toEqual([
      ['poolish-rest-open', { title: 'Uncovered rest is over.', body: 'Next: seal it and rest 1 hour.' }],
      ['poolish-rest-sealed', { title: 'Sealed rest is over.', body: 'Next: put it in the fridge.' }],
      ['poolish-fridge', { title: 'Fridge rest is over.', body: 'Next: take the poolish out of the fridge.' }],
      ['poolish-warm', { title: 'Poolish is ready.', body: 'Next: add the flours.' }],
      ['final-oil-rest', { title: 'The dough has rested.', body: 'Next: form a smooth ball.' }],
      ['final-bulk', { title: 'The dough has risen.', body: 'Next: cut into balls.' }],
      ['final-proof', { title: 'Your dough balls are ready.', body: 'Your dough is ready to bake.' }],
    ]);
  });

  it('says what comes next for a rest that is not the last step', () => {
    const p = buildPlan(SAMPLE, { size: 14, pizzas: 2, day: '2026-11-21', time: 'dinner' }, at(15, 10, 0));
    expect(alarmText(p, 3)).toEqual({ title: 'Proof is over.', body: 'Next: stretch and top.' });
  });

  it('refuses an active step', () => {
    expect(() => alarmText(plan, idx('final-flours'))).toThrow(/final-flours/);
  });
});

describe('missedTitle', () => {
  // Story 7 (FR-034): the missed notice's first part, the same words the module writes (AlarmWords).
  it('drops the full stop and says how long ago, in whole minutes, at least 1', () => {
    const end = at(19, 18, 15);
    expect(missedTitle('Uncovered rest is over.', end, end + 12 * MIN + 59_000)).toBe('Uncovered rest is over (12 minutes ago).');
    expect(missedTitle('The dough has risen.', end, end + 80 * MIN)).toBe('The dough has risen (1 hour 20 minutes ago).');
    expect(missedTitle('Uncovered rest is over.', end, end + 10_000)).toBe('Uncovered rest is over (1 minute ago).');
  });
});
