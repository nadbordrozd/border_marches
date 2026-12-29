/**
 * A thin view of the hero's magic (the hero model, bead bzc.10, owns the
 * fields: `power`, `lore`, `mana`, `pages`, `scrolls`, school skills) and
 * the adventure-layer state magic adds on top: adventure-spell day effects
 * kept in `GameState.magic`.
 *
 * Magic reads the hero only through {@link heroMagic} and writes only
 * through {@link withHeroMagic}.
 */

import type { School } from "../battle/index.ts";
import {
  clampPower,
  pageMana,
  RANK_MAX_TIER,
  SCHOOLS,
} from "../battle/index.ts";
import {
  heroStats,
  manaCostPercent,
  maxMana,
  pagePower,
  ruleSwitches,
  schoolRank,
  scrollCaseSize,
  scrollPower,
  spellCostPercent,
  spellPowerBonus,
  vowRestrictions,
} from "../game/effects.ts";
import type { GameState, HeroState } from "../game/types.ts";
import { getHeroClass } from "../../data/classes.ts";
import { spellInfo } from "./catalog.ts";

/** What magic needs from a hero. */
export interface HeroMagic {
  readonly power: number;
  readonly lore: number;
  readonly mana: number;
  readonly maxMana: number;
  /** Battle and adventure spells the hero knows (its pages). */
  readonly knownSpells: readonly string[];
  readonly schoolRanks: { readonly [S in School]: number };
  /** Effective Power of a page of each school (RULES_V2 2.4). */
  readonly pagePower: { readonly [S in School]: number };
  readonly scrollPower: number;
  /** The scroll case (spell ids, one per scroll). */
  readonly scrolls: readonly string[];
  readonly scrollCase: number;
  /** Mana cost percentage of pages (100 = listed cost). */
  readonly costPercent: number;
  /** Fuels per battle. */
  readonly fuelMax: number;
  /**
   * Vows (RULES_V2 3.5): schools the hero may never cast, and the highest
   * school rank a max-school-rank vow allows per school. Learning a page
   * reads both ({@link canLearn}).
   */
  readonly barred?: readonly School[];
  readonly rankCap?: { readonly [S in School]?: number };
  /**
   * The hero's own faction and level: its faction's spells are learnt by
   * level (MAGIC_V3.md, {@link learnBlock}).
   */
  readonly faction?: string;
  readonly level?: number;
}

/** Day effects of adventure spells (RULES_V2 2.8, CONTENT_SPELLS 4). */
export interface HeroMagicStore {
  /** Adventure spells cast today (once per day per hero). */
  castToday: string[];
  /** Green Road: the day it is active. */
  greenRoadDay?: number;
  /** Last non-forest cell the hero stood on (Green Road). */
  lastClear?: [number, number];
  /** Lily Road (NAVAL 7.1, bead bzc.154): the day it is active. */
  lilyRoadDay?: number;
  /** Saved Hour: movement to add at the next day start. */
  saved?: number;
  /** Parley: monster ids without zone of control for this hero today. */
  parley?: string[];
  /** Parley's day. */
  parleyDay?: number;
  /**
   * Letter of Safe Conduct: monster ids without zone of control for every
   * hero of this hero's player on `conductDay`.
   */
  conduct?: string[];
  conductDay?: number;
}

/** Magic on the game state (optional: older saves have none). */
export interface MagicGameState {
  heroes: Record<string, HeroMagicStore>;
  /** Dowse marks per player: cells of buried things. */
  marks?: Record<string, Array<[number, number]>>;
  /** Read the Seal results per player (last reading). */
  readings?: Record<string, string[]>;
}

/** The hero's magic as the rules see it. */
export function heroMagic(hero: HeroState): HeroMagic {
  const stats = heroStats(hero);
  const schoolRanks = {} as { [S in School]: number };
  const powers = {} as { [S in School]: number };
  for (const s of SCHOOLS) {
    schoolRanks[s] = schoolRank(hero, s);
    powers[s] = pagePower(hero, s);
  }
  return {
    power: stats.power,
    lore: stats.lore,
    mana: hero.mana,
    maxMana: maxMana(hero),
    knownSpells: hero.pages,
    schoolRanks,
    pagePower: powers,
    scrollPower: scrollPower(hero),
    scrolls: hero.scrolls,
    scrollCase: scrollCaseSize(hero),
    costPercent: Math.max(1, 100 + manaCostPercent(hero)),
    fuelMax: ruleSwitches(hero).includes("fuel-uses-plus-1") ? 2 : 1,
    ...vowMagic(hero),
    faction: getHeroClass(hero.heroClass).faction,
    level: hero.level,
  };
}

/** Mana this hero pays for a battle page, as in battle (RULES_V2 2.3). */
export function battlePageMana(hero: HeroState, spellId: string): number {
  return pageMana(
    spellInfo(spellId).mana,
    Math.max(1, 100 + manaCostPercent(hero)),
    spellCostPercent(hero, spellId),
  );
}

/** The Power this hero casts a battle page or scroll at (RULES_V2 2.4). */
export function battlePagePower(
  hero: HeroState,
  spellId: string,
  scroll: boolean,
): number {
  return clampPower(
    (scroll ? scrollPower(hero) : pagePower(hero, spellInfo(spellId).school)) +
      spellPowerBonus(hero, spellId),
  );
}

