// Generates design/tokens.css from design/tokens.json, then checks WCAG contrast. Since spec 008 it
// also writes the Android app's theme (apps/mobile/src/theme/tokens.ts) and the alarm module's
// resources (res/values/tokens.xml), with 1 CSS px = 1 dp (sp for text sizes).
// Constitution I: tokens.json is the source of truth. Plain Node, no dependencies.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const JSON_PATH = new URL('../design/tokens.json', import.meta.url);
const CSS_PATH = new URL('../design/tokens.css', import.meta.url);
const MOBILE_TS_PATH = new URL('../apps/mobile/src/theme/tokens.ts', import.meta.url);
const MODULE_XML_PATH = new URL(
  '../apps/mobile/modules/dough-alarm/android/src/main/res/values/tokens.xml',
  import.meta.url,
);

/** The bundled TTF for each family and weight the type styles use (apps/mobile/assets/fonts). */
export const MOBILE_FONTS = {
  display: { 500: 'Fraunces_500Medium', 600: 'Fraunces_600SemiBold' },
  sans: { 400: 'AtkinsonHyperlegible_400Regular', 700: 'AtkinsonHyperlegible_700Bold' },
};

const SURFACES = ['surface-ground', 'surface-raised', 'surface-sunken'];
const TEXT_PAIRS = [
  ['ink', [...SURFACES, 'tomato-soft', 'basil-soft', 'semolina-soft']],
  ['ink-muted', SURFACES],
  ['tomato', ['surface-ground', 'surface-raised']],
  ['on-tomato', ['tomato', 'tomato-pressed']],
  ['basil', ['surface-ground', 'surface-raised', 'basil-soft']],
  ['on-basil', ['basil']],
  ['semolina-text', ['semolina-soft', 'surface-ground']],
];
const NON_TEXT_PAIRS = [
  ['border-strong', SURFACES],
  ['focus-ring', SURFACES],
  ['tomato', ['surface-sunken']],
  ['basil', ['surface-sunken']],
];

const decl = (name, value) => `  --${name}: ${value};`;
const block = (selector, lines) => `${selector} {\n${lines.join('\n')}\n}`;

export function buildCss(tokens) {
  const themeLines = (theme) => [
    ...tokens.color.tokens.map((t) => decl(t.name, t.value[theme])),
    ...tokens.shadow.tokens.map((t) => decl(t.name, t.value[theme])),
    `  color-scheme: ${theme};`,
  ];
  const plain = (group) => tokens[group].tokens.map((t) => decl(t.name, t.value));

  const parts = [
    '/* Pizza Dough Planner: generated from tokens.json, do not edit. Run `npm run tokens`. */',
    // Constitution 2.0.0, principle I: one light theme, whatever the device's dark-mode setting.
    block(':root', themeLines('light')),
    block(':root', [
      ...plain('spacing'),
      ...plain('radius'),
      ...plain('zIndex'),
      decl('font-display', tokens.type.families.display),
      decl('font-sans', tokens.type.families.sans),
      ...plain('motion'),
    ]),
  ];

  for (const group of tokens.type.groups) {
    for (const s of group.styles) {
      const lines = [
        `  font-family: var(--font-${group.family});`,
        `  font-size: ${s.fontSize};`,
        `  line-height: ${s.lineHeight};`,
        `  font-weight: ${s.fontWeight};`,
      ];
      if (group.name === 'Numerals') lines.push('  font-variant-numeric: tabular-nums;');
      parts.push(block(`.${s.name}`, lines));
    }
  }
  return parts.join('\n\n') + '\n';
}

const camel = (name) => name.replace(/-([a-z0-9])/g, (_, c) => c.toUpperCase());
const snake = (name) => name.replace(/-/g, '_');
const px = (value) => {
  const m = /^(-?\d+(?:\.\d+)?)px$/.exec(value);
  if (!m) throw new Error(`Expected a px value, got "${value}"`);
  return Number(m[1]);
};
const ms = (value) => {
  const m = /^(\d+)ms$/.exec(value);
  if (!m) throw new Error(`Expected a ms value, got "${value}"`);
  return Number(m[1]);
};
const bezier = (value) => {
  const m = /^cubic-bezier\(([^)]+)\)$/.exec(value);
  if (!m) throw new Error(`Expected cubic-bezier(), got "${value}"`);
  return m[1].split(',').map((n) => Number(n.trim()));
};
const GENERATED = 'Generated from design/tokens.json by `npm run tokens`. Do not edit.';

