/**
 * Steam (FACTION_DWARVES.md section 3): the condition the Deepforge's
 * Stoke and its Great Boiler make. The kind itself is registered with the
 * faction's content (factions/dwarves.ts); this module holds how it grows.
 */

import { ability } from "./registry.ts";
import type { Effects } from "./registry.ts";
import type { BattleStack, StackId } from "./types.ts";

/** The Steam condition kind's id. */
export const STEAM = "steam";
/** Steam never grows beyond this, whatever its size at creation. */
export const STEAM_MAX = 3;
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

/** Gives a stack Steam `size` (to at most 3); an existing Steam merges. */
export function addSteam(fx: Effects, id: StackId, size = 1): void {
  fx.addCondition(id, {
    kind: STEAM,
    size: Math.min(STEAM_MAX, size),
    maxSize: STEAM_MAX,
    clock: null,
  });
}

/**
 * Stoke: the stack gains Steam 1, or its Steam grows by 1 (the feed
 * operation by 1, RULES_V2 1.7), to at most 3.
 */
export function stoke(fx: Effects, id: StackId): void {
  if (!fx.isAlive(id)) return;
  const c = fx.stack(id).conditions.find((x) => x.kind === STEAM);
  if (c === undefined) addSteam(fx, id, 1);
  else fx.feedCondition(id, c.uid, 1);
}
