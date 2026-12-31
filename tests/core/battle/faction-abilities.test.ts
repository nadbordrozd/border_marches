/**
 * Every v0.2 faction trait, unit ability, Drill, creature page and Command
 * on a hand-built battle (FACTION_HUMANS/UNDEAD/GOBLINS sections 3, 5, 7).
 */

import { describe, expect, it } from "vitest";
import {
  actionError,
  chooseAiAction,
  getStack,
  legalActions,
  previewAttack,
} from "../../../src/core/battle/index.ts";
import type {
  BattleEvent,
  BattleState,
  Hex,
} from "../../../src/core/battle/index.ts";
import {
  at,
  battle,
  kinds,
  remains,
  strikes,
  unit,
} from "./faction-helpers.ts";
import { patchStack, play, withFx } from "./helpers.ts";

const HERO = { attack: 0, defense: 0 };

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

/** The Defense modifiers of the first Strike of an action, as [label, amount]. */
function defenseParts(events: readonly BattleEvent[]): [string, number][] {
  const hit = events.find((e) => e.type === "damage");
  if (hit?.type !== "damage") throw new Error("no strike");
  return hit.breakdown.defenseModifiers.map((m) => [m.label, m.amount]);
}

/** The percentages on the first Strike of an action, as [source, percent]. */
function percents(events: readonly BattleEvent[]): [string, number][] {
  const hit = events.find((e) => e.type === "damage");
  if (hit?.type !== "damage") throw new Error("no strike");
  return hit.breakdown.abilityMultipliers.map((m) => [m.source, m.percent]);
}

describe("Shield Wall (the Realm's trait)", () => {
  /** A Knight with `friends` Realm stacks next to it, hit by an Orc. */
  function wall(friends: number, flags: string[] = []): [string, number][] {
    const hexes = [at(5, 5), at(6, 4), at(6, 6), at(7, 4)];
    const s = battle(
      {
        birthright: "shield-wall",
        flags,
        stacks: [
          unit("knight", 2, at(6, 5), { native: true }), // a0
          ...hexes
            .slice(0, friends)
            .map((h) => unit("squire", 10, h, { native: true })),
          unit("squire", 10, at(7, 6)), // a guest beside it: never counts
        ],
      },
      { stacks: [unit("orc-brute", 5, at(7, 5))] },
    );
    const { events } = play(until(s, "d0"), {
      type: "attack",
      stackId: "d0",
      targetId: "a0",
      from: at(7, 5),
    });
    return defenseParts(events);
  }

  it("+3 Defense for each Realm stack next to it, at most +6", () => {
    expect(wall(0)).toEqual([]);
    expect(wall(1)).toEqual([["Shield Wall", 3]]);
    expect(wall(2)).toEqual([["Shield Wall", 6]]);
    expect(wall(4)).toEqual([["Shield Wall", 6]]);
  });

  it("reaches +9 with the Chapel of Oaths", () => {
    expect(wall(4, ["chapel-of-oaths"])).toEqual([["Shield Wall", 9]]);
  });
});

