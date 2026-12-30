/**
 * The Lost World's own spells (docs/design/MAGIC_V3.md), each on a
 * hand-built field at Power 2, and the battle AI casting each of them when
 * it is good. a0 (1,5) leads (Speed 9), a1 (1,6) is beside it; d0 (8,5),
 * d1 (8,6).
 */

import { describe, expect, it } from "vitest";
import {
  applyAction,
  battleResult,
  chooseAiAction,
  hexDistance,
} from "../../../src/core/battle/index.ts";
import type {
  BattleState,
  GroundFeature,
  Hex,
  MagicSetup,
} from "../../../src/core/battle/index.ts";
import { factionSpells } from "../../../src/core/magic/index.ts";
import {
  BOW,
  H,
  OGRE,
  S,
  battle,
  cast,
  hpLost,
  kinds,
  stack,
} from "./helpers.ts";
import type { Unit } from "./helpers.ts";

const at = (col: number, row: number): Hex => ({ col, row });
const MINE: Unit[] = [{ hex: at(1, 5) }, { hex: at(1, 6) }];
const THEIRS: Unit[] = [{ hex: at(8, 5) }, { hex: at(8, 6) }];

function field(
  mine: Unit[] = MINE,
  theirs: Unit[] = THEIRS,
  magic: Partial<MagicSetup> = {},
): BattleState {
  return battle({ mine, theirs, magic });
}

/** `id` attacks an enemy beside it; the damage done and the state after. */
function strike(
  state: BattleState,
  id: string,
  target: string,
): { hp: number; state: BattleState; struckBack: boolean } {
  const s = { ...state, activeStackId: id };
  const step = applyAction(s, {
    type: "attack",
    stackId: id,
    targetId: target,
    from: stack(s, id).hex,
  });
  const hits = step.events.flatMap((e) => (e.type === "damage" ? [e] : []));
  return {
    hp: hits.find((e) => e.targetId === target)?.damage ?? 0,
    struckBack: hits.some((e) => e.targetId === id),
    state: step.state,
  };
}

/** Everyone defends until the round is `round` (or the battle ends). */
function defendUntil(state: BattleState, round: number): BattleState {
  let s = state;
  while (s.round < round && s.winner === null)
    s = applyAction(s, {
      type: "defend",
      stackId: s.activeStackId as string,
    }).state;
  return s;
}

function rock(h: Hex): GroundFeature {
  return {
    hex: h,
    kind: "rock",
    class: "blocking",
    school: null,
    size: 0,
    clock: null,
    remains: null,
    source: "test",
  };
}

describe("the Lost World's book", () => {
  it("is eight spells: 2, 2, 2, 1, 1", () => {
    expect(
      factionSpells("lost-world").map((s) => [s.id, s.tier, s.school, s.mana]),
    ).toEqual([
      ["hot-rock", 1, "storm", 4],
      ["thick-hide", 1, "bloom", 4],
      ["call-the-pack", 2, "bloom", 7],
      ["roar", 2, "accord", 7],
      ["blood-frenzy", 3, "bloom", 10],
      ["tar-pit", 3, "accord", 10],
      ["trample", 4, "bloom", 14],
      ["the-big-one", 5, "storm", 20],
    ]);
  });

  it("says it plainly, with real numbers", () => {
    expect(factionSpells("lost-world").map((s) => s.text(3))).toEqual([
      "Deals 42 damage to one enemy stack, and 15 more at each of its next 2 turns.",
      "One of your stacks takes 30% less damage from attacks for 3 rounds.",
      "Calls 5 Raptors to an empty hex to fight for you this battle.",
      "One enemy stack is driven back 3 hexes and deals 50% less damage for 2 rounds.",
      "One of your stacks deals 30% more damage and moves 1 hex further for 3 rounds.",
      "Stacks on a hex and the 6 around it, friend or foe, cannot walk for 2 rounds.",
      "A herd runs down a row and the rows beside it: 112 damage to every enemy stack there.",
      "A meteor deals 216 damage to every stack within 2 hexes of a hex, friend or foe, and the ground there burns for 2 rounds.",
    ]);
  });
});

