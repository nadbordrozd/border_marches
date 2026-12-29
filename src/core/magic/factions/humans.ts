/**
 * The Realm's spellbook (docs/design/MAGIC_V3.md): faith, banners and
 * knights. Healing and holding first, then arrows and a charge, and at the
 * end the dead themselves come back at dawn.
 */

import {
  addSized,
  bringBack,
  dbl,
  endBanes,
  fallenOf,
  rosterCount,
  scaled as n,
  summonRoster,
  fuelPart,
  harmed,
  healed,
  percent,
  plus,
} from "../helpers.ts";
import { hexOf, sideStacks, stackOf } from "../targets.ts";
import { ownSpells } from "./types.ts";
import type { FactionBook } from "./types.ts";

export const HUMANS_BOOK: FactionBook = {
  faction: "humans",
  spells: ownSpells("humans", [
    {
      // FACTION_HUMANS: the Enchanter's first page and the Friars' own.
      id: "mend",
      name: "Mend",
      school: "bloom",
      tier: 1,
      mana: 4,
      target: "stack",
      fuel: (m, p) => healed(m * n(20, 10, p)),
      scale: { base: 20, per: 10 },
      text: (p) =>
        `Heals one stack for ${n(20, 10, p)} HP and brings back dead creatures.`,
      resolve(fx, _a, t, c) {
        fx.heal(stackOf(t[0]), dbl(n(20, 10, c.power), c), { revive: true });
      },
    },
    {
      id: "hold-the-line",
      name: "Hold the Line",
      school: "accord",
      tier: 1,
      mana: 4,
      target: "allFriendly",
      fuel: (m) => plus(m * 3, "Defense"),
      text: () => "All your stacks get +3 Defense for 2 rounds.",
      more: () => "Each stack is Shielded 3.",
      resolve(fx, _a, _t, c) {
        for (const id of sideStacks(fx.state, c.side))
          addSized(fx, id, "shielded", dbl(3, c), 2);
      },
    },
    {
      id: "charge",
      name: "Charge!",
      school: "accord",
      tier: 2,
      mana: 7,
      target: "friendly",
      fuel: null,
      text: () =>
        "One of your stacks deals double damage with its next attack.",
      more: () =>
        "A shot counts as an attack; striking back does not use it up. The stack has Double Blow until then.",
      resolve(fx, _a, t) {
        fx.addCondition(stackOf(t[0]), { kind: "double-blow" });
      },
    },
    {
      id: "royal-volley",
      name: "Royal Volley",
      school: "storm",
      tier: 2,
      mana: 7,
      target: "enemy",
      fuel: (m, p) => harmed(m * n(40, 18, p)),
      scale: { base: 40, per: 18 },
      text: (p) => `Arrows deal ${n(40, 18, p)} damage to one enemy stack.`,
      resolve(fx, _a, t, c) {
        fx.harm(stackOf(t[0]), n(40, 18, c.power), { fuelled: c.fuelled });
      },
    },
    {
      id: "royal-pardon",
      name: "Royal Pardon",
      school: "bloom",
      tier: 3,
      mana: 10,
      target: "allFriendly",
      fuel: (m, p) => healed(m * n(20, 10, p)),
      scale: { base: 20, per: 10 },
      text: (p) =>
        `Heals all your stacks for ${n(20, 10, p)} HP, bringing back dead creatures, and ends every harmful effect on them.`,
      more: () => "Sleep and frost end too.",
      resolve(fx, _a, _t, c) {
        for (const id of sideStacks(fx.state, c.side)) {
          endBanes(fx, id);
          fx.heal(id, dbl(n(20, 10, c.power), c), { revive: true });
        }
      },
    },
    {
      id: "reinforcements",
      name: "Reinforcements",
      school: "accord",
      tier: 3,
      mana: 10,
      target: "freeHex",
      summons: "squire",
      fuel: (m, p) =>
        fuelPart(rosterCount("squire", m * n(60, 30, p)), "Squires"),
      scale: { base: 60, per: 30 },
      text: (p) => {
        const k = rosterCount("squire", n(60, 30, p));
        return `Calls ${k} Squires to an empty hex to fight for you this battle.`;
      },
      more: (p) =>
        `Squires worth ${n(60, 30, p)} HP; they leave when the battle ends.`,
      resolve(fx, _a, t, c) {
        const budget = dbl(n(60, 30, c.power), c);
        summonRoster(fx, "squire", budget, hexOf(t[0]), c.side);
      },
    },
    {
      id: "shining-armour",
      name: "Shining Armour",
      school: "accord",
      tier: 4,
      mana: 14,
      target: "allFriendly",
      fuel: (m) => percent(m * 40, "less damage", "armoured"),
      text: () =>
        "All your stacks take 40% less damage from attacks for 2 rounds.",
      more: () =>
        "Each stack is Armoured 40. Damage from spells and fire is not reduced.",
      resolve(fx, _a, _t, c) {
        for (const id of sideStacks(fx.state, c.side))
          addSized(fx, id, "armoured", dbl(40, c), 2);
      },
    },
    {
      id: "miracle-at-dawn",
      name: "Miracle at Dawn",
      school: "bloom",
      tier: 5,
      mana: 20,
      target: "allFriendly",
      fuel: (m, p) => healed(m * n(100, 40, p)),
      scale: { base: 100, per: 40 },
      text: (p) =>
        `All your stacks heal ${n(100, 40, p)} HP; dead creatures and even fallen stacks come back.`,
      more: () =>
        "A fallen stack stands up where it fell with that much HP. No stack grows past the size it started with.",
      resolve(fx, _a, _t, c) {
        const x = dbl(n(100, 40, c.power), c);
        for (const id of sideStacks(fx.state, c.side))
          fx.heal(id, x, { revive: true });
        for (const id of fallenOf(fx.state, c.side)) bringBack(fx, id, x);
      },
    },
  ]),
};
