/**
 * The worked combos of FACTION_HUMANS.md, FACTION_UNDEAD.md and
 * FACTION_GOBLINS.md (section 6 of each), on the real engine with the
 * creatures of src/data: each step reproduces the documents' numbers.
 */

import { describe, expect, it } from "vitest";
import {
  gameResultFromEngine,
  getStack,
} from "../../../src/core/battle/index.ts";
import type { BattleState } from "../../../src/core/battle/index.ts";
import {
  at,
  battle,
  countTop,
  kinds,
  remains,
  strikes,
  unit,
} from "./faction-helpers.ts";
import { patchStack, play } from "./helpers.ts";

const KNIGHT_ERRANT = { attack: 2, defense: 2 };

/** Plays defends until `id` is the active stack. */
function until(s: BattleState, id: string): BattleState {
  let cur = s;
  for (let i = 0; i < 40 && cur.activeStackId !== id; i++)
    cur = play(cur, {
      type: "defend",
      stackId: cur.activeStackId as string,
    }).state;
  expect(cur.activeStackId).toBe(id);
  return cur;
}

describe("The Realm, 6.1: the block holds", () => {
  /** The block, or the same stacks as guests (no Shield Wall). */
  function block(native: boolean): BattleState {
    return battle(
      {
        hero: KNIGHT_ERRANT,
        birthright: "shield-wall",
        stacks: [
          unit("man-at-arms", 12, at(6, 5), { native }), // a0
          unit("squire", 30, at(5, 5), { native }), // a1
          unit("knight", 3, at(6, 4), { native }), // a2
        ],
      },
      {
        stacks: [
          unit("orc-brute", 20, at(8, 5), { abilities: [] }), // d0
          unit("orc-brute", 20, at(8, 6), { abilities: [] }), // d1
        ],
      },
    );
  }

  it("both Brute stacks are answered, and hit the wall for less", () => {
    const fight = (native: boolean) => {
      const first = play(until(block(native), "d0"), {
        type: "attack",
        stackId: "d0",
        targetId: "a0",
        from: at(7, 5),
      });
      const second = play(until(first.state, "d1"), {
        type: "attack",
        stackId: "d1",
        targetId: "a0",
        from: at(7, 6),
      });
      return [...strikes(first.events), ...strikes(second.events)];
    };
    expect(fight(true)).toEqual([
      ["d0", "a0", "melee", 72, 2],
      ["a0", "d0", "retaliation", 60, 2],
      ["d1", "a0", "melee", 72, 3],
      ["a0", "d1", "retaliation", 42, 1],
    ]);
    // Out of line: 96 a time, 7 dead instead of 5.
    expect(fight(false)).toEqual([
      ["d0", "a0", "melee", 96, 3],
      ["a0", "d0", "retaliation", 54, 1],
      ["d1", "a0", "melee", 96, 4],
      ["a0", "d1", "retaliation", 30, 1],
    ]);
  });
});

