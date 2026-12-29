/**
 * The Restless' spellbook (docs/design/MAGIC_V3.md): cold, hunger and the
 * dead rising. The dead that rise are Skeletons for this battle only.
 *
 * Two conditions only this book uses: Plague, which its bearer passes to the
 * stacks of its side next to it, and Long Night, which feeds the caster's
 * most wounded stack.
 */

import { isAlive } from "../../battle/index.ts";
import type {
  BattleSide,
  BattleStack,
  BattleState,
  ConditionKindDef,
  Effects,
  Hex,
  StackId,
} from "../../battle/index.ts";
import { otherSide } from "../../battle/rules.ts";
import {
  addSized,
  bears,
  dbl,
  foesOf,
  raiseRoster,
  rosterCount,
  scaled as n,
  fuelPart,
  harmed,
  percent,
} from "../helpers.ts";
import {
  adjacentStacks,
  casterSide,
  hexOf,
  isFreeHex,
  stackOf,
} from "../targets.ts";
import { ownSpells } from "./types.ts";
import type { FactionBook } from "./types.ts";

/** Living stacks a side may have on the field (RULES_V2 1.7). */
const MOST_STACKS = 10;

function hpOf(s: BattleStack): number {
  return isAlive(s) ? (s.count - 1) * s.creature.hp + s.topHp : 0;
}

/** The living stack of `side` that has lost the most HP, or null. */
function mostWounded(state: BattleState, side: BattleSide): StackId | null {
  let id: StackId | null = null;
  let most = 0;
  for (const s of state.stacks) {
    if (!isAlive(s) || s.side !== side) continue;
    const lost = s.initialCount * s.creature.hp - hpOf(s);
    if (lost > most) {
      most = lost;
      id = s.id;
    }
  }
  return id;
}

/** Skeletons worth `budget` HP out of the remains on a hex, for `side`. */
function skeletons(
  fx: Effects,
  budget: number,
  hex: Hex,
  side: BattleSide,
): void {
  raiseRoster(fx, "skeleton", budget, hex, side);
}

const CONDITIONS: readonly ConditionKindDef[] = [
  {
    id: "plague",
    name: "Plague",
    school: "hush",
    polarity: "bane",
    defaultClock: 3,
    text: (c) =>
      `It loses ${c.size} HP at the start of each of its turns, and stacks of its side next to it catch it, for ${c.clock ?? 0} round${c.clock === 1 ? "" : "s"}.`,
    onTurnStart(fx, holder, c) {
      // It spreads with the rounds it has left, so it ends for everyone at
      // once and two neighbours cannot keep it alive between them.
      for (const id of adjacentStacks(fx.state, holder))
        if (fx.sideOf(id) === fx.sideOf(holder) && !bears(fx, id, "plague"))
          addSized(fx, id, "plague", c.size, c.clock ?? 3);
      fx.harm(holder, c.size);
    },
  },
  {
    id: "long-night",
    name: "Long Night",
    school: "hush",
    polarity: "bane",
    defaultClock: 3,
    text: (c) =>
      `It loses ${c.size} HP at the end of each round for ${c.clock ?? 0} round${c.clock === 1 ? "" : "s"}, and the most wounded stack of the other side heals half of that.`,
    onRoundEnd(fx, holder, c) {
      const side = otherSide(fx.sideOf(holder));
      const before = hpOf(fx.stack(holder));
      fx.harm(holder, c.size);
      const lost = before - hpOf(fx.stack(holder));
      const to = mostWounded(fx.state, side);
      if (to !== null && lost > 1)
        fx.heal(to, Math.floor(lost / 2), { revive: true });
    },
  },
];

