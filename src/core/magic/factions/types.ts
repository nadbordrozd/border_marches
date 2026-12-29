/**
 * One faction's spellbook (docs/design/MAGIC_V3.md): eight spells, two for
 * each of the guild levels 1 to 3 and one for levels 4 and 5, plus what only
 * those spells need. How to add a spell is a section of MAGIC_V3.md.
 */

import type {
  ConditionKindDef,
  Effects,
  GroundKindDef,
  JsonValue,
} from "../../battle/index.ts";
import type { FactionId } from "../../../data/types.ts";
import type { SpellDef } from "../spells.ts";

export interface FactionBook {
  readonly faction: FactionId;
  /** The spells in guild order (level 1 first). */
  readonly spells: readonly SpellDef[];
  /** Condition kinds only this book uses (Plague). */
  readonly conditions?: readonly ConditionKindDef[];
  /** Ground kinds only this book uses. */
  readonly grounds?: readonly GroundKindDef[];
  /** Scheduled effects by id (The Long Night's round starts). */
  readonly effects?: Readonly<
    Record<string, (fx: Effects, args: JsonValue | undefined) => void>
  >;
}

/** A book's spell as written in its file: the book adds the rest. */
export type OwnSpell = Omit<SpellDef, "faction" | "pool" | "tool" | "naval">;

/** Marks the spells as the faction's own: in its guild, never in the pool. */
export function ownSpells(
  faction: FactionId,
  spells: readonly OwnSpell[],
): SpellDef[] {
  return spells.map((s) => ({ ...s, faction, pool: false }));
}
