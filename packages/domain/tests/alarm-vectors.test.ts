// @ts-nocheck -- uses node:fs and node:url, whose type packages are not installed (no new dependencies)
// Spec 008 T021 (alarm-module.md, research R7): the alarm clamp as vectors that the Kotlin module's
// tests read, so both sides ring at the same moment. Written once with ALARM_VECTORS_WRITE=1 and
// reviewed; a normal run checks the engine still gives every committed vector.
process.env.TZ = 'Australia/Sydney';

import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { alarmAt, restAlarmRule } from '../src/alarm-timing';
import { POOLISH } from '../src/recipes';
import { buildPlan } from '../src/schedule';

const FILE = fileURLToPath(new URL('./fixtures/alarm-vectors.json', import.meta.url));
const MIN = 60_000;
const NOW = new Date(2026, 10, 15, 10, 0).getTime(); // Sun 15 Nov 2026, 10:00
const SHIFTS = [-480, -180, -45, 0, 20, 45, 480, 540]; // minutes from the planned start

function vectors() {
  const plan = buildPlan(POOLISH, { size: 14, pizzas: 4, day: '2026-11-21', time: 'dinner' }, NOW);
  const out = [];
  plan.steps.forEach((s, i) => {
    if (s.kind !== 'wait') return;
    const rule = restAlarmRule(plan, i);
    for (const shift of SHIFTS) {
      const startedAt = s.startAt + shift * MIN;
      out.push({ rule, startedAt, alarmAt: alarmAt(rule, startedAt) });
    }
  });
  return out;
}

describe('alarm vectors for the native module', () => {
  it('match the committed fixture', () => {
    const now = vectors();
    if (process.env.ALARM_VECTORS_WRITE === '1') writeFileSync(FILE, JSON.stringify(now, null, 1) + '\n');
    expect(JSON.parse(readFileSync(FILE, 'utf8'))).toEqual(now);
  });

  it('keep every alarm within its rest range', () => {
    for (const v of JSON.parse(readFileSync(FILE, 'utf8'))) {
      expect(v.alarmAt - v.startedAt).toBeGreaterThanOrEqual(v.rule.minMs);
      expect(v.alarmAt - v.startedAt).toBeLessThanOrEqual(v.rule.maxMs);
    }
  });
});
