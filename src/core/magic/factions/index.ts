/** The six factions' own spellbooks (docs/design/MAGIC_V3.md). */

import type { SpellDef } from "../spells.ts";
import { CANDY_BOOK } from "./candy.ts";
import { DWARVES_BOOK } from "./dwarves.ts";
import { GOBLINS_BOOK } from "./goblins.ts";
import { HUMANS_BOOK } from "./humans.ts";
import { LOST_WORLD_BOOK } from "./lost-world.ts";
import type { FactionBook } from "./types.ts";
import { UNDEAD_BOOK } from "./undead.ts";

export type { FactionBook } from "./types.ts";

export const FACTION_BOOKS: readonly FactionBook[] = [
  HUMANS_BOOK,
  UNDEAD_BOOK,
  GOBLINS_BOOK,
  CANDY_BOOK,
  DWARVES_BOOK,
  LOST_WORLD_BOOK,
];

/** A faction's own spells in guild order; none for a faction without a book. */
export function factionSpells(faction: string): readonly SpellDef[] {
  return FACTION_BOOKS.find((b) => b.faction === faction)?.spells ?? [];
}
