/**
 * Guard classes (bead bzc.181, docs/design/MAP_COMPOSITION.md section 11):
 * how strong a guard is by what it holds. The user: "after 3 weeks I was
 * able to beat any guardian despite the fact that i only had the first 3
 * tiers of creatures. That's too weak."
 *
 * A guard below every class keeps the strength of GAME_DESIGN 8.3 (0.75 of
 * the prize, by ring); so do the starts' own (start zones, the start kit,
 * the starts' clusters and first straits). A guard of a class is raised to
 * the class's strength and to creatures of its tiers, never weakened.
 *
 * Strength is in **recruit weeks**: the fight value a town's tiers 1-3
 * recruit in one week ({@link recruitWeek}, from the creature data), so the
 * classes keep their meaning when creature numbers change. A player with
 * only tiers 1-3 has about 3.5 recruit weeks of army after three weeks.
 */
import type { ArtifactTier } from "./artifacts.ts";
import { rosterOf } from "./factionCreatures.ts";
import type { FactionId } from "./types.ts";

export type GuardClassId =
  "rich" | "valuable" | "strong" | "great" | "legendary";

export interface GuardClass {
  id: GuardClassId;
  /** Least prize value (or pass or bank value) that is in the class. */
  minValue: number;
  /** Guard fight value in recruit weeks. */
  weeks: number;
  /** Creature tiers that guard it (inclusive). */
  tiers: readonly [number, number];
}

/** The least creature tier of a Marvel's guard (bead bzc.244). */
export const MARVEL_GUARD_TIER = 6;

const cls = (
  id: GuardClassId,
  minValue: number,
  weeks: number,
  tiers: readonly [number, number],
): GuardClass => ({ id, minValue, weeks, tiers });

/**
 * Prizes: by the value the guard holds (a pocket's or cluster's things
 * together). Ordered by `minValue`. Each middle class is meant for a week
 * (rich week 2, valuable week 3, strong week 4, great week 5). Bead
 * bzc.261 (BALANCE.md 21; the user: "the guardians are still too weak"):
 * the army of the week after beats it losing 20-35% of its fight value,
 * its own week's army is mauled or beaten (bead bzc.250 had it a week
 * earlier: rich 3.8, valuable 5.8, strong 8, great 12, legendary 23).
 */
export const PRIZE_GUARD_CLASSES: readonly GuardClass[] = [
  // Essence springs away from home, rich clusters, tier 4 outposts.
  cls("rich", 3500, 5.6, [3, 4]),
  // A lone Wonder or Marvel piece, gold mines away from home.
  cls("valuable", 5000, 8, [4, 5]),
  // A Wonder with resources, smaller clearings.
  cls("strong", 7000, 11, [4, 6]),
  // Two artifacts together, most clearings.
  cls("great", 10_000, 16, [5, 6]),
  // Marvels and the richest clearings: tier 6 only (bead bzc.244, "tier
  // 6 creatures that will give you trouble well into month 2"): a week 7
  // army beats it about half the time (BALANCE.md 21; about 2.2 times a
  // week 6 army's fight value, which wins about a fifth of its fights).
  cls("legendary", 15_000, 32, [MARVEL_GUARD_TIER, MARVEL_GUARD_TIER]),
];

/**
 * The least guard an artifact of each tier lies under (bead bzc.202,
 * MAP_COMPOSITION section 17): "free" may lie unguarded, "guard" needs a
 * guard of any strength, a class id needs a guard of that prize class or
 * stronger. The user: "the most powerful ones guarded by the strongest
 * guardian". A guard follows the strongest artifact it holds and the value
 * of all it holds, whichever asks more.
 */
export const TIER_GUARD_CLASS: Readonly<
  Record<ArtifactTier, "free" | "guard" | GuardClassId>
> = {
  1: "free",
  2: "guard",
  3: "valuable",
  4: "legendary",
};

/**
 * Days of travel from every start within which no Legendary artifact lies
 * (bead bzc.202: "the top tier only far from starts").
 */
export const LEGENDARY_MIN_DAYS = 2;

/** The prize class a guard of an artifact of `tier` needs, if any. */
export function tierGuardClass(tier: ArtifactTier): GuardClass | undefined {
  const need = TIER_GUARD_CLASS[tier];
  return PRIZE_GUARD_CLASSES.find((c) => c.id === need);
}

