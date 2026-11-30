// Feature 004: our own small drawn icons (no icon library, no images). Drawn on a 24 by 24 grid with a
// 2px round stroke in currentColor; an optional accent fill comes from a token through --icon-accent.
// Spec 006 FR-011: each icon carries data-icon, and design/components.css gives each one its token colours.
// Decorative by default (hidden from screen readers); give a label only when the icon is a control by itself.

export const ICON_NAMES = [
  'pizza-slice',
  'pizza',
  'tomato',
  'olive',
  'basil',
  'oil-drop',
  'sun-high',
  'sun-low',
  'moon',
  'tick',
  'back',
  'more',
  'warning',
] as const;
export type IconName = (typeof ICON_NAMES)[number];

export interface IconOptions {
  size?: 'sm' | 'md' | 'lg';
  /** Present only when the icon stands alone as a control. */
  label?: string;
  accent?: 'tomato' | 'basil';
}

// `a` marks a shape filled with the accent colour (class i-accent).
const BODIES: Record<IconName, string> = {
  'pizza-slice':
    '<path d="M4 5.5c5.2-2.2 10.8-2.2 16 0L12 21Z"/><path d="M5.6 8.6c4.2-1.4 8.6-1.4 12.8 0"/>' +
    '<circle class="i-accent" cx="10.5" cy="11" r="1.4"/><circle class="i-accent" cx="13.8" cy="14.2" r="1.2"/>',
  pizza:
    '<circle cx="12" cy="12" r="9"/><path d="M12 3v18M4.2 7.5l15.6 9M4.2 16.5l15.6-9"/>' +
    '<circle class="i-accent" cx="9" cy="9.6" r="1.1"/><circle class="i-accent" cx="15.4" cy="13.4" r="1.1"/><circle class="i-accent" cx="10.6" cy="16" r="1.1"/>',
  tomato:
    '<path class="i-accent" d="M12 7.5c4.4 0 8 2.6 8 6.3S16.4 20 12 20s-8-2.4-8-6.2 3.6-6.3 8-6.3Z"/>' +
    '<path d="M12 7.5V4.5M9 6.6l3 .9 3-.9M10.4 4.5h3.2"/>',
  olive:
    '<ellipse class="i-accent" cx="11.5" cy="13.5" rx="5.2" ry="6.6" transform="rotate(-25 11.5 13.5)"/>' +
    '<ellipse cx="11.5" cy="13.5" rx="1.5" ry="2.2" transform="rotate(-25 11.5 13.5)"/><path d="M14.2 7.2c1.1-1.7 2.6-2.6 4.3-2.8"/>',
  basil: '<path class="i-accent" d="M5 19C5 10.5 11 5 19 5c0 8.5-5.5 14-14 14Z"/><path d="M5 19 14.5 9.5"/>',
  'oil-drop':
    '<path class="i-accent" d="M12 3s6 6.6 6 11a6 6 0 0 1-12 0c0-4.4 6-11 6-11Z"/><path d="M9.4 14.4a2.6 2.6 0 0 0 2.2 2.6"/>',
  'sun-high':
    '<circle class="i-accent" cx="12" cy="12" r="4"/>' +
    '<path d="M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4"/>',
  'sun-low':
    '<path class="i-accent" d="M7 18a5 5 0 0 1 10 0Z"/><path d="M3 18h18M12 8.5v2M5.6 11.6l1.4 1.4M18.4 11.6 17 13M8 21h8"/>',
  moon: '<path class="i-accent" d="M19.5 14.6A8 8 0 1 1 9.4 4.5a6.4 6.4 0 0 0 10.1 10.1Z"/>',
  tick: '<path d="M5 12.5 10 17.5 19 7"/>',
  back: '<path d="M15 5 8 12l7 7"/>',
  more: '<circle class="i-solid" cx="6" cy="12" r="1.6"/><circle class="i-solid" cx="12" cy="12" r="1.6"/><circle class="i-solid" cx="18" cy="12" r="1.6"/>',
  warning:
    '<path class="i-accent" d="M12 3.5 21.5 20h-19Z"/><path d="M12 9.5v4.5"/><circle class="i-solid" cx="12" cy="17" r="1.1"/>',
};

const PIXELS = { sm: 24, md: 48, lg: 96 } as const;

function escape(text: string): string {
  return text.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
}

function a11y(label: string | undefined): string {
  return label === undefined ? 'aria-hidden="true" focusable="false"' : `role="img" aria-label="${escape(label)}" focusable="false"`;
}

/** One icon as an inline SVG string. */
export function icon(name: IconName, options: IconOptions = {}): string {
  const body = BODIES[name];
  if (body === undefined) throw new Error(`Unknown icon "${String(name)}"`);
  const size = options.size ?? 'sm';
  const classes = ['icon', `icon-${size}`, ...(options.accent ? [`icon-${options.accent}`] : [])].join(' ');
  const px = PIXELS[size];
  return (
    `<svg class="${classes}" data-icon="${name}" viewBox="0 0 24 24" width="${px}" height="${px}" ${a11y(options.label)} ` +
    'fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' +
    body +
    '</svg>'
  );
}

/** The size-tile drawing: a pizza whose diameter is the inches times 4 px (48, 56 and 64). */
export function pizzaOfSize(inches: 12 | 14 | 16): string {
  const r = inches * 2;
  const sauce = r - 4;
  return (
    '<svg class="icon icon-size" viewBox="0 0 72 72" width="72" height="72" aria-hidden="true" focusable="false" ' +
    'fill="none" stroke="currentColor" stroke-width="2">' +
    `<circle class="i-dough" cx="36" cy="36" r="${r}"/>` +
    `<circle class="i-accent" cx="36" cy="36" r="${sauce}" stroke="none"/>` +
    '</svg>'
  );
}
