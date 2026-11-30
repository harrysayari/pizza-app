import { describe, expect, it } from 'vitest';
import { ICON_NAMES, icon, pizzaOfSize } from '../../src/ui/components/icons';

// Feature 004 FR-009, FR-010: our own drawn icons, decorative unless labelled.
describe('icon registry', () => {
  it('has the twelve icons of spec 004 plus the warning icon of spec 006', () => {
    expect([...ICON_NAMES].sort()).toEqual(
      ['back', 'basil', 'moon', 'more', 'oil-drop', 'olive', 'pizza', 'pizza-slice', 'sun-high', 'sun-low', 'tick', 'tomato', 'warning'].sort(),
    );
  });

  it('names itself with data-icon so the stylesheet can give it its token colours (spec 006 FR-011)', () => {
    expect(icon('moon')).toContain('data-icon="moon"');
  });

  it('is hidden from screen readers by default', () => {
    const svg = icon('tomato');
    expect(svg.startsWith('<svg')).toBe(true);
    expect(svg).toContain('aria-hidden="true"');
    expect(svg).toContain('focusable="false"');
    expect(svg).not.toContain('role="img"');
  });

  it('is named when it stands alone as a control', () => {
    const svg = icon('back', { label: 'Back' });
    expect(svg).toContain('role="img"');
    expect(svg).toContain('aria-label="Back"');
    expect(svg).not.toContain('aria-hidden');
  });

  it('maps sizes to 24, 48 and 96 through the icon tokens', () => {
    expect(icon('moon')).toContain('class="icon icon-sm');
    expect(icon('moon', { size: 'md' })).toContain('class="icon icon-md');
    expect(icon('moon', { size: 'lg' })).toContain('class="icon icon-lg');
  });

  it('adds an accent class only from the allowed tokens', () => {
    expect(icon('tomato', { accent: 'tomato' })).toContain('icon-tomato');
    expect(icon('basil', { accent: 'basil' })).toContain('icon-basil');
  });

  it('throws on an unknown name', () => {
    expect(() => icon('anchovy' as never)).toThrow(/anchovy/);
  });

  it('never carries a literal colour', () => {
    for (const name of ICON_NAMES) {
      const svg = icon(name, { size: 'lg' });
      expect(svg).not.toMatch(/#[0-9a-f]{3,8}\b/i);
      expect(svg).not.toMatch(/rgba?\(/i);
    }
  });
});

describe('pizzaOfSize', () => {
  it('draws a circle whose diameter is the inches times 4', () => {
    for (const inches of [12, 14, 16] as const) {
      const svg = pizzaOfSize(inches);
      const r = Number(/<circle[^>]* r="([\d.]+)"/.exec(svg)?.[1]);
      expect(r * 2).toBeCloseTo(inches * 4, 0);
      expect(svg).toContain('aria-hidden="true"');
    }
  });
});
