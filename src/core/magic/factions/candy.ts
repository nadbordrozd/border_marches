/**
 * The Candy Kingdom's spellbook (docs/design/MAGIC_V3.md): sugar, syrup and stopped clocks.
 * Empty until its spells are written; its guild shows guests meanwhile.
 */

import { ownSpells } from "./types.ts";
import type { FactionBook } from "./types.ts";

export const CANDY_BOOK: FactionBook = {
  faction: "candy",
  spells: ownSpells("candy", []),
};