/** The vows' limits on learning pages (never-cast, max-school-rank). */
function vowMagic(hero: HeroState): Pick<HeroMagic, "barred" | "rankCap"> {
  const barred: School[] = [];
  const rankCap: { [S in School]?: number } = {};
  for (const r of vowRestrictions(hero)) {
    if (r.kind === "never-cast") barred.push(r.school);
    if (r.kind === "max-school-rank") {
      for (const s of r.school === undefined ? SCHOOLS : [r.school]) {
        rankCap[s] = Math.min(rankCap[s] ?? 3, r.rank);
      }
    }
  }
  return {
    ...(barred.length > 0 ? { barred } : {}),
    ...(Object.keys(rankCap).length > 0 ? { rankCap } : {}),
  };
}

/** What magic changes: mana, the book, the scroll case. */
export interface HeroMagicPatch {
  readonly mana?: number;
  readonly knownSpells?: readonly string[];
  readonly scrolls?: readonly string[];
}

/** Writes the patch on a hero the caller owns (a clone), in place. */
export function withHeroMagic(hero: HeroState, patch: HeroMagicPatch): void {
  if (patch.mana !== undefined) hero.mana = Math.max(0, Math.round(patch.mana));
  if (patch.knownSpells !== undefined) hero.pages = [...patch.knownSpells];
  if (patch.scrolls !== undefined)
    hero.scrolls = patch.scrolls.slice(0, scrollCaseSize(hero));
}

export function storeOf(state: GameState, heroId: string): HeroMagicStore {
  return state.magic?.heroes[heroId] ?? { castToday: [] };
}

/**
 * The neutral stacks with no zone of control against the hero today: its
 * own Parleys, and the Letters of Safe Conduct any hero of its player used.
 */
export function pacified(state: GameState, hero: HeroState): Set<string> {
  const out = new Set<string>();
  const own = storeOf(state, hero.id);
  if (own.parleyDay === state.day)
    for (const id of own.parley ?? []) out.add(id);
  for (const h of state.heroes) {
    if (h.owner !== hero.owner) continue;
    const store = storeOf(state, h.id);
    if (store.conductDay === state.day)
      for (const id of store.conduct ?? []) out.add(id);
  }
  return out;
}

/** Mutable access to a hero's day store, in place. */
export function mutableStore(state: GameState, heroId: string): HeroMagicStore {
  if (!state.magic) state.magic = { heroes: {} };
  const m = state.magic;
  const cur = m.heroes[heroId] ?? { castToday: [] };
  m.heroes = { ...m.heroes, [heroId]: cur };
  return cur;
}

/**
 * The hero level from which a hero learns its own faction's spells of each
 * tier, school skill or not (index = tier; MAGIC_V3.md rule 5).
 */
export const OWN_SPELL_LEVEL: readonly number[] = [0, 1, 1, 4, 6, 9];

/** The school rank a spell tier needs (RANK_MAX_TIER: 0, 2, 4, 5). */
export function rankForTier(tier: number): number {
  const r = RANK_MAX_TIER.findIndex((max) => max >= tier);
  return r < 0 ? 3 : r;
}

/** Why a hero cannot learn a spell. */
export type LearnBlock =
  /** A vow bars the school outright. */
  | { readonly kind: "barred"; readonly school: School }
  /** A vow caps the school's rank below what the tier needs. */
  | {
      readonly kind: "capped";
      readonly school: School;
      readonly rank: number;
      readonly cap: number;
    }
  /** Its own faction's spell: this hero level, or the school rank. */
  | {
      readonly kind: "level";
      readonly level: number;
      readonly school: School;
      readonly rank: number;
    }
  /** The school rank is too low. */
  | { readonly kind: "rank"; readonly school: School; readonly rank: number };

/**
 * Why this hero cannot learn the spell, or null when it can: the one rule
 * of guilds, sites and the guild screen (RULES_V2 2.2, MAGIC_V3.md rule 5).
 * A spell needs its school's rank; a spell of the hero's own faction is
 * also open from a hero level, whichever comes first. Vows bar both ways.
 */
export function learnBlock(
  magic: Pick<
    HeroMagic,
    "schoolRanks" | "barred" | "rankCap" | "faction" | "level"
  >,
  spellId: string,
): LearnBlock | null {
  const { school, tier, faction } = spellInfo(spellId);
  if (canLearn(magic, school, tier)) return null;
  if (magic.barred?.includes(school)) return { kind: "barred", school };
  const rank = rankForTier(tier);
  const cap = magic.rankCap?.[school];
  if (cap !== undefined && cap < rank)
    return { kind: "capped", school, rank, cap };
  if (faction === null || faction !== magic.faction)
    return { kind: "rank", school, rank };
  const level = OWN_SPELL_LEVEL[tier] ?? 1;
  return (magic.level ?? 1) >= level
    ? null
    : { kind: "level", level, school, rank };
}

/** Whether the hero's school rank allows learning a spell of this tier. */
export function canLearn(
  magic: Pick<HeroMagic, "schoolRanks" | "barred" | "rankCap">,
  school: School,
  tier: number,
): boolean {
  // A vow's school is never learnt; a vow's rank cap limits the tier.
  if (magic.barred?.includes(school)) return false;
  const rank = Math.min(
    magic.schoolRanks[school],
    magic.rankCap?.[school] ?? 3,
  );
  return tier <= (RANK_MAX_TIER[rank] ?? 0);
}
