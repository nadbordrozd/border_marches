/**
 * What the battle spells share besides their target rules (targets.ts):
 * Fuel, sized conditions, summons, remains, and the shapes the faction
 * books need (docs/design/MAGIC_V3.md, "How to add a faction spell").
 * Written only in the verbs of the grammar ({@link Effects}).
 *
 * This file must not import spells.ts: the faction files import both this
 * file and, as a type only, `SpellDef`.
 */

import {
  battleStatsFromCreature,
  getStack,
  groundAt,
  isAlive,
  sameHex,
} from "../battle/index.ts";
import type {
  BattleCreatureStats,
  BattleSide,
  BattleState,
  CastContext,
  Effects,
  Gate,
  Hex,
  StackId,
} from "../battle/index.ts";
import { otherSide } from "../battle/rules.ts";
import { getCreature } from "../../data/creatures.ts";
import type { CreatureId } from "../../data/types.ts";
import { MAX_SIZE } from "./kinds.ts";
import { isFreeHex, sideStacks, stacksOn } from "./targets.ts";

// ---------------------------------------------------------------------------
// Numbers

/** base + per x P. */
export function scaled(base: number, per: number, p: number): number {
  return base + per * p;
}

/** A Fuelled size: doubled, or tripled with Bonfire (fuel-triples). */
export function dbl(x: number, c: CastContext): number {
  return c.fuelled ? (c.fuelFactor ?? 2) * x : x;
}

// ---------------------------------------------------------------------------
// What Fuel changes, in words ("40 damage becomes 80")

/** One number Fuel multiplies, with the words it is read with. */
export interface FuelPart {
  /** "40", "+2", "25%", "up to 140". */
  readonly value: string;
  /** "damage", "Defense", "less damage". */
  readonly what: string;
}

/** What a spell does at `m` times its size and Power `p` (m = 1: unfuelled). */
export type FuelWords = (m: number, p: number) => readonly FuelPart[];

export function fuelPart(value: number, what: string): FuelPart[] {
  return [{ value: String(value), what }];
}

export function harmed(x: number): FuelPart[] {
  return fuelPart(x, "damage");
}

export function healed(x: number): FuelPart[] {
  return fuelPart(x, "HP healed");
}

export function plus(x: number, stat: string): FuelPart[] {
  return [{ value: `+${x}`, what: stat }];
}

/** A percentage, held to the cap of the condition `kind` it is the size of. */
export function percent(x: number, what: string, kind = ""): FuelPart[] {
  return [{ value: `${capped(kind, x)}%`, what }];
}

/** The biggest stack a spell takes: its HP gate. */
export function upTo(hp: number): FuelPart[] {
  return [{ value: `up to ${hp}`, what: "HP" }];
}

/** A summon worth `budget` HP, counted. */
export function called(budget: number, hp: number, who: string): FuelPart[] {
  return fuelPart(summonBudget({ hp }, budget), who);
}

/** "40 damage becomes 80": Fuel's effect on a spell cast at Power `p`. */
export function fuelChange(
  words: FuelWords,
  factor: number,
  p: number,
): string {
  const before = words(1, p);
  const after = words(factor, p);
  const list = (xs: readonly string[]): string => xs.join(" and ");
  // "10 Seedlings become 20"; two numbers are plural as well.
  const many =
    before.length > 1 || / [A-Z]\w*(?:s|en)$/.test(` ${before[0]?.what ?? ""}`);
  return `${list(before.map((x) => `${x.value} ${x.what}`))} ${many ? "become" : "becomes"} ${list(after.map((x) => x.value.replace(/^up to /, "")))}`;
}

// ---------------------------------------------------------------------------
// Conditions

export function bears(fx: Effects, id: StackId, kind: string): boolean {
  return fx.stack(id).conditions.some((c) => c.kind === kind);
}

export function endKind(fx: Effects, id: StackId, kind: string): void {
  const c = fx.stack(id).conditions.find((x) => x.kind === kind);
  if (c) fx.endCondition(id, c.uid);
}

/** Ends every harmful effect (bane) on a stack. */
export function endBanes(fx: Effects, id: StackId): void {
  for (const c of fx.stack(id).conditions)
    if (c.polarity === "bane" && fx.isAlive(id)) fx.endCondition(id, c.uid);
}

function hpGate(max: number): Gate {
  return { measure: "hp", max };
}

/** A Hold's gate: base, doubled by Fuel. */
export function holdGate(base: number, c: CastContext): Gate {
  return hpGate(dbl(base, c));
}

function capped(kind: string, size: number): number {
  const m = MAX_SIZE[kind];
  return m === undefined ? size : Math.min(m, size);
}

/** Adds a sized condition; the size counts Fuel and the kind's cap. */
export function addSized(
  fx: Effects,
  target: StackId,
  kind: string,
  size: number,
  clock: number,
): void {
  const s = capped(kind, size);
  const m = MAX_SIZE[kind];
  fx.addCondition(target, {
    kind,
    size: s,
    clock,
    ...(m !== undefined ? { maxSize: m } : {}),
  });
}

