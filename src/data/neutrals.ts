/**
 * Neutral monsters: the roster, guard sizing rings and the Warlord's Hold
 * garrison (GAME_DESIGN.md section 8).
 */
import { FACTION_CREATURES } from "./factionCreatures.ts";
import type { CreatureDef, CreatureId, NeutralCreatureId } from "./types.ts";

function neutral(
  def: Omit<CreatureDef, "faction" | "growth" | "cost">,
): CreatureDef {
  return { ...def, faction: "neutral", growth: 0, cost: {} };
}

const FACTION = (id: CreatureId): CreatureDef => {
  const def = FACTION_CREATURES[id];
  if (def === undefined) throw new Error(`no faction creature ${id}`);
  return def;
};

/**
 * The guard roster (GAME_DESIGN.md section 8.1). Since v0.2 the Goblin,
 * Skeleton, Bomb Chucker, Wolf Rider, Ogre and Orc Warboss records are the
 * Horde's and the Restless's creatures (one record per id); the Orc Brute
 * and the Troll stay neutral.
 */
export const NEUTRAL_CREATURES: Readonly<
  Record<NeutralCreatureId, CreatureDef>
> = {
  goblin: FACTION("goblin"),
  skeleton: FACTION("skeleton"),
  "bomb-chucker": FACTION("bomb-chucker"),
  "wolf-rider": FACTION("wolf-rider"),
  "orc-brute": neutral({
    id: "orc-brute",
    name: "Orc Brute",
    plural: "Orc Brutes",
    tier: 3,
    hp: 28,
    attack: 9,
    defense: 6,
    damage: 6,
    speed: 4,
    shots: 0,
    ability: null,
    abilities: ["bully"],
    fightValue: 227,
    sprite: "goblin-orc-brute",
  }),
  troll: neutral({
    id: "troll",
    name: "Troll",
    plural: "Trolls",
    tier: 4,
    hp: 50,
    attack: 11,
    defense: 9,
    damage: 10,
    speed: 5,
    shots: 0,
    ability: "regenerate",
    fightValue: 447,
    sprite: "goblin-troll",
  }),
  ogre: FACTION("ogre"),
  "orc-warboss": FACTION("orc-warboss"),
};

export const NEUTRAL_CREATURE_IDS: readonly NeutralCreatureId[] = [
  "goblin",
  "skeleton",
  "bomb-chucker",
  "wolf-rider",
  "orc-brute",
  "troll",
  "ogre",
  "orc-warboss",
];

/** A guard ring: distance band from the player's town and target guard FV. */
export interface GuardRing {
  ring: number;
  /** Movement-cost distance band (exclusive min, inclusive max). */
  minDistance: number;
  maxDistance: number;
  minFightValue: number;
  maxFightValue: number;
}

/** GAME_DESIGN.md section 8.3. Distances are movement points (1 day = 1500). */
export const GUARD_RINGS: readonly GuardRing[] = [
  {
    ring: 0,
    minDistance: 0,
    maxDistance: 1500,
    minFightValue: 600,
    maxFightValue: 1200,
  },
  {
    ring: 1,
    minDistance: 1500,
    maxDistance: 3000,
    minFightValue: 1200,
    maxFightValue: 3000,
  },
  {
    ring: 2,
    minDistance: 3000,
    maxDistance: 6000,
    minFightValue: 3000,
    maxFightValue: 8000,
  },
  {
    ring: 3,
    minDistance: 6000,
    maxDistance: Number.POSITIVE_INFINITY,
    minFightValue: 8000,
    maxFightValue: 16000,
  },
];

/**
 * A neutral guard in battle is deployed as five or six stacks (bead
 * bzc.252, BALANCE.md section 18): fewer only when it has fewer creatures
 * than {@link NEUTRAL_MIN_BATTLE_STACKS}, six from
 * {@link NEUTRAL_SIX_STACKS_FROM} creatures, at most this many.
 */
export const NEUTRAL_MAX_BATTLE_STACKS = 6;

/** A neutral guard of at least this many creatures fights as this many stacks or more. */
export const NEUTRAL_MIN_BATTLE_STACKS = 5;

/** A neutral stack of this many creatures or more fights as six stacks. */
export const NEUTRAL_SIX_STACKS_FROM = 24;

export interface GarrisonStack {
  creature: CreatureId;
  count: number;
}

/**
 * The Warlord's Hold garrison (GAME_DESIGN.md section 8.4), in slot order:
 * 3 Warbosses and 7 Ogres since the deeper tiers (bzc.253, BALANCE.md 17;
 * 4 and 8 before), about the same fight value.
 */
export const HOLD_GARRISON: readonly GarrisonStack[] = [
  { creature: "orc-warboss", count: 3 },
  { creature: "ogre", count: 7 },
  { creature: "troll", count: 14 },
  { creature: "orc-brute", count: 30 },
  { creature: "bomb-chucker", count: 30 },
];

/**
 * The fortified Hold's old +2 Defense (like a Palisade); the map generator
 * still records it on the Hold's town spec. Its battles are sieges now.
 */
export const HOLD_DEFENSE_BONUS = 2;

/** The Hold's walls in a siege: those of fort level 1 (docs/design/SIEGE.md 2). */
export const HOLD_SIEGE_LEVEL = 1;

/** Display name of the neutral goblin town. */
export const HOLD_NAME = "Warlord's Hold";
