/**
 * The faction creatures' battle numbers as they were before bead bzc.191
 * retuned them, and the Lost World's six MVP creatures as they were before
 * its rebuild (bead bzc.211, FACTION_LOST_WORLD.md section 14), MVP ability
 * included. The hand-worked rule examples (abilities, combos, previews)
 * are computed with these, so a rebalance or the Lost World's rebuild does
 * not rewrite them; the data tests check today's numbers in src/data.
 */
import { CREATURES } from "../../../src/data/creatures.ts";
import type {
  AbilityId,
  CreatureDef,
  CreatureId,
} from "../../../src/data/types.ts";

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

/**
 * The Lost World's MVP creatures: HP, Attack, Defense, damage, Speed,
 * shots and the MVP ability (registered for old saves after the rebuild).
 */
const PINNED_MVP: Readonly<
  Partial<
    Record<
      CreatureId,
      readonly [number, number, number, number, number, number, AbilityId]
    >
  >
> = {
  caveman: [10, 4, 3, 2, 4, 0, "mob"],
  spitter: [14, 6, 4, 3, 5, 10, "venom"],
  raptor: [22, 8, 5, 5, 9, 0, "pack-hunter"],
  shaman: [35, 9, 8, 8, 5, 6, "war-drums"],
  triceratops: [80, 13, 16, 15, 5, 0, "charge"],
  "t-rex": [200, 20, 16, 40, 8, 0, "terror"],
};

/**
 * The rebuilt Lost World's tiers 4-6 as FACTION_LOST_WORLD.md sections 5
 * and 6 work their examples (bead bzc.211), before the deeper tiers of
 * bead bzc.253 (BALANCE.md 17): HP, Attack, Defense, damage, Speed.
 */
const PINNED_LOST_WORLD: Readonly<
  Partial<Record<CreatureId, readonly [number, number, number, number, number]>>
> = {
  shaman: [36, 9, 9, 9, 5],
  triceratops: [72, 11, 11, 14, 5],
  "t-rex": [144, 14, 11, 30, 7],
};

/**
 * A Lost World creature's record as its faction document's examples have
 * it: today's abilities and tags, the pre-bzc.253 numbers of tiers 4-6.
 */
export function pinnedLostWorld(id: CreatureId): CreatureDef {
  const def = CREATURES[id];
  const row = PINNED_LOST_WORLD[id];
  if (row === undefined) return def;
  const [hp, attack, defense, damage, speed] = row;
  return { ...def, hp, attack, defense, damage, speed };
}

/** A creature's record with its pinned battle numbers (others as they are). */
export function pinned(id: CreatureId): CreatureDef {
  const def = CREATURES[id];
  const mvp = PINNED_MVP[id];
  if (mvp !== undefined) {
    const [hp, attack, defense, damage, speed, shots, ability] = mvp;
    // The MVP shape: one ability, no tags, no pages.
    const out: CreatureDef = {
      ...def,
      hp,
      attack,
      defense,
      damage,
      speed,
      shots,
      ability,
    };
    delete out.abilities;
    delete out.tags;
    delete out.caster;
    delete out.casterCard;
    return out;
  }
  const row = PINNED[id];
  if (row === undefined) return def;
  const [hp, attack, defense, damage, speed, shots] = row;
  return { ...def, hp, attack, defense, damage, speed, shots };
}
