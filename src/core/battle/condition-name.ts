/** What the interface calls a condition (bead bzc.312). */
import { conditionKind } from "./registry.ts";
import { priceOf } from "./standard.ts";
import type { Condition } from "./types.ts";

/**
 * A condition's name: its kind's, but the plain loss ("−4 Defense") where
 * Venomed is only the price of the bearer's own spell. "Venomed" over one's
 * own army reads as an enemy's poison.
 */
export function conditionName(
  c: Pick<Condition, "kind" | "size" | "source">,
): string {
  return c.kind === "venomed" && priceOf(c) !== null
    ? `−${c.size} Defense`
    : conditionKind(c.kind).name;
}

/**
 * The id of the icon a condition shows: its kind's, but a split shield where
 * Venomed is only the price of the bearer's own spell.
 */
export function conditionIconId(c: Pick<Condition, "kind" | "source">): string {
  return c.kind === "venomed" && priceOf(c) !== null ? "guard-down" : c.kind;
}
