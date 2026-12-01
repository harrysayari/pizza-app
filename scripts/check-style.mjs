// Constitution I: no literal colours under src/. Colours come from design/tokens.css.
// Feature 004 FR-011: no emoji under src/ except in src/ui/components/decor.ts (callers use decor('pizza')).
// Spec 007 FR-008 (spec 008: the engine is packages/domain/src/): its files import only each other.
// Spec 008 T017: the same colour and emoji rules for the Android app (apps/mobile/src/, whose
// colours come from the generated theme/tokens.ts) and the alarm module's Kotlin and layouts.
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join, extname, dirname, resolve, sep } from 'node:path';
import { pathToFileURL } from 'node:url';

const ROOT = new URL('../src', import.meta.url).pathname;
const DOMAIN = new URL('../packages/domain/src', import.meta.url).pathname.replace(/\/$/, '');
const MOBILE = new URL('../apps/mobile/src', import.meta.url).pathname;
const MODULE_MAIN = new URL('../apps/mobile/modules/dough-alarm/android/src/main', import.meta.url).pathname;
/** Each scanned folder with the file types checked in it. */
const ROOTS = [
  [ROOT, new Set(['.css', '.ts'])],
  [DOMAIN, new Set(['.ts'])],
  [MOBILE, new Set(['.ts', '.tsx'])],
  [join(MODULE_MAIN, 'java'), new Set(['.kt'])],
  [join(MODULE_MAIN, 'res', 'layout'), new Set(['.xml'])],
];
/** Generated from design/tokens.json, so it holds the colour values themselves. */
const COLOUR_SOURCES = new Set([join(MOBILE, 'theme', 'tokens.ts')]);
const PATTERNS = [
  /#[0-9a-fA-F]{3,8}\b/,
  /\brgba?\(/i,
  /\bhsla?\(/i,
  /\boklch\(/i,
];

function* walk(dir, extensions) {
  if (!existsSync(dir)) return;
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) yield* walk(path, extensions);
    else if (extensions.has(extname(path))) yield path;
  }
}

// An emoji is a character shown as a picture by default, or a pictograph forced to picture form (U+FE0F).
// Text-style symbols such as ©, ™ and × are not emoji.
const EMOJI = /\p{Emoji_Presentation}|\p{Extended_Pictographic}\uFE0F/gu;

/** Every emoji in the text with its position (UTF-16 index). */
export function findEmoji(text) {
  return [...text.matchAll(EMOJI)].map((m) => ({ emoji: m[0].replace('\uFE0F', ''), index: m.index }));
}

const DECOR_FILES = new Set([join(ROOT, 'ui', 'components', 'decor.ts'), join(MOBILE, 'components', 'decor.tsx')]);
// `… from '…'` (also the closing line of a multi-line import), a bare `import '…'`, or `import('…')`.
const SPECIFIER = /^(?!\s*(?:\/\/|\*)).*?(?:^|[\s}])from\s*['"]([^'"]+)['"]|^\s*import\s*\(?\s*['"]([^'"]+)['"]/;

/** The import specifier on a line of an engine file that leaves packages/domain/src/, or null when it stays inside. */
export function domainEscape(file, line) {
  const m = SPECIFIER.exec(line);
  if (!m) return null;
  const spec = m[1] ?? m[2];
  if (!spec.startsWith('./') && !spec.startsWith('../')) return spec;
  const target = resolve(dirname(file), spec);
  return target === DOMAIN || target.startsWith(DOMAIN + sep) ? null : spec;
}

function main() {
  const hits = [];
  const emoji = [];
  const escapes = [];
  for (const file of ROOTS.flatMap(([dir, extensions]) => [...walk(dir, extensions)])) {
    const inDomain = file.startsWith(DOMAIN + sep);
    readFileSync(file, 'utf8')
      .split('\n')
      .forEach((line, i) => {
        if (!COLOUR_SOURCES.has(file) && PATTERNS.some((p) => p.test(line))) hits.push(`${file}:${i + 1}: ${line.trim()}`);
        if (!DECOR_FILES.has(file) && findEmoji(line).length > 0) emoji.push(`${file}:${i + 1}: ${line.trim()}`);
        if (inDomain && domainEscape(file, line) !== null) escapes.push(`${file}:${i + 1}: ${line.trim()}`);
      });
  }
  if (escapes.length > 0) {
    console.error('Imports leaving packages/domain/src/ (the recipe engine must stand alone, spec 007 FR-008):');
    for (const h of escapes) console.error('  ' + h);
  }
  if (hits.length > 0) {
    console.error('Literal colour values found (use design tokens instead):');
    for (const h of hits) console.error('  ' + h);
  }
  if (emoji.length > 0) {
    console.error('Emoji found outside decor.ts / decor.tsx (use decor(name) instead):');
    for (const h of emoji) console.error('  ' + h);
  }
  if (hits.length > 0 || emoji.length > 0 || escapes.length > 0) process.exit(1);
  console.log(
    'check-style: no literal colours or stray emoji in the web app, the engine and the Android app, and the engine imports only itself',
  );
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main();