describe("The Realm, 6.2: lance and longbow (the three Drills)", () => {
  function lance(): BattleState {
    return battle(
      {
        hero: KNIGHT_ERRANT,
        birthright: "shield-wall",
        stacks: [
          unit("knight", 4, at(2, 5), {
            native: true,
            extra: ["follow-through"],
          }), // a0
          // Within 8 hexes of the pushed Brutes: no long shot (bzc.321.7).
          unit("longbowman", 27, at(3, 2), {
            native: true,
            extra: ["double-shot"],
          }), // a1
          unit("man-at-arms", 10, at(4, 2), {
            native: true,
            extra: ["bodyguard"],
          }), // a2
          unit("squire", 30, at(3, 3), { native: true }), // a3
        ],
      },
      {
        stacks: [
          unit("orc-brute", 20, at(8, 5)), // d0
          unit("orc-brute", 10, at(7, 3)), // d1
        ],
      },
    );
  }

  it("charges and pushes, shoots harder, then answers the raid three ways", () => {
    const charge = play(until(lance(), "a0"), {
      type: "attack",
      stackId: "a0",
      targetId: "d0",
      from: at(7, 5),
    });
    // 162 and Follow Through: no retaliation.
    expect(strikes(charge.events)).toEqual([["a0", "d0", "melee", 162, 5]]);
    expect(getStack(charge.state, "d0").hex).toEqual(at(9, 5));
    const volley = play(until(charge.state, "a1"), {
      type: "shoot",
      stackId: "a1",
      targetId: "d0",
    });
    expect(strikes(volley.events)).toEqual([["a1", "d0", "shot", 111, 4]]);
    expect(countTop(volley.state, "d0")).toEqual([11, 7]);
    expect(getStack(volley.state, "a1").shotsLeft).toBe(11);
    // The other Brutes go for the Squires, between Longbowmen and
    // Men-at-Arms.
    const raid = play(until(volley.state, "d1"), {
      type: "attack",
      stackId: "d1",
      targetId: "a3",
      from: at(4, 3),
    });
    expect(strikes(raid.events)).toEqual([
      ["d1", "a3", "melee", 42, 4],
      ["a3", "d1", "retaliation", 52, 1],
      ["a1", "d1", "shot", 55, 2],
      ["a2", "d1", "retaliation", 60, 2],
    ]);
    expect(countTop(raid.state, "d1")).toEqual([5, 1]);
    expect(getStack(raid.state, "a1").shotsLeft).toBe(10);
  });
});

describe("The Realm, 6.3: the vampire who swore an oath", () => {
  it("Swear In, then Life Drain heals the Knights through the oath", () => {
    let s = battle(
      {
        hero: { ...KNIGHT_ERRANT, command: "swear-in", commandC: 1 },
        birthright: "shield-wall",
        stacks: [
          unit("knight", 4, at(0, 0), { native: true }), // a0
          unit("vampire", 4, at(7, 5)), // a1, a guest
        ],
      },
      { stacks: [unit("orc-brute", 20, at(8, 5))] },
    );
    s = patchStack(s, "a0", { count: 2, topHp: 30 });
    s = patchStack(s, "a1", { count: 3, topHp: 20 });
    s = play(s, {
      type: "heroAct",
      stackId: s.activeStackId as string,
      act: "swear-in",
      targets: [{ stack: "a1" }, { stack: "a0" }],
    }).state;
    expect(kinds(s, "a0")).toEqual(["sworn"]);
    const { state, events } = play(until(s, "a1"), {
      type: "attack",
      stackId: "a1",
      targetId: "d0",
      from: at(7, 5),
    });
    expect(strikes(events)[0]).toEqual(["a1", "d0", "melee", 63, 2]);
    expect(
      events.flatMap((e) => (e.type === "heal" ? [[e.stackId, e.amount]] : [])),
    ).toEqual([
      ["a1", 31],
      ["a0", 31],
    ]);
    expect(countTop(state, "a0")).toEqual([2, 61]);
  });
});

