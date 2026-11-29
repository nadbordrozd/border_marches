/**
 * Rosters the duel tool measures (bead border_marches-bzc.180).
 *
 * A {@link Unit} is everything the battle engine and the tables need about
 * one creature. `currentRules()` reads the game's own data, so its tables
 * are the game as it is. The proposed roster of docs/design/CREATURES_V3.md
 * lives in proposal.ts and has the same shape.
 */
import { creatureFightValue } from "../../src/core/battle/damage.ts";
import { battleStatsFromCreature } from "../../src/core/battle/resolver.ts";
import type { BattleCreatureStats } from "../../src/core/battle/types.ts";
import { CREATURES } from "../../src/data/creatures.ts";
import { rosterOf } from "../../src/data/factionCreatures.ts";
import { birthrightOf } from "../../src/data/factions.ts";
import { SHOOTER_GUARD_SCALE } from "../../src/data/guardPool.ts";

export const FACTIONS = [
  "humans",
  "undead",
  "goblins",
  "candy",
  "dwarves",
] as const;
export type Faction = (typeof FACTIONS)[number];

export const SHORT: Readonly<Record<Faction, string>> = {
  humans: "Realm",
  undead: "Restless",
  goblins: "Horde",
  candy: "Candy",
  dwarves: "Deepforge",
};

/** Gold value of one unit of a resource (marketplace middle, BALANCE.md). */
const RESOURCE_GOLD = { gold: 1, wood: 150, ore: 150, essence: 400 } as const;

export interface Unit {
  /** Stats with every ability the creature fights with (trait included). */
  readonly stats: BattleCreatureStats;
  readonly growth: number;
  /** Gold-equivalent price of one creature. */
  readonly price: number;
  /** True for a faction creature (it fights as a native). */
  readonly native: boolean;
}

export interface Rules {
  readonly id: "current" | "proposed";
  /** The six creatures of a faction, tier 1 first. */
  roster(faction: Faction): readonly Unit[];
  /** A neutral guard creature by id. */
  neutral(id: string): Unit;
  /** Battle-start effect ids of a faction army. */
  startRules(faction: Faction): readonly string[];
  /** Creatures that got up are still there after a battle won. */
  readonly risenStay: boolean;
  /** A shooting guard stack's count is this share of its fight value's. */
  readonly shooterGuardScale: number;
}

export function goldPrice(cost: Readonly<Record<string, number>>): number {
  let total = 0;
  for (const [k, v] of Object.entries(cost))
    total += v * RESOURCE_GOLD[k as keyof typeof RESOURCE_GOLD];
  return total;
}

export function fightValue(unit: Unit): number {
  return creatureFightValue(unit.stats);
}

/** Fight value of one week of the creature's growth. */
export function weekValue(unit: Unit): number {
  return unit.growth * fightValue(unit);
}

function currentUnit(id: string, faction: Faction | null): Unit {
  const def = CREATURES[id as keyof typeof CREATURES];
  if (def === undefined) throw new Error(`no creature ${id}`);
  const base = battleStatsFromCreature(def);
  const right = faction === null ? undefined : birthrightOf(faction)?.ability;
  return {
    stats:
      right === undefined
        ? base
        : { ...base, abilities: [...base.abilities, right] },
    growth: def.growth,
    price: goldPrice(def.cost),
    native: faction !== null,
  };
}

export function currentRules(): Rules {
  return {
    id: "current",
    roster: (f) => rosterOf(f).map((c) => currentUnit(c.id, f)),
    neutral: (id) => currentUnit(id, null),
    startRules: (f) => {
      const rule = birthrightOf(f)?.startRule;
      return rule === undefined ? [] : [rule];
    },
    // The game keeps what rose after a battle won (bead bzc.188).
    risenStay: true,
    // The generator's own (bead bzc.190).
    shooterGuardScale: SHOOTER_GUARD_SCALE,
  };
}
