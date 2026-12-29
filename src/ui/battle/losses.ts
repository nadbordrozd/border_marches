/**
 * After-battle losses per unit type (beads bzc.92, bzc.104): the result
 * screen lists, per side, one row per creature type that lost units,
 * summing every stack of that creature, with just the number killed; a
 * type that lost nothing is left out. Losses come from the game-level
 * result (the survivors the game applies), so a side that loses everything
 * shows everything lost, and a stack that rose again counts what stands.
 * Summoned stacks are not part of either army and are left out.
 */
import { RAISED_CREATURE, battleAftermath } from "../../core/game/aftermath.ts";
import type {
  BattleResult as GameBattleResult,
  BattleSetup as GameBattleSetup,
} from "../../core/game/battle.ts";
import { getCreature } from "../../data/creatures.ts";
import type { CreatureId } from "../../data/types.ts";

/** A creature and how many of it, as in an army slot. */
export interface CreatureCount {
  readonly creature: CreatureId;
  readonly count: number;
}

/**
 * The stacks summed per creature, in the order each creature first
 * appears; empty stacks are skipped.
 */
export function totalsByCreature(
  stacks: readonly CreatureCount[],
): CreatureCount[] {
  const out: Array<{ creature: CreatureId; count: number }> = [];
  for (const s of stacks) {
    if (s.count <= 0) continue;
    const row = out.find((r) => r.creature === s.creature);
    if (row === undefined) out.push({ creature: s.creature, count: s.count });
    else row.count += s.count;
  }
  return out;
}

/** One creature type's line on the result screen. */
export interface LossRow {
  readonly creature: CreatureId;
  /** How many fought (all its stacks). */
  readonly before: number;
  /** How many were lost. */
  readonly lost: number;
  /** How many are left after the battle. */
  readonly left: number;
}

export interface BattleLosses {
  readonly attacker: readonly LossRow[];
  readonly defender: readonly LossRow[];
}

function sideRows(
  stacks: readonly CreatureCount[],
  survivors: readonly number[],
): LossRow[] {
  const rows: Array<{ creature: CreatureId; before: number; left: number }> =
    [];
  stacks.forEach((s, i) => {
    if (s.count <= 0) return;
    const left = Math.max(0, Math.min(s.count, survivors[i] ?? 0));
    const row = rows.find((r) => r.creature === s.creature);
    if (row === undefined)
      rows.push({ creature: s.creature, before: s.count, left });
    else {
      row.before += s.count;
      row.left += left;
    }
  });
  return rows.map((r) => ({ ...r, lost: r.before - r.left }));
}

/**
 * Each side's losses, one row per creature type that lost units, in
 * deployment order; types with no losses are left out.
 */
export function battleLosses(
  setup: GameBattleSetup,
  result: GameBattleResult,
): BattleLosses {
  const killed = (rows: LossRow[]): LossRow[] => rows.filter((r) => r.lost > 0);
  return {
    attacker: killed(sideRows(setup.attacker.stacks, result.attacker)),
    defender: killed(sideRows(setup.defender.stacks, result.defender)),
  };
}

/** The line a side with no losses shows instead of rows. */
export const NO_LOSSES = "No losses";

const counted = (creature: CreatureId, n: number): string => {
  const c = getCreature(creature);
  return `${n} ${n === 1 ? c.name : c.plural}`;
};

/** "3 Squires, 2 Knights and 1 Raptor". */
function listed(parts: readonly string[]): string {
  return parts.length < 2
    ? (parts[0] ?? "")
    : `${parts.slice(0, -1).join(", ")} and ${parts.at(-1)}`;
}

/** One gain of a battle won, for the result window. */
export interface GainLine {
  readonly creature: CreatureId | null;
  readonly text: string;
}

/**
 * What the battle gives `side`'s hero afterwards, a line for each: its
 * creatures that come back, the Skeletons that join, the gold (the same
 * numbers applyBattleResult writes, core/game/aftermath.ts).
 */
export function aftermathLines(
  setup: GameBattleSetup,
  result: GameBattleResult,
  side: "attacker" | "defender",
): GainLine[] {
  const after = battleAftermath(setup, result);
  if (after === null || after.side !== side) return [];
  const out: GainLine[] = [];
  const back = new Map<CreatureId, number>();
  setup[side].stacks.forEach((s, i) => {
    const n = after.back[i] ?? 0;
    if (n > 0) back.set(s.creature, (back.get(s.creature) ?? 0) + n);
  });
  if (back.size > 0) {
    const rows = [...back];
    const total = rows.reduce((n, [, x]) => n + x, 0);
    out.push({
      creature: rows[0]?.[0] ?? null,
      text: `${listed(after.backFrom)}: ${listed(rows.map(([c, n]) => counted(c, n)))} ${total === 1 ? "comes" : "come"} back.`,
    });
  }
  if (after.raised !== null) {
    const { count, from, noRoom } = after.raised;
    const who = counted(RAISED_CREATURE, count);
    out.push({
      creature: RAISED_CREATURE,
      text: noRoom
        ? `${from}: ${who} could join, but your army has no free slot.`
        : `${from}: ${who} ${count === 1 ? "joins" : "join"} your army.`,
    });
  }
  if (after.gold > 0)
    out.push({
      creature: null,
      text: `${after.goldFrom ?? "Artifacts"}: +${after.gold} gold.`,
    });
  return out;
}
