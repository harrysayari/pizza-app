import { afterEach, describe, expect, it, vi } from 'vitest';
import { TIME_ICONS, dayTiles, renderNumberTiles, renderTileGroup, resetNumberTiles, sizeTiles, timeTiles } from '../../src/ui/components/tile';

// Feature 004 FR-005 to FR-008: one Tile for every single choice, and number tiles instead of plus and minus.
afterEach(() => {
  document.body.replaceChildren();
  resetNumberTiles();
});

const radios = (root: ParentNode) => [...root.querySelectorAll<HTMLInputElement>('input[type=radio]')];
const nameOf = (input: HTMLInputElement) => input.closest('label')!.textContent!.replace(/\s+/g, ' ').trim();

describe('renderTileGroup', () => {
  const props = {
    legend: 'What size?',
    name: 'size',
    size: 'lg' as const,
    columns: 3 as const,
    selected: '14',
    options: sizeTiles(),
    onChange: vi.fn(),
  };

  it('is a fieldset with a legend and one radio per tile, exactly one checked', () => {
    const el = renderTileGroup(props);
    expect(el.tagName).toBe('FIELDSET');
    expect(el.querySelector('legend')!.textContent).toBe('What size?');
    expect(radios(el)).toHaveLength(3);
    expect(radios(el).filter((r) => r.checked).map((r) => r.value)).toEqual(['14']);
    expect(el.querySelector('.tiles')!.classList.contains('tiles-3')).toBe(true);
  });

  it('gives every tile a tick, its size class and a decorative drawing', () => {
    const el = renderTileGroup(props);
    const tiles = [...el.querySelectorAll('label.tile')];
    expect(tiles.every((t) => t.classList.contains('tile-lg'))).toBe(true);
    expect(tiles.every((t) => t.querySelector('.tile-check'))).toBe(true);
    expect(tiles.every((t) => t.querySelector('svg')!.getAttribute('aria-hidden') === 'true')).toBe(true);
  });

  it('names each tile by its label and caption', () => {
    const names = radios(renderTileGroup(props)).map(nameOf);
    expect(names).toEqual(['12" 280 g ball', '14" 310 g ball', '16" 350 g ball']);
  });

  it('reports the chosen value', () => {
    const onChange = vi.fn();
    const el = renderTileGroup({ ...props, onChange });
    document.body.append(el);
    radios(el)[2]!.click();
    expect(onChange).toHaveBeenCalledWith('16');
  });

  it('can hide the legend visually when a heading already asks the question', () => {
    const el = renderTileGroup({ ...props, legendHidden: true });
    expect(el.querySelector('legend')!.classList.contains('sr-only')).toBe(true);
  });
});

describe('size, time and day tiles', () => {
  it('size tiles carry growing drawings', () => {
    const r = sizeTiles().map((o) => Number(/ r="(\d+)"/.exec(o.iconSvg!)![1]));
    expect(r).toEqual([24, 28, 32]);
  });

  it('time tiles have a sun high, a sun low and a moon, with the clock', () => {
    expect(TIME_ICONS).toEqual({ lunch: 'sun-high', early: 'sun-low', dinner: 'moon' });
    const t = timeTiles();
    expect(t.map((o) => o.label)).toEqual(['Lunch', 'Early dinner', 'Dinner']);
    expect(t.map((o) => o.sub)).toEqual(['12:30', '6:00', '7:30']);
    expect(t.every((o) => o.iconSvg!.startsWith('<svg'))).toBe(true);
  });

  it('day tiles are text only: Tomorrow then six weekday names', () => {
    const d = dayTiles(new Date(2026, 10, 15, 10).getTime());
    expect(d).toHaveLength(7);
    expect(d[0]!.label).toBe('Tomorrow');
    expect(d.every((o) => o.iconSvg === undefined)).toBe(true);
  });
});

describe('renderNumberTiles', () => {
  const base = { legend: 'How many pizzas?', name: 'pizzas', min: 1, max: 12 };

  it('shows 1 to 6 and a More button, with no plus or minus and no typing', () => {
    const el = renderNumberTiles({ ...base, value: 4, onChange: vi.fn() });
    expect(radios(el).map((r) => r.value)).toEqual(['1', '2', '3', '4', '5', '6']);
    const more = el.querySelector<HTMLButtonElement>('button.tile')!;
    expect(more.textContent).toContain('More');
    expect(more.getAttribute('aria-expanded')).toBe('false');
    expect(el.querySelector('.tiles')!.classList.contains('tiles-4')).toBe(true);
    expect(el.querySelector('input:not([type=radio])')).toBeNull();
    expect(el.textContent).not.toMatch(/[+−]/);
  });

  it('More reveals 7 to 12 in the same group', () => {
    const el = renderNumberTiles({ ...base, value: 4, onChange: vi.fn() });
    document.body.append(el);
    el.querySelector<HTMLButtonElement>('button.tile')!.click();
    expect(el.querySelector('button.tile')!.getAttribute('aria-expanded')).toBe('true');
    expect(radios(el).map((r) => r.value)).toEqual(['1', '2', '3', '4', '5', '6', '7', '8', '9', '10', '11', '12']);
    expect(new Set(radios(el).map((r) => r.name)).size).toBe(1);
  });

  it('stays open after a redraw once opened', () => {
    const first = renderNumberTiles({ ...base, value: 4, onChange: vi.fn() });
    first.querySelector<HTMLButtonElement>('button.tile')!.click();
    const again = renderNumberTiles({ ...base, value: 4, onChange: vi.fn() });
    expect(radios(again)).toHaveLength(12);
  });

  it('opens by itself when the number is above 6, with that number selected', () => {
    const el = renderNumberTiles({ ...base, value: 9, onChange: vi.fn() });
    expect(el.querySelector('button.tile')!.getAttribute('aria-expanded')).toBe('true');
    expect(radios(el).find((r) => r.checked)!.value).toBe('9');
  });

  it('reports the chosen number as a number', () => {
    const onChange = vi.fn();
    const el = renderNumberTiles({ ...base, value: 4, onChange });
    document.body.append(el);
    radios(el)[1]!.click();
    expect(onChange).toHaveBeenCalledWith(2);
  });
});
