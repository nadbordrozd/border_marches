/**
 * The Deepforge's spellbook (docs/design/MAGIC_V3.md): sparks, plate and big
 * guns. Its strongest pages do not ask who stands in the way: Overheat,
 * Cannon Shot and The Big Red Button hurt the Deepforge's own stacks too,
 * and say so.
 */

import type { BattleState, StackId } from "../../battle/index.ts";
import { otherSide, stackValue, strongestOf } from "../../battle/rules.ts";
import { getStack, isAlive } from "../../battle/index.ts";
import {
  addSized,
  dbl,
  foesOf,
  rosterCount,
  scaled as n,
  summonRoster,
  fuelPart,
  harmed,
  percent,
  plus,
} from "../helpers.ts";
import {
  adjacentStacks,
  casterSide,
  hexOf,
  inTimelineOrder,
  isFreeHex,
  rowHexes,
  sideStacks,
  stackOf,
  stacksOn,
} from "../targets.ts";
import { ownSpells } from "./types.ts";
import type { FactionBook } from "./types.ts";

/** Iron Wall's ground: a wall that goes by itself when its rounds are over. */
export const IRON_WALL = "iron-wall";

/** Thunderhead's bolts. */
const BOLTS = 4;
/** ... and its rain: Drenched, as Downpour's. */
const RAIN = 40;

/**
 * Where Chain Spark leaps: the strongest stack of the target's side next to
 * it, or null when it stands alone.
 */
function sparkNext(state: BattleState, id: StackId): StackId | null {
  const { side } = getStack(state, id);
  const near = adjacentStacks(state, id)
    .map((x) => getStack(state, x))
    .filter((s) => s.side === side)
    .sort((a, b) => stackValue(b) - stackValue(a));
  return near[0]?.id ?? null;
}

