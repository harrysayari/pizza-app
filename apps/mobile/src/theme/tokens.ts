// Generated from design/tokens.json by `npm run tokens`. Do not edit.
// Spec 008 research R13: 1 CSS px = 1 dp. One light theme (constitution I).

export const colors = {
  surfaceGround: "#FAF7F1",
  surfaceRaised: "#FFFFFF",
  surfaceSunken: "#F0E9DC",
  ink: "#26211D",
  inkMuted: "#625A52",
  border: "#DDD3C2",
  borderStrong: "#8A7F70",
  tomato: "#C23B22",
  tomatoPressed: "#8E2A17",
  tomatoSoft: "#FBE3DC",
  onTomato: "#FFFFFF",
  basil: "#2E6B3B",
  basilSoft: "#E1EFDD",
  onBasil: "#FFFFFF",
  semolinaSoft: "#FBEBC0",
  semolinaText: "#7A4E00",
  dough: "#F3E3C3",
  focusRing: "#1F55B5",
} as const;

export const spacing = {
  space1: 4,
  space2: 8,
  space3: 12,
  space4: 16,
  space5: 24,
  space6: 32,
  space7: 48,
  space8: 64,
  space9: 96,
  tapMin: 48,
  tapComfort: 56,
  tapGap: 8,
  tileMd: 64,
  tileLg: 112,
  iconSm: 24,
  iconMd: 48,
  iconLg: 96,
} as const;

export const radius = {
  radiusSm: 8,
  radiusMd: 12,
  radiusLg: 20,
  radiusXl: 28,
  radiusPill: 999,
} as const;

export const zIndex = {
  zBase: 0,
  zSticky: 10,
  zBanner: 20,
  zSheet: 30,
  zToast: 40,
} as const;

export const duration = {
  instant: 80,
  fast: 140,
  base: 220,
  slow: 420,
} as const;

export const easing = {
  out: [0.2,0.7,0.2,1],
  spring: [0.34,1.4,0.5,1],
} as const;

/** CSS box-shadow strings, which React Native draws with its boxShadow style. */
export const shadow = {
  raised: "0 1px 2px #26211D0F, 0 4px 12px #26211D0A",
  keyTomato: "0 4px 0 0 #8E2A17",
  keyNeutral: "0 3px 0 0 #DDD3C2",
} as const;

export const fonts = {
  display500: "Fraunces_500Medium",
  display600: "Fraunces_600SemiBold",
  sans400: "AtkinsonHyperlegible_400Regular",
  sans700: "AtkinsonHyperlegible_700Bold",
} as const;

export const type = {
  display: {"fontFamily":"Fraunces_600SemiBold","fontSize":40,"lineHeight":44},
  h1: {"fontFamily":"Fraunces_600SemiBold","fontSize":32,"lineHeight":38},
  h2: {"fontFamily":"Fraunces_600SemiBold","fontSize":26,"lineHeight":32},
  h3: {"fontFamily":"Fraunces_600SemiBold","fontSize":20,"lineHeight":26},
  question: {"fontFamily":"Fraunces_500Medium","fontSize":32,"lineHeight":40},
  eyebrow: {"fontFamily":"AtkinsonHyperlegible_700Bold","fontSize":16,"lineHeight":24},
  body: {"fontFamily":"AtkinsonHyperlegible_400Regular","fontSize":16,"lineHeight":24},
  bodyLg: {"fontFamily":"AtkinsonHyperlegible_400Regular","fontSize":18,"lineHeight":28},
  label: {"fontFamily":"AtkinsonHyperlegible_700Bold","fontSize":16,"lineHeight":20},
  caption: {"fontFamily":"AtkinsonHyperlegible_400Regular","fontSize":14,"lineHeight":20},
  clock: {"fontFamily":"AtkinsonHyperlegible_700Bold","fontSize":20,"lineHeight":24,"fontVariant":["tabular-nums"]},
  amount: {"fontFamily":"AtkinsonHyperlegible_700Bold","fontSize":20,"lineHeight":24,"fontVariant":["tabular-nums"]},
  timer: {"fontFamily":"AtkinsonHyperlegible_700Bold","fontSize":56,"lineHeight":60,"fontVariant":["tabular-nums"]},
} as const;
