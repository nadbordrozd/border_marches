/**
 * The Restless' own spells (docs/design/MAGIC_V3.md), each on a hand-built
 * field at Power 2, and the battle AI casting each of them when it is good.
 * a0 (1,5) leads (Speed 9), a1 (1,6) is beside it; d0 (8,5), d1 (8,6).
 */

import { describe, expect, it } from "vitest";
import {
  act,
  applyAction,
  battleResult,
  chooseAiAction,
  evaluateFor,
  groundAt,
  isAlive,
} from "../../../src/core/battle/index.ts";
import type {
  BattleState,
  MagicSetup,
} from "../../../src/core/battle/index.ts";
import {
  bookSummons,
  factionSpells,
  rosterCount,
} from "../../../src/core/magic/index.ts";
import { rosterCreature } from "../../../src/core/magic/helpers.ts";
import { effectLogLine } from "../../../src/ui/battle/effect-log.ts";
import { castPreview } from "../../../src/ui/battle/magic.ts";
import {
  BOW,
  H,
  OGRE,
  S,
  battle,
  cast,
  castAction,
  hpLost,
  kinds,
  stack,
  withConditions,
} from "./helpers.ts";
import type { Unit } from "./helpers.ts";

const MINE: Unit[] = [{ hex: { col: 1, row: 5 } }, { hex: { col: 1, row: 6 } }];
const THEIRS: Unit[] = [
  { hex: { col: 8, row: 5 }, count: 40 },
  { hex: { col: 8, row: 6 }, count: 40 },
];

function field(
  mine: Unit[] = MINE,
  theirs: Unit[] = THEIRS,
  magic: Partial<MagicSetup> = {},
): BattleState {
  return battle({ mine, theirs, magic });
}

function patch(
  state: BattleState,
  id: string,
  p: Partial<BattleState["stacks"][number]>,
): BattleState {
  return {
    ...state,
    stacks: state.stacks.map((s) => (s.id === id ? { ...s, ...p } : s)),
  };
}

function hp(state: BattleState, id: string): number {
  const s = stack(state, id);
  return s.count === 0 ? 0 : (s.count - 1) * s.creature.hp + s.topHp;
}

/** Every stack Defends until `round` begins (or the battle ends). */
function until(state: BattleState, round: number): BattleState {
  let s = state;
  while (s.activeStackId !== null && s.round < round)
    s = applyAction(s, { type: "defend", stackId: s.activeStackId }).state;
  return s;
}

/** `id` attacks the stack beside it. */
function strike(state: BattleState, id: string, target: string) {
  const at = { ...state, activeStackId: id };
  return applyAction(at, {
    type: "attack",
    stackId: id,
    targetId: target,
    from: stack(at, id).hex,
  });
}

/** a0 kills d0 (one Pikeman left), whose remains lie at (8,5). */
function fallenFoe(mine: Unit[] = MINE): BattleState {
  const near = mine.map((u, i) => (i === 0 ? { hex: { col: 7, row: 5 } } : u));
  const s0 = patch(field(near), "d0", { count: 1, topHp: 1 });
  return { ...strike(s0, "a0", "d0").state, activeStackId: "a0" };
}

describe("the Restless' book", () => {
  it("is eight spells: 2, 2, 2, 1, 1", () => {
    expect(
      factionSpells("undead").map((s) => [s.id, s.tier, s.school, s.mana]),
    ).toEqual([
      ["last-breath", 1, "hush", 4],
      ["grave-chill", 1, "hush", 4],
      ["up-again", 2, "hush", 7],
      ["blood-thirst", 2, "hush", 7],
      ["terror", 3, "clock", 10],
      ["plague", 3, "hush", 10],
      ["deaths-door", 4, "hush", 14],
      ["the-long-night", 5, "hush", 20],
    ]);
  });

  it("no creature's act took a spell's id", () => {
    for (const s of factionSpells("undead"))
      expect(act(s.id)).toMatchObject({ kind: "cast", name: s.name });
  });

  it("says it plainly, with real numbers", () => {
    expect(factionSpells("undead").map((s) => s.text(3))).toEqual([
      "Deals 50 damage to one stack.",
      "One enemy stack moves 2 hexes less and deals 25% less damage for 3 rounds.",
      "Raises 27 Skeletons from any fallen stack, friend or foe, to fight for you this battle.",
      "For 4 rounds one of your stacks heals all the damage it deals, bringing back its dead.",
      "No enemy stack can strike back for 5 rounds.",
      "One enemy stack loses 28 HP at each of its turns for 3 rounds, and stacks of its side next to it catch it.",
      "Deals 185 damage to one enemy stack; if it dies, it rises as Skeletons on your side.",
      "For 3 rounds, every enemy stack loses 18 HP at the end of each round and your most wounded stack heals half of all that.",
    ]);
  });
});

