/**
 * How many of each creature stand as a start's first fights, by the faction
 * that plays there (bead bzc.325.5, docs/design/MAP_COMPOSITION.md 20.8).
 *
 * Worked out beforehand with the quick battle, so that a full day 1 army (the
 * hero's own, the militia, one dwelling built, all it can hire) loses about
 * 8, 11 and 14% of its fight value to the first, second and third (fewer where
 * one battle in four would cost over a fifth); `null` where the creature's
 * tier is not one of that fight's.
 *
 * When creatures, first armies or battle rules change much, make it again:
 * `node tests/sim/run.mjs ./tests/sim/first-fight-counts.ts --mode fit`.
 * tests/core/map/first-fight-size.test.ts says when it no longer holds.
 */
import type { CreatureId, FactionId } from "./types.ts";

export const FIRST_FIGHT_COUNTS: Readonly<
  Partial<
    Record<
      FactionId,
      Readonly<Partial<Record<CreatureId, readonly (number | null)[]>>>
    >
  >
> = {
  "lost-world": {
    caveman: [38, null, 61],
    goblin: [110, null, 110],
    skeleton: [78, null, 83],
    squire: [62, null, 65],
    tinker: [77, null, 78],
    bellhop: [113, null, 155],
    "whipping-boy": [96, null, 109],
    lamplighter: [86, null, 89],
    ghoul: [null, 33, null],
    "bog-leech": [null, 44, null],
    "loan-shark": [null, 42, null],
    "orc-brute": [null, 25, 25],
    "man-at-arms": [null, 29, 30],
    winder: [null, 28, 30],
    groundskeeper: [null, 22, 24],
    "deep-sea-diver": [null, 23, 24],
  },
  humans: {
    caveman: [50, null, 56],
    goblin: [84, null, 94],
    skeleton: [69, null, 70],
    squire: [63, null, 63],
    tinker: [64, null, 71],
    bellhop: [125, null, 132],
    "whipping-boy": [89, null, 101],
    lamplighter: [83, null, 91],
    ghoul: [null, 27, null],
    "bog-leech": [null, 48, null],
    "loan-shark": [null, 29, null],
    "orc-brute": [null, 22, 22],
    "man-at-arms": [null, 26, 27],
    winder: [null, 23, 24],
    groundskeeper: [null, 23, 24],
    "deep-sea-diver": [null, 20, 22],
  },
  undead: {
    caveman: [30, null, 36],
    goblin: [36, null, 48],
    skeleton: [38, null, 49],
    squire: [28, null, 37],
    tinker: [42, null, 45],
    bellhop: [79, null, 99],
    "whipping-boy": [56, null, 65],
    lamplighter: [39, null, 54],
    ghoul: [null, 20, null],
    "bog-leech": [null, 30, null],
    "loan-shark": [null, 19, null],
    "orc-brute": [null, 13, 15],
    "man-at-arms": [null, 14, 15],
    winder: [null, 14, 16],
    groundskeeper: [null, 13, 15],
    "deep-sea-diver": [null, 12, 13],
  },
  goblins: {
    caveman: [37, null, 53],
    goblin: [92, null, 98],
    skeleton: [64, null, 69],
    squire: [59, null, 59],
    tinker: [65, null, 75],
    bellhop: [145, null, 151],
    "whipping-boy": [94, null, 110],
    lamplighter: [84, null, 88],
    ghoul: [null, 40, null],
    "bog-leech": [null, 53, null],
    "loan-shark": [null, 41, null],
    "orc-brute": [null, 20, 21],
    "man-at-arms": [null, 27, 27],
    winder: [null, 24, 25],
    groundskeeper: [null, 22, 22],
    "deep-sea-diver": [null, 19, 20],
  },
  candy: {
    caveman: [36, null, 51],
    goblin: [97, null, 101],
    skeleton: [72, null, 78],
    squire: [74, null, 74],
    tinker: [64, null, 72],
    bellhop: [109, null, 137],
    "whipping-boy": [108, null, 116],
    lamplighter: [86, null, 96],
    ghoul: [null, 28, null],
    "bog-leech": [null, 36, null],
    "loan-shark": [null, 34, null],
    "orc-brute": [null, 26, 26],
    "man-at-arms": [null, 30, 30],
    winder: [null, 29, 29],
    groundskeeper: [null, 28, 29],
    "deep-sea-diver": [null, 23, 24],
  },
  dwarves: {
    caveman: [40, null, 53],
    goblin: [71, null, 71],
    skeleton: [52, null, 57],
    squire: [46, null, 52],
    tinker: [48, null, 53],
    bellhop: [106, null, 118],
    "whipping-boy": [72, null, 82],
    lamplighter: [61, null, 67],
    ghoul: [null, 29, null],
    "bog-leech": [null, 44, null],
    "loan-shark": [null, 32, null],
    "orc-brute": [null, 20, 20],
    "man-at-arms": [null, 21, 21],
    winder: [null, 19, 19],
    groundskeeper: [null, 19, 19],
    "deep-sea-diver": [null, 18, 18],
  },
};

/** The count of a start's first fight (undefined: the table has none). */
export function firstFightCount(
  faction: FactionId,
  creature: CreatureId,
  rank: number,
): number | undefined {
  return FIRST_FIGHT_COUNTS[faction]?.[creature]?.[rank] ?? undefined;
}
