/**
 * The Restless' spellbook (docs/design/MAGIC_V3.md): cold, hunger and the
 * dead rising. Only Last Breath so far; the other seven follow.
 */

import { scaled as n } from "../helpers.ts";
import { stackOf } from "../targets.ts";
import { ownSpells } from "./types.ts";
import type { FactionBook } from "./types.ts";

export const UNDEAD_BOOK: FactionBook = {
  faction: "undead",
  spells: ownSpells("undead", [
    {
      id: "last-breath",
      name: "Last Breath",
      school: "hush",
      tier: 1,
      mana: 4,
      target: "stack",
      fuel: "The Harm",
      scale: { base: 20, per: 10 },
      text: (p) => `Deals ${n(20, 10, p)} damage to one stack.`,
      resolve(fx, _a, t, c) {
        fx.harm(stackOf(t[0]), n(20, 10, c.power), { fuelled: c.fuelled });
      },
    },
  ]),
};
