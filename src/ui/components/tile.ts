// Feature 004: the Tile, one component for every single choice (size, number, day, time of day).
// A tile group is a radio group: exactly one selected, arrow keys move within it, and the selected tile shows a
// tick as well as a heavier edge. Markup follows specs/004-minimal-visual-refresh/contracts/design-system-v2.md.

import { PIZZA_SIZES, TIME_CHOICES, type PizzaSize, type TimeChoiceId } from '@pizza/domain/choices';
import { DEFAULT_RECIPE } from '@pizza/domain/recipes';
import { offeredDays, timeChoiceSub } from '../../state/actions/plan';
import { icon, pizzaOfSize, type IconName } from './icons';

export interface TileOption {
  value: string;
  label: string;
  /** Short second line: a ball weight or a clock time (16px). */
  sub?: string;
  /** An inline SVG from icons.ts; always decorative beside the label. */
  iconSvg?: string;
}

export interface TileGroupProps {
  legend: string;
  name: string;
  options: readonly TileOption[];
  selected: string | null;
  size: 'md' | 'lg';
  columns: 3 | 4 | 'row' | 'stack';
  onChange: (value: string) => void;
  /** Hide the legend visually (still read by screen readers) when a heading already asks the question. */
  legendHidden?: boolean;
}

function span(className: string, text?: string): HTMLSpanElement {
  const s = document.createElement('span');
  s.className = className;
  if (text !== undefined) s.textContent = text;
  return s;
}

function gridClass(columns: TileGroupProps['columns']): string {
  return `tiles tiles-${columns}`;
}

function tile(name: string, o: TileOption, size: 'md' | 'lg', checked: boolean, onChange: (v: string) => void): HTMLLabelElement {
  const label = document.createElement('label');
  label.className = `tile tile-${size}`;
  const input = document.createElement('input');
  input.type = 'radio';
  input.name = name;
  input.value = o.value;
  input.checked = checked;
  input.dataset.key = `${name}:${o.value}`;
  input.addEventListener('change', () => {
    if (input.checked) onChange(o.value);
  });
  const face = span('tile-face');
  if (o.iconSvg) face.insertAdjacentHTML('beforeend', o.iconSvg);
  face.append(span('tile-main', o.label));
  // A real space keeps the accessible name readable ("14" 310 g ball") wherever the browser joins the parts.
  if (o.sub) face.append(document.createTextNode(' '), span('tile-sub', o.sub));
  const check = span('tile-check');
  check.setAttribute('aria-hidden', 'true');
  face.append(check);
  label.append(input, face);
  return label;
}

function fieldset(legendText: string, legendHidden: boolean | undefined): HTMLFieldSetElement {
  const fs = document.createElement('fieldset');
  fs.className = 'tileset';
  const legend = document.createElement('legend');
  legend.textContent = legendText;
  if (legendHidden) legend.className = 'sr-only';
  fs.append(legend);
  return fs;
}

export function renderTileGroup(props: TileGroupProps): HTMLFieldSetElement {
  const fs = fieldset(props.legend, props.legendHidden);
  const grid = document.createElement('div');
  grid.className = gridClass(props.columns);
  for (const o of props.options) grid.append(tile(props.name, o, props.size, o.value === props.selected, props.onChange));
  fs.append(grid);
  return fs;
}

// ---- Number tiles: 1 to 6, and "More" for 7 to 12 (no plus or minus, no typing) ----

export interface NumberTilesProps {
  legend: string;
  name: string;
  value: number;
  min: number;
  max: number;
  onChange: (value: number) => void;
  legendHidden?: boolean;
}

const FIRST_ROW = 6;
// The screen is rebuilt on every state change, so whether "More" is open lives here.
let moreOpen = false;

/** For tests and for Start a new plan: close "More" again. */
export function resetNumberTiles(): void {
  moreOpen = false;
}

export function renderNumberTiles(props: NumberTilesProps): HTMLFieldSetElement {
  const fs = fieldset(props.legend, props.legendHidden);
  const open = moreOpen || props.value > FIRST_ROW;
  const choose = (v: string): void => props.onChange(Number(v));
  const numberTile = (n: number): HTMLLabelElement =>
    tile(props.name, { value: String(n), label: String(n) }, 'md', n === props.value, choose);

  const first = document.createElement('div');
  first.className = 'tiles tiles-4';
  for (let n = props.min; n <= Math.min(FIRST_ROW, props.max); n++) first.append(numberTile(n));

  const extra = document.createElement('div');
  extra.className = 'tiles tiles-4 tiles-more';
  extra.id = `${props.name}-more`;

  const more = document.createElement('button');
  more.type = 'button';
  more.className = 'tile tile-md tile-more';
  more.dataset.key = `${props.name}:more`;
  more.setAttribute('aria-controls', extra.id);
  const face = span('tile-face');
  face.insertAdjacentHTML('beforeend', icon('more'));
  face.append(span('tile-main', 'More'));
  more.append(face);

  const fill = (): void => {
    extra.replaceChildren();
    for (let n = FIRST_ROW + 1; n <= props.max; n++) extra.append(numberTile(n));
  };
  const setOpen = (value: boolean): void => {
    more.setAttribute('aria-expanded', String(value));
    extra.hidden = !value;
    if (value && extra.childElementCount === 0) fill();
    if (!value) extra.replaceChildren();
  };
  more.addEventListener('click', () => {
    // A chosen number above 6 must stay visible, so "More" only closes when the choice is in the first row.
    const next = more.getAttribute('aria-expanded') !== 'true' || props.value > FIRST_ROW;
    moreOpen = next;
    setOpen(next);
  });

  first.append(more);
  fs.append(first, extra);
  setOpen(open);
  return fs;
}

// ---- The tiles each planning question uses ----

export const TIME_ICONS: Readonly<Record<TimeChoiceId, IconName>> = { lunch: 'sun-high', early: 'sun-low', dinner: 'moon' };

/** 12", 14" and 16", each with a drawing whose size grows with the pizza. */
export function sizeTiles(): TileOption[] {
  return PIZZA_SIZES.map((inches) => {
    const k = String(inches);
    return { value: k, label: `${k}"`, sub: `${DEFAULT_RECIPE.ballGrams[inches]} g ball`, iconSvg: pizzaOfSize(inches) };
  });
}

/** Lunch, Early dinner and Dinner with a sun high, a sun low and a moon. */
export function timeTiles(): TileOption[] {
  return TIME_CHOICES.map((t) => ({
    value: t.id,
    label: t.label,
    sub: timeChoiceSub(t.id),
    iconSvg: icon(TIME_ICONS[t.id], { size: 'md' }),
  }));
}

/** Tomorrow and the next six days, text only. */
export function dayTiles(now: number): TileOption[] {
  return offeredDays(now).map((d) => ({ value: d.value, label: d.label }));
}