describe("The Realm's abilities", () => {
  it("Shield Bearer halves shots at friends next to it, once", () => {
    const s = battle(
      {
        stacks: [
          unit("squire", 10, at(5, 5)), // a0
          unit("squire", 10, at(6, 4)), // a1
          unit("knight", 2, at(6, 5)), // a2: next to both
          unit("knight", 2, at(6, 2)), // a3: alone
        ],
      },
      // Within 8 hexes of all: no long shot (bead bzc.321.7).
      { stacks: [unit("longbowman", 10, at(12, 5))] },
    );
    const shot = (target: string) =>
      percents(
        play(until(s, "d0"), {
          type: "shoot",
          stackId: "d0",
          targetId: target,
        }).events,
      );
    expect(shot("a2")).toEqual([["shield-bearer", 50]]);
    // The other Squires cover a Squire; nothing covers the lone Knight.
    expect(shot("a0")).toEqual([["shield-bearer", 50]]);
    expect(shot("a3")).toEqual([]);
  });

  it("Covering Fire shoots whoever attacks a friend next to it, at 50%", () => {
    const s = battle(
      {
        stacks: [
          unit("longbowman", 10, at(5, 5)), // a0
          unit("knight", 4, at(6, 5)), // a1
        ],
      },
      { stacks: [unit("orc-brute", 20, at(8, 5))] },
    );
    const attack = {
      type: "attack" as const,
      stackId: "d0",
      targetId: "a1",
      from: at(7, 5),
    };
    const { state, events } = play(until(s, "d0"), attack);
    expect(strikes(events).map((x) => [x[0], x[1], x[2]])).toEqual([
      ["d0", "a1", "melee"],
      ["a1", "d0", "retaliation"],
      ["a0", "d0", "shot"],
    ]);
    const shot = events.filter((e) => e.type === "damage")[2];
    if (shot?.type !== "damage") throw new Error("no shot");
    expect(shot.breakdown.abilityMultipliers.map((m) => m.percent)).toEqual([
      50,
    ]);
    expect(getStack(state, "a0").shotsLeft).toBe(11);

    // An enemy next to the Longbowmen: they cannot shoot.
    const close = patchStack(until(s, "d0"), "a0", { hex: at(7, 4) });
    expect(strikes(play(close, attack).events).map((x) => x[0])).not.toContain(
      "a0",
    );
  });

  it("Covering Fire answers once an attack that strikes twice", () => {
    const s = battle(
      {
        stacks: [unit("longbowman", 10, at(5, 5)), unit("knight", 4, at(6, 5))],
      },
      { stacks: [unit("ghoul", 20, at(7, 5))] }, // Two Claws
    );
    const { state, events } = play(until(s, "d0"), {
      type: "attack",
      stackId: "d0",
      targetId: "a1",
      from: at(7, 5),
    });
    expect(strikes(events).map((x) => [x[0], x[2]])).toEqual([
      ["d0", "melee"],
      ["a1", "retaliation"],
      ["a0", "shot"],
      ["d0", "melee"],
    ]);
    expect(getStack(state, "a0").shotsLeft).toBe(11);
  });

  it("Double Shot (Butts): shots deal 25% more, still one arrow spent", () => {
    const volley = (extra: string[]) =>
      play(
        until(
          battle(
            { stacks: [unit("longbowman", 10, at(0, 5), { extra })] },
            { stacks: [unit("orc-brute", 20, at(12, 5))] },
          ),
          "a0",
        ),
        { type: "shoot", stackId: "a0", targetId: "d0" },
      );
    const plain = strikes(volley([]).events);
    const drilled = volley(["double-shot"]);
    expect(strikes(drilled.events).map((x) => x[2])).toEqual(["shot"]);
    expect(strikes(drilled.events)[0]?.[3]).toBe(
      Math.floor(((plain[0]?.[3] ?? 0) * 125) / 100),
    );
    expect(getStack(drilled.state, "a0").shotsLeft).toBe(11);
  });

  it("Guard retaliates twice a round", () => {
    const s = battle(
      { stacks: [unit("man-at-arms", 20, at(7, 5))] },
      {
        stacks: [
          unit("orc-brute", 3, at(8, 5)),
          unit("orc-brute", 3, at(8, 4)),
          unit("orc-brute", 3, at(8, 6)),
        ],
      },
    );
    let cur = until(s, "d0");
    const answered: boolean[] = [];
    for (const [id, from] of [
      ["d0", at(8, 5)],
      ["d1", at(8, 4)],
      ["d2", at(8, 6)],
    ] as const) {
      const step = play(cur, {
        type: "attack",
        stackId: id,
        targetId: "a0",
        from,
      });
      answered.push(strikes(step.events).some((x) => x[2] === "retaliation"));
      cur = step.state;
    }
    expect(answered).toEqual([true, true, false]);
  });

  it("Stand Fast retaliates against every melee attack", () => {
    const s = battle(
      { stacks: [unit("dragonslayer", 1, at(7, 5))] },
      {
        stacks: [
          unit("orc-brute", 5, at(8, 5)),
          unit("orc-brute", 5, at(8, 4)),
        ],
      },
    );
    let cur = until(s, "d0");
    let step = play(cur, {
      type: "attack",
      stackId: "d0",
      targetId: "a0",
      from: at(8, 5),
    });
    expect(strikes(step.events).map((x) => x[2])).toEqual([
      "melee",
      "retaliation",
    ]);
    cur = step.state;
    step = play(cur, {
      type: "attack",
      stackId: "d1",
      targetId: "a0",
      from: at(8, 4),
    });
    expect(strikes(step.events).map((x) => x[2])).toEqual([
      "melee",
      "retaliation",
    ]);
  });

  it("Bodyguard spends the Men-at-Arms' retaliation on the attacker", () => {
    const s = battle(
      {
        stacks: [
          unit("man-at-arms", 5, at(6, 5), { extra: ["bodyguard"] }),
          unit("squire", 10, at(7, 4)),
        ],
      },
      { stacks: [unit("orc-brute", 5, at(10, 5))] },
    );
    const ready = until(s, "d0");
    // (7,5) is adjacent to both the Squires and the Men-at-Arms.
    const { state, events } = play(ready, {
      type: "attack",
      stackId: "d0",
      targetId: "a1",
      from: at(7, 5),
    });
    expect(strikes(events).map((x) => [x[0], x[2]])).toEqual([
      ["d0", "melee"],
      ["a1", "retaliation"],
      ["a0", "retaliation"],
    ]);
    expect(getStack(state, "d0").count).toBeLessThan(5);
  });

  it("Follow Through needs a walk of 4 or more", () => {
    const s = battle(
      {
        stacks: [unit("knight", 2, at(4, 5), { extra: ["follow-through"] })],
      },
      { stacks: [unit("orc-brute", 20, at(8, 5))] },
    );
    const { state, events } = play(s, {
      type: "attack",
      stackId: "a0",
      targetId: "d0",
      from: at(7, 5),
    });
    // 3 hexes: no push, and the Brutes retaliate.
    expect(getStack(state, "d0").hex).toEqual(at(8, 5));
    expect(strikes(events).map((x) => x[2])).toEqual(["melee", "retaliation"]);
  });

  it("Single Combat: Challenged halves Strikes on anyone but the far end", () => {
    let s = battle(
      {
        hero: { ...HERO, command: "single-combat", commandC: 1 },
        stacks: [unit("knight", 2, at(7, 5)), unit("squire", 10, at(8, 4))],
      },
      { stacks: [unit("orc-brute", 10, at(8, 5))] },
    );
    s = play(s, {
      type: "heroAct",
      stackId: "a0",
      act: "single-combat",
      targets: [{ stack: "a0" }, { stack: "d0" }],
    }).state;
    expect(getStack(s, "d0").conditions[0]).toMatchObject({
      kind: "challenged",
      link: "a0",
      clock: 2,
    });
    s = until(s, "d0");
    const { events } = play(s, {
      type: "attack",
      stackId: "d0",
      targetId: "a1",
      from: at(8, 5),
    });
    const hit = events.find((e) => e.type === "damage");
    if (hit?.type !== "damage") throw new Error("no strike");
    expect(hit.breakdown.abilityMultipliers).toContainEqual(
      expect.objectContaining({ source: "challenged", percent: 50 }),
    );
  });

  it("Single Combat: levels stop at 3 rounds, a bonus always adds its own", () => {
    // Dame Ysolde and Drill Sergeant gained nothing from level 5 on (bead
    // bzc.298). [C, bonus in it, rounds]
    for (const [commandC, commandBonus, clock] of [
      [1, 0, 2],
      [2, 0, 3],
      [5, 0, 3],
      [2, 1, 3], // Ysolde at level 1
      [3, 1, 4], // from level 5
      [6, 1, 4],
    ] as const) {
      const s = battle(
        {
          hero: { ...HERO, command: "single-combat", commandC, commandBonus },
          stacks: [unit("knight", 2, at(7, 5))],
        },
        { stacks: [unit("orc-brute", 10, at(8, 5))] },
      );
      const after = play(s, {
        type: "heroAct",
        stackId: "a0",
        act: "single-combat",
        targets: [{ stack: "a0" }, { stack: "d0" }],
      }).state;
      expect(getStack(after, "d0").conditions[0]?.clock).toBe(clock);
    }
  });

  it("Swear In takes up to C pairs and refuses stacks already Sworn", () => {
    const s = battle(
      {
        hero: { ...HERO, command: "swear-in", commandC: 2 },
        stacks: [
          unit("knight", 2, at(0, 2)),
          unit("squire", 10, at(0, 4)),
          unit("friar", 2, at(0, 6)),
        ],
      },
      { stacks: [unit("orc-brute", 10, at(14, 5))] },
    );
    const act = (targets: string[]) => ({
      type: "heroAct" as const,
      stackId: "a0",
      act: "swear-in",
      targets: targets.map((stack) => ({ stack })),
    });
    expect(actionError(s, act(["a0", "a1", "a2", "d0"]))).toBeNull();
    expect(actionError(s, act(["a0", "a1", "a2"]))).toMatch(/choose 2 to 4/);
    // Any sides: an oath with the enemy is legal (law 5).
    const sworn = play(s, act(["a1", "d0"])).state;
    expect(kinds(sworn, "d0")).toEqual(["sworn"]);
  });
});