/**
 * The clock of a condition that must cover exactly the stack's next turn:
 * 1 when that turn is still to come this round, else 2 (clocks count down
 * at the round's end). Dazed and Nap Time's Napping use it.
 */
export function nextTurnClock(state: BattleState, id: StackId): 1 | 2 {
  return state.queue.includes(id) || state.waiting.includes(id) ? 1 : 2;
}

/**
 * The stack misses its next turn (Dazed): a Hold with no gate, so a stack
 * of any size can be held, but never twice in a row (Wary).
 */
export function loseNextTurn(fx: Effects, id: StackId): void {
  fx.addCondition(id, { kind: "dazed", clock: nextTurnClock(fx.state, id) });
}

// ---------------------------------------------------------------------------
// Who is touched

/** Every living enemy of `side`, in timeline order. */
export function foesOf(state: BattleState, side: BattleSide): StackId[] {
  return sideStacks(state, otherSide(side));
}

/** The living enemies of `side` standing on these hexes, in timeline order. */
export function foesOn(
  state: BattleState,
  side: BattleSide,
  hexes: readonly Hex[],
): StackId[] {
  return stacksOn(state, hexes).filter(
    (id) => getStack(state, id).side !== side,
  );
}

// ---------------------------------------------------------------------------
// Summons and the dead

/** How many of a creature an HP budget buys (at least one). */
export function summonBudget(
  creature: { readonly hp: number },
  budget: number,
): number {
  return Math.max(1, Math.floor(budget / creature.hp));
}

export function freeNow(fx: Effects, h: Hex): boolean {
  return isFreeHex(fx.state, h);
}

const ROSTER = new Map<string, BattleCreatureStats>();

/** A roster creature as the engine sees it, with its own abilities. */
export function rosterCreature(id: CreatureId): BattleCreatureStats {
  const hit = ROSTER.get(id);
  if (hit !== undefined) return hit;
  const stats = battleStatsFromCreature(getCreature(id));
  ROSTER.set(id, stats);
  return stats;
}

/** How many of a roster creature an HP budget buys (for the spell's text). */
export function rosterCount(id: CreatureId, budget: number): number {
  return summonBudget(getCreature(id), budget);
}

/**
 * Summons a roster creature worth `budget` HP on a free hex: a stack for
 * this battle only, which leaves no remains and gives no XP.
 */
export function summonRoster(
  fx: Effects,
  id: CreatureId,
  budget: number,
  hex: Hex,
  side: BattleSide,
): StackId | null {
  const creature = rosterCreature(id);
  return fx.summon(creature, summonBudget(creature, budget), hex, { side });
}

/**
 * Raises a summon on remains: refused (remains kept) if the hex is taken
 * or the side already has ten living stacks.
 */
export function raise(
  fx: Effects,
  h: Hex,
  side: CastContext["side"],
  pick: (remains: NonNullable<ReturnType<typeof groundAt>>["remains"]) => {
    creature: Parameters<Effects["summon"]>[0];
    count: number;
  } | null,
): StackId | null {
  const g = groundAt(fx.state, h);
  if (!g || g.class !== "remains" || !g.remains) return null;
  if (!freeNow(fx, h)) return null;
  const choice = pick(g.remains);
  if (!choice) return null;
  const living = fx.state.stacks.filter(
    (s) => isAlive(s) && s.owner === side,
  ).length;
  if (living >= 10) return null;
  fx.useRemains(h);
  return fx.summon(choice.creature, choice.count, h, { side });
}

/** {@link raise} for a roster creature worth `budget` HP. */
export function raiseRoster(
  fx: Effects,
  id: CreatureId,
  budget: number,
  hex: Hex,
  side: BattleSide,
): StackId | null {
  const creature = rosterCreature(id);
  return raise(fx, hex, side, () => ({
    creature,
    count: summonBudget(creature, budget),
  }));
}

/**
 * The fallen stacks of `side` that a spell may bring back: its own (not
 * summoned), in the order of the army.
 */
export function fallenOf(state: BattleState, side: BattleSide): StackId[] {
  return state.stacks
    .filter((s) => !isAlive(s) && s.owner === side && !s.summoned)
    .map((s) => s.id);
}

/**
 * A fallen stack stands up again with `health` HP where it fell (or on the
 * nearest free hex), never larger than it started the battle. Its own
 * remains are used up.
 */
export function bringBack(fx: Effects, id: StackId, health: number): boolean {
  const { hex } = fx.stack(id);
  if (!fx.getUp(id, health, hex)) return false;
  const g = fx.state.ground.find(
    (x) => x.class === "remains" && x.source === id && sameHex(x.hex, hex),
  );
  if (g) fx.useRemains(hex);
  return true;
}