describe("The Restless, 6.1: the wake", () => {
  it("Wail spreads, the Skeletons die and stand again, the claws follow", () => {
    let s = battle(
      {
        hero: { attack: 3, defense: 1 },
        birthright: "rise-again",
        stacks: [
          unit("skeleton", 12, at(6, 5), { native: true }), // a0
          unit("ghoul", 12, at(3, 4), { native: true }), // a1
          unit("banshee", 10, at(3, 10), { native: true }), // a2
        ],
      },
      {
        stacks: [
          unit("orc-brute", 20, at(8, 5)), // d0
          unit("orc-brute", 6, at(8, 4)), // d1, beside d0
          unit("orc-brute", 6, at(8, 6)), // d2, beside d0
        ],
      },
    );
    const wail = play(until(s, "a2"), {
      type: "shoot",
      stackId: "a2",
      targetId: "d0",
    });
    expect(strikes(wail.events)).toEqual([
      ["a2", "d0", "shot", 60, 2],
      ["a2", "d1", "shot", 30, 1],
      ["a2", "d2", "shot", 30, 1],
    ]);
    const death = play(until(wail.state, "d0"), {
      type: "attack",
      stackId: "d0",
      targetId: "a0",
      from: at(7, 5),
    });
    expect(strikes(death.events)).toEqual([["d0", "a0", "melee", 118, 12]]);
    expect(death.state.ground.map((g) => g.kind)).toEqual(["bones"]);
    s = death.state;
    while (s.round === 1)
      s = play(s, { type: "defend", stackId: s.activeStackId as string }).state;
    // A third of 12 x 9 HP: 36, four Skeletons, on their bones.
    expect(countTop(s, "a0")).toEqual([4, 9]);
    expect(getStack(s, "a0").hex).toEqual(at(6, 5));
    s = patchStack(until(s, "a1"), "d0", { defending: false });
    const claws = play(s, {
      type: "attack",
      stackId: "a1",
      targetId: "d0",
      from: at(7, 4),
    });
    expect(strikes(claws.events)).toEqual([
      ["a1", "d0", "melee", 41, 1],
      ["d0", "a1", "retaliation", 117, 7],
      ["a1", "d0", "melee", 17, 1],
    ]);
    // The battle won here: the four Skeletons that rose are kept.
    const won = gameResultFromEngine(
      {
        seed: 1,
        terrain: "grass",
        attacker: {
          owner: 0,
          hero: null,
          stacks: [{ creature: "skeleton", count: 12 }],
          defenseBonus: 0,
        },
        defender: { owner: null, hero: null, stacks: [], defenseBonus: 0 },
        battle: { kind: "monster", objectId: "m", heroId: "h" },
      },
      {
        winner: "attacker",
        reason: "eliminated",
        rounds: 2,
        killedHp: { attacker: 0, defender: 0 },
        stacks: [
          {
            id: "a0",
            side: "attacker",
            slot: 0,
            creatureId: "skeleton",
            initialCount: 12,
            count: getStack(claws.state, "a0").count,
            risen: true,
          },
        ],
      },
    );
    expect(won.attacker).toEqual([4]);
  });
});

describe("The Restless, 6.2: rot, then last rites", () => {
  function field(): BattleState {
    return battle(
      {
        hero: { attack: 1, defense: 1, command: "last-rites", commandC: 1 },
        birthright: "rise-again",
        stacks: [
          unit("late-king", 2, at(6, 5), { native: true }), // a0
          unit("ghoul", 12, at(7, 4), {
            native: true,
            extra: ["grave-rot"],
          }), // a1
        ],
      },
      { stacks: [unit("orc-brute", 12, at(7, 5))] },
      [remains(at(8, 4), "skeleton", "attacker", "bones")],
    );
  }
  const claws = {
    type: "attack" as const,
    stackId: "a1",
    targetId: "d0",
    from: at(7, 4),
  };

  it("without Last Rites the retaliation falls between the claws", () => {
    const { events } = play(until(field(), "a1"), claws);
    expect(strikes(events)).toEqual([
      ["a1", "d0", "melee", 37, 1],
      ["d0", "a1", "retaliation", 75, 4],
      ["a1", "d0", "melee", 28, 1],
    ]);
  });

  it("Jinxed Brutes take both claws (the second through the rot) and the King", () => {
    let s = play(until(field(), "a1"), {
      type: "heroAct",
      stackId: "a1",
      act: "last-rites",
      targets: [{ hex: at(8, 4) }],
    }).state;
    const first = play(s, claws);
    // Unanswered; the second claw meets Defense 3 (Venomed 3).
    expect(strikes(first.events)).toEqual([
      ["a1", "d0", "melee", 47, 1],
      ["a1", "d0", "melee", 54, 2],
    ]);
    s = patchStack(until(first.state, "a0"), "d0", { defending: false });
    const king = play(s, {
      type: "attack",
      stackId: "a0",
      targetId: "d0",
      from: at(6, 5),
    });
    expect(strikes(king.events)).toEqual([["a0", "d0", "melee", 157, 6]]);
  });
});

const WARLORD = { attack: 3, defense: 1 };