describe("The Restless's abilities", () => {
  it("Two Claws: the Ghouls attack twice, answered once", () => {
    const s = battle(
      { stacks: [unit("ghoul", 10, at(7, 5))] },
      { stacks: [unit("orc-brute", 20, at(8, 5))] },
    );
    const { events } = play(until(s, "a0"), {
      type: "attack",
      stackId: "a0",
      targetId: "d0",
      from: at(7, 5),
    });
    expect(strikes(events).map((x) => x[2])).toEqual([
      "melee",
      "retaliation",
      "melee",
    ]);
  });

  it("Wail: the shot also hits enemies next to the target for half", () => {
    const s = battle(
      {
        stacks: [
          unit("banshee", 10, at(0, 5)), // a0
          unit("skeleton", 10, at(9, 4)), // a1: a friend next to the target
        ],
      },
      {
        stacks: [
          unit("orc-brute", 20, at(9, 5)),
          unit("orc-brute", 20, at(10, 5)),
          unit("orc-brute", 20, at(12, 5)), // too far
        ],
      },
    );
    const { events } = play(until(s, "a0"), {
      type: "shoot",
      stackId: "a0",
      targetId: "d0",
    });
    const hits = strikes(events);
    expect(hits.map((x) => [x[1], x[2]])).toEqual([
      ["d0", "shot"],
      ["d1", "shot"],
    ]);
    expect(hits[1]?.[3]).toBe(Math.floor((hits[0]?.[3] ?? 0) / 2));
  });

  const bitten = (who: ReturnType<typeof unit>) =>
    strikes(
      play(
        until(
          battle(
            { stacks: [who] },
            { stacks: [unit("orc-brute", 20, at(8, 5))] },
          ),
          "a0",
        ),
        { type: "attack", stackId: "a0", targetId: "d0", from: at(7, 5) },
      ).events,
    );

  it("Royal Dread: what he attacks cannot retaliate", () => {
    const hits = bitten(unit("late-king", 1, at(7, 5)));
    expect(hits.map((x) => x[2])).toEqual(["melee"]);
  });

  it("Charm: retaliations against the Vampires deal half damage", () => {
    const plain = bitten(unit("vampire", 2, at(7, 5)));
    const charmed = bitten(unit("vampire", 2, at(7, 5), { extra: ["charm"] }));
    expect(charmed.map((x) => x[2])).toEqual(["melee", "retaliation"]);
    expect(charmed[0]?.[3]).toBe(plain[0]?.[3]);
    expect(charmed[1]?.[3]).toBe(Math.floor((plain[1]?.[3] ?? 0) / 2));
  });

  it("Drain heals half the damage dealt, reviving", () => {
    let s = battle(
      { stacks: [unit("vampire", 4, at(7, 5))] },
      { stacks: [unit("orc-brute", 6, at(8, 5), { abilities: [] })] },
    );
    s = patchStack(s, "a0", { count: 2, topHp: 10 });
    const { state, events } = play(s, {
      type: "attack",
      stackId: "a0",
      targetId: "d0",
      from: at(7, 5),
    });
    const [hit] = strikes(events);
    const heal = events.find((e) => e.type === "heal");
    expect(heal).toMatchObject({
      stackId: "a0",
      amount: Math.floor((hit?.[3] ?? 0) / 2),
    });
    expect(getStack(state, "a0").count).toBeGreaterThanOrEqual(2);
  });

  it("Mist: the walk is a teleport past stacks and rocks", () => {
    const s = battle(
      { stacks: [unit("vampire", 2, at(2, 5))] },
      {
        stacks: [
          unit("orc-brute", 5, at(3, 5)),
          unit("orc-brute", 5, at(3, 4)),
          unit("orc-brute", 5, at(3, 6)),
        ],
      },
    );
    const moves = legalActions(s).filter((a) => a.type === "move");
    expect(moves).toContainEqual({
      type: "move",
      stackId: "a0",
      to: at(10, 5),
    });
    const { state, events } = play(s, {
      type: "move",
      stackId: "a0",
      to: at(10, 5),
    });
    expect(getStack(state, "a0").hex).toEqual(at(10, 5));
    expect(events.find((e) => e.type === "move")).toMatchObject({
      mode: "teleport",
    });
  });

  it("Grave Rot: Venomed on attacks and retaliations", () => {
    const s = battle(
      { stacks: [unit("ghoul", 10, at(7, 5), { extra: ["grave-rot"] })] },
      { stacks: [unit("orc-brute", 20, at(8, 5))] },
    );
    const ready = until(s, "d0");
    const { state } = play(ready, {
      type: "attack",
      stackId: "d0",
      targetId: "a0",
      from: at(8, 5),
    });
    expect(kinds(state, "d0")).toEqual(["venomed"]);
  });

  it("Grave Rot: a stack with shots does not rot", () => {
    const s = battle(
      { stacks: [unit("ghoul", 10, at(7, 5), { extra: ["grave-rot"] })] },
      { stacks: [unit("longbowman", 20, at(8, 5))] },
    );
    const { state } = play(until(s, "a0"), {
      type: "attack",
      stackId: "a0",
      targetId: "d0",
      from: at(7, 5),
    });
    expect(kinds(state, "d0")).toEqual([]);
  });

  it("One More Time: a guest stack gets up once more", () => {
    let s = battle(
      {
        hero: { ...HERO, command: "one-more-time", commandC: 1 },
        stacks: [unit("squire", 9, at(7, 5))],
      },
      { stacks: [unit("orc-brute", 30, at(8, 5))] },
    );
    s = play(s, {
      type: "heroAct",
      stackId: "a0",
      act: "one-more-time",
      targets: [{ stack: "a0" }],
    }).state;
    expect(getStack(s, "a0").getsUp).toBe(true);
    s = withFx(s, (fx) => {
      fx.harm("a0", 999);
    }).state;
    expect(s.scheduled).toHaveLength(1);
    expect(getStack(s, "a0").getsUp).toBe(false);
  });

  it("Second Shift raises Shades from your side's remains", () => {
    const s = battle(
      { stacks: [unit("gravecaller", 4, at(2, 5))] },
      { stacks: [unit("orc-brute", 5, at(14, 5))] },
      [remains(at(4, 5), "skeleton", "attacker", "bones")],
    );
    const { state } = play(s, {
      type: "creatureCast",
      stackId: "a0",
      spell: "second-shift",
      targets: [{ hex: at(4, 5) }],
    });
    // Power 1 + 4 / 2 = 3: 75 HP, 9 Shades of 8 HP.
    const shade = state.stacks.find((x) => x.creature.id === "shade");
    expect(shade).toMatchObject({
      count: 9,
      summoned: true,
      owner: "attacker",
    });
    expect(state.ground).toEqual([]);
  });
});

