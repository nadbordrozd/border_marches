/**
 * The Goblin Horde's own spells (docs/design/MAGIC_V3.md), each on a
 * hand-built field at Power 2, and the battle AI casting each of them when
 * it is good. a0 (1,5) leads (Speed 9), a1 (1,6) is beside it; d0 (8,5),
 * d1 (8,6).
 */

import { describe, expect, it } from "vitest";
import {
  act,
  applyAction,
  chooseAiAction,
  conditionName,
  isLegalAction,
  legalActions,
  previewAttack,
} from "../../../src/core/battle/index.ts";
import type {
  BattleState,
  MagicSetup,
} from "../../../src/core/battle/index.ts";
import { factionSpells } from "../../../src/core/magic/index.ts";
import { castPreview } from "../../../src/ui/battle/magic.ts";
import { conditionParts, sizedName } from "../../../src/ui/battle/grammar.ts";
import { breakdownBonuses } from "../../../src/ui/battle/preview.ts";
import { turnQueue } from "../../../src/ui/battle/queue.ts";
import {
  BOOK,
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

/** `id` attacks the stack beside it. */
function strike(state: BattleState, id: string, target: string): BattleState {
  const at = { ...state, activeStackId: id };
  return applyAction(at, {
    type: "attack",
    stackId: id,
    targetId: target,
    from: stack(at, id).hex,
  }).state;
}

/** The stacks in the order they act while the round lasts, all Defending. */
function turns(state: BattleState): string[] {
  const out: string[] = [];
  let s = state;
  while (s.activeStackId !== null && s.round === state.round) {
    out.push(s.activeStackId);
    s = applyAction(s, { type: "defend", stackId: s.activeStackId }).state;
  }
  return out;
}

describe("the Horde's book", () => {
  it("is eight spells: 2, 2, 2, 1, 1", () => {
    expect(
      factionSpells("goblins").map((s) => [s.id, s.tier, s.school, s.mana]),
    ).toEqual([
      ["war-paint", 1, "bloom", 4],
      ["big-rock", 1, "storm", 4],
      ["hurry-up", 2, "clock", 7],
      ["stink-bomb", 2, "hush", 7],
      ["mob-rule", 3, "bloom", 10],
      ["boom-barrel", 3, "storm", 10],
      ["big-loud-horn", 4, "storm", 14],
      ["smash-everything", 5, "storm", 20],
    ]);
  });

  it("no creature's act took a spell's id", () => {
    for (const s of factionSpells("goblins"))
      expect(act(s.id)).toMatchObject({ kind: "cast", name: s.name });
  });

  it("says it plainly, with real numbers", () => {
    expect(factionSpells("goblins").map((s) => s.text(3))).toEqual([
      "Your stack deals 16% more damage for 3 rounds, growing by 10% each turn.",
      "Deals 61 damage to one enemy stack and knocks it back 1 hex.",
      "One of your stacks takes an extra turn this round.",
      "Every stack on a hex and the 6 around it, friend or foe, takes 23 damage and cannot shoot for 2 rounds.",
      "All your stacks get +1 Attack for each stack you have on the field, for 3 rounds.",
      "Deals 53 damage to every stack on a hex and the 6 around it, friend or foe.",
      "All your stacks get +6 Attack and +2 Speed for 2 rounds and act first.",
      "For 3 rounds all your stacks deal double damage, but have 4 less Defense.",
    ]);
  });
});

describe("each spell", () => {
  it("Big Rock: 25 + 12 P and one hex back", () => {
    const s0 = field();
    const s1 = cast(s0, "big-rock", [S("d0")]).state;
    expect(hpLost(s0, s1, "d0")).toBe(49);
    expect(stack(s1, "d0").hex).toEqual({ col: 9, row: 5 });
    expect(() => cast(s0, "big-rock", [S("a1")])).toThrow();
  });

  it("Big Rock from the defender pushes the other way", () => {
    let s = battle({ mine: MINE, theirs: THEIRS, enemyMagic: BOOK });
    while (s.activeStackId !== "d0")
      s = applyAction(s, { type: "defend", stackId: s.activeStackId! }).state;
    s = cast(
      { ...s, stacks: s.stacks.map((x) => ({ ...x, topHp: 10, count: 40 })) },
      "big-rock",
      [S("a0")],
    ).state;
    expect(stack(s, "a0").hex).toEqual({ col: 0, row: 5 });
  });

  it("Big Rock: a stack with something behind it stays where it is", () => {
    // The field's edge, another stack, a rock.
    const edge = field(MINE, [
      { hex: { col: 14, row: 5 }, count: 40 },
      THEIRS[1]!,
    ]);
    const crowd = field(MINE, [
      THEIRS[0]!,
      { hex: { col: 9, row: 5 }, count: 40 },
    ]);
    const base = field();
    const rock: BattleState = {
      ...base,
      ground: [
        {
          hex: { col: 9, row: 5 },
          kind: "rock",
          class: "blocking",
          school: null,
          size: 0,
          clock: null,
          remains: null,
          source: "test",
        },
      ],
    };
    for (const s0 of [edge, crowd, rock]) {
      const s1 = cast(s0, "big-rock", [S("d0")]).state;
      expect(stack(s1, "d0").hex).toEqual(stack(s0, "d0").hex);
      expect(hpLost(s0, s1, "d0")).toBe(49);
      expect(hpLost(s0, s1, "d1")).toBe(0);
    }
  });

  it("Hurry Up!: one more turn, right after the stack now acting", () => {
    const s0 = field();
    expect(turns(s0)).toEqual(["a0", "a1", "d0", "d1"]);
    expect(turns(cast(s0, "hurry-up", [S("a1")]).state)).toEqual([
      "a0",
      "a1",
      "a1",
      "d0",
      "d1",
    ]);
    // A stack that Waited keeps its later turn; the extra one cannot Wait.
    let w = applyAction(s0, { type: "wait", stackId: "a0" }).state;
    w = cast(w, "hurry-up", [S("a0")]).state;
    expect(turns(w)).toEqual(["a1", "a0", "d0", "d1", "a0"]);
    const mid = applyAction(cast(s0, "hurry-up", [S("a1")]).state, {
      type: "defend",
      stackId: "a0",
    }).state;
    expect(mid.activeStackId).toBe("a1");
    expect(isLegalAction(mid, { type: "wait", stackId: "a1" })).toBe(false);
    // Nor is it offered: the battle AI picks from this list (bead bzc.317).
    expect(legalActions(mid).map((a) => a.type)).not.toContain("wait");
    // The stack acting now, and one that has already acted.
    expect(turns(cast(s0, "hurry-up", [S("a0")]).state)).toEqual([
      "a0",
      "a0",
      "a1",
      "d0",
      "d1",
    ]);
    const later = applyAction(s0, { type: "defend", stackId: "a0" }).state;
    expect(turns(cast(later, "hurry-up", [S("a0")]).state)).toEqual([
      "a1",
      "a0",
      "d0",
      "d1",
    ]);
  });

  it("Hurry Up!: never a second extra turn in one round", () => {
    const s0 = field();
    const s1 = cast(s0, "hurry-up", [S("a0")]).state;
    // A hero with another cast to spare still cannot chain it.
    const again: BattleState = {
      ...s1,
      sides: { ...s1.sides, attacker: s0.sides.attacker },
    };
    expect(() => cast(again, "hurry-up", [S("a0")])).toThrow(/extra turn/);
    const held = withConditions(s0, "a1", [{ kind: "asleep", clock: 2 }]);
    expect(() => cast(held, "hurry-up", [S("a1")])).toThrow(/cannot act/);
  });

  it("Hurry Up!: the queue shows the extra turn besides its own", () => {
    const keys = (s: BattleState): string[] =>
      turnQueue(s)
        .slice(0, 5)
        .map((e) => e.key);
    const s1 = cast(field(), "hurry-up", [S("a1")]).state;
    expect(keys(s1)).toEqual(["a0", "a1:extra", "a1", "d0", "d1"]);
    const s2 = applyAction(s1, { type: "defend", stackId: "a0" }).state;
    expect(keys(s2).slice(0, 4)).toEqual(["a1:extra", "a1", "d0", "d1"]);
  });

  it("Hurry Up!: the forecast names the extra turn", () => {
    const s0 = field();
    expect(
      castPreview(s0, castAction(s0, "hurry-up", [S("a1")])).summary,
    ).toEqual(["Pikeman: an extra turn"]);
  });

  it("Stink Bomb: friend and foe in the cloud, and none of them shoots", () => {
    const s0 = field(
      [MINE[0]!, { creature: BOW, count: 40, hex: { col: 7, row: 5 } }],
      THEIRS,
    );
    const s1 = cast(s0, "stink-bomb", [H(8, 5)]).state;
    for (const id of ["a1", "d0", "d1"]) {
      expect(hpLost(s0, s1, id)).toBe(18);
      expect(stack(s1, id).conditions).toMatchObject([
        { kind: "hushed", clock: 2 },
      ]);
    }
    expect(hpLost(s0, s1, "a0")).toBe(0);
  });

  it("Mob Rule: +1 Attack for each stack on the field", () => {
    const s1 = cast(
      field([...MINE, { hex: { col: 1, row: 8 } }]),
      "mob-rule",
      [],
    ).state;
    for (const id of ["a0", "a1", "a2"])
      expect(stack(s1, id).conditions).toMatchObject([
        { kind: "fired-up", size: 3, clock: 3 },
      ]);
    expect(kinds(s1, "d0")).toEqual([]);
  });

  it("Boom Barrel: 20 + 11 P to all beside it, yours too", () => {
    const s0 = field([MINE[0]!, { hex: { col: 7, row: 5 }, count: 40 }]);
    const s1 = cast(s0, "boom-barrel", [H(8, 5)]).state;
    for (const id of ["a1", "d0", "d1"]) expect(hpLost(s0, s1, id)).toBe(42);
    expect(hpLost(s0, s1, "a0")).toBe(0);
  });

  it("Big Loud Horn: +6 Attack, +2 Speed, and they act first", () => {
    const s0 = field([
      MINE[0]!,
      { creature: OGRE, count: 5, hex: { col: 1, row: 6 } },
    ]);
    expect(turns(s0)).toEqual(["a0", "d0", "d1", "a1"]);
    const s1 = cast(s0, "big-loud-horn", []).state;
    expect(stack(s1, "a1").conditions).toMatchObject([
      { kind: "fired-up", size: 6, clock: 2 },
      { kind: "quickened", size: 2, clock: 2 },
      { kind: "hastened", clock: 2 },
    ]);
    expect(turns(s1)).toEqual(["a0", "a1", "d0", "d1"]);
  });

  it("Smash Everything!: double damage, 4 less Defense", () => {
    const s0 = field([MINE[0]!, { hex: { col: 7, row: 5 }, count: 40 }]);
    const s1 = cast(s0, "smash-everything", []).state;
    const plain = hpLost(s0, strike(s0, "a1", "d0"), "d0");
    expect(hpLost(s1, strike(s1, "a1", "d0"), "d0")).toBe(2 * plain);
    expect(hpLost(s1, strike(s1, "d0", "a1"), "a1")).toBeGreaterThan(
      hpLost(s0, strike(s0, "d0", "a1"), "a1"),
    );
    expect(kinds(s1, "d0")).toEqual([]);
  });

  it("Smash Everything!'s price reads as a loss, not as poison (bzc.312)", () => {
    const s0 = field(
      [{ creature: OGRE, count: 9, hex: { col: 4, row: 5 } }],
      [{ creature: OGRE, count: 9, hex: { col: 5, row: 5 } }],
    );
    const s1 = cast(s0, "smash-everything", []).state;
    const c = stack(s1, "a0").conditions.find((x) => x.kind === "venomed")!;
    expect(c).toMatchObject({ size: 4, clock: 3 });
    expect(conditionName(c)).toBe("−4 Defense");
    expect(sizedName(c)).toBe("−4 Defense");
    expect(conditionParts(s1, c)).toEqual({
      name: "−4 Defense",
      meta: "the price of Smash Everything!, 3 rounds left",
      text: "-4 Defense (never below 0) for 3 rounds.",
    });
    const p = castPreview(s0, castAction(s0, "smash-everything", []));
    expect(p.summary).toEqual(["Ogres: +Enraged, −4 Defense"]);
    expect(p.lines.join("\n")).toMatch(/−4 Defense on/);
    expect(p.lines.join("\n")).not.toMatch(/Venomed/);
    // The forecast of a blow against it names the spell.
    const at = { ...s1, activeStackId: "d0" };
    const hit = previewAttack(at, {
      type: "attack",
      stackId: "d0",
      targetId: "a0",
      from: stack(at, "d0").hex,
    });
    expect(breakdownBonuses(hit.strike!.breakdown)).toContain(
      "Smash Everything! −4 Def",
    );
    // An enemy's poison keeps its name.
    const bitten = withConditions(s0, "a0", [{ kind: "venomed", size: 3 }]);
    expect(conditionName(stack(bitten, "a0").conditions[0]!)).toBe("Venomed");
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
    "war-paint",
    "big-rock",
    "hurry-up",
    "mob-rule",
    "big-loud-horn",
    "smash-everything",
  ])
    it(spell, () => {
      expect(casts(clash(spell), spell)).toBe(true);
    });

  /** The enemy's archers and Ogres in one heap, out of reach of ours. */
  const heap = (spell: string): BattleState =>
    field(
      [
        { creature: OGRE, count: 12, hex: { col: 2, row: 5 } },
        { creature: BOW, count: 40, hex: { col: 1, row: 7 } },
      ],
      [
        { creature: BOW, count: 40, hex: { col: 11, row: 5 } },
        { creature: BOW, count: 40, hex: { col: 11, row: 6 } },
        { creature: OGRE, count: 12, hex: { col: 12, row: 6 } },
      ],
      { pages: [spell], power: 5 },
    );
  for (const spell of ["stink-bomb", "boom-barrel"])
    it(`${spell}, on a heap of enemies and none of its own`, () => {
      const s = heap(spell);
      const a = chooseAiAction(s);
      expect(a).toMatchObject({ type: "heroAct", act: spell });
      const after = applyAction(s, a).state;
      for (const id of ["d0", "d1", "d2"])
        expect(hpLost(s, after, id)).toBeGreaterThan(0);
      for (const id of ["a0", "a1"]) expect(hpLost(s, after, id)).toBe(0);
    });

  it("Hurry Up! waits while nothing is in reach", () => {
    const far = field(
      [{ creature: OGRE, count: 12, hex: { col: 1, row: 5 } }],
      [{ creature: OGRE, count: 12, hex: { col: 13, row: 5 } }],
      { pages: ["hurry-up"], power: 5 },
    );
    expect(casts(far, "hurry-up")).toBe(false);
  });
});