describe("each spell", () => {
  it("Hot Rock: 18 + 8 P now, 6 + 3 P at each of its next 2 turns", () => {
    const s0 = field();
    const s1 = cast(s0, "hot-rock", [S("d0")]).state;
    expect(hpLost(s0, s1, "d0")).toBe(34);
    expect(stack(s1, "d0").conditions).toMatchObject([
      { kind: "burning", size: 12, clock: 2 },
    ]);
    const end = defendUntil(s1, 4);
    expect(hpLost(s0, end, "d0")).toBe(34 + 24);
    expect(kinds(end, "d0")).toEqual([]);
  });

  it("Hot Rock on a stack that has had its turn still burns it twice", () => {
    const s0 = field();
    const late = { ...s0, queue: s0.queue.filter((id) => id !== "d0") };
    const end = defendUntil(cast(late, "hot-rock", [S("d0")]).state, 5);
    expect(hpLost(s0, end, "d0")).toBe(34 + 24);
  });

  it("Thick Hide: attacks deal 30% less to it, for 3 rounds", () => {
    const s0 = field(
      [{ hex: at(1, 5) }, { hex: at(7, 5), count: 40 }],
      [{ hex: at(8, 5), count: 40 }],
    );
    const plain = strike(s0, "d0", "a1").hp;
    const s1 = cast(s0, "thick-hide", [S("a1")]).state;
    expect(strike(s1, "d0", "a1").hp).toBe(Math.round(plain * 0.7));
    expect(stack(s1, "a1").conditions).toMatchObject([
      { kind: "armoured", size: 30, clock: 3 },
    ]);
    expect(() => cast(s0, "thick-hide", [S("d0")])).toThrow();
  });

  it("Call the Pack: Raptors worth 40 + 20 P HP, gone after the battle", () => {
    const s0 = field();
    const s1 = cast(s0, "call-the-pack", [H(4, 4)]).state;
    // 80 HP at 17 a head.
    expect(s1.stacks.filter((s) => s.creature.id === "raptor")).toMatchObject([
      { count: 4, summoned: true, side: "attacker", hex: at(4, 4) },
    ]);
    expect(battleResult(s1, "eliminated").stacks).toHaveLength(4);
    expect(() => cast(s0, "call-the-pack", [H(8, 5)])).toThrow();
  });

  it("Blood Frenzy: 30% more damage and 1 more Speed for 3 rounds", () => {
    const s0 = field(
      [{ hex: at(1, 5) }, { hex: at(7, 5) }],
      [{ hex: at(8, 5), count: 40 }],
    );
    const plain = strike(s0, "a1", "d0").hp;
    const s1 = cast(s0, "blood-frenzy", [S("a1")]).state;
    expect(strike(s1, "a1", "d0").hp).toBe(Math.round(plain * 1.3));
    expect(stack(s1, "a1").conditions).toMatchObject([
      { kind: "enraged", size: 30, clock: 3 },
      { kind: "quickened", size: 1, clock: 3 },
    ]);
  });

  it("Tar Pit: friend and foe within a hex cannot walk for 2 rounds", () => {
    const s0 = field([{ hex: at(1, 5) }, { hex: at(7, 5) }], THEIRS);
    const s1 = cast(s0, "tar-pit", [H(8, 5)]).state;
    for (const id of ["a1", "d0", "d1"])
      expect(stack(s1, id).conditions).toMatchObject([
        { kind: "stuck", clock: 2 },
      ]);
    expect(kinds(s1, "a0")).toEqual([]);
  });

  it("Trample: 40 + 24 P to every enemy of three rows, no friend", () => {
    const s0 = field(
      [{ hex: at(1, 5) }, { hex: at(5, 5), count: 30 }],
      [
        { hex: at(8, 4), count: 30 },
        { hex: at(12, 6), count: 30 },
        { hex: at(8, 7), count: 30 },
      ],
    );
    const s1 = cast(s0, "trample", [H(3, 5)]).state;
    expect(
      ["d0", "d1", "d2", "a0", "a1"].map((id) => hpLost(s0, s1, id)),
    ).toEqual([88, 88, 0, 0, 0]);
  });
});

