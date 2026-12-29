/**
 * The Lost World's spellbook (docs/design/MAGIC_V3.md): beasts, tar and a falling star.
 * Empty until its spells are written; its guild shows guests meanwhile.
 */

import { ownSpells } from "./types.ts";
import type { FactionBook } from "./types.ts";

export const LOST_WORLD_BOOK: FactionBook = {
  faction: "lost-world",
  spells: ownSpells("lost-world", []),
};
