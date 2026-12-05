/**
 * Calendar, experience levels, creature growth and fight value: the small
 * numeric rules of the adventure layer.
 */
import { DAYS_PER_WEEK, WEEKS_PER_MONTH, xpCurve } from "../../data/hero.ts";
import {
  NEUTRAL_MAX_BATTLE_STACKS,
  NEUTRAL_MIN_BATTLE_STACKS,
  NEUTRAL_SIX_STACKS_FROM,
} from "../../data/neutrals.ts";
import type { CreatureDef } from "../../data/types.ts";

export interface Calendar {
  /** Absolute day, 1-based. */
  day: number;
  /** 1..7 */
  dayOfWeek: number;
  /** Week within the month, 1..4. */
  week: number;
  /** 1-based. */
  month: number;
  /** Absolute week, 1-based. */
  weekOfGame: number;
}

/** GAME_DESIGN.md section 5: 7-day weeks, 4-week months, day 1 = 1/1/1. */
export function calendar(day: number): Calendar {
  const d = day - 1;
  const weekOfGame = Math.floor(d / DAYS_PER_WEEK) + 1;
  return {
    day,
    dayOfWeek: (d % DAYS_PER_WEEK) + 1,
    week: ((weekOfGame - 1) % WEEKS_PER_MONTH) + 1,
    month: Math.floor((weekOfGame - 1) / WEEKS_PER_MONTH) + 1,
    weekOfGame,
  };
}

/** Whether `day` is day 1 of week 2 or later (weekly growth day). */
export function isGrowthDay(day: number): boolean {
  return day > 1 && (day - 1) % DAYS_PER_WEEK === 0;
}

/**
 * Total XP needed to reach `level` (level 1 = 0): 100 x (L - 1) x (L + 2)
 * (RULES_V2 3.2).
 */
export function xpForLevel(level: number): number {
  if (!Number.isInteger(level) || level < 1) {
    throw new RangeError(`bad level ${level}`);
  }
  return xpCurve(level);
}

/** The level a hero with `xp` total experience has reached. */
export function levelForXp(xp: number): number {
  let level = 1;
  while (xpForLevel(level + 1) <= xp) level++;
  return level;
}

/**
 * One week of growth for a dwelling (FACTION_LOST_WORLD.md section 6).
 * Without the Stockade: `growth` creatures, remainder unchanged. With it:
 * t = 3 x growth + remainder, add floor(t / 2), keep t mod 2.
 */
export function weeklyGrowth(
  growth: number,
  stockade: boolean,
  remainder: number,
): { added: number; remainder: number } {
  if (!stockade) return { added: growth, remainder };
  const t = 3 * growth + remainder;
  return { added: Math.floor(t / 2), remainder: t % 2 };
}

/**
 * Fight value per creature (GAME_DESIGN.md section 8.2): a map-generation
 * heuristic; in battle only the round-limit verdict reads it (RULES_V2
 * 1.12).
 * round(10 x sqrt(HP x Dmg) x (1 + 0.05 x (Atk + Def)) x (1.25 if ranged)).
 */
export function fightValue(def: CreatureDef): number {
  const ranged = def.shots > 0 ? 1.25 : 1;
  return Math.round(
    10 *
      Math.sqrt(def.hp * def.damage) *
      ((20 + def.attack + def.defense) / 20) *
      ranged,
  );
}

/**
 * How many stacks a neutral stack of `count` fights as (bead bzc.252):
 * one per creature below 5, five up to 23 creatures, six from 24.
 */
export function neutralStackCount(count: number): number {
  if (!Number.isInteger(count) || count < 1) return 0;
  if (count < NEUTRAL_MIN_BATTLE_STACKS) return count;
  return count >= NEUTRAL_SIX_STACKS_FROM
    ? NEUTRAL_MAX_BATTLE_STACKS
    : NEUTRAL_MIN_BATTLE_STACKS;
}

/** `count` in `k` parts as equal as possible, larger first. */
function evenParts(count: number, k: number): number[] {
  const base = Math.floor(count / k);
  const extra = count % k;
  return Array.from({ length: k }, (_, i) => base + (i < extra ? 1 : 0));
}

/**
 * How a neutral stack of `count` is deployed in battle: neutralStackCount
 * stacks with sizes as equal as possible, larger first.
 */
export function splitNeutralStack(count: number): number[] {
  const k = neutralStackCount(count);
  return k === 0 ? [] : evenParts(count, k);
}

/**
 * How a site's guard (a bank's, vault's or sealed box's keepers) is
 * deployed in battle (bead bzc.252): a guard of fewer than five stacks
 * splits its biggest stacks (by creatures per part; a tie goes to the
 * stack split less; never below one creature a part) until it fights as
 * five, each stack's parts as equal as possible, larger first
 * and next to each other. `origin[i]` is the guard stack that deployed
 * stack i came from. A guard of five or more stacks deploys as it is.
 */
export function splitSiteGuard<S extends { count: number }>(
  guard: readonly S[],
): { stacks: S[]; origin: number[] } {
  const parts = guard.map(() => 1);
  let total = guard.length;
  while (total < NEUTRAL_MIN_BATTLE_STACKS) {
    let best = -1;
    for (let i = 0; i < guard.length; i++) {
      const n = (guard[i] as S).count;
      const p = parts[i] as number;
      if (n < p + 1) continue;
      // The biggest parts split first; on a tie, the stack split less.
      const size = n / p;
      const bestP = best < 0 ? 0 : (parts[best] as number);
      const bestSize = best < 0 ? 0 : (guard[best] as S).count / bestP;
      if (best < 0 || size > bestSize || (size === bestSize && p < bestP)) {
        best = i;
      }
    }
    if (best < 0) break;
    parts[best] = (parts[best] as number) + 1;
    total++;
  }
  const stacks: S[] = [];
  const origin: number[] = [];
  guard.forEach((s, i) => {
    for (const count of evenParts(s.count, parts[i] as number)) {
      stacks.push({ ...s, count });
      origin.push(i);
    }
  });
  return { stacks, origin };
}
