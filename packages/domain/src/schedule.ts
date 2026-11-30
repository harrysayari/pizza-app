// Back-timed schedule. Pure: no DOM, no storage, no real clock. Callers pass `now`.
// Durations add as absolute milliseconds, so daylight-saving changes never alter a step's length.

import { ballGrams, scaleIngredients, type Ingredient } from './amounts';
import { TIME_CHOICES, type PizzaSize, type TimeChoiceId } from './choices';
import { isLongWait, longRestStep, type Recipe, type StepKind } from './recipe';
import { earliestReady, minimumLeadMinutes } from './earliest';
import { localDateOf, type Instant } from './time';

const MINUTE_MS = 60_000;

export interface Request {
  size: PizzaSize;
  /** Integer 1 to 12. */
  pizzas: number;
  /** Local date, YYYY-MM-DD: tomorrow or one of the next six days after that. */
  day: string;
  time: TimeChoiceId;
}

export interface Step {
  id: string;
  title: string;
  instruction: string;
  kind: StepKind;
  startAt: Instant;
  endAt: Instant;
  amounts: Ingredient[];
  long: boolean;
  usesBallWeight: boolean;
  doneAt: Instant | null;
}

export interface Plan {
  /** The recipe the plan was built from. Saved data stores only its id. */
  recipe: Recipe;
  request: Request;
  bakeAt: Instant;
  ballGrams: number;
  totalGrams: number;
  /** Minutes given to the recipe's long rest (the fridge, for poolish); 0 when it has none. */
  longRestMinutes: number;
  steps: Step[];
  status: 'ok' | 'tooSoon';
  /** Set when `status` is `tooSoon` (earliest.ts), otherwise null. */
  earliest: { day: string; time: TimeChoiceId } | null;
}

export interface BuildOptions {
  longRestMinutes?: number;
}

export { minimumLeadMinutes };

function parseDay(day: string): { y: number; m: number; d: number } {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(day);
  if (!match) throw new RangeError(`day must be YYYY-MM-DD, got "${day}"`);
  const y = Number(match[1]);
  const m = Number(match[2]);
  const d = Number(match[3]);
  const check = new Date(y, m - 1, d);
  if (check.getFullYear() !== y || check.getMonth() !== m - 1 || check.getDate() !== d) {
    throw new RangeError(`day is not a real date: "${day}"`);
  }
  return { y, m, d };
}

/** Local calendar days from the date of `now` to `day` (DST-safe: compares calendar dates). */
function daysAhead(now: Instant, day: { y: number; m: number; d: number }): number {
  const n = new Date(now);
  const a = Date.UTC(n.getFullYear(), n.getMonth(), n.getDate());
  const b = Date.UTC(day.y, day.m - 1, day.d);
  return Math.round((b - a) / 86_400_000);
}

function validate(recipe: Recipe, request: Request, now: Instant, opts: BuildOptions): { y: number; m: number; d: number } {
  if (!(request.size in recipe.ballGrams)) throw new RangeError(`size must be 12, 14 or 16, got ${request.size}`);
  if (!Number.isInteger(request.pizzas) || request.pizzas < 1 || request.pizzas > 12) {
    throw new RangeError(`pizzas must be an integer from 1 to 12, got ${request.pizzas}`);
  }
  if (!TIME_CHOICES.some((t) => t.id === request.time)) {
    throw new RangeError(`unknown time choice "${request.time}"`);
  }
  const day = parseDay(request.day);
  const ahead = daysAhead(now, day);
  if (ahead < 1 || ahead > 7) throw new RangeError('day must be tomorrow or one of the next six days after it');
  const f = opts.longRestMinutes;
  if (f !== undefined) {
    const rest = longRestStep(recipe);
    if (rest === null) throw new RangeError(`recipe "${recipe.id}" has no long rest to set`);
    const [lo, hi] = rest.range ?? [rest.minutes, rest.minutes];
    if (!Number.isInteger(f) || f < lo || f > hi) {
      throw new RangeError(`longRestMinutes must be an integer from ${lo} to ${hi}`);
    }
  }
  return day;
}

