/**
 * Steam (FACTION_DWARVES.md section 3): the condition the Deepforge's
 * Stoke and its Great Boiler make. The kind itself is registered with the
 * faction's content (factions/dwarves.ts); this module holds how it grows.
 */

import { ability } from "./registry.ts";
import type { Effects } from "./registry.ts";
import { hasRule } from "./rules.ts";
import type { BattleStack, BattleState, StackId } from "./types.ts";

/** The Steam condition kind's id. */
export const STEAM = "steam";
/** Steam never grows beyond this, whatever its size at creation. */
export const STEAM_MAX = 3;
/** ... unless the hero drives the boilers Over the Red Line. */
export const RED_LINE_MAX = 10;
/** With more Steam than 3 a Strike's multipliers may reach x 10, not x 4. */
export const RED_LINE_CAP = 10;
/** The mighty feat's rule (docs/design/BUILDS.md, Full Boiler). */
export const RED_LINE = "over-the-red-line";
/** A Strike that spends Steam of size n is x (100 + 50 n)%. */
export const STEAM_PERCENT_PER_SIZE = 50;

/** The Steam a stack bears now, 0 when none. */
export function steamOf(stack: BattleStack): number {
  return stack.conditions.find((c) => c.kind === STEAM)?.size ?? 0;
}

/** Whether the stack's Defend also stokes it (an `onDefend` hook: Stoke). */
export function stokesOnDefend(stack: BattleStack): boolean {
  return stack.creature.abilities.some(
    (a) => ability(a).onDefend !== undefined,
  );
}

/** The most Steam this stack holds: 3, or 10 Over the Red Line. */
export function steamMax(
  state: Pick<BattleState, "sides">,
  s: BattleStack,
): number {
  return hasRule(state, s.side, RED_LINE) ? RED_LINE_MAX : STEAM_MAX;
}

/** The Steam the stack bears after one more Stoke: 1 more, or doubled. */
export function stokedSteam(
  state: Pick<BattleState, "sides">,
  s: BattleStack,
): number {
  const n = steamOf(s);
  const more = hasRule(state, s.side, RED_LINE) ? Math.max(1, n) : 1;
  return Math.min(steamMax(state, s), n + more);
}

/** Gives a stack Steam `size` (to its most); an existing Steam merges. */
export function addSteam(fx: Effects, id: StackId, size = 1): void {
  const max = steamMax(fx.state, fx.stack(id));
  fx.addCondition(id, {
    kind: STEAM,
    size: Math.min(max, size),
    maxSize: max,
    clock: null,
  });
}

/**
 * Stoke: the stack gains Steam 1, or its Steam grows by 1 (the feed
 * operation by 1, RULES_V2 1.7), to at most 3; Over the Red Line it doubles.
 */
export function stoke(fx: Effects, id: StackId): void {
  if (!fx.isAlive(id)) return;
  const s = fx.stack(id);
  const c = s.conditions.find((x) => x.kind === STEAM);
  if (c === undefined) addSteam(fx, id, 1);
  else
    fx.feedCondition(id, c.uid, Math.max(1, stokedSteam(fx.state, s) - c.size));
}