export const UNDEAD_BOOK: FactionBook = {
  faction: "undead",
  conditions: CONDITIONS,
  spells: ownSpells("undead", [
    {
      id: "last-breath",
      name: "Last Breath",
      school: "hush",
      tier: 1,
      mana: 4,
      target: "stack",
      fuel: (m, p) => harmed(m * n(20, 10, p)),
      scale: { base: 20, per: 10 },
      text: (p) => `Deals ${n(20, 10, p)} damage to one stack.`,
      resolve(fx, _a, t, c) {
        fx.harm(stackOf(t[0]), n(20, 10, c.power), { fuelled: c.fuelled });
      },
    },
    {
      id: "grave-chill",
      name: "Grave Chill",
      school: "hush",
      tier: 1,
      mana: 4,
      target: "enemy",
      fuel: (m) => percent(m * 25, "less damage", "mollified"),
      text: () =>
        "One enemy stack moves 2 hexes less and deals 25% less damage for 3 rounds.",
      more: () => "The stack is Slowed 2 and Mollified 25.",
      resolve(fx, _a, t, c) {
        const id = stackOf(t[0]);
        addSized(fx, id, "slowed", 2, 3);
        addSized(fx, id, "mollified", dbl(25, c), 3);
      },
    },
    {
      id: "up-again",
      name: "Up Again",
      school: "hush",
      tier: 2,
      mana: 7,
      target: "anyRemains",
      summons: "skeleton",
      fuel: (m, p) =>
        fuelPart(rosterCount("skeleton", m * n(40, 20, p)), "Skeletons"),
      scale: { base: 40, per: 20 },
      text: (p) => {
        const k = rosterCount("skeleton", n(40, 20, p));
        return `Raises ${k} Skeletons from any fallen stack, friend or foe, to fight for you this battle.`;
      },
      more: (p) =>
        `Skeletons worth ${n(40, 20, p)} HP. The remains are used up, and the Skeletons leave when the battle ends.`,
      check(state, actorId, t) {
        if (!isFreeHex(state, hexOf(t[0]))) return "a stack stands on it";
        const side = casterSide(state, actorId);
        const living = state.stacks.filter(
          (s) => isAlive(s) && s.owner === side,
        ).length;
        return living < MOST_STACKS ? null : "you already have ten stacks";
      },
      resolve(fx, _a, t, c) {
        skeletons(fx, dbl(n(40, 20, c.power), c), hexOf(t[0]), c.side);
      },
    },
    {
      id: "blood-thirst",
      name: "Blood Thirst",
      school: "hush",
      tier: 2,
      mana: 7,
      target: "friendly",
      fuel: (m) => percent(m * 50, "of the damage healed", "bloodthirsty"),
      text: () =>
        "For 3 rounds one of your stacks heals half the damage it deals, bringing back its dead.",
      more: () =>
        "Shots and strikes back count too. The stack is Bloodthirsty 50 and never grows past the size it started with.",
      resolve(fx, _a, t, c) {
        addSized(fx, stackOf(t[0]), "bloodthirsty", dbl(50, c), 3);
      },
    },
    {
      id: "terror",
      name: "Terror",
      school: "clock",
      tier: 3,
      mana: 10,
      target: "allEnemies",
      fuel: null,
      text: () => "No enemy stack can strike back for 2 rounds.",
      more: () => "Each enemy stack is Terrified.",
      resolve(fx, _a, _t, c) {
        for (const id of foesOf(fx.state, c.side))
          fx.addCondition(id, { kind: "terrified", clock: 2 });
      },
    },
    {
      id: "plague",
      name: "Plague",
      school: "hush",
      tier: 3,
      mana: 10,
      target: "enemy",
      fuel: (m, p) => fuelPart(m * n(25, 11, p), "HP each turn"),
      scale: { base: 25, per: 11 },
      text: (p) =>
        `One enemy stack loses ${n(25, 11, p)} HP at each of its turns for 3 rounds, and stacks of its side next to it catch it.`,
      more: () =>
        "It spreads as a sick stack's turn starts, to every stack of its side beside it, and ends for all of them at the same time.",
      resolve(fx, _a, t, c) {
        addSized(fx, stackOf(t[0]), "plague", dbl(n(25, 11, c.power), c), 3);
      },
    },
    {
      id: "deaths-door",
      name: "Death's Door",
      school: "hush",
      tier: 4,
      mana: 14,
      target: "enemy",
      summons: "skeleton",
      fuel: (m, p) => harmed(m * n(110, 45, p)),
      scale: { base: 110, per: 45 },
      text: (p) =>
        `Deals ${n(110, 45, p)} damage to one enemy stack; if it dies, it rises as Skeletons on your side.`,
      more: () =>
        "Skeletons worth the HP it had left when the spell struck. They leave when the battle ends. Summoned stacks do not rise.",
      resolve(fx, _a, t, c) {
        const id = stackOf(t[0]);
        const left = hpOf(fx.stack(id));
        fx.harm(id, n(110, 45, c.power), { fuelled: c.fuelled });
        const s = fx.stack(id);
        if (!isAlive(s) && !s.summoned) skeletons(fx, left, s.hex, c.side);
      },
    },
    {
      id: "the-long-night",
      name: "The Long Night",
      school: "hush",
      tier: 5,
      mana: 20,
      target: "allEnemies",
      fuel: (m, p) => fuelPart(m * n(30, 13, p), "HP each round"),
      scale: { base: 30, per: 13 },
      text: (p) =>
        `For 3 rounds, every enemy stack loses ${n(30, 13, p)} HP at the end of each round and your most wounded stack heals half of all that.`,
      more: () =>
        "This round counts. The healing brings back dead creatures. Enemy stacks that join later are spared.",
      resolve(fx, _a, _t, c) {
        const x = dbl(n(30, 13, c.power), c);
        for (const id of foesOf(fx.state, c.side))
          addSized(fx, id, "long-night", x, 3);
      },
    },
  ]),
};