/** The Android app's theme: numbers in dp, colours as hex strings, one font file per weight. */
export function buildMobileTs(tokens) {
  const entries = (pairs) => pairs.map(([k, v]) => `  ${k}: ${JSON.stringify(v)},`).join('\n');
  const obj = (name, pairs) => `export const ${name} = {\n${entries(pairs)}\n} as const;`;
  const motion = tokens.motion.tokens;
  const styles = tokens.type.groups.flatMap((g) =>
    g.styles.map((s) => {
      const fontFamily = MOBILE_FONTS[g.family]?.[s.fontWeight];
      if (!fontFamily) throw new Error(`No bundled font for ${g.family} at weight ${s.fontWeight} (style ${s.name})`);
      const style = { fontFamily, fontSize: px(s.fontSize), lineHeight: px(s.lineHeight) };
      if (g.name === 'Numerals') style.fontVariant = ['tabular-nums'];
      return [camel(s.name), style];
    }),
  );
  return [
    `// ${GENERATED}`,
    '// Spec 008 research R13: 1 CSS px = 1 dp. One light theme (constitution I).',
    '',
    obj('colors', tokens.color.tokens.map((t) => [camel(t.name), t.value.light])),
    '',
    obj('spacing', tokens.spacing.tokens.map((t) => [camel(t.name), px(t.value)])),
    '',
    obj('radius', tokens.radius.tokens.map((t) => [camel(t.name), px(t.value)])),
    '',
    obj('zIndex', tokens.zIndex.tokens.map((t) => [camel(t.name), Number(t.value)])),
    '',
    obj('duration', motion.filter((t) => t.value.endsWith('ms')).map((t) => [camel(t.name.replace(/^motion-/, '')), ms(t.value)])),
    '',
    obj('easing', motion.filter((t) => t.value.startsWith('cubic-bezier')).map((t) => [camel(t.name.replace(/^ease-/, '')), bezier(t.value)])),
    '',
    '/** CSS box-shadow strings, which React Native draws with its boxShadow style. */',
    obj('shadow', tokens.shadow.tokens.map((t) => [camel(t.name.replace(/^shadow-/, '')), t.value.light])),
    '',
    obj('fonts', Object.entries(MOBILE_FONTS).flatMap(([family, weights]) => Object.entries(weights).map(([w, file]) => [`${family}${w}`, file]))),
    '',
    obj('type', styles),
    '',
  ].join('\n');
}

/** The alarm module's colours and dimensions (alarm screen, notification accent). */
export function buildModuleXml(tokens) {
  const lines = [
    '<?xml version="1.0" encoding="utf-8"?>',
    `<!-- ${GENERATED} -->`,
    '<resources>',
    ...tokens.color.tokens.map((t) => `  <color name="${snake(t.name)}">${t.value.light}</color>`),
    ...tokens.spacing.tokens.map((t) => `  <dimen name="${snake(t.name)}">${px(t.value)}dp</dimen>`),
    ...tokens.radius.tokens.map((t) => `  <dimen name="${snake(t.name)}">${px(t.value)}dp</dimen>`),
    ...tokens.type.groups.flatMap((g) => g.styles.map((s) => `  <dimen name="text_${snake(s.name)}">${px(s.fontSize)}sp</dimen>`)),
    '</resources>',
  ];
  return lines.join('\n') + '\n';
}

function luminance(hex) {
  const m = /^#([0-9a-f]{6})$/i.exec(hex);
  if (!m) throw new Error(`Contrast check needs a 6-digit hex colour, got "${hex}"`);
  const n = parseInt(m[1], 16);
  const [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((c) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function contrast(a, b) {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

export function checkContrast(tokens) {
  const byName = new Map(tokens.color.tokens.map((t) => [t.name, t.value]));
  const get = (name, theme) => {
    const v = byName.get(name);
    if (!v) throw new Error(`Unknown colour token "${name}"`);
    return v[theme];
  };
  const results = [];
  for (const [min, pairs] of [
    [4.5, TEXT_PAIRS],
    [3, NON_TEXT_PAIRS],
  ]) {
    for (const [fg, bgs] of pairs) {
      for (const bg of bgs) {
        for (const { id: theme } of tokens.color.themes) {
          const fgv = get(fg, theme);
          const bgv = get(bg, theme);
          const ratio = contrast(fgv, bgv);
          results.push({ theme, fg, bg, fgv, bgv, min, ratio, ok: ratio >= min });
        }
      }
    }
  }
  return results;
}

export function run(jsonUrl = JSON_PATH, cssUrl = CSS_PATH) {
  const tokens = JSON.parse(readFileSync(jsonUrl, 'utf8'));
  writeFileSync(cssUrl, buildCss(tokens));
  for (const [url, text] of [
    [MOBILE_TS_PATH, buildMobileTs(tokens)],
    [MODULE_XML_PATH, buildModuleXml(tokens)],
  ]) {
    mkdirSync(new URL('.', url), { recursive: true });
    writeFileSync(url, text);
  }
  const results = checkContrast(tokens);
  const fails = results.filter((r) => !r.ok);
  for (const r of fails) {
    console.error(
      `FAIL [${r.theme}] ${r.fg} ${r.fgv} on ${r.bg} ${r.bgv}: ${r.ratio.toFixed(2)}:1 (needs ${r.min}:1)`,
    );
  }
  if (fails.length > 0) {
    console.error(`build-tokens: ${fails.length} contrast pair(s) failed`);
    return 1;
  }
  console.log(
    `build-tokens: wrote design/tokens.css and the app's theme files; ${results.length} contrast checks passed`,
  );
  return 0;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  process.exitCode = run();
}