describe("Roar", () => {
  it("drives the stack 3 hexes back and it hits softer", () => {
    const s1 = cast(field(), "roar", [S("d0")]).state;
    expect(stack(s1, "d0").hex).toEqual(at(11, 5));
    expect(stack(s1, "d0").conditions).toMatchObject([
      { kind: "mollified", size: 50, clock: 2 },
    ]);
  });

  it("the defender's hero drives the other way", () => {
    const s0 = battle({
      mine: [{ hex: at(6, 5), count: 10 }],
      theirs: THEIRS,
      enemyMagic: {
        power: 2,
        mana: 60,
        schoolRanks: { bloom: 1, accord: 1, clock: 1, hush: 1, storm: 1 },
        pages: ["roar"],
      },
    });
    const s1 = cast({ ...s0, activeStackId: "d0" }, "roar", [S("a0")]).state;
    expect(stack(s1, "a0").hex).toEqual(at(3, 5));
  });

  it("the stack it frightens deals 50% less, striking back too", () => {
    const s0 = field(
      [{ hex: at(1, 5) }, { hex: at(7, 5) }],
      [{ hex: at(8, 5), count: 40 }, { hex: at(9, 5) }],
    );
    const plain = strike(s0, "d0", "a1").hp;
    // d1 behind it holds it in place: it stays, and is afraid all the same.
    const s1 = cast(s0, "roar", [S("d0")]).state;
    expect(stack(s1, "d0").hex).toEqual(at(8, 5));
    expect(strike(s1, "d0", "a1").hp).toBe(Math.round(plain * 0.5));
    expect(strike(s1, "a1", "d0").struckBack).toBe(true);
  });

  it("stops before a rock, a stack and the edge", () => {
    const push = (state: BattleState): Hex =>
      stack(cast(state, "roar", [S("d0")]).state, "d0").hex;
    const s0 = field();
    expect(push({ ...s0, ground: [rock(at(10, 5))] })).toEqual(at(9, 5));
    expect(push(field(MINE, [{ hex: at(8, 5) }, { hex: at(11, 5) }]))).toEqual(
      at(10, 5),
    );
    const edge = push(field(MINE, [{ hex: at(13, 5) }, { hex: at(8, 6) }]));
    expect(edge.row).toBe(5);
    expect(edge.col).toBeGreaterThanOrEqual(13);
  });
});

describe("The Big One", () => {
  // a1 and d0 inside two hexes of (8,5), d1 outside.
  const s0 = field(
    [{ hex: at(1, 5) }, { hex: at(6, 5), count: 40 }],
    [
      { hex: at(9, 5), count: 40 },
      { hex: at(12, 2), count: 40 },
    ],
  );
  const s1 = cast(s0, "the-big-one", [H(8, 5)]).state;

  it("deals 90 + 42 P to friend and foe within 2 hexes", () => {
    expect(["a0", "a1", "d0", "d1"].map((id) => hpLost(s0, s1, id))).toEqual([
      0, 174, 174, 0,
    ]);
  });

  it("sets those hexes on fire for 2 rounds, but no rock", () => {
    const fire = s1.ground.filter((g) => g.kind === "fire");
    expect(fire).toHaveLength(19);
    for (const g of fire) {
      expect(g).toMatchObject({ size: 27, clock: 2 });
      expect(hexDistance(g.hex, at(8, 5))).toBeLessThanOrEqual(2);
    }
    const s2 = cast({ ...s0, ground: [rock(at(8, 4))] }, "the-big-one", [
      H(8, 5),
    ]).state;
    expect(s2.ground.filter((g) => g.kind === "fire")).toHaveLength(18);
    expect(s2.ground.filter((g) => g.kind === "rock")).toHaveLength(1);
  });

  it("the fire hurts who stays in it, this round and the next", () => {
    expect(hpLost(s1, defendUntil(s1, 5), "d0")).toBe(2 * 27);
    expect(defendUntil(s1, 5).ground).toEqual([]);
  });
});

