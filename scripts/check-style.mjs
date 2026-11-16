// Constitution I: no literal colours under src/. Colours come from design/tokens.css.
// Feature 004 FR-011: no emoji under src/ except in src/ui/components/decor.ts (callers use decor('pizza')).
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, extname } from 'node:path';
import { pathToFileURL } from 'node:url';

const ROOT = new URL('../src', import.meta.url).pathname;
const EXTENSIONS = new Set(['.css', '.ts']);
const PATTERNS = [
  /#[0-9a-fA-F]{3,8}\b/,
  /\brgba?\(/i,
  /\bhsla?\(/i,
  /\boklch\(/i,
];

function* walk(dir) {
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) yield* walk(path);
    else if (EXTENSIONS.has(extname(path))) yield path;
  }
}

// An emoji is a character shown as a picture by default, or a pictograph forced to picture form (U+FE0F).
// Text-style symbols such as ©, ™ and × are not emoji.
const EMOJI = /\p{Emoji_Presentation}|\p{Extended_Pictographic}\uFE0F/gu;

/** Every emoji in the text with its position (UTF-16 index). */
export function findEmoji(text) {
  return [...text.matchAll(EMOJI)].map((m) => ({ emoji: m[0].replace('\uFE0F', ''), index: m.index }));
}

const DECOR_FILE = join(ROOT, 'ui', 'components', 'decor.ts');

function main() {
  const hits = [];
  const emoji = [];
  for (const file of walk(ROOT)) {
    readFileSync(file, 'utf8')
      .split('\n')
      .forEach((line, i) => {
        if (PATTERNS.some((p) => p.test(line))) hits.push(`${file}:${i + 1}: ${line.trim()}`);
        if (file !== DECOR_FILE && findEmoji(line).length > 0) emoji.push(`${file}:${i + 1}: ${line.trim()}`);
      });
  }
  if (hits.length > 0) {
    console.error('Literal colour values found under src/ (use design tokens instead):');
    for (const h of hits) console.error('  ' + h);
  }
  if (emoji.length > 0) {
    console.error('Emoji found outside src/ui/components/decor.ts (use decor(name) instead):');
    for (const h of emoji) console.error('  ' + h);
  }
  if (hits.length > 0 || emoji.length > 0) process.exit(1);
  console.log('check-style: no literal colours or stray emoji under src/');
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main();
