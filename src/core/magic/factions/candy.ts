/**
 * The Candy Kingdom's spellbook (docs/design/MAGIC_V3.md): sugar, syrup and
 * stopped clocks. Its own stacks run on sugar, the enemy's stick, freeze and
 * nod off: most of the book takes time away from the other side.
 */

import {
  addSized,
  dbl,
  endBanes,
  foesOf,
  loseNextTurn,
  nextTurnClock,
  rosterCount,
  scaled as n,
  summonRoster,
  fuelPart,
  harmed,
  healed,
  percent,
  plus,
} from "../helpers.ts";
import type { ConditionKindDef } from "../../battle/index.ts";
import { hexOf, stackOf } from "../targets.ts";
import { ownSpells } from "./types.ts";
import type { FactionBook } from "./types.ts";

/**
 * Nap Time's sleep. Asleep (creatures, Lullaby, the Sleeping Cap) ends with
 * any damage; this one does not.
 */
const CONDITIONS: readonly ConditionKindDef[] = [
  {
    id: "napping",
    name: "Napping",
    school: "clock",
    polarity: "bane",
    hold: true,
    cannotAct: true,
    cannotRetaliate: true,
    defaultClock: 2,
    text: () =>
      "It misses its next turn and cannot strike back. Nothing wakes it.",
  },
];

export const CANDY_BOOK: FactionBook = {
  faction: "candy",
  conditions: CONDITIONS,
  spells: ownSpells("candy", [
    {
      id: "sugar-rush",
      name: "Sugar Rush",
      school: "clock",
      tier: 1,
      mana: 4,
      target: "friendly",
      fuel: (m) => [
        ...fuelPart(m * 3, "hexes further"),
        ...plus(m * 4, "Attack"),
      ],
      text: () =>
        "One of your stacks moves 3 hexes further, gets +4 Attack and acts first for 3 rounds.",
      more: () => "The stack is Quickened 3, Fired Up 4 and Hastened.",
      resolve(fx, _a, t, c) {
        const id = stackOf(t[0]);
        addSized(fx, id, "quickened", dbl(3, c), 3);
        addSized(fx, id, "fired-up", dbl(4, c), 3);
        fx.hasten(id, 3);
      },
    },
    {
      id: "sticky-toffee",
      name: "Sticky Toffee",
      school: "clock",
      tier: 1,
      mana: 4,
      target: "enemy",
      fuel: null,
      text: () => "One enemy stack cannot walk for 3 rounds.",
      more: () =>
        "It can still shoot, and still attack a stack next to it. The stack is Stuck.",
      resolve(fx, _a, t) {
        fx.addCondition(stackOf(t[0]), { kind: "stuck", clock: 3 });
      },
    },
    {
      id: "slice-of-cake",
      name: "Slice of Cake",
      school: "accord",
      tier: 2,
      mana: 7,
      target: "friendly",
      fuel: (m, p) => healed(m * n(50, 25, p)),
      scale: { base: 50, per: 25 },
      text: (p) =>
        `Heals one of your stacks for ${n(50, 25, p)} HP, brings back its dead and ends every harmful effect on it.`,
      more: () => "Sleep and frost end too.",
      resolve(fx, _a, t, c) {
        const id = stackOf(t[0]);
        endBanes(fx, id);
        fx.heal(id, dbl(n(50, 25, c.power), c), { revive: true });
      },
    },
    {
      id: "gingerbread-guard",
      name: "Gingerbread Guard",
      school: "accord",
      tier: 2,
      mana: 7,
      target: "freeHex",
      summons: "gingerbread-man",
      fuel: (m, p) =>
        fuelPart(
          rosterCount("gingerbread-man", m * n(60, 30, p)),
          "Gingerbread Men",
        ),
      scale: { base: 60, per: 30 },
      text: (p) =>
        `Bakes ${rosterCount("gingerbread-man", n(60, 30, p))} Gingerbread Men on an empty hex to fight for you this battle.`,
      more: (p) =>
        `Gingerbread Men worth ${n(60, 30, p)} HP; they leave when the battle ends.`,
      resolve(fx, _a, t, c) {
        const budget = dbl(n(60, 30, c.power), c);
        summonRoster(fx, "gingerbread-man", budget, hexOf(t[0]), c.side);
      },
    },
    {
      id: "brain-freeze",
      name: "Brain Freeze",
      school: "clock",
      tier: 3,
      mana: 10,
      target: "enemy",
      fuel: (m, p) => harmed(m * n(15, 9, p)),
      scale: { base: 15, per: 9 },
      text: (p) =>
        `Deals ${n(15, 9, p)} damage to one enemy stack, however big, and it misses its next turn.`,
      more: () =>
        "The stack is Dazed; it still strikes back. One that has acted misses the next round's turn. None misses two in a row.",
      resolve(fx, _a, t, c) {
        const id = stackOf(t[0]);
        fx.harm(id, n(15, 9, c.power), { fuelled: c.fuelled });
        if (fx.isAlive(id)) loseNextTurn(fx, id);
      },
    },
    {
      id: "gumball-hail",
      name: "Gumball Hail",
      school: "clock",
      tier: 3,
      mana: 10,
      target: "allEnemies",
      fuel: (m, p) => harmed(m * n(5, 5, p)),
      scale: { base: 5, per: 5 },
      text: (p) => `Deals ${n(5, 5, p)} damage to every enemy stack.`,
      resolve(fx, _a, _t, c) {
        for (const id of foesOf(fx.state, c.side))
          fx.harm(id, n(5, 5, c.power), { fuelled: c.fuelled });
      },
    },
    {
      id: "sugar-crash",
      name: "Sugar Crash",
      school: "clock",
      tier: 4,
      mana: 14,
      target: "allEnemies",
      fuel: (m) => [
        ...fuelPart(m * 2, "hexes less"),
        ...percent(m * 40, "less damage", "mollified"),
      ],
      text: () =>
        "For 3 rounds every enemy stack acts last, moves 2 hexes less and deals 40% less damage.",
      more: () => "Each stack is Delayed, Slowed 2 and Mollified 40.",
      resolve(fx, _a, _t, c) {
        for (const id of foesOf(fx.state, c.side)) {
          fx.delay(id, 3);
          addSized(fx, id, "slowed", dbl(2, c), 3);
          addSized(fx, id, "mollified", dbl(40, c), 3);
        }
      },
    },
    {
      id: "nap-time",
      name: "Nap Time",
      school: "clock",
      tier: 5,
      mana: 20,
      target: "allEnemies",
      fuel: null,
      text: () =>
        "Every enemy stack falls asleep and misses its next turn; nothing wakes them.",
      more: () =>
        "Napping stacks do not strike back. A stack that has acted misses the next round's turn. None misses two in a row.",
      resolve(fx, _a, _t, c) {
        for (const id of foesOf(fx.state, c.side))
          fx.addCondition(id, {
            kind: "napping",
            clock: nextTurnClock(fx.state, id),
          });
      },
    },
  ]),
};