describe("the battle AI casts each when it is good", () => {
  const act = (state: BattleState) => {
    const a = chooseAiAction(state);
    return a.type === "heroAct" ? a : null;
  };
  const only = (spell: string): Partial<MagicSetup> => ({
    pages: [spell],
    power: 5,
  });
  /** Two armies in contact, both worth fighting over. */
  const clash = (spell: string): BattleState =>
    field(
      [
        { creature: OGRE, count: 12, hex: at(6, 5) },
        { creature: OGRE, count: 12, hex: at(6, 7) },
        { creature: BOW, count: 40, hex: at(1, 6) },
      ],
      [
        { creature: OGRE, count: 12, hex: at(7, 5) },
        { creature: OGRE, count: 12, hex: at(7, 7) },
        { creature: BOW, count: 40, hex: at(12, 6) },
      ],
      only(spell),
    );
  /** The enemy still two walks away, its ogres side by side. */
  const apart = (spell: string): BattleState =>
    field(
      [
        { creature: BOW, count: 60, hex: at(1, 5) },
        { creature: BOW, count: 60, hex: at(1, 7) },
      ],
      [
        { creature: OGRE, count: 20, hex: at(9, 5) },
        { creature: OGRE, count: 20, hex: at(9, 6) },
      ],
      only(spell),
    );

  for (const spell of [
    "hot-rock",
    "thick-hide",
    "call-the-pack",
    "roar",
    "blood-frenzy",
    "trample",
  ])
    it(spell, () => {
      expect(act(clash(spell))?.act).toBe(spell);
    });

  it("tar-pit, on an army still on its way", () => {
    expect(act(apart("tar-pit"))?.act).toBe("tar-pit");
  });

  it("the-big-one, where it spares its own", () => {
    const s = apart("the-big-one");
    const a = act(s);
    expect(a?.act).toBe("the-big-one");
    const after = applyAction(s, a!).state;
    expect(hpLost(s, after, "a0") + hpLost(s, after, "a1")).toBe(0);
    expect(hpLost(s, after, "d0")).toBeGreaterThan(0);
    expect(hpLost(s, after, "d1")).toBeGreaterThan(0);
  });

  /** The AI's army all around three ogres, and what else the enemy has. */
  const mobbed = (rest: Unit[]): BattleState =>
    field(
      [
        { creature: OGRE, count: 12, hex: at(6, 5) },
        { creature: OGRE, count: 12, hex: at(8, 5) },
        { creature: OGRE, count: 12, hex: at(7, 7) },
      ],
      [{ creature: OGRE, count: 3, hex: at(7, 5) }, ...rest],
      only("the-big-one"),
    );

  it("the-big-one, never where its own army pays more", () => {
    expect(act(mobbed([{ count: 1, hex: at(13, 1) }]))).toBeNull();
    // Not even to win on the spot: the ogres finish the last three.
    expect(act(mobbed([]))).toBeNull();
  });

  it("the-big-one, on the far army and not on the near few", () => {
    const s = mobbed([{ creature: OGRE, count: 30, hex: at(13, 1) }]);
    const a = act(s);
    expect(a?.act).toBe("the-big-one");
    const after = applyAction(s, a!).state;
    for (const id of ["a0", "a1", "a2"]) expect(hpLost(s, after, id)).toBe(0);
    expect(hpLost(s, after, "d1")).toBe(300);
  });
});
