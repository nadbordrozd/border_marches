/**
 * The Goblin Horde's spellbook (docs/design/MAGIC_V3.md): noise, mobs and
 * explosions. Its blasts do not care who stands in them.
 */

import {
  PRICE,
  conditionKind,
  getStack,
  type CastContext,
  type Effects,
  type Hex,
} from "../../battle/index.ts";
import {
  addSized,
  dbl,
  scaled as n,
  harmed,
  percent,
  plus,
} from "../helpers.ts";
import { discHexes, hexOf, sideStacks, stackOf, stacksOn } from "../targets.ts";
import { ownSpells } from "./types.ts";
import type { FactionBook } from "./types.ts";

/**
 * `x` damage to every stack on a hex and the 6 around it, friend or foe,
 * then `after` for each it hurt that lived.
 */
function blast(
  fx: Effects,
  centre: Hex,
  x: number,
  c: CastContext,
  after?: (id: string) => void,
): void {
  for (const id of stacksOn(fx.state, discHexes(centre, 1))) {
    const hurt = fx.harm(id, x, {
      fuelled: c.fuelled,
      area: { centre, side: c.side },
    });
    if (hurt > 0 && fx.isAlive(id)) after?.(id);
  }
}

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
      fuel: (m, p) => percent(m * n(10, 2, p), "more damage"),
      scale: { base: 10, per: 2 },
      text: (p) =>
        `Your stack deals ${n(10, 2, p)}% more damage for 3 rounds, growing by 10% each turn.`,
      more: (p) => `The stack is Ripening ${n(10, 2, p)}.`,
      resolve(fx, _a, t, c) {
        addSized(fx, stackOf(t[0]), "ripening", dbl(n(10, 2, c.power), c), 3);
      },
    },
    {
      id: "big-rock",
      name: "Big Rock",
      school: "storm",
      tier: 1,
      mana: 4,
      target: "enemy",
      pushes: true,
      fuel: (m, p) => harmed(m * n(25, 12, p)),
      scale: { base: 25, per: 12 },
      text: (p) =>
        `Deals ${n(25, 12, p)} damage to one enemy stack and knocks it back 1 hex.`,
      more: () =>
        "Back is away from your side of the field. If something is in the way, the stack stays where it is.",
      resolve(fx, _a, t, c) {
        const id = stackOf(t[0]);
        fx.harm(id, n(25, 12, c.power), { fuelled: c.fuelled });
        // East for the attacker, west for the defender.
        if (fx.isAlive(id)) fx.pushDir(id, c.side === "attacker" ? 0 : 3, 1);
      },
    },
    {
      id: "hurry-up",
      name: "Hurry Up!",
      school: "clock",
      tier: 2,
      mana: 7,
      target: "friendly",
      fuel: null,
      text: () => "One of your stacks takes an extra turn this round.",
      more: () =>
        "The extra turn comes next, after the stack now acting, even if the stack has already acted. A stack gets one extra turn a round.",
      check(state, _a, t) {
        const s = getStack(state, stackOf(t[0]));
        if (s.extraTurnRound === state.round)
          return "it has had its extra turn this round";
        return s.missesTurn === true ||
          s.conditions.some((c) => conditionKind(c.kind).cannotAct)
          ? "it cannot act now"
          : null;
      },
      resolve(fx, _a, t) {
        fx.extraTurn(stackOf(t[0]));
      },
    },
    {
      id: "stink-bomb",
      name: "Stink Bomb",
      school: "hush",
      tier: 2,
      mana: 7,
      target: "area1",
      hurtsOwn: true,
      fuel: (m, p) => harmed(m * n(8, 5, p)),
      scale: { base: 8, per: 5 },
      text: (p) =>
        `Every stack on a hex and the 6 around it, friend or foe, takes ${n(8, 5, p)} damage and cannot shoot for 2 rounds.`,
      more: () => "Each stack is Hushed.",
      resolve(fx, _a, t, c) {
        blast(fx, hexOf(t[0]), n(8, 5, c.power), c, (id) => {
          fx.addCondition(id, { kind: "hushed", clock: 2 });
        });
      },
    },
    {
      id: "mob-rule",
      name: "Mob Rule",
      school: "bloom",
      tier: 3,
      mana: 10,
      target: "allFriendly",
      fuel: (m) => plus(m, "Attack for each stack"),
      text: () =>
        "All your stacks get +1 Attack for each stack you have on the field, for 3 rounds.",
      more: () =>
        "Your stacks are counted when you cast it. Each stack is Fired Up by that number.",
      resolve(fx, _a, _t, c) {
        const mob = sideStacks(fx.state, c.side);
        for (const id of mob)
          addSized(fx, id, "fired-up", dbl(mob.length, c), 3);
      },
    },
    {
      id: "boom-barrel",
      name: "Boom Barrel",
      school: "storm",
      tier: 3,
      mana: 10,
      target: "area1",
      hurtsOwn: true,
      fuel: (m, p) => harmed(m * n(15, 8, p)),
      scale: { base: 15, per: 8 },
      text: (p) =>
        `Deals ${n(15, 8, p)} damage to every stack on a hex and the 6 around it, friend or foe.`,
      resolve(fx, _a, t, c) {
        blast(fx, hexOf(t[0]), n(15, 8, c.power), c);
      },
    },
    {
      id: "big-loud-horn",
      name: "Big Loud Horn",
      school: "storm",
      tier: 4,
      mana: 14,
      target: "allFriendly",
      fuel: (m) => plus(m * 6, "Attack"),
      text: () =>
        "All your stacks get +6 Attack and +2 Speed for 2 rounds and act first.",
      more: () => "Each stack is Fired Up 6, Quickened 2 and Hastened.",
      resolve(fx, _a, _t, c) {
        for (const id of sideStacks(fx.state, c.side)) {
          addSized(fx, id, "fired-up", dbl(6, c), 2);
          addSized(fx, id, "quickened", 2, 2);
          fx.hasten(id, 2);
        }
      },
    },
    {
      id: "smash-everything",
      name: "Smash Everything!",
      school: "storm",
      tier: 5,
      mana: 20,
      target: "allFriendly",
      fuel: null,
      text: () =>
        "For 3 rounds all your stacks deal double damage, but have 4 less Defense.",
      more: () => "Shots and strikes back too. Each stack is Enraged 100.",
      resolve(fx, _a, _t, c) {
        for (const id of sideStacks(fx.state, c.side)) {
          addSized(fx, id, "enraged", 100, 3);
          fx.addCondition(id, {
            kind: "venomed",
            size: 4,
            clock: 3,
            source: `${PRICE}Smash Everything!`,
          });
        }
      },
    },
  ]),
};
