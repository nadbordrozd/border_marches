/**
 * Which creatures guard the map (bead bzc.184, MAP_COMPOSITION.md section
 * 12). The user: "the guardians should be more diverse. any type of creature
 * in the game is eligible."
 *
 * Everything here reads the creature data ({@link CREATURES}): no lists of
 * creatures by name, so a new or rebalanced creature joins by its data.
 */
import { CREATURES, isSwimmer } from "./creatures.ts";
import { SEA_CREATURE_IDS, SEA_HOMES } from "./sea.ts";
import { STRAY_HOMES } from "./strays.ts";
import type { CreatureDef, CreatureId, FactionId } from "./types.ts";

/**
 * Weight of each faction's creatures together in a draw; the neutrals (more
 * than a third of the roster) count as two factions, every other faction as
 * one, so neither a faction nor the neutrals dominate.
 */
export const GUARD_FACTION_WEIGHT: Readonly<
  Partial<Record<FactionId, number>>
> = { neutral: 2 };

/** A stray at home on a guard's ground is drawn this much more often. */
export const HOME_GROUND_WEIGHT = 2;

/**
 * Abilities that let a stack cross the battlefield over anything (they are
 * the battle registry's `teleportWalk` abilities; a test keeps them so).
 */
export const FLYING_ABILITY_IDS: readonly string[] = [
  "flight",
  "mist",
  "rotors",
  "swing-across",
];

/**
 * Abilities by which a creature's victim cannot answer, or answers too
 * late: they deny retaliation or strike first. No start-area guard has one.
 * They are the battle registry's `preventsRetaliation` and `firstStrike`
 * abilities (a test keeps them so), without Dirty Fighting, which needs
 * another Horde native and so never works on a neutral guard.
 */
export const NO_ANSWER_ABILITY_IDS: readonly string[] = [
  // Deny retaliation.
  "terror",
  "royal-dread",
  "lasso",
  // Strike first.
  "objection",
  "ambush",
];

/**
 * A shooting guard stack is placed at this share of its strength's count
 * (CREATURES_V3 3.6): shooters cost an army the most to reach.
 */
export const SHOOTER_GUARD_SCALE = 0.75;

/** The count of a guard of `def` sized at `count` creatures. */
export function guardCount(def: CreatureDef, count: number): number {
  return def.shots > 0
    ? Math.max(1, Math.round(count * SHOOTER_GUARD_SCALE))
    : count;
}

/**
 * The strength a guard stack stands for: its fight value, and for shooters
 * the fight value it was sized at before {@link guardCount} thinned it. Two
 * guards of equal strength are meant to be equal fights.
 */
export function guardStrength(def: CreatureDef, count: number): number {
  const fv = count * def.fightValue;
  return def.shots > 0 ? Math.round(fv / SHOOTER_GUARD_SCALE) : fv;
}

/** The fastest creature a start-area guard may be. */
export const TAME_MAX_SPEED = 6;

/**
 * A creature fit to guard a start's own area: it neither shoots, casts nor
 * flies, is no faster than {@link TAME_MAX_SPEED} and lets its victim
 * answer ({@link NO_ANSWER_ABILITY_IDS}), so no start meets a shooter, a
 * flyer or an unanswerable blow first while another meets a slow melee
 * stack.
 */
export function isTameGuard(def: CreatureDef): boolean {
  const abilities =
    def.abilities ?? (def.ability === null ? [] : [def.ability]);
  return (
    def.shots === 0 &&
    def.caster === undefined &&
    def.speed <= TAME_MAX_SPEED &&
    !abilities.some(
      (a) =>
        FLYING_ABILITY_IDS.includes(a) || NO_ANSWER_ABILITY_IDS.includes(a),
    )
  );
}

/**
 * Whether the creature can hold a sea cell: it swims, or sails a ship. A
 * swimmer with shots cannot (NAVAL.md 4.4: it would sit in the water out of
 * a melee army's reach).
 */
export function guardsSea(def: CreatureDef): boolean {
  return (
    (isSwimmer(def) && def.shots === 0) ||
    (SEA_HOMES as Partial<Record<CreatureId, { pirateShip?: true }>>)[def.id]
      ?.pirateShip === true
  );
}

/**
 * Whether the creature lives only in the sea (bead bzc.251): a sea guardian
 * (src/data/sea.ts) that swims. No such creature guards a land cell: no
 * Kraken guards a mine in the hills. The Corsair (it sails, and goes
 * ashore: a Pirate Cove's watch) and the swimming strays (the Bog Leech,
 * the Deep-Sea Diver and the Lagoon Lurker, at home in swamps, jungles and
 * wastelands) guard land too.
 */
export function isSeaOnly(def: CreatureDef): boolean {
  return (
    (SEA_CREATURE_IDS as readonly string[]).includes(def.id) && isSwimmer(def)
  );
}

/** Whether the creature can hold a land cell: it does not live only at sea. */
export function guardsLand(def: CreatureDef): boolean {
  return !isSeaOnly(def);
}

/**
 * Every creature of `tier` that can guard a cell of this kind: a sea cell
 * ({@link guardsSea}) or a land cell ({@link guardsLand}).
 */
export function guardCandidates(
  tier: number,
  place: { sea?: boolean; tame?: boolean } = {},
): CreatureDef[] {
  const all = Object.values(CREATURES).filter(
    (c) =>
      c.tier === tier && (place.sea === true ? guardsSea(c) : guardsLand(c)),
  );
  if (place.tame !== true) return all;
  const tame = all.filter(isTameGuard);
  return tame.length > 0 ? tame : all;
}

const refs = new Map<number, number>();

/**
 * The reference fight value of a tier: the median over every creature of the
 * tier, at sea or on land. A named map's "N creatures of tier T" means N
 * times this.
 */
export function tierFightValue(tier: number): number {
  let v = refs.get(tier);
  if (v === undefined) {
    const list = Object.values(CREATURES)
      .filter((c) => c.tier === tier)
      .map((c) => c.fightValue)
      .sort((a, b) => a - b);
    if (list.length === 0) throw new Error(`no creatures of tier ${tier}`);
    const mid = list.length >> 1;
    v =
      list.length % 2 === 1
        ? (list[mid] as number)
        : ((list[mid - 1] as number) + (list[mid] as number)) / 2;
    refs.set(tier, v);
  }
  return v;
}

/**
 * Draw weights for `candidates`: each faction's share is its weight, split
 * among its candidates (a stray at home on `terrain` counting double).
 */
export function guardWeights(
  candidates: readonly CreatureDef[],
  terrain?: string,
): number[] {
  const own = candidates.map((c) => {
    const home = (
      STRAY_HOMES as Partial<Record<CreatureId, { terrain: readonly string[] }>>
    )[c.id];
    return terrain !== undefined && home?.terrain.includes(terrain) === true
      ? HOME_GROUND_WEIGHT
      : 1;
  });
  const total = new Map<FactionId, number>();
  candidates.forEach((c, i) => {
    total.set(c.faction, (total.get(c.faction) ?? 0) + (own[i] ?? 1));
  });
  return candidates.map(
    (c, i) =>
      ((GUARD_FACTION_WEIGHT[c.faction] ?? 1) * (own[i] ?? 1)) /
      (total.get(c.faction) ?? 1),
  );
}
