/**
 * Which creatures guard the map (bead bzc.184, MAP_COMPOSITION.md section
 * 12). The user: "the guardians should be more diverse. any type of creature
 * in the game is eligible."
 *
 * Everything here reads the creature data ({@link CREATURES}): no lists of
 * creatures by name, so a new or rebalanced creature joins by its data.
 * Bead bzc.261: a guard is its tier and its strength; its creature is an
 * even draw over the tier ({@link guardWeights}).
 */
import { CREATURES, isSwimmer } from "./creatures.ts";
import { SEA_CREATURE_IDS, SEA_HOMES } from "./sea.ts";
import { STRAY_HOMES } from "./strays.ts";
import type { CreatureDef, CreatureId } from "./types.ts";

/**
 * A stray at home on a guard's ground is drawn this much more often (bead
 * bzc.261: a small bonus; every other creature of the tier weighs 1).
 */
export const HOME_GROUND_WEIGHT = 1.5;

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
 * Abilities that deny their victim its retaliation: no start-area guard has
 * one. They are the battle registry's `preventsRetaliation` abilities (a
 * test keeps them so), without Dirty Fighting, which needs another Horde
 * native and so never works on a neutral guard.
 */
export const NO_RETALIATION_ABILITY_IDS: readonly string[] = [
  "terror",
  "royal-dread",
  "lasso",
  "run-run",
];

/** Abilities that strike first (the registry's `firstStrike` abilities). */
export const FIRST_STRIKE_ABILITY_IDS: readonly string[] = [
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
export const TAME_MAX_SPEED = 7;
/** The most shots a start-area guard may carry (a short volley). */
export const TAME_MAX_SHOTS = 4;
/** From this tier on a start-area guard may cast: no first week fights it. */
export const TAME_CASTER_TIER = 4;

const abilitiesOf = (def: CreatureDef): readonly string[] =>
  def.abilities ?? (def.ability === null ? [] : [def.ability]);

/**
 * A creature fit to guard a start's own area: it does not fly, lets its
 * victim answer ({@link NO_RETALIATION_ABILITY_IDS}), is no faster than
 * {@link TAME_MAX_SPEED}, carries at most {@link TAME_MAX_SHOTS} shots and
 * casts only from tier {@link TAME_CASTER_TIER} on.
 *
 * Bead bzc.264 loosened it (before: Speed 6, no shots, no casters, no first
 * strike): tier 2 had three such creatures on land and tier 4 two, so one
 * start's guards repeated. Now they have five and nine. Starts stay equal,
 * since the k-th guard of a tier and strength is the same creature by every
 * start (src/core/map/guard-roll.ts).
 */
export function isTameGuard(def: CreatureDef): boolean {
  return (
    def.shots <= TAME_MAX_SHOTS &&
    (def.caster === undefined || def.tier >= TAME_CASTER_TIER) &&
    def.speed <= TAME_MAX_SPEED &&
    !abilitiesOf(def).some(
      (a) =>
        FLYING_ABILITY_IDS.includes(a) ||
        NO_RETALIATION_ABILITY_IDS.includes(a),
    )
  );
}

/** The fastest creature of a start's first fights. */
export const GENTLE_MAX_SPEED = 6;

/**
 * A creature for a start's first fights (bead bzc.321.5): a tame one that
 * walks up and trades blows. It neither shoots, casts nor strikes first and
 * is no faster than {@link GENTLE_MAX_SPEED}.
 */
export function isGentleGuard(def: CreatureDef): boolean {
  return (
    isTameGuard(def) &&
    def.shots === 0 &&
    def.caster === undefined &&
    def.speed <= GENTLE_MAX_SPEED &&
    !abilitiesOf(def).some((a) => FIRST_STRIKE_ABILITY_IDS.includes(a))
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
  place: { sea?: boolean; tame?: boolean; gentle?: boolean } = {},
): CreatureDef[] {
  const all = Object.values(CREATURES).filter(
    (c) =>
      c.tier === tier && (place.sea === true ? guardsSea(c) : guardsLand(c)),
  );
  if (place.tame !== true && place.gentle !== true) return all;
  const tame = all.filter(place.gentle === true ? isGentleGuard : isTameGuard);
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
 * Draw weights for `candidates` (bead bzc.261): an even draw over the
 * creatures, a stray at home on `terrain` weighing
 * {@link HOME_GROUND_WEIGHT}, and each weight divided by one plus the
 * times the creature already guards this map (`uses`), so a map shows its
 * tier's whole roster before it repeats one. No faction weighting: the
 * user, "if you set the guardian to be a random creature and only specify
 * the tier and strength then it would come out more diverse".
 */
export function guardWeights(
  candidates: readonly CreatureDef[],
  terrain?: string,
  uses?: ReadonlyMap<string, number>,
): number[] {
  return candidates.map((c) => {
    const home = (
      STRAY_HOMES as Partial<Record<CreatureId, { terrain: readonly string[] }>>
    )[c.id];
    const own =
      terrain !== undefined && home?.terrain.includes(terrain) === true
        ? HOME_GROUND_WEIGHT
        : 1;
    return own / (1 + (uses?.get(c.id) ?? 0));
  });
}
