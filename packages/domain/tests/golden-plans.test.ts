// @ts-nocheck -- uses node:crypto, node:fs and node:path, whose type packages are not installed (no new dependencies)
// Spec 007 SC-002: every request the wizard can make gives the same plan as before recipes became
// data. The fixture's `hashes` and `samples` were written once from the code before spec 007 and are
// never regenerated or edited. A later spec that changes plans on purpose records an amendment in
// `amendments` (new hashes and samples for the groups it changes only), written by running this file
// with GOLDEN_AMEND=<spec>; the amend mode refuses any change outside that spec's predicted set.
// Hashes keep it small; four full samples make a failure readable.
process.env.TZ = 'Australia/Sydney';

import { createHash } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { POOLISH } from '../src/recipes';
import { buildIcs, buildStartReminderIcs } from '../src/ics';
import { progressCrumbs, restLabel } from '../src/progress';
import { buildPlan, planParts, type Plan, type Request } from '../src/schedule';

const FIXTURE = fileURLToPath(new URL('./fixtures/golden-plans.json', import.meta.url));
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

/** `longRest` forces the long rest's length, for the spec 009 proof; otherwise the engine chooses it. */
let longRest: number | undefined;

function build(request: Request, now: number): Plan {
  return buildPlan(POOLISH, request, now, longRest === undefined ? {} : { longRestMinutes: longRest });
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

interface Amendment {
  spec: string;
  date: string;
  reason: string;
  hashes: Record<string, string>;
  samples: Record<string, unknown>;
}
interface Fixture {
  hashes: Record<string, string>;
  samples: Record<string, unknown>;
  amendments?: Amendment[];
}

/** Each group's expected value: the last amendment's entry for it, else the original. */
function expected(fixture: Fixture): { hashes: Record<string, string>; samples: Record<string, unknown> } {
  const hashes = { ...fixture.hashes };
  const samples = { ...fixture.samples };
  for (const a of fixture.amendments ?? []) {
    Object.assign(hashes, a.hashes);
    Object.assign(samples, a.samples);
  }
  return { hashes, samples };
}

const MINUTE = 60_000;

/** Minutes from the clock to the bake for a hash group key "<clock>/<size>/<day>/<time>". */
function availableFor(key: string): number {
  const [clock, , day, time] = key.split('/') as [string, string, string, string];
  const [y, m, d] = day.split('-').map(Number) as [number, number, number];
  const [hh, mm] = { lunch: [12, 30], early: [18, 0], dinner: [19, 30] }[time as (typeof TIMES)[number]]!;
  return Math.floor((new Date(y, m - 1, d, hh, mm).getTime() - CLOCKS[clock]!) / MINUTE);
}

/** The clock a sample's key starts with, and its request, for the samples above. */
const SAMPLE_AVAILABLE: Record<string, () => number> = {
  'ordinary/14x4/day3/dinner': () => availableFor(`ordinary/14/${offeredDays(CLOCKS.ordinary!)[2]}/dinner`),
  'ordinary/12x1/day7/lunch': () => availableFor(`ordinary/12/${offeredDays(CLOCKS.ordinary!)[6]}/lunch`),
  'evening/16x12/day1/lunch (too soon)': () => availableFor(`evening/16/${offeredDays(CLOCKS.evening!)[0]}/lunch`),
  'dstStart/14x2/day3/early': () => availableFor(`dstStart/14/${offeredDays(CLOCKS.dstStart!)[2]}/early`),
};

/** Each amending spec says which groups it may change, from the clock and request alone. */
const PREDICTED: Record<string, { reason: string; changes: (available: number) => boolean }> = {
  '009-longest-fridge-rest': {
    reason: 'long rest uses the longest length that fits (spec 009 FR-001)',
    // Plans with 1433 minutes (the planned preparation) or less keep the planned fridge or a shorter one.
    changes: (available) => available > 1433,
  },
};

function readFixture(): Fixture {
  return JSON.parse(readFileSync(FIXTURE, 'utf8')) as Fixture;
}

/** GOLDEN_AMEND=<spec>: record that spec's amendment, refusing any change it did not predict. */
function amend(spec: string, now: ReturnType<typeof compute>): never {
  const rule = PREDICTED[spec];
  if (!rule) throw new Error(`no predicted set for ${spec}`);
  const fixture = readFixture();
  const others = { ...fixture, amendments: (fixture.amendments ?? []).filter((a) => a.spec !== spec) };
  const want = expected(others);
  const hashes: Record<string, string> = {};
  const samples: Record<string, unknown> = {};
  const unexpected: string[] = [];
  for (const [key, hash] of Object.entries(now.hashes)) {
    if (hash === want.hashes[key]) continue;
    if (rule.changes(availableFor(key))) hashes[key] = hash;
    else unexpected.push(key);
  }
  for (const [key, sample] of Object.entries(now.samples)) {
    if (stable(sample) === stable(want.samples[key])) continue;
    if (rule.changes(SAMPLE_AVAILABLE[key]!())) samples[key] = sample;
    else unexpected.push(key);
  }
  if (unexpected.length > 0) throw new Error(`${spec} changed groups it did not predict: ${unexpected.join(', ')}`);
  const date = new Date().toISOString().slice(0, 10);
  const amendments = [...(others.amendments ?? []), { spec, date, reason: rule.reason, hashes, samples }];
  writeFileSync(FIXTURE, JSON.stringify({ ...fixture, amendments }, null, 1) + '\n');
  throw new Error(`amendment written for ${spec} (${Object.keys(hashes).length} groups), re-run without GOLDEN_AMEND`);
}

describe('golden plans (spec 007 SC-002)', () => {
  it('matches the plans from before recipes became data, plus recorded amendments', () => {
    const now = compute();
    if (!existsSync(FIXTURE)) {
      writeFileSync(FIXTURE, JSON.stringify(now, null, 1) + '\n');
      throw new Error('fixture written, re-run');
    }
    const spec = process.env.GOLDEN_AMEND;
    if (spec) amend(spec, now);
    const want = expected(readFixture());
    expect(now.samples).toEqual(want.samples);
    expect(now.hashes).toEqual(want.hashes);
  });
});

describe('spec 009 amendment: only the fridge got longer (research R4)', () => {
  const fixture = existsSync(FIXTURE) ? readFixture() : { hashes: {}, samples: {} };
  const amendment = fixture.amendments?.find((a) => a.spec === '009-longest-fridge-rest');

  it.skipIf(!amendment)('changes exactly the groups with more than 1433 minutes to the bake', () => {
    const predicted = Object.keys(fixture.hashes).filter((k) => availableFor(k) > 1433).sort();
    expect(Object.keys(amendment!.hashes).sort()).toEqual(predicted);
    expect(predicted).toHaveLength(234);
    for (const k of predicted) expect(amendment!.hashes[k]).not.toBe(fixture.hashes[k]);
  });

  it.skipIf(!amendment)('gives each changed group the original plan when built with the old 1080-minute fridge', () => {
    longRest = 1080;
    try {
      const old = compute();
      for (const k of Object.keys(amendment!.hashes)) expect(old.hashes[k], k).toBe(fixture.hashes[k]);
      for (const k of Object.keys(amendment!.samples)) expect(old.samples[k], k).toEqual(fixture.samples[k]);
    } finally {
      longRest = undefined;
    }
  });

  it.skipIf(!amendment)("sets each changed group's fridge to the time to the bake minus 353, within 960 to 1440", () => {
    for (const k of Object.keys(amendment!.hashes)) {
      const [clock, size, day, time] = k.split('/') as [string, string, string, (typeof TIMES)[number]];
      const plan = build({ size: Number(size) as Request['size'], pizzas: 1, day, time }, CLOCKS[clock]!);
      expect(plan.longRestMinutes, k).toBe(Math.max(960, Math.min(1440, availableFor(k) - 353)));
    }
  });

  it.runIf(!amendment)('waits for GOLDEN_AMEND=009-longest-fridge-rest to record the amendment', () => {
    expect(amendment).toBeUndefined();
  });
});
