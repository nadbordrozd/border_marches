// One colour per school wherever the game shows one: icon frames, the
// book, words in cards, battle badges and spell effects (bead
// border_marches-bzc.321.24: Accord was gold and Clock blue in two places).
import { describe, expect, it } from "vitest";
import { ICON_FRAMES } from "../../src/assets/icons.ts";
import { SCHOOL_BRIGHT } from "../../src/assets/school-colours.ts";
import { SCHOOL_COLORS } from "../../src/render/battle/grammar-view.ts";
import { SCHOOL_PALETTES } from "../../src/render/fx/pixels.ts";
import { SCHOOL_COLOURS } from "../../src/ui/battle/magic.ts";
import { SCHOOL_TONE } from "../../src/ui/keywords.ts";

const SCHOOLS = ["bloom", "accord", "clock", "hush", "storm"] as const;

/** The hue of "#rrggbb" in degrees. */
function hue(hex: string): number {
  const [r = 0, g = 0, b = 0] = [1, 3, 5].map((i) =>
    parseInt(hex.slice(i, i + 2), 16),
  );
  const max = Math.max(r, g, b);
  const d = max - Math.min(r, g, b);
  const h =
    max === r ? (g - b) / d : max === g ? 2 + (b - r) / d : 4 + (r - g) / d;
  return (h * 60 + 360) % 360;
}

const apart = (a: string, b: string): number => {
  const d = Math.abs(hue(a) - hue(b));
  return Math.min(d, 360 - d);
};

/** The school whose icon frame is nearest in hue. */
const looksLike = (colour: string) =>
  [...SCHOOLS].sort(
    (a, b) =>
      apart(colour, ICON_FRAMES[a].colour) -
      apart(colour, ICON_FRAMES[b].colour),
  )[0];

describe("school colours", () => {
  it.each(SCHOOLS)("%s has the hue of its icon frame everywhere", (school) => {
    for (const [where, colour] of Object.entries({
      bright: SCHOOL_BRIGHT[school],
      book: SCHOOL_COLOURS[school],
      words: SCHOOL_TONE[`school-${school}`],
      battle: SCHOOL_COLORS[school],
    }))
      expect(looksLike(colour ?? ""), where).toBe(school);
    // An effect's main colours hold the school's own.
    expect(SCHOOL_PALETTES[school]).toContain(SCHOOL_BRIGHT[school]);
  });
});
