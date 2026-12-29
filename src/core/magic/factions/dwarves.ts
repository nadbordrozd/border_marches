/**
 * The Deepforge's spellbook (docs/design/MAGIC_V3.md): sparks, plate and big guns.
 * Empty until its spells are written; its guild shows guests meanwhile.
 */

import { ownSpells } from "./types.ts";
import type { FactionBook } from "./types.ts";

export const DWARVES_BOOK: FactionBook = {
  faction: "dwarves",
  spells: ownSpells("dwarves", []),
};