describe("each spell", () => {
  it("Grave Chill: slower and a quarter weaker for 3 rounds", () => {
    const s0 = field(
      [{ hex: { col: 1, row: 5 } }, { hex: { col: 7, row: 6 }, count: 60 }],
      THEIRS,
    );
    const s1 = cast(s0, "grave-chill", [S("d1")]).state;
    expect(stack(s1, "d1").conditions).toMatchObject([
      { kind: "slowed", size: 2, clock: 3 },
      { kind: "mollified", size: 25, clock: 3 },
    ]);
    const plain = hpLost(s0, strike(s0, "d1", "a1").state, "a1");
    const weak = hpLost(s1, strike(s1, "d1", "a1").state, "a1");
    expect(Math.abs(weak - 0.75 * plain)).toBeLessThanOrEqual(1);
    expect(() => cast(s0, "grave-chill", [S("a1")])).toThrow();
  });

  it("Up Again: Skeletons rise from a fallen enemy, for this battle only", () => {
    const s0 = fallenFoe();
    const at = { col: 8, row: 5 };
    expect(groundAt(s0, at)?.class).toBe("remains");
    const s1 = cast(s0, "up-again", [H(8, 5)]).state;
    // 280 HP at 13 a head.
    const up = s1.stacks.filter((s) => s.creature.id === "skeleton");
    expect(up).toMatchObject([
      { count: 21, side: "attacker", summoned: true, hex: at },
    ]);
    expect(groundAt(s1, at)).toBeNull();
    expect(
      battleResult(s1, "eliminated").stacks.some((x) => x.id === up[0]!.id),
    ).toBe(false);
    expect(bookSummons(s0)).toContain("skeleton");
    // Not without remains, nor under a stack's feet.
    expect(() => cast(s0, "up-again", [H(4, 4)])).toThrow();
    const stood = patch(s0, "a1", { hex: at });
    expect(() => cast(stood, "up-again", [H(8, 5)])).toThrow(/stands on it/);
  });

  it("Up Again: from one of your own fallen, and not past ten stacks", () => {
    const own = patch(
      field([{ hex: { col: 1, row: 5 } }, { hex: { col: 7, row: 6 } }]),
      "a1",
      { count: 1, topHp: 1 },
    );
    const s0 = { ...strike(own, "d1", "a1").state, activeStackId: "a0" };
    const s1 = cast(s0, "up-again", [H(7, 6)]).state;
    expect(s1.stacks.filter((s) => s.creature.id === "skeleton")).toHaveLength(
      1,
    );
    // Seven stacks, and three that rose or were called before.
    const many: Unit[] = [0, 1, 2, 3, 4, 5, 6].map((row) => ({
      hex: { col: 1, row },
    }));
    const full = fallenFoe(many);
    const extra = [7, 8, 9].map((row) => ({
      ...stack(full, "a1"),
      id: `s${row}`,
      summoned: true,
      hex: { col: 1, row },
    }));
    expect(() =>
      cast({ ...full, stacks: [...full.stacks, ...extra] }, "up-again", [
        H(8, 5),
      ]),
    ).toThrow(/ten stacks/);
  });

  it("Blood Thirst: heals all it deals, for 4 rounds", () => {
    const s0 = patch(
      field([{ hex: { col: 7, row: 5 }, count: 40 }, MINE[1]!]),
      "a0",
      { count: 10 },
    );
    const s1 = withConditions(cast(s0, "blood-thirst", [S("a0")]).state, "d0", [
      { kind: "terrified", clock: 3 },
    ]);
    const s2 = strike(s1, "a0", "d0").state;
    const dealt = hpLost(s1, s2, "d0");
    expect(dealt).toBeGreaterThan(10);
    expect(hp(s2, "a0") - hp(s1, "a0")).toBe(dealt);
    expect(stack(s1, "a0").conditions).toMatchObject([
      { kind: "bloodthirsty", size: 100, clock: 4 },
    ]);
  });

  it("Terror: no enemy strikes back for 5 rounds", () => {
    const s0 = field([{ hex: { col: 7, row: 5 } }, MINE[1]!]);
    expect(hpLost(s0, strike(s0, "a0", "d0").state, "a0")).toBeGreaterThan(0);
    const s1 = cast(s0, "terror", []).state;
    for (const id of ["d0", "d1"])
      expect(stack(s1, id).conditions).toMatchObject([
        { kind: "terrified", clock: 5 },
      ]);
    expect(kinds(s1, "a0")).toEqual([]);
    expect(hpLost(s1, strike(s1, "a0", "d0").state, "a0")).toBe(0);
  });

  it("Plague: 10 + 6 P a turn for 3 rounds, caught by neighbours", () => {
    const theirs: Unit[] = [...THEIRS, { hex: { col: 12, row: 1 }, count: 40 }];
    const s0 = field(MINE, theirs);
    const s1 = cast(s0, "plague", [S("d0")]).state;
    expect(kinds(s1, "d1")).toEqual([]);
    const s2 = until(s1, 2);
    expect(hpLost(s0, s2, "d0")).toBe(22);
    // d1 caught it as d0's turn began, before its own.
    expect(hpLost(s0, s2, "d1")).toBe(22);
    expect(kinds(s2, "d2")).toEqual([]);
    // It ends for both after the third round, and neither revives it.
    const s4 = until(s1, 6);
    expect(hpLost(s0, s4, "d0")).toBe(3 * 22);
    expect(hpLost(s0, s4, "d1")).toBe(3 * 22);
    expect(hpLost(s0, s4, "d2")).toBe(0);
    expect(kinds(s4, "d0")).toEqual([]);
  });

  it("Plague never jumps to the other side", () => {
    const s0 = field([MINE[0]!, { hex: { col: 7, row: 5 }, count: 40 }]);
    const s1 = until(cast(s0, "plague", [S("d0")]).state, 3);
    expect(kinds(s1, "a1")).toEqual([]);
  });

  it("Plague still spreads from a stack it kills", () => {
    const s0 = patch(field(), "d0", { count: 2 });
    const s1 = until(cast(s0, "plague", [S("d0")]).state, 2);
    expect(isAlive(stack(s1, "d0"))).toBe(false);
    expect(kinds(s1, "d1")).toEqual(["plague"]);
  });

  it("Death's Door: what it kills rises as Skeletons on your side", () => {
    const s0 = patch(field(), "d0", { count: 13, topHp: 10 });
    const step = cast(s0, "deaths-door", [S("d0")]);
    const s1 = step.state;
    expect(isAlive(stack(s1, "d0"))).toBe(false);
    // The 130 HP it had left, at 13 a head.
    expect(s1.stacks.filter((s) => s.creature.id === "skeleton")).toMatchObject(
      [
        {
          count: 10,
          side: "attacker",
          summoned: true,
          hex: { col: 8, row: 5 },
        },
      ],
    );
    expect(groundAt(s1, { col: 8, row: 5 })).toBeNull();
    expect(battleResult(s1, "eliminated").stacks).toHaveLength(4);
    // The forecast says both.
    const text = castPreview(
      s0,
      castAction(s0, "deaths-door", [S("d0")]),
    ).summary.join("; ");
    expect(text).toContain("13 killed");
    expect(text).toContain("Skeletons ×10 join the battle");
  });

  it("Death's Door: a stack that lives through it stays an enemy", () => {
    const s0 = field();
    const s1 = cast(s0, "deaths-door", [S("d0")]).state;
    expect(hpLost(s0, s1, "d0")).toBe(150);
    expect(s1.stacks).toHaveLength(4);
  });

  it("Death's Door takes the bones a Rise Again would have used", () => {
    const bones = rosterCreature("skeleton");
    const s0 = field(MINE, [
      { creature: bones, count: 10, hex: { col: 8, row: 5 } },
      THEIRS[1]!,
    ]);
    const s1 = until(cast(s0, "deaths-door", [S("d0")]).state, 3);
    expect(isAlive(stack(s1, "d0"))).toBe(false);
    expect(s1.stacks.filter((s) => s.summoned)).toHaveLength(1);
  });

  it("The Long Night: every enemy loses HP each round, the worst hurt heals", () => {
    const s0 = patch(
      patch(field([MINE[0]!, { ...MINE[1]!, count: 40 }]), "a0", { count: 8 }),
      "a1",
      { count: 1, topHp: 5 },
    );
    const s1 = cast(s0, "the-long-night", []).state;
    expect(hpLost(s0, s1, "d0")).toBe(0);
    expect(stack(s1, "d0").conditions).toMatchObject([
      { kind: "long-night", size: 14, clock: 3 },
    ]);
    const s2 = until(s1, 2);
    for (const id of ["d0", "d1"]) expect(hpLost(s0, s2, id)).toBe(14);
    // Half of 2 x 14 goes to a1, which has lost 395; a0 has lost only 20.
    expect(hp(s2, "a1")).toBe(5 + 14);
    expect(hp(s2, "a0")).toBe(80);
    const s5 = until(s1, 6);
    for (const id of ["d0", "d1"]) {
      expect(hpLost(s0, s5, id)).toBe(3 * 14);
      expect(kinds(s5, id)).toEqual([]);
    }
  });

  it("The Long Night can win the battle", () => {
    const s0 = patch(patch(field(), "d0", { count: 1 }), "d1", { count: 1 });
    const s1 = until(cast(s0, "the-long-night", []).state, 9);
    expect(s1.winner).toBe("attacker");
    expect(s1.round).toBe(1);
  });

  it("the battle log says which condition took the HP", () => {
    const s1 = cast(field(), "plague", [S("d0")]).state;
    const lines: string[] = [];
    let s = s1;
    while (s.activeStackId !== null && s.round === 1) {
      const step = applyAction(s, { type: "defend", stackId: s.activeStackId });
      for (const e of step.events)
        if (e.type === "harm") lines.push(effectLogLine(e, s) ?? "none");
      s = step.state;
    }
    expect(lines).toEqual([
      "Plague: Pikeman take 22 damage, 2 killed",
      "Plague: Pikeman take 22 damage, 2 killed",
    ]);
  });

  it("Royal Pardon ends both", () => {
    let s0 = withConditions(field(), "a0", [
      { kind: "plague", size: 40, clock: 3 },
      { kind: "long-night", size: 40, clock: 3 },
    ]);
    s0 = cast(s0, "royal-pardon", []).state;
    expect(kinds(s0, "a0")).toEqual([]);
  });
});

