/**
 * The Lost World's spellbook (docs/design/MAGIC_V3.md): beasts, tar and a
 * falling star. A hot rock and a thick hide first, then the pack and the
 * roar, and at the end the sky comes down on friend and foe.
 */

import {
  addSized,
  dbl,
  foesOn,
  rosterCount,
  scaled as n,
  summonRoster,
  fuelPart,
  harmed,
  percent,
} from "../helpers.ts";
import {
  casterSide,
  discHexes,
  hexOf,
  isBlockingHex,
  row3Hexes,
  stackOf,
  stacksOn,
} from "../targets.ts";
import { stepHex } from "../../battle/index.ts";
import type { BattleState, StackId } from "../../battle/index.ts";
import { ownSpells } from "./types.ts";
import type { FactionBook } from "./types.ts";

/**
 * Burning's clock for damage at each of the stack's next 2 turns. Clocks
 * count down at the round's end, and Burning hurts at the first turn of a
 * round only, so a stack that has had it (a waiting one too) needs a round
 * more.
 */
function twoTurnsClock(state: BattleState, id: StackId): 2 | 3 {
  return state.queue.includes(id) ? 2 : 3;
}

export const LOST_WORLD_BOOK: FactionBook = {
  faction: "lost-world",
  spells: ownSpells("lost-world", [
    {
      id: "hot-rock",
      name: "Hot Rock",
      school: "storm",
      tier: 1,
      mana: 4,
      target: "enemy",
      fuel: (m, p) => [
        ...harmed(m * n(18, 8, p)),
        ...fuelPart(m * n(6, 3, p), "each turn"),
      ],
      scale: { base: 18, per: 8 },
      text: (p) =>
        `Deals ${n(18, 8, p)} damage to one enemy stack, and ${n(6, 3, p)} more at each of its next 2 turns.`,
      more: (p) => `The later damage is Burning ${n(6, 3, p)}.`,
      resolve(fx, _a, t, c) {
        const id = stackOf(t[0]);
        fx.harm(id, n(18, 8, c.power), { fuelled: c.fuelled });
        if (fx.isAlive(id))
          addSized(
            fx,
            id,
            "burning",
            dbl(n(6, 3, c.power), c),
            twoTurnsClock(fx.state, id),
          );
      },
    },
    {
      id: "thick-hide",
      name: "Thick Hide",
      school: "bloom",
      tier: 1,
      mana: 4,
      target: "friendly",
      fuel: (m) => percent(m * 30, "less damage", "armoured"),
      text: () =>
        "One of your stacks takes 30% less damage from attacks for 3 rounds.",
      more: () =>
        "The stack is Armoured 30. Damage from spells and fire is not reduced.",
      resolve(fx, _a, t, c) {
        addSized(fx, stackOf(t[0]), "armoured", dbl(30, c), 3);
      },
    },
    {
      id: "call-the-pack",
      name: "Call the Pack",
      school: "bloom",
      tier: 2,
      mana: 7,
      target: "freeHex",
      summons: "raptor",
      fuel: (m, p) =>
        fuelPart(rosterCount("raptor", m * n(40, 20, p)), "Raptors"),
      scale: { base: 40, per: 20 },
      text: (p) =>
        `Calls ${rosterCount("raptor", n(40, 20, p))} Raptors to an empty hex to fight for you this battle.`,
      more: (p) =>
        `Raptors worth ${n(40, 20, p)} HP; they leave when the battle ends.`,
      resolve(fx, _a, t, c) {
        const budget = dbl(n(40, 20, c.power), c);
        summonRoster(fx, "raptor", budget, hexOf(t[0]), c.side);
      },
    },
    {
      id: "roar",
      name: "Roar",
      school: "accord",
      tier: 2,
      mana: 7,
      target: "enemy",
      fuel: (m) => percent(m * 50, "less damage", "mollified"),
      pushes: true,
      text: () =>
        "One enemy stack is driven back 3 hexes and deals 50% less damage for 2 rounds.",
      more: () =>
        "It goes straight away from your side and stops at a wall, a stack or the edge. It is Mollified 50. Fire on the way hurts it.",
      resolve(fx, _a, t, c) {
        const id = stackOf(t[0]);
        // Away from the hex behind it on the caster's side: straight back.
        const mine = c.side === "attacker" ? 3 : 0;
        fx.push(id, stepHex(fx.stack(id).hex, mine), 3);
        if (fx.isAlive(id)) addSized(fx, id, "mollified", dbl(50, c), 2);
      },
    },
    {
      id: "blood-frenzy",
      name: "Blood Frenzy",
      school: "bloom",
      tier: 3,
      mana: 10,
      target: "friendly",
      fuel: (m) => percent(m * 30, "more damage"),
      text: () =>
        "One of your stacks deals 30% more damage and moves 1 hex further for 3 rounds.",
      more: () => "The stack is Enraged 30 and Quickened 1.",
      resolve(fx, _a, t, c) {
        const id = stackOf(t[0]);
        addSized(fx, id, "enraged", dbl(30, c), 3);
        addSized(fx, id, "quickened", 1, 3);
      },
    },
    {
      id: "tar-pit",
      name: "Tar Pit",
      school: "accord",
      tier: 3,
      mana: 10,
      target: "area1",
      fuel: null,
      text: () =>
        "Stacks on a hex and the 6 around it, friend or foe, cannot walk for 2 rounds.",
      more: () =>
        "They are Stuck. They still attack what stands next to them, shoot and cast.",
      resolve(fx, _a, t) {
        for (const id of stacksOn(fx.state, discHexes(hexOf(t[0]), 1)))
          fx.addCondition(id, { kind: "stuck", clock: 2 });
      },
    },
    {
      id: "trample",
      name: "Trample",
      school: "bloom",
      tier: 4,
      mana: 14,
      target: "row3",
      fuel: (m, p) => harmed(m * n(40, 24, p)),
      scale: { base: 40, per: 24 },
      text: (p) =>
        `A herd runs down a row and the rows beside it: ${n(40, 24, p)} damage to every enemy stack there.`,
      more: () => "Your own stacks are spared.",
      touches: (state, actorId, t) =>
        foesOn(state, casterSide(state, actorId), row3Hexes(hexOf(t[0]).row)),
      resolve(fx, _a, t, c) {
        const hexes = row3Hexes(hexOf(t[0]).row);
        for (const id of foesOn(fx.state, c.side, hexes))
          fx.harm(id, n(40, 24, c.power), { fuelled: c.fuelled });
      },
    },
    {
      id: "the-big-one",
      name: "The Big One",
      school: "storm",
      tier: 5,
      mana: 20,
      target: "area2",
      hurtsOwn: true,
      fuel: (m, p) => harmed(m * n(90, 42, p)),
      scale: { base: 90, per: 42 },
      text: (p) =>
        `A meteor deals ${n(90, 42, p)} damage to every stack within 2 hexes of a hex, friend or foe, and the ground there burns for 2 rounds.`,
      more: (p) =>
        `The fire deals ${n(15, 6, p)} damage to any stack that enters it or starts its turn in it. Remains there burn away.`,
      resolve(fx, _a, t, c) {
        const centre = hexOf(t[0]);
        const hexes = discHexes(centre, 2);
        for (const id of stacksOn(fx.state, hexes))
          fx.harm(id, n(90, 42, c.power), {
            fuelled: c.fuelled,
            area: { centre, side: c.side },
          });
        for (const h of hexes)
          if (!isBlockingHex(fx.state, h))
            fx.addGround({
              hex: h,
              kind: "fire",
              size: n(15, 6, c.power),
              clock: 2,
            });
      },
    },
  ]),
};
