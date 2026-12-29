/**
 * The Goblin Horde's spellbook (docs/design/MAGIC_V3.md): noise, mobs and
 * explosions. Only War Paint so far; the other seven follow.
 */

import { addSized, dbl, scaled as n } from "../helpers.ts";
import { stackOf } from "../targets.ts";
import { ownSpells } from "./types.ts";
import type { FactionBook } from "./types.ts";

export const GOBLINS_BOOK: FactionBook = {
  faction: "goblins",
  spells: ownSpells("goblins", [
    {
      // FACTION_LOST_WORLD 5: the Shamans cast it too.
      id: "war-paint",
      name: "War Paint",
      school: "bloom",
      tier: 1,
      mana: 4,
      target: "friendly",
      fuel: "Ripening's size",
      scale: { base: 10, per: 2 },
      text: (p) =>
        `Your stack deals ${n(10, 2, p)}% more damage for 3 rounds, growing by 10% each turn.`,
      more: (p) => `The stack is Ripening ${n(10, 2, p)}.`,
      resolve(fx, _a, t, c) {
        addSized(fx, stackOf(t[0]), "ripening", dbl(n(10, 2, c.power), c), 3);
      },
    },
  ]),
};