export function buildPlan(recipe: Recipe, request: Request, now: Instant, opts: BuildOptions = {}): Plan {
  const day = validate(recipe, request, now, opts);
  const choice = TIME_CHOICES.find((t) => t.id === request.time)!;
  const [hh, mm] = choice.time.split(':').map(Number) as [number, number];
  const bakeAt = new Date(day.y, day.m - 1, day.d, hh, mm).getTime();

  // Spec 009 FR-001: the long rest (poolish: the fridge, 960 to 1440) takes the longest length in its
  // range that fits the time to the bake, so the first step starts now; only at the top of the range does
  // the start move later. It never goes below the range's low end (a too-soon request). An explicit
  // longRestMinutes is used as given.
  const rest = longRestStep(recipe);
  const available = Math.floor((bakeAt - now) / MINUTE_MS);
  let longRestMinutes = 0;
  if (rest !== null) {
    const [low, high] = rest.range ?? [rest.minutes, rest.minutes];
    const fixedMinutes = minimumLeadMinutes(recipe) - low;
    longRestMinutes = opts.longRestMinutes ?? Math.max(low, Math.min(high, available - fixedMinutes));
  }
  const ball = ballGrams(recipe, request.size);
  const totalGrams = request.pizzas * ball;
  const scaled = scaleIngredients(recipe, totalGrams);

  // Back-time from bakeAt: the last step ends exactly there, each earlier step ends where the next starts.
  const steps: Step[] = [];
  let end = bakeAt;
  for (let i = recipe.steps.length - 1; i >= 0; i--) {
    const r = recipe.steps[i]!;
    const minutes = r.id === recipe.longRest ? longRestMinutes : r.minutes;
    const startAt = end - minutes * MINUTE_MS;
    steps.unshift({
      id: r.id,
      title: r.title,
      instruction: r.instruction,
      kind: r.kind,
      startAt,
      endAt: end,
      amounts: scaled.filter((ing) => r.uses.includes(ing.id)),
      long: isLongWait({ kind: r.kind, minutes }),
      usesBallWeight: r.usesBallWeight === true,
      doneAt: null,
    });
    end = startAt;
  }

  const tooSoon = bakeAt - now < minimumLeadMinutes(recipe) * MINUTE_MS;
  const earliest = tooSoon ? earliestReady(recipe, now, localDateOf(now)) : null;
  return {
    recipe,
    request: { ...request },
    bakeAt,
    ballGrams: ball,
    totalGrams,
    longRestMinutes,
    steps,
    status: tooSoon ? 'tooSoon' : 'ok',
    earliest: earliest ? { day: earliest.day, time: earliest.time.id } : null,
  };
}

// ---- Display helpers (pure; local time zone of the runtime) ----

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const;

/** "7:25 pm" */
export function formatClock(instant: Instant): string {
  const d = new Date(instant);
  const h = d.getHours();
  const m = String(d.getMinutes()).padStart(2, '0');
  return `${h % 12 === 0 ? 12 : h % 12}:${m} ${h < 12 ? 'am' : 'pm'}`;
}

/** "Fri" */
export function formatWeekday(instant: Instant): string {
  return WEEKDAYS[new Date(instant).getDay()]!;
}

/** "15 min", "1 hr", "1 hr 30 min", "18 hr" */
export function formatDuration(minutes: number): string {
  if (minutes < 60) return `${minutes} min`;
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return m === 0 ? `${h} hr` : `${h} hr ${m} min`;
}

/** A recipe part's id (poolish: 'poolish', 'rest-poolish', 'make-dough', 'rest-dough'). */
export type PartId = string;

export interface PlanPart {
  id: PartId;
  title: string;
  /** One short line saying what happens in this part. */
  note: string;
  steps: Step[];
  startAt: Instant;
  endAt: Instant;
  /** Whole minutes from the first step's start to the last step's end. */
  minutes: number;
}

/** The plan in its recipe's parts for the schedule screen (FR-041; four for poolish), each with its own total time. */
export function planParts(plan: Plan): PlanPart[] {
  const parts: PlanPart[] = [];
  let from = 0;
  // Each part ends at the step named in `last`; the steps are never copied or changed.
  for (const def of plan.recipe.parts) {
    const at = plan.steps.findIndex((s) => s.id === def.last);
    if (at < from) continue;
    const steps = plan.steps.slice(from, at + 1);
    from = at + 1;
    const first = steps[0];
    const last = steps.at(-1);
    if (!first || !last) continue;
    parts.push({
      id: def.id,
      title: def.title,
      note: def.note,
      steps,
      startAt: first.startAt,
      endAt: last.endAt,
      minutes: Math.round((last.endAt - first.startAt) / 60_000),
    });
  }
  return parts;
}