/**
 * Passes and straits, by the value of what they open (PASS_VALUE): the
 * ways out of the starts (1800) stay as they were; the second ring, the
 * deep zones and the Hold's waters get harder. Bead bzc.261: 30% stronger
 * (2, 4 and 8 recruit weeks before; not measured).
 */
export const PASS_GUARD_CLASSES: readonly GuardClass[] = [
  cls("rich", 4000, 2.6, [3, 4]),
  cls("valuable", 7000, 5.2, [4, 5]),
  cls("great", 14_000, 10.4, [5, 6]),
];

/**
 * Banks (the guard inside), by the bank's value: small banks stay as they
 * were; medium, large and the vaults get harder. Bead bzc.261: 30% stronger
 * (3, 4.5, 8 and 9.5 recruit weeks before; not measured).
 */
export const BANK_GUARD_CLASSES: readonly GuardClass[] = [
  cls("rich", 5000, 3.9, [3, 4]),
  cls("valuable", 10_000, 5.85, [4, 5]),
  cls("strong", 15_000, 10.4, [4, 6]),
  cls("great", 16_000, 12.35, [5, 6]),
];

/**
 * The creature that leads a bank's guard once the bank is in a class
 * (higher tiers, in the bank's theme).
 */
export const BANK_CHAMPIONS: Readonly<Record<string, string>> = {
  "overgrown-greenhouse": "prize-pumpkin",
  "sealed-registry": "tin-titan",
  "stopped-belfry": "tin-titan",
  "quiet-yard": "rime-walrus",
  "thunderstruck-pylon-yard": "tin-titan",
  "landfall-wreck": "rime-walrus",
  "keepers-vault": "beanstalk-giant",
  "frost-giants-barrow": "rime-walrus",
  "brimstone-pit": "tin-titan",
  "drowned-temple": "lagoon-lurker",
  pyramid: "late-king",
  "sunken-tomb": "vampire",
  "gingerbread-cottage": "rock-candy-dragon",
  shipwreck: "sea-serpent",
  "coral-grotto": "sea-serpent",
  "krakens-deep": "kraken",
};

/** The champion's share of a bank's guard (fight value), by class. */
export const BANK_CHAMPION_SHARE: Readonly<Record<GuardClassId, number>> = {
  rich: 0.35,
  valuable: 0.5,
  strong: 0.6,
  great: 0.6,
  legendary: 0.6,
};

/**
 * A prize guard whose zone of control also shuts the way to this many
 * other objects is a way through as much as a guard of its prize: it is
 * raised no further than {@link WAY_CAP}, so it never walls a land off
 * behind a fight for weeks later.
 */
export const WAY_OBJECTS = 6;
export const WAY_CAP: GuardClassId = "rich";

/** Factor on a class's strength by ring (distance from the nearest start). */
export const CLASS_RING_FACTOR: readonly number[] = [0.9, 0.95, 1, 1.1];

/** Factor on a neutral town's garrison (never a start or the Hold). */
export const NEUTRAL_GARRISON_FACTOR = 1.4;

/** The class of `value` in `table`, or undefined below every class. */
export function guardClassOf(
  table: readonly GuardClass[],
  value: number,
): GuardClass | undefined {
  let out: GuardClass | undefined;
  for (const c of table) if (value >= c.minValue) out = c;
  return out;
}

/**
 * The factions the recruit week was calibrated on (bead bzc.181). The Lost
 * World, playable since bead bzc.217, is left out (its balance bead,
 * bzc.218, BALANCE.md 11.6): adding it lowers the week by 1.4% (3468 to
 * 3418), below the noise of any guard measurement, yet re-rolls every
 * map's guards and the named maps' fingerprints; and its fight value on
 * paper (the lowest per gold) understates an army that wins about half its
 * battles at equal gold.
 */
const PLAYABLE: readonly FactionId[] = [
  "humans",
  "undead",
  "goblins",
  "candy",
  "dwarves",
];

let week: number | undefined;

/**
 * One recruit week: the mean over those five factions of a week's growth
 * of tiers 1-3 in fight value (about 3470 since bead bzc.191).
 */
