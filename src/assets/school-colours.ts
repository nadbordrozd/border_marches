/**
 * The colours of the five schools on a dark ground: the words for them in
 * cards, the rings and badges in battle and the light of their spells. The
 * same hues as the frames of their icons (icons.ts ICON_FRAMES), brighter,
 * so that thin letters and small sparks show. Bloom green, Accord blue,
 * Clock brass, Hush plum, Storm red; every other table is made of these
 * two (tests/ui/school-colours.test.ts; bead border_marches-bzc.321.24).
 */
export const SCHOOL_BRIGHT = {
  bloom: "#6fdc3c",
  accord: "#7fb8ff",
  clock: "#f2c14e",
  hush: "#b48cff",
  storm: "#ff7a45",
} as const;
