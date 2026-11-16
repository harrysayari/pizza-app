// Feature 004 FR-011: emojis are decoration in friendly copy only. This is the one file under src/ that may
// contain emoji characters (scripts/check-style.mjs enforces it). Callers pass a name, never the character.
// The span is hidden from screen readers, and the sentence around it must make full sense without it.

const DECOR = {
  pizza: '🍕',
  tomato: '🍅',
  olive: '🫒',
  basil: '🌿',
  oil: '🫗',
  flour: '🌾',
  fire: '🔥',
} as const;

export type DecorName = keyof typeof DECOR;
export const DECOR_NAMES = Object.keys(DECOR) as DecorName[];

export function decor(name: DecorName): string {
  const char = DECOR[name];
  if (char === undefined) throw new Error(`Unknown decoration "${String(name)}"`);
  return `<span class="emoji" aria-hidden="true">${char}</span>`;
}
