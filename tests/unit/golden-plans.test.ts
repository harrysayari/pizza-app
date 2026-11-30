// @ts-nocheck -- uses node:crypto, node:fs and node:path, whose type packages are not installed (no new dependencies)
// Spec 007 SC-002: every request the wizard can make gives the same plan as before recipes became
// data. The fixture was written once from the code before the change and must never be regenerated
// during spec 007. Hashes keep it small; four full samples make a failure readable.
process.env.TZ = 'Australia/Sydney';

import { createHash } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { POOLISH } from '../../src/domain/recipes';
import { buildIcs, buildStartReminderIcs } from '../../src/domain/ics';
import { progressCrumbs, restLabel } from '../../src/domain/progress';
import { buildPlan, planParts, type Plan, type Request } from '../../src/domain/schedule';

const FIXTURE = resolve(process.cwd(), 'tests/unit/fixtures/golden-plans.json');
const EXPORTED = Date.UTC(2026, 0, 1, 0, 0, 0);
const SIZES = [12, 14, 16] as const;
const TIMES = ['lunch', 'early', 'dinner'] as const;

/** Ordinary morning, too-soon evening, the week Sydney starts daylight saving, the week it ends. */
const CLOCKS: Record<string, number> = {
  ordinary: new Date(2026, 10, 18, 9, 0).getTime(),
  evening: new Date(2026, 10, 18, 21, 0).getTime(),
  dstStart: new Date(2026, 9, 1, 9, 0).getTime(),
  dstEnd: new Date(2027, 3, 1, 21, 0).getTime(),
};

function offeredDays(now: number): string[] {
  const d = new Date(now);
  return Array.from({ length: 7 }, (_, k) => {
    const x = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1 + k);
    return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`;
  });
}

/** The plan as the code before spec 007 shaped it: no recipe reference, the long rest as fridgeMinutes. */
function legacyPlan(plan: Plan): Record<string, unknown> {
  const { recipe: _recipe, longRestMinutes, ...rest } = plan as Plan & { recipe?: unknown; longRestMinutes?: number };
  return longRestMinutes === undefined ? rest : { ...rest, fridgeMinutes: longRestMinutes };
}

function stable(value: unknown): string {
  return JSON.stringify(value, (_k, v: unknown) =>
    v && typeof v === 'object' && !Array.isArray(v)
      ? Object.fromEntries(Object.entries(v as Record<string, unknown>).sort(([a], [b]) => a.localeCompare(b)))
      : v,
  );
}

function snapshot(plan: Plan): unknown {
  return {
    plan: legacyPlan(plan),
    parts: planParts(plan).map((p) => ({ ...p, steps: p.steps.map((s) => s.id) })),
    crumbs: Array.from({ length: plan.steps.length + 1 }, (_, i) => progressCrumbs(plan, i)),
    rest: plan.steps.map((_, i) => restLabel(plan, i, null)),
    ics: buildIcs(plan, EXPORTED),
    reminder: buildStartReminderIcs(plan, EXPORTED),
  };
}

function build(request: Request, now: number): Plan {
  return buildPlan(POOLISH, request, now);
}

function compute(): { hashes: Record<string, string>; samples: Record<string, unknown> } {
  const hashes: Record<string, string> = {};
  for (const [clock, now] of Object.entries(CLOCKS)) {
    for (const size of SIZES) {
      for (const day of offeredDays(now)) {
        for (const time of TIMES) {
          const all = Array.from({ length: 12 }, (_, i) => snapshot(build({ size, pizzas: i + 1, day, time }, now)));
          hashes[`${clock}/${size}/${day}/${time}`] = createHash('sha256').update(stable(all)).digest('hex');
        }
      }
    }
  }
  const o = CLOCKS.ordinary!;
  const e = CLOCKS.evening!;
  const samples = {
    'ordinary/14x4/day3/dinner': snapshot(build({ size: 14, pizzas: 4, day: offeredDays(o)[2]!, time: 'dinner' }, o)),
    'ordinary/12x1/day7/lunch': snapshot(build({ size: 12, pizzas: 1, day: offeredDays(o)[6]!, time: 'lunch' }, o)),
    'evening/16x12/day1/lunch (too soon)': snapshot(build({ size: 16, pizzas: 12, day: offeredDays(e)[0]!, time: 'lunch' }, e)),
    'dstStart/14x2/day3/early': snapshot(build({ size: 14, pizzas: 2, day: offeredDays(CLOCKS.dstStart!)[2]!, time: 'early' }, CLOCKS.dstStart!)),
  };
  return { hashes, samples: JSON.parse(stable(samples)) as Record<string, unknown> };
}

describe('golden plans (spec 007 SC-002)', () => {
  it('matches the plans from before recipes became data', () => {
    const now = compute();
    if (!existsSync(FIXTURE)) {
      writeFileSync(FIXTURE, JSON.stringify(now, null, 1) + '\n');
      throw new Error('fixture written, re-run');
    }
    const want = JSON.parse(readFileSync(FIXTURE, 'utf8')) as typeof now;
    expect(now.samples).toEqual(want.samples);
    expect(now.hashes).toEqual(want.hashes);
  });
});