describe("The Horde, 6.1: everyone on that one", () => {
  it("draw the retaliation, pile on, then Smash", () => {
    let s = battle(
      {
        hero: WARLORD,
        birthright: "gang-up",
        stacks: [
          unit("wolf-rider", 10, at(5, 4), { native: true }), // a0
          unit("goblin", 20, at(5, 6), { native: true }), // a1
          unit("ogre", 2, at(5, 5), { native: true }), // a2
          unit("goblin", 20, at(8, 4), { native: true }), // a3
        ],
      },
      { stacks: [unit("orc-brute", 12, at(8, 5))] },
    );
    expect(s.activeStackId).toBe("a0");
    const riders = play(s, {
      type: "attack",
      stackId: "a0",
      targetId: "d0",
      from: at(9, 5),
    });
    expect(strikes(riders.events)).toEqual([
      ["a0", "d0", "melee", 54, 1],
      ["d0", "a0", "retaliation", 75, 4],
    ]);
    s = riders.state;
    while (s.activeStackId !== "a1")
      s = play(s, {
        type: "defend",
        stackId: s.activeStackId as string,
      }).state;
    const goblins = play(s, {
      type: "attack",
      stackId: "a1",
      targetId: "d0",
      from: at(7, 5),
    });
    // Dirty Fighting: no retaliation, with friends by the target.
    expect(strikes(goblins.events)).toEqual([["a1", "d0", "melee", 60, 3]]);
    s = goblins.state;
    while (s.activeStackId !== "a2")
      s = play(s, {
        type: "defend",
        stackId: s.activeStackId as string,
      }).state;
    const ogres = play(s, {
      type: "attack",
      stackId: "a2",
      targetId: "d0",
      from: at(8, 6),
    });
    // A 14 + 3 hero + 9 Gang Up against D 3 (Venomed), Smashed, and no
    // retaliation is left.
    expect(strikes(ogres.events)).toEqual([["a2", "d0", "melee", 103, 3]]);
    expect(getStack(ogres.state, "d0").count).toBe(5);
  });
});

describe("The Horde, 6.2: into the crowd", () => {
  it("Splash Bomb with Fire Pots on three stacks, Gang Up on the marked one", () => {
    const s = battle(
      {
        hero: WARLORD,
        birthright: "gang-up",
        stacks: [
          // Within 8 hexes of all three: no long shot (bead bzc.321.7).
          unit("bomb-chucker", 15, at(2, 1), {
            native: true,
            extra: ["fire-pots"],
          }), // a0
          unit("goblin", 12, at(6, 5), { native: true }), // a1
        ],
      },
      {
        stacks: [
          unit("orc-brute", 10, at(7, 5)), // d0
          unit("orc-brute", 10, at(8, 5)), // d1
          unit("orc-brute", 10, at(7, 4)), // d2
        ],
      },
    );
    let cur = s;
    while (cur.activeStackId !== "a0")
      cur = play(cur, {
        type: "defend",
        stackId: cur.activeStackId as string,
      }).state;
    const { state, events } = play(cur, {
      type: "shoot",
      stackId: "a0",
      targetId: "d0",
    });
    expect(strikes(events)).toEqual([
      ["a0", "d0", "shot", 58, 2],
      ["a0", "d1", "shot", 25, 0],
      ["a0", "d2", "shot", 29, 1],
    ]);
    expect(kinds(state, "d0")).toEqual(["burning"]);
    expect(kinds(state, "d1")).toEqual([]);
  });
});

describe("The Horde, 6.3: the boss in the middle", () => {
  it("two Warbosses Cleave three stacks for one retaliation", () => {
    const s = battle(
      {
        hero: WARLORD,
        birthright: "gang-up",
        stacks: [
          unit("orc-warboss", 2, at(6, 5), { native: true }), // a0
          unit("goblin", 14, at(8, 4), { native: true }), // a1
        ],
      },
      {
        stacks: [
          unit("orc-brute", 20, at(7, 5)), // d0
          unit("orc-brute", 20, at(6, 4)), // d1
          unit("orc-brute", 20, at(5, 5)), // d2
        ],
      },
    );
    expect(s.activeStackId).toBe("a0");
    const { events } = play(s, {
      type: "attack",
      stackId: "a0",
      targetId: "d0",
      from: at(6, 5),
    });
    expect(strikes(events)).toEqual([
      ["a0", "d0", "melee", 121, 4],
      ["a0", "d1", "special", 56, 2],
      ["a0", "d2", "special", 56, 2],
      ["d0", "a0", "retaliation", 71, 0],
    ]);
  });
});