export function recruitWeek(): number {
  if (week === undefined) {
    let total = 0;
    for (const f of PLAYABLE) {
      for (const c of rosterOf(f)) {
        if (c.tier <= 3) total += c.growth * c.fightValue;
      }
    }
    week = total / PLAYABLE.length;
  }
  return week;
}

/** A class's guard fight value at `ring`, before the original jitter. */
export function classFightValue(c: GuardClass, ring: number): number {
  const f =
    CLASS_RING_FACTOR[Math.min(ring, CLASS_RING_FACTOR.length - 1)] ?? 1;
  return c.weeks * recruitWeek() * f;
}

/**
 * Attrition (bead bzc.244, BALANCE.md 16). The user: "your hero with
 * starting troops can barely beat the weakest guardians while taking
 * losses. to beat any of the guardians guarding mines you have to buy some
 * units from your town and you'll probably still take losses. attrition
 * is the key mechanic in the game."
 *
 * What a guard holds, weakest first: `loot` (resource piles, chests,
 * nothing: a way's or a bottleneck's guard), a `mine`, `treasure` (an
 * artifact, a site, a dwelling, a bank's hoard) or a `marvel` (a Legendary
 * artifact: a Marvel, its pieces, the strongest Wonders).
 */
export type GuardHolding = "loot" | "mine" | "treasure" | "marvel";

export const GUARD_HOLDINGS: readonly GuardHolding[] = [
  "loot",
  "mine",
  "treasure",
  "marvel",
];

export interface Attrition {
  /** Times the guard GAME_DESIGN 8.3 sizes by the prize (0.75 x value x ring). */
  factor: number;
  /** And at least this many recruit weeks ({@link recruitWeek}). */
  floorWeeks: number;
}

/**
 * A guard below every class is toughened to the stronger of its factor
 * and its floor when a game's guards are resolved (guard-roll.ts
 * toughenGuards), but no stronger than {@link ATTRITION_CAP_WEEKS} at
 * its ring; a classed guard keeps its class's strength. A starting army is
 * about 0.52 recruit weeks of fight value (1770-1830), a week 1 purchase
 * of tiers 1 and 2 about 0.65 more (BALANCE.md 16). Guards fight as five
 * or six stacks (bead bzc.252), which costs them about a fifth of their
 * bite against three, so the factors were raised by as much (BALANCE.md
 * 18):
 *
 * - `loot`: at least 0.9 weeks (about 3120), 3.6 times the 8.3 guard
 *   (about 3450 by a start): a starting army wins about two fights in
 *   three, losing about half of itself (bead bzc.261, BALANCE.md 21; 0.8
 *   and 3.2 before).
 * - `mine`: at least 2.7 recruit weeks (about 9360), 7 times (about 9450
 *   a day or two out): it needs the start and about two weeks of recruits
 *   (bead bzc.261; 1.15 and 3.4 before, which a week 1 army took losing a
 *   tenth).
 * - `treasure`: at least 2.9 weeks (about 10,060), 7.5 times: kept above a
 *   mine (1.4 and 3.7 before; not measured).
 * - `marvel`: the Legendary class (above), tier 6.
 */
export const ATTRITION: Readonly<Record<GuardHolding, Attrition>> = {
  loot: { factor: 3.6, floorWeeks: 0.9 },
  mine: { factor: 7, floorWeeks: 2.7 },
  treasure: { factor: 7.5, floorWeeks: 2.9 },
  marvel: { factor: 7.5, floorWeeks: 2.9 },
};

/**
 * A toughened guard below every class grows no stronger than this many
 * recruit weeks at its ring ({@link attritionCapFv}), so the classes stay
 * above it (a start's own gold mine, a way's guard: the ways' cap,
 * {@link WAY_CAP}, too). It was the rich class's strength; bead bzc.250
 * raised that class to 3.8 weeks and left the cap at its 3, and bead
 * bzc.261 raised it with every guard, by 30%, to 3.9 (the rich class is
 * 5.6).
 */
export const ATTRITION_CAP_WEEKS = 3.9;

/** The most fight value a toughened guard below every class has at `ring`. */
export function attritionCapFv(ring: number): number {
  const f =
    CLASS_RING_FACTOR[
      Math.min(Math.max(0, ring), CLASS_RING_FACTOR.length - 1)
    ] ?? 1;
  return ATTRITION_CAP_WEEKS * recruitWeek() * f;
}
