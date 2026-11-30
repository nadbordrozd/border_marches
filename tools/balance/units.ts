/**
 * The roster the duel tool measures (bead border_marches-bzc.180).
 *
 * A {@link Unit} is everything the battle engine and the tables need about
 * one creature. `currentRules()` reads the game's own data, so the tables
 * are the game as it is; `drills` adds every faction Drill to its creature.
 */
import { creatureFightValue } from "../../src/core/battle/damage.ts";
import { battleStatsFromCreature } from "../../src/core/battle/resolver.ts";
import type { BattleCreatureStats } from "../../src/core/battle/types.ts";
import { CREATURES } from "../../src/data/creatures.ts";
import { rosterOf } from "../../src/data/factionCreatures.ts";
import { birthrightOf, townTree } from "../../src/data/factions.ts";
import { SHOOTER_GUARD_SCALE } from "../../src/data/guardPool.ts";

export const FACTIONS = [
  "humans",
  "undead",
  "goblins",
  "candy",
  "dwarves",
  "lost-world",
] as const;
export type Faction = (typeof FACTIONS)[number];

export const SHORT: Readonly<Record<Faction, string>> = {
  humans: "Realm",
  undead: "Restless",
  goblins: "Horde",
  candy: "Candy",
  dwarves: "Deepforge",
  "lost-world": "Lost World",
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
  /** "current", or "drilled" with every Drill built. */
  readonly id: "current" | "drilled";
  /** The six creatures of a faction, tier 1 first. */
  roster(faction: Faction): readonly Unit[];
  /** A neutral guard creature by id. */
  neutral(id: string): Unit;
  /** Battle-start effect ids of a faction army. */
  startRules(faction: Faction): readonly string[];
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

/** The ability each faction creature's Drill teaches (src/data). */
function drillsOf(faction: Faction): ReadonlyMap<string, string> {
  return new Map(
    Object.values(townTree(faction)?.buildings ?? {}).flatMap((b) =>
      b.drill ? [[b.drill.creature as string, b.drill.ability] as const] : [],
    ),
  );
}

function currentUnit(
  id: string,
  faction: Faction | null,
  drilled = false,
): Unit {
  const def = CREATURES[id as keyof typeof CREATURES];
  if (def === undefined) throw new Error(`no creature ${id}`);
  const base = battleStatsFromCreature(def);
  const right = faction === null ? undefined : birthrightOf(faction)?.ability;
  const drill =
    drilled && faction !== null ? drillsOf(faction).get(id) : undefined;
  const added = [right, drill].filter((a) => a !== undefined);
  return {
    stats:
      added.length === 0
        ? base
        : { ...base, abilities: [...base.abilities, ...added] },
    growth: def.growth,
    price: goldPrice(def.cost),
    native: faction !== null,
  };
}

export function currentRules(drilled = false): Rules {
  return {
    id: drilled ? "drilled" : "current",
    roster: (f) => rosterOf(f).map((c) => currentUnit(c.id, f, drilled)),
    neutral: (id) => currentUnit(id, null),
    startRules: (f) => {
      const rule = birthrightOf(f)?.startRule;
      return rule === undefined ? [] : [rule];
    },
    // The generator's own (bead bzc.190).
    shooterGuardScale: SHOOTER_GUARD_SCALE,
  };
}
