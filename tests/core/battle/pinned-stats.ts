/**
 * The faction creatures' battle numbers as they were before bead bzc.191
 * retuned them. The hand-worked rule examples (abilities, combos, previews)
 * are computed with these, so a rebalance does not rewrite them; the data
 * tests check today's numbers in src/data.
 */
import { CREATURES } from "../../../src/data/creatures.ts";
import type { CreatureDef, CreatureId } from "../../../src/data/types.ts";

/** HP, Attack, Defense, damage, Speed, shots. */
const PINNED: Readonly<
  Partial<
    Record<
      CreatureId,
      readonly [number, number, number, number, number, number]
    >
  >
> = {
  squire: [10, 4, 5, 2, 4, 0],
  longbowman: [12, 6, 3, 3, 4, 12],
  "man-at-arms": [26, 8, 9, 5, 5, 0],
  friar: [30, 7, 8, 6, 5, 0],
  knight: [85, 15, 14, 15, 8, 0],
  dragonslayer: [180, 20, 20, 32, 6, 0],
  skeleton: [9, 5, 4, 2, 4, 0],
  ghoul: [16, 6, 5, 3, 6, 0],
  banshee: [20, 7, 5, 5, 5, 6],
  gravecaller: [32, 8, 7, 6, 4, 0],
  vampire: [70, 14, 13, 14, 8, 0],
  "late-king": [170, 19, 18, 34, 6, 0],
  goblin: [10, 4, 2, 2, 5, 0],
  "bomb-chucker": [12, 6, 3, 3, 4, 8],
  "wolf-rider": [18, 7, 5, 4, 8, 0],
  boomshaman: [28, 7, 6, 6, 5, 0],
  ogre: [90, 14, 12, 16, 4, 0],
  "orc-warboss": [160, 18, 15, 32, 6, 0],
  "gingerbread-man": [9, 4, 3, 2, 6, 0],
  "peppermint-archer": [11, 7, 3, 3, 5, 10],
  "taffy-wrangler": [24, 8, 6, 5, 6, 0],
  sugarplum: [30, 7, 7, 6, 6, 0],
  "gummy-bear": [95, 12, 15, 14, 4, 0],
  "rock-candy-dragon": [150, 18, 16, 28, 7, 0],
  tinker: [11, 3, 5, 2, 4, 0],
  "rivet-gunner": [12, 5, 5, 3, 4, 8],
  gyrocopter: [20, 8, 5, 5, 7, 0],
  mortar: [28, 8, 8, 6, 3, 6],
  "steam-tank": [90, 13, 17, 14, 3, 0],
  ironclad: [160, 18, 18, 28, 4, 8],
};

/** A creature's record with its pinned battle numbers (others as they are). */
export function pinned(id: CreatureId): CreatureDef {
  const def = CREATURES[id];
  const row = PINNED[id];
  if (row === undefined) return def;
  const [hp, attack, defense, damage, speed, shots] = row;
  return { ...def, hp, attack, defense, damage, speed, shots };
}
