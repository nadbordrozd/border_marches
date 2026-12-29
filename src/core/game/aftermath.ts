/**
 * What a battle won gives the winning hero afterwards (bead bzc.307):
 * creatures that come back (Field Surgeon, the Repair Yard, Gardener's
 * Apron), Skeletons that join (Sexton's Spade) and gold (Bailiff's
 * Greatcoat). One pure function of the battle's setup and result, so the
 * battle's result window shows exactly what {@link applyBattleResult}
 * (battle.ts) then writes.
 *
 * Nothing brings a stack back above what it had; only the Spade can make
 * an army larger than it was.
 */
import { getCreature } from "../../data/creatures.ts";
import { REPAIR_YARD_SHARE, SPECIALS } from "../../data/factionTowns.ts";
import type { CreatureId } from "../../data/types.ts";
import type { BattleResult, BattleSetup, BattleStack } from "./battle.ts";

/** What the Spade digs up. */
export const RAISED_CREATURE: CreatureId = "skeleton";
/** Army slots of a hero. */
const ARMY_SLOTS = 7;

export interface BattleAftermath {
  side: "attacker" | "defender";
  /** Creatures each input stack gets back (0: none), in setup order. */
  back: number[];
  /** Who brings them back: skills, artifacts, the Repair Yard. */
  backFrom: string[];
  /**
   * Skeletons that join; `noRoom`: the army has neither Skeletons nor a
   * free slot, so none do.
   */
  raised: { count: number; from: string; noRoom: boolean } | null;
  gold: number;
  goldFrom: string | null;
}

/** A machine leaves a wreck (FACTION_DWARVES 1). */
function isMachineCreature(creature: CreatureId): boolean {
  return getCreature(creature).tags?.remains === "wreck";
}

/**
 * The last stand (RULES_V2 1.12): a winner left with no creatures keeps
 * one creature of its weakest stack, the one with the lowest fight value
 * per creature (the first in deployment order on a tie). Null when the
 * side brought no stacks.
 */
export function lastStand(
  stacks: readonly BattleStack[],
): { survivors: number[]; index: number } | null {
  let index = -1;
  let best = Infinity;
  stacks.forEach((s, i) => {
    const fv = getCreature(s.creature).fightValue;
    if (fv < best) {
      best = fv;
      index = i;
    }
  });
  if (index < 0) return null;
  return { survivors: stacks.map((_, i) => (i === index ? 1 : 0)), index };
}

/** Total HP of the creatures of `stacks` that died. */
export function killedHp(
  stacks: readonly BattleStack[],
  survivors: readonly number[],
): number {
  let hp = 0;
  stacks.forEach((s, i) => {
    hp += (s.count - (survivors[i] ?? 0)) * getCreature(s.creature).hp;
  });
  return hp;
}

/**
 * How many of `lost` creatures come back. Field Surgeon's tenths and the
 * Repair Yard's third add before rounding down (CONTENT_HEROES 2,
 * FACTION_DWARVES 9); with Gardener's Apron the sum rounds to the nearest,
 * so a small loss counts too. Never more than were lost.
 */
function returning(
  lost: number,
  creature: CreatureId,
  tenths: number,
  percent: number,
  yard: boolean,
): number {
  const { num, den } = REPAIR_YARD_SHARE;
  const whole = 100 * den;
  const share =
    (tenths * 10 + percent) * den +
    (yard && isMachineCreature(creature) ? 100 * num : 0);
  const round = percent > 0 ? Math.floor(whole / 2) : 0;
  return Math.min(lost, Math.floor((lost * share + round) / whole));
}

/** What the winner's hero gets after the battle, or null for nothing. */
export function battleAftermath(
  setup: BattleSetup,
  result: BattleResult,
): BattleAftermath | null {
  const side = result.winner;
  const mine = setup[side];
  if (mine.hero === null) return null;
  const foeSide = side === "attacker" ? "defender" : "attacker";
  const foe = setup[foeSide];
  const spoils = mine.hero.profile?.spoils;
  const retreated = result.retreat !== undefined;
  // A retreat ends the fight early: no surgeon, no yard.
  const tenths = retreated ? 0 : (spoils?.surgeonTenths ?? 0);
  const yard =
    !retreated && (mine.specials ?? []).includes(SPECIALS.repairYard);
  const percent = spoils?.returnPercent ?? 0;
  let left: readonly number[] = result[side];
  if (left.every((n) => n === 0))
    left = lastStand(mine.stacks)?.survivors ?? left;
  const back = mine.stacks.map((s, i) => {
    const lost = s.count - (left[i] ?? 0);
    return returning(lost, s.creature, tenths, percent, yard);
  });
  const anyBack = back.some((n) => n > 0);

  let raised: BattleAftermath["raised"] = null;
  if (spoils !== undefined && spoils.raisePercent > 0) {
    // A side that retreated left its dead uncounted: only ours are known.
    const dead =
      killedHp(mine.stacks, left) +
      (retreated ? 0 : killedHp(foe.stacks, result[foeSide]));
    const count = Math.floor(
      (dead * spoils.raisePercent) / (100 * getCreature(RAISED_CREATURE).hp),
    );
    const after = mine.stacks.map((s, i) => ({
      creature: s.creature,
      count: (left[i] ?? 0) + (back[i] ?? 0),
    }));
    const standing = after.filter((s) => s.count > 0);
    const noRoom =
      standing.length >= ARMY_SLOTS &&
      !standing.some((s) => s.creature === RAISED_CREATURE);
    if (count > 0) raised = { count, from: spoils.raiseFrom ?? "", noRoom };
  }
  const gold = spoils?.gold ?? 0;
  if (!anyBack && raised === null && gold === 0) return null;
  return {
    side,
    back,
    backFrom: anyBack
      ? [
          ...(spoils?.returnFrom ?? []),
          ...(yard &&
          mine.stacks.some(
            (s, i) => (back[i] ?? 0) > 0 && isMachineCreature(s.creature),
          )
            ? ["Repair Yard"]
            : []),
        ]
      : [],
    raised,
    gold,
    goldFrom: spoils?.goldFrom ?? null,
  };
}