describe("The Horde's abilities", () => {
  it("Worry: Venomed on every Strike of the Wolf Riders", () => {
    const s = battle(
      { stacks: [unit("wolf-rider", 10, at(4, 5))] },
      { stacks: [unit("orc-brute", 20, at(8, 5))] },
    );
    const { state } = play(s, {
      type: "attack",
      stackId: "a0",
      targetId: "d0",
      from: at(7, 5),
    });
    expect(kinds(state, "d0")).toEqual(["venomed"]);
  });

  it("Hit and Run walks up to 3 hexes after the retaliation", () => {
    const s = battle(
      {
        stacks: [unit("wolf-rider", 10, at(4, 5), { extra: ["hit-and-run"] })],
      },
      { stacks: [unit("orc-brute", 20, at(8, 5))] },
    );
    const { state, events } = play(s, {
      type: "attack",
      stackId: "a0",
      targetId: "d0",
      from: at(7, 5),
      after: at(4, 5),
    });
    expect(strikes(events).map((x) => x[2])).toEqual(["melee", "retaliation"]);
    expect(getStack(state, "a0").hex).toEqual(at(4, 5));
    // Without the Drill the walk is ignored.
    const plain = battle(
      { stacks: [unit("wolf-rider", 10, at(4, 5))] },
      { stacks: [unit("orc-brute", 20, at(8, 5))] },
    );
    const after = play(plain, {
      type: "attack",
      stackId: "a0",
      targetId: "d0",
      from: at(7, 5),
      after: at(4, 5),
    }).state;
    expect(getStack(after, "a0").hex).toEqual(at(7, 5));
  });

  it("Gang Up: +3 Attack per other native next to the target, at most +9", () => {
    const pile = (friends: number): number => {
      const beside = [at(9, 5), at(8, 4), at(8, 6), at(9, 4)];
      const s = battle(
        {
          birthright: "gang-up",
          stacks: [
            unit("orc-warboss", 1, at(6, 5), { native: true }),
            ...beside
              .slice(0, friends)
              .map((h) => unit("goblin", 5, h, { native: true })),
            // A guest adds nothing.
            unit("squire", 5, at(9, 6)),
          ],
        },
        { stacks: [unit("orc-brute", 20, at(8, 5))] },
      );
      const p = previewAttack(until(s, "a0"), {
        type: "attack",
        stackId: "a0",
        targetId: "d0",
        from: at(7, 5),
      });
      return (
        p.strike?.breakdown.attackModifiers.find((m) => m.label === "Gang Up")
          ?.amount ?? 0
      );
    };
    expect([0, 1, 2, 3, 4].map(pile)).toEqual([0, 3, 6, 9, 9]);
  });

  it("Gang Up counts for shots and retaliations too", () => {
    const s = battle(
      {
        birthright: "gang-up",
        stacks: [
          unit("bomb-chucker", 6, at(0, 0), { native: true }),
          unit("goblin", 10, at(9, 5), { native: true }),
          unit("ogre", 1, at(7, 5), { native: true }),
        ],
      },
      { stacks: [unit("orc-brute", 20, at(8, 5))] },
    );
    const gang = (state: BattleState, kind: string): number[] =>
      play(state, { type: "shoot", stackId: "a0", targetId: "d0" })
        .events.flatMap((e) =>
          e.type === "damage" && e.kind === kind
            ? [e.breakdown.attackModifiers]
            : [],
        )
        .map((m) => m.find((x) => x.label === "Gang Up")?.amount ?? 0);
    expect(gang(until(s, "a0"), "shot")).toEqual([6]);
    // The Brutes attack the Ogres; the Ogres' reply is ganged up on them.
    const turn = until(s, "d0");
    const hit = play(turn, {
      type: "attack",
      stackId: "d0",
      targetId: "a2",
      from: at(8, 5),
    });
    const back = hit.events.find(
      (e) => e.type === "damage" && e.kind === "retaliation",
    );
    expect(
      back?.type === "damage" &&
        back.breakdown.attackModifiers.map((m) => [m.label, m.amount]),
    ).toEqual([["Gang Up", 3]]);
  });

  it("Dirty Fighting: no retaliation while another native is by the target", () => {
    const fight = (friendNative: boolean, friendHex: Hex) => {
      const s = battle(
        {
          birthright: "gang-up",
          stacks: [
            unit("goblin", 20, at(6, 5), { native: true }),
            unit("goblin", 5, friendHex, { native: friendNative }),
          ],
        },
        { stacks: [unit("orc-brute", 20, at(8, 5))] },
      );
      return strikes(
        play(until(s, "a0"), {
          type: "attack",
          stackId: "a0",
          targetId: "d0",
          from: at(7, 5),
        }).events,
      ).map((x) => x[2]);
    };
    expect(fight(true, at(9, 5))).toEqual(["melee"]);
    // A guest, or a friend not next to the target, does not help.
    expect(fight(false, at(9, 5))).toEqual(["melee", "retaliation"]);
    expect(fight(true, at(11, 5))).toEqual(["melee", "retaliation"]);
  });

  it("Dirty Fighting never works for the map's Goblins (no Gang Up)", () => {
    const s = battle(
      { stacks: [unit("squire", 20, at(8, 5))] },
      {
        stacks: [unit("goblin", 20, at(7, 5)), unit("goblin", 20, at(9, 5))],
      },
    );
    const hit = play(until(s, "d0"), {
      type: "attack",
      stackId: "d0",
      targetId: "a0",
      from: at(7, 5),
    });
    expect(strikes(hit.events).map((x) => x[2])).toEqual([
      "melee",
      "retaliation",
    ]);
  });

  it("the AI walks up beside the enemy its slower friend will strike", () => {
    const choose = (mode: "full" | "fast", gang: boolean) => {
      const s = battle(
        {
          ...(gang ? { birthright: "gang-up" } : {}),
          stacks: [
            unit("goblin", 20, at(5, 5), { native: true }),
            unit("ogre", 4, at(4, 9), { native: true }),
          ],
        },
        {
          stacks: [
            unit("orc-brute", 20, at(8, 2), { abilities: [] }),
            unit("orc-brute", 20, at(8, 8), { abilities: [] }),
          ],
        },
      );
      expect(s.activeStackId).toBe("a0");
      return chooseAiAction(s, { mode });
    };
    for (const mode of ["full", "fast"] as const) {
      // Next to the Brutes the Ogres can reach, so the Ogres get +3.
      expect(choose(mode, true)).toMatchObject({
        type: "move",
        to: at(7, 8),
      });
      expect(choose(mode, false)).not.toMatchObject({ to: at(7, 8) });
    }
  });

  it("Sharp Sticks ignores half of the target's Defense", () => {
    const s = battle(
      { stacks: [unit("goblin", 20, at(6, 5), { extra: ["sharp-sticks"] })] },
      { stacks: [unit("orc-brute", 20, at(8, 5))] },
    );
    const p = previewAttack(until(s, "a0"), {
      type: "attack",
      stackId: "a0",
      targetId: "d0",
      from: at(7, 5),
    });
    expect(p.strike?.breakdown.defense).toBe(3);
    expect(p.strike?.breakdown.defenseModifiers).toContainEqual({
      source: "sharp-sticks",
      label: "Sharp Sticks",
      amount: -3,
    });
  });

  it("Splash Bomb hits the enemies by the target for half, never a friend", () => {
    const s = battle(
      {
        stacks: [
          unit("bomb-chucker", 10, at(0, 0)),
          unit("goblin", 10, at(9, 5)),
        ],
      },
      {
        stacks: [
          unit("orc-brute", 20, at(8, 5)),
          unit("orc-brute", 20, at(8, 4)),
          unit("orc-brute", 20, at(11, 5)),
        ],
      },
    );
    const { events } = play(until(s, "a0"), {
      type: "shoot",
      stackId: "a0",
      targetId: "d0",
    });
    expect(strikes(events).map((x) => [x[1], x[2]])).toEqual([
      ["d0", "shot"],
      ["d1", "shot"],
    ]);
    const [full, half] = strikes(events);
    expect(half?.[3]).toBe(Math.floor((full?.[3] ?? 0) / 2));
    // The old shot at a hex is gone.
    expect(
      actionError(until(s, "a0"), {
        type: "shootHex",
        stackId: "a0",
        at: at(9, 4),
      }),
    ).not.toBeNull();
  });

  it("Fire Pots: only the stack hit directly Burns, 1 per Bomb Chucker", () => {
    const s = battle(
      { stacks: [unit("bomb-chucker", 6, at(0, 0), { extra: ["fire-pots"] })] },
      {
        stacks: [
          unit("orc-brute", 20, at(10, 5)),
          unit("orc-brute", 20, at(10, 4)),
        ],
      },
    );
    const { state } = play(s, { type: "shoot", stackId: "a0", targetId: "d0" });
    expect(
      getStack(state, "d0").conditions.map((c) => [c.kind, c.size, c.clock]),
    ).toEqual([["burning", 6, 2]]);
    expect(getStack(state, "d1").conditions).toEqual([]);
  });

  it("Smash: +50% in melee against a stack that has retaliated", () => {
    const s = battle(
      { stacks: [unit("ogre", 2, at(6, 5))] },
      { stacks: [unit("orc-brute", 20, at(8, 5))] },
    );
    const attack = {
      type: "attack" as const,
      stackId: "a0",
      targetId: "d0",
      from: at(7, 5),
    };
    const fresh = until(s, "a0");
    const smash = (state: BattleState) =>
      previewAttack(state, attack).strike?.breakdown.abilityMultipliers.find(
        (m) => m.label === "Smash",
      )?.percent ?? 100;
    expect(smash(fresh)).toBe(100);
    expect(smash(patchStack(fresh, "d0", { retaliatedThisRound: true }))).toBe(
      150,
    );
  });

  it("Cleave hits every other enemy next to the Warboss for half", () => {
    const s = battle(
      {
        stacks: [
          unit("orc-warboss", 2, at(6, 5)),
          unit("goblin", 14, at(5, 5)),
        ],
      },
      {
        stacks: [
          unit("orc-brute", 20, at(7, 5)),
          unit("orc-brute", 20, at(6, 4)),
        ],
      },
    );
    const { events } = play(until(s, "a0"), {
      type: "attack",
      stackId: "a0",
      targetId: "d0",
      from: at(6, 5),
    });
    // The goblins next to him are untouched; only the target retaliates.
    expect(strikes(events).map((x) => [x[0], x[1], x[2]])).toEqual([
      ["a0", "d0", "melee"],
      ["a0", "d1", "special"],
      ["d0", "a0", "retaliation"],
    ]);
  });

  it("Thunderclap is an area effect: natives of the caster's side fly", () => {
    const s = battle(
      {
        birthright: "launched",
        stacks: [
          unit("boomshaman", 4, at(0, 0), { native: true }),
          unit("goblin", 10, at(7, 4), { native: true }),
        ],
      },
      { stacks: [unit("orc-brute", 20, at(7, 5))] },
    );
    const ready = until(s, "a0");
    const { state, events } = play(ready, {
      type: "creatureCast",
      stackId: "a0",
      spell: "thunderclap",
      targets: [{ hex: at(7, 5) }],
    });
    // Power 3: 30 Harm on the Brutes; the Goblins take nothing.
    expect(
      events.filter((e) => e.type === "harm").map((e) => [e.targetId, e.harm]),
    ).toEqual([["d0", 30]]);
    expect(getStack(state, "a1").count).toBe(10);
    expect(getStack(state, "a1").hex).not.toEqual(at(7, 4));
  });

  it("Kaboom: Harm 30 x C on and around a hex", () => {
    const s = battle(
      {
        hero: { ...HERO, command: "kaboom", commandC: 2 },
        stacks: [unit("goblin", 10, at(0, 0))],
      },
      {
        stacks: [
          unit("orc-brute", 20, at(7, 5)),
          unit("orc-brute", 5, at(8, 5)),
        ],
      },
    );
    const { events } = play(s, {
      type: "heroAct",
      stackId: "a0",
      act: "kaboom",
      targets: [{ hex: at(7, 5) }],
    });
    expect(
      events.filter((e) => e.type === "harm").map((e) => [e.targetId, e.harm]),
    ).toEqual([
      ["d0", 60],
      ["d1", 60],
    ]);
  });

  it("Heave-Ho pushes friendly stacks 4 hexes in a straight line", () => {
    const s = battle(
      {
        hero: { ...HERO, command: "heave-ho", commandC: 1 },
        stacks: [unit("goblin", 10, at(2, 5)), unit("goblin", 10, at(2, 1))],
      },
      { stacks: [unit("orc-brute", 20, at(14, 5))] },
    );
    const { state } = play(s, {
      type: "heroAct",
      stackId: "a0",
      act: "heave-ho",
      targets: [
        { stack: "a0" },
        { hex: at(10, 5) },
        { stack: "a1" },
        { hex: at(9, 1) },
      ],
    });
    expect(getStack(state, "a0").hex).toEqual(at(6, 5));
    expect(getStack(state, "a1").hex).toEqual(at(6, 1));
  });

  it("Stampede: up to C + 1 adjacent friends strike, one retaliation", () => {
    const s = battle(
      {
        hero: { ...HERO, command: "stampede", commandC: 1 },
        stacks: [
          unit("squire", 10, at(8, 4)),
          unit("squire", 10, at(7, 5)),
          unit("squire", 10, at(8, 6)),
        ],
      },
      { stacks: [unit("orc-brute", 20, at(8, 5))] },
    );
    const { events } = play(s, {
      type: "heroAct",
      stackId: s.activeStackId as string,
      act: "stampede",
      targets: [{ stack: "d0" }],
    });
    const kindsOf = strikes(events).map((x) => x[2]);
    expect(kindsOf.filter((k) => k === "melee")).toHaveLength(2);
    expect(kindsOf.filter((k) => k === "retaliation")).toHaveLength(1);
  });
});
