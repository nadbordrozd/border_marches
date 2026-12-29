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
import { hexOf, stackOf } from "../targets.ts";
import { ownSpells } from "./types.ts";
import type { FactionBook } from "./types.ts";

export const CANDY_BOOK: FactionBook = {
  faction: "candy",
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
        ...plus(m * 2, "Attack"),
      ],
      text: () =>
        "One of your stacks moves 3 hexes further, gets +2 Attack and acts first for 2 rounds.",
      more: () => "The stack is Quickened 3, Fired Up 2 and Hastened.",
      resolve(fx, _a, t, c) {
        const id = stackOf(t[0]);
        addSized(fx, id, "quickened", dbl(3, c), 2);
        addSized(fx, id, "fired-up", dbl(2, c), 2);
        fx.hasten(id, 2);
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
      text: () => "One enemy stack cannot walk for 2 rounds.",
      more: () =>
        "It can still shoot, and still attack a stack next to it. The stack is Stuck.",
      resolve(fx, _a, t) {
        fx.addCondition(stackOf(t[0]), { kind: "stuck", clock: 2 });
      },
    },
    {
      id: "slice-of-cake",
      name: "Slice of Cake",
      school: "accord",
      tier: 2,
      mana: 7,
      target: "friendly",
      fuel: (m, p) => healed(m * n(40, 18, p)),
      scale: { base: 40, per: 18 },
      text: (p) =>
        `Heals one of your stacks for ${n(40, 18, p)} HP, brings back its dead and ends every harmful effect on it.`,
      more: () => "Sleep and frost end too.",
      resolve(fx, _a, t, c) {
        const id = stackOf(t[0]);
        endBanes(fx, id);
        fx.heal(id, dbl(n(40, 18, c.power), c), { revive: true });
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
          rosterCount("gingerbread-man", m * n(40, 20, p)),
          "Gingerbread Men",
        ),
      scale: { base: 40, per: 20 },
      text: (p) =>
        `Bakes ${rosterCount("gingerbread-man", n(40, 20, p))} Gingerbread Men on an empty hex to fight for you this battle.`,
      more: (p) =>
        `Gingerbread Men worth ${n(40, 20, p)} HP; they leave when the battle ends.`,
      resolve(fx, _a, t, c) {
        const budget = dbl(n(40, 20, c.power), c);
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
      fuel: null,
      text: () => "One enemy stack, however big, misses its next turn.",
      more: () =>
        "The stack is Dazed; it still strikes back. One that has acted misses the next round's turn. None misses two in a row.",
      resolve(fx, _a, t) {
        loseNextTurn(fx, stackOf(t[0]));
      },
    },
    {
      id: "gumball-hail",
      name: "Gumball Hail",
      school: "clock",
      tier: 3,
      mana: 10,
      target: "allEnemies",
      fuel: (m, p) => harmed(m * n(20, 9, p)),
      scale: { base: 20, per: 9 },
      text: (p) => `Deals ${n(20, 9, p)} damage to every enemy stack.`,
      resolve(fx, _a, _t, c) {
        for (const id of foesOf(fx.state, c.side))
          fx.harm(id, n(20, 9, c.power), { fuelled: c.fuelled });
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
        ...percent(m * 25, "less damage", "mollified"),
      ],
      text: () =>
        "For 2 rounds every enemy stack acts last, moves 2 hexes less and deals 25% less damage.",
      more: () => "Each stack is Delayed, Slowed 2 and Mollified 25.",
      resolve(fx, _a, _t, c) {
        for (const id of foesOf(fx.state, c.side)) {
          fx.delay(id, 2);
          addSized(fx, id, "slowed", dbl(2, c), 2);
          addSized(fx, id, "mollified", dbl(25, c), 2);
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
        "Every enemy stack falls asleep and misses its next turn; any damage wakes a stack up.",
      more: () =>
        "They do not strike back while Asleep. A stack that has acted misses the next round's turn. None misses two in a row.",
      resolve(fx, _a, _t, c) {
        for (const id of foesOf(fx.state, c.side))
          fx.addCondition(id, {
            kind: "asleep",
            clock: nextTurnClock(fx.state, id),
          });
      },
    },
  ]),
};
