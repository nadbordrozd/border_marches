/**
 * The lookup of every creature in the game (faction creatures, neutrals,
 * strays and sea guardians). The Lost World's roster lives with the other
 * factions' in factionCreatures.ts (bead bzc.212).
 */
import { FACTION_CREATURES, LOST_WORLD_CREATURES } from "./factionCreatures.ts";
import { NEUTRAL_CREATURES } from "./neutrals.ts";
import { SEA_CREATURES } from "./sea.ts";
import { STRAY_CREATURES } from "./strays.ts";
import type { CreatureDef, CreatureId } from "./types.ts";

/**
 * Every creature in the game, by id. The Lost World's come first, where
 * the MVP roster stood: the map generator's outpost pool walks this
 * record in order, so its rolls do not move.
 */
export const CREATURES: Readonly<Record<CreatureId, CreatureDef>> = {
  ...Object.fromEntries(LOST_WORLD_CREATURES.map((c) => [c.id, c])),
  ...NEUTRAL_CREATURES,
  ...(FACTION_CREATURES as Record<string, CreatureDef>),
  ...STRAY_CREATURES,
  ...SEA_CREATURES,
} as Readonly<Record<CreatureId, CreatureDef>>;

/** A creature's battle ability ids (its `abilities`, or its MVP ability). */
export function creatureAbilities(def: CreatureDef): readonly string[] {
  return def.abilities ?? (def.ability === null ? [] : [def.ability]);
}

/**
 * Whether the creature is a Swimmer (NAVAL.md 3.1): it may walk into,
 * through and stand on sea hexes.
 */
export function isSwimmer(def: CreatureDef): boolean {
  return creatureAbilities(def).includes("swimmer");
}

export function isCreatureId(id: unknown): id is CreatureId {
  return typeof id === "string" && Object.hasOwn(CREATURES, id);
}

/** The creature with this id; throws on an unknown id. */
export function getCreature(id: string): CreatureDef {
  if (!isCreatureId(id)) throw new Error(`unknown creature "${id}"`);
  return CREATURES[id];
}

/** Whether the creature shoots (has shots). */
export function isRanged(def: CreatureDef): boolean {
  return def.shots > 0;
}