describe("the battle AI casts each when it is good", () => {
  function casts(state: BattleState, spell: string): boolean {
    const a = chooseAiAction(state);
    return a.type === "heroAct" && a.act === spell;
  }
  /** Two armies in contact; only this page in the book. */
  const clash = (spell: string): BattleState =>
    field(
      [
        { creature: OGRE, count: 12, hex: { col: 6, row: 5 } },
        { creature: OGRE, count: 12, hex: { col: 6, row: 7 } },
        { creature: BOW, count: 40, hex: { col: 1, row: 6 } },
      ],
      [
        { creature: OGRE, count: 12, hex: { col: 7, row: 5 } },
        { creature: OGRE, count: 12, hex: { col: 7, row: 7 } },
        { creature: BOW, count: 40, hex: { col: 12, row: 6 } },
      ],
      { pages: [spell], power: 5 },
    );

  for (const spell of [
    "grave-chill",
    "terror",
    "plague",
    "deaths-door",
    "the-long-night",
  ])
    it(spell, () => {
      expect(casts(clash(spell), spell)).toBe(true);
    });

  it("blood-thirst, on a wounded army", () => {
    const s = patch(clash("blood-thirst"), "a0", { count: 6 });
    expect(casts(s, "blood-thirst")).toBe(true);
  });

  it("up-again, once something has fallen", () => {
    expect(casts(clash("up-again"), "up-again")).toBe(false);
    const s0 = patch(clash("up-again"), "d0", { count: 1, topHp: 1 });
    const s1 = { ...strike(s0, "a0", "d0").state, activeStackId: "a1" };
    expect(casts(s1, "up-again")).toBe(true);
  });

  it("Plague is worth more on a stack with neighbours", () => {
    const worth = (theirs: Unit[]): number => {
      const s = field(MINE, theirs);
      const sick = withConditions(s, "d0", [
        { kind: "plague", size: 40, clock: 3 },
      ]);
      return evaluateFor(sick, "attacker") - evaluateFor(s, "attacker");
    };
    const alone = worth([THEIRS[0]!, { hex: { col: 8, row: 9 }, count: 40 }]);
    expect(alone).toBeGreaterThan(0);
    expect(worth(THEIRS)).toBeGreaterThan(1.3 * alone);
  });

  it("the count in Up Again's text is what rises", () => {
    expect(rosterCount("skeleton", 100)).toBe(7);
  });
});