export const DWARVES_BOOK: FactionBook = {
  faction: "dwarves",
  grounds: [
    {
      id: IRON_WALL,
      name: "Iron Wall",
      class: "blocking",
      school: "hush",
      defaultClock: 3,
      text: () => "Nobody can walk through it; shots pass over it.",
    },
  ],
  spells: ownSpells("dwarves", [
    {
      id: "chain-spark",
      name: "Chain Spark",
      school: "storm",
      tier: 1,
      mana: 4,
      target: "enemy",
      fuel: (m, p) => harmed(m * n(10, 10, p)),
      scale: { base: 10, per: 10 },
      text: (p) =>
        `Deals ${n(10, 10, p)} damage to one enemy stack and ${Math.floor(n(10, 10, p) / 2)} to one enemy stack next to it.`,
      more: () => "It leaps to the strongest stack next to the first.",
      touches: (state, _a, t) => {
        const id = stackOf(t[0]);
        const next = sparkNext(state, id);
        return next === null ? [id] : [id, next];
      },
      resolve(fx, _a, t, c) {
        const id = stackOf(t[0]);
        const x = n(10, 10, c.power);
        // Chosen before the first blow: a stack it kills still passes it on.
        const next = sparkNext(fx.state, id);
        fx.harm(id, x, { fuelled: c.fuelled });
        if (next !== null)
          fx.harm(next, Math.floor(x / 2), { fuelled: c.fuelled });
      },
    },
    {
      id: "plate-up",
      name: "Plate Up",
      school: "hush",
      tier: 1,
      mana: 4,
      target: "friendly",
      fuel: (m) => plus(m * 4, "Defense"),
      text: () => "One of your stacks gets +4 Defense for 3 rounds.",
      more: () => "The stack is Shielded 4.",
      resolve(fx, _a, t, c) {
        addSized(fx, stackOf(t[0]), "shielded", dbl(4, c), 3);
      },
    },
    {
      id: "clockwork-gunners",
      name: "Clockwork Gunners",
      school: "clock",
      tier: 2,
      mana: 7,
      target: "freeHex",
      summons: "rivet-gunner",
      fuel: (m, p) =>
        fuelPart(
          rosterCount("rivet-gunner", m * n(40, 20, p)),
          "Rivet Gunners",
        ),
      scale: { base: 40, per: 20 },
      text: (p) =>
        `Calls ${rosterCount("rivet-gunner", n(40, 20, p))} Rivet Gunners to an empty hex to fight for you this battle.`,
      more: (p) =>
        `Rivet Gunners worth ${n(40, 20, p)} HP; they leave when the battle ends.`,
      resolve(fx, _a, t, c) {
        const budget = dbl(n(40, 20, c.power), c);
        summonRoster(fx, "rivet-gunner", budget, hexOf(t[0]), c.side);
      },
    },
    {
      id: "overheat",
      name: "Overheat",
      school: "storm",
      tier: 2,
      mana: 7,
      target: "friendly",
      fuel: (m) => percent(m * 50, "more damage"),
      scale: { base: 6, per: 3 },
      text: (p) =>
        `One of your stacks deals 50% more damage for 3 rounds, but takes ${n(6, 3, p)} damage at each of its turns.`,
      more: (p) =>
        `The stack is Enraged 50 and Burning ${n(6, 3, p)}. A stack whose turn it is now burns from its next turn on.`,
      resolve(fx, _a, t, c) {
        const id = stackOf(t[0]);
        addSized(fx, id, "enraged", dbl(50, c), 3);
        addSized(fx, id, "burning", n(6, 3, c.power), 3);
      },
    },
    {
      id: "cannon-shot",
      name: "Cannon Shot",
      school: "storm",
      tier: 3,
      mana: 10,
      target: "row",
      fuel: (m, p) => harmed(m * n(60, 22, p)),
      scale: { base: 60, per: 22 },
      hurtsOwn: true,
      text: (p) =>
        `Deals ${n(60, 22, p)} damage to every stack in one row, friend or foe.`,
      resolve(fx, _a, t, c) {
        const centre = hexOf(t[0]);
        for (const id of stacksOn(fx.state, rowHexes(centre.row)))
          fx.harm(id, n(60, 22, c.power), {
            fuelled: c.fuelled,
            area: { centre, side: c.side },
          });
      },
    },
    {
      id: "iron-wall",
      name: "Iron Wall",
      school: "hush",
      tier: 3,
      mana: 10,
      target: "line3",
      fuel: null,
      text: () =>
        "Puts up a wall on 3 empty hexes in a line for 3 rounds; nobody can walk through it.",
      more: () =>
        "Both sides walk around it; shots pass over it and fliers cross it. It cannot stand on a stack or its remains.",
      check: (state, _a, t) =>
        t.every(
          (x) =>
            isFreeHex(state, hexOf(x)) &&
            !state.ground.some(
              (g) =>
                g.class === "remains" &&
                g.hex.col === hexOf(x).col &&
                g.hex.row === hexOf(x).row,
            ),
        )
          ? null
          : "the wall needs 3 empty hexes",
      resolve(fx, _a, t) {
        for (const x of t)
          fx.addGround({ hex: hexOf(x), kind: IRON_WALL, clock: 3 });
      },
    },
    {
      id: "thunderhead",
      name: "Thunderhead",
      school: "storm",
      tier: 4,
      mana: 14,
      target: "allEnemies",
      fuel: (m, p) => harmed(m * n(15, 8, p)),
      scale: { base: 15, per: 8 },
      text: (p) =>
        `Lightning deals ${n(15, 8, p)} damage to each of the four strongest enemy stacks and soaks them for 3 rounds.`,
      more: () =>
        "They are Drenched 40: 40% more damage from spells and fire. Strongest by the fight value of the whole stack.",
      touches: (state, a) =>
        strongestOf(state.stacks, otherSide(casterSide(state, a)), BOLTS).map(
          (s) => s.id,
        ),
      resolve(fx, _a, _t, c) {
        const { stacks } = fx.state;
        for (const { id } of strongestOf(stacks, otherSide(c.side), BOLTS)) {
          fx.harm(id, n(15, 8, c.power), { fuelled: c.fuelled });
          // The rain comes after the bolt: the next spell gains by it.
          if (fx.isAlive(id)) addSized(fx, id, "drenched", RAIN, 3);
        }
      },
    },
    {
      id: "the-big-red-button",
      name: "The Big Red Button",
      school: "storm",
      tier: 5,
      mana: 20,
      target: "allEnemies",
      fuel: (m, p) => [
        ...harmed(m * n(20, 14, p)),
        ...fuelPart(m * Math.floor(n(20, 14, p) / 4), "to each of your own"),
      ],
      scale: { base: 20, per: 14 },
      hurtsOwn: true,
      text: (p) =>
        `Deals ${n(20, 14, p)} damage to every enemy stack and ${Math.floor(n(20, 14, p) / 4)} to each of your own.`,
      touches: (state) =>
        inTimelineOrder(
          state,
          state.stacks.filter(isAlive).map((s) => s.id),
        ),
      resolve(fx, _a, _t, c) {
        const x = n(20, 14, c.power);
        const own = sideStacks(fx.state, c.side);
        for (const id of foesOf(fx.state, c.side))
          fx.harm(id, x, { fuelled: c.fuelled });
        for (const id of own)
          fx.harm(id, Math.floor(x / 4), {
            fuelled: c.fuelled,
            area: { centre: fx.stack(id).hex, side: c.side },
          });
      },
    },
  ]),
};
