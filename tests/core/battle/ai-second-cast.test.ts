/**
 * The battle AI's second cast in a round (bead bzc.247): with the Second
 * Left Glove (second-cast-other-school), its Thumb or Vow of the Opening
 * (second-cast-round-1), or Tinderbox (second-cast-once) the hero casts again in the same turn when a
 * legal page is worth it; without a source, or with only a page the
 * source does not allow, it casts once. Hand-built boards: our ogres
 * beside theirs, Soft Words (Accord) and Hothead (Storm, opposed to
 * Accord) or Jolt (Storm, the same school as Hothead).
 */
import { describe, expect, it } from "vitest";
import {
  actionError,
  applyAction,
  chooseAiAction,
  createAiMemo,
} from "../../../src/core/battle/index.ts";
import type {
  AiOptions,
  BattleAction,
  BattleState,
} from "../../../src/core/battle/index.ts";
import { registerSpells } from "../../../src/core/magic/index.ts";
import { OGRE, battle } from "../magic/helpers.ts";
import { at } from "./faction-helpers.ts";

registerSpells();

const GLOVE = "second-cast-other-school";
const TINDER = "second-cast-once";
const OPENING = "second-cast-round-1";

/** Our big stack beside a big enemy; the attacker's hero has `rules`. */
function melee(pages: string[], rules: string[], round = 1): BattleState {
  const s = battle({
    mine: [{ creature: OGRE, count: 6, hex: at(7, 5) }, { hex: at(7, 6) }],
    theirs: [{ creature: OGRE, count: 6, hex: at(8, 5) }],
    magic: { pages },
  });
  const attacker = { ...s.sides.attacker, rules, rulesUsed: [] };
  return { ...s, round, sides: { ...s.sides, attacker } };
}

/**
 * The AI's hero acts for the active stack's turn, in order, until it
 * chooses a stack action; every choice is legal.
 */
function heroCasts(state: BattleState, options: AiOptions = {}): string[] {
  let s = state;
  const self = s.activeStackId;
  const acts: string[] = [];
  for (let i = 0; i < 5; i++) {
    const a: BattleAction = chooseAiAction(s, options);
    expect(actionError(s, a), JSON.stringify(a)).toBeNull();
    if (a.type !== "heroAct") break;
    acts.push(a.act);
    s = applyAction(s, a).state;
    expect(s.activeStackId).toBe(self);
  }
  return acts;
}

describe("battle AI second casts (bzc.247)", () => {
  it("casts once without a second-cast source", () => {
    expect(heroCasts(melee(["hothead", "soft-words"], []))).toEqual([
      "soft-words",
    ]);
  });

  it("the Glove: a second page of another school, in any round", () => {
    const pages = ["hothead", "soft-words"];
    expect(heroCasts(melee(pages, [GLOVE]))).toEqual(["soft-words", "hothead"]);
    expect(heroCasts(melee(pages, [GLOVE], 3))).toEqual([
      "soft-words",
      "hothead",
    ]);
  });

  it("the Glove: no second page that is not worth its mana", () => {
    const s0 = melee(["hothead", "soft-words"], [GLOVE]);
    const first = chooseAiAction(s0);
    expect(first.type === "heroAct" && first.act).toBe("soft-words");
    const s1 = applyAction(s0, first).state;
    expect(chooseAiAction(s1).type).toBe("heroAct");
    const dear = chooseAiAction(s1, { weights: { manaValue: 1e6 } });
    expect(dear.type).not.toBe("heroAct");
  });

  it("the Glove: never a second page of the same school", () => {
    expect(heroCasts(melee(["hothead", "jolt"], [GLOVE]))).toEqual(["jolt"]);
  });

  it("Tinderbox: a second spell in any round, once a battle", () => {
    const pages = ["hothead", "jolt"];
    expect(heroCasts(melee(pages, [TINDER]))).toEqual(["jolt", "hothead"]);
    expect(heroCasts(melee(pages, [TINDER], 3))).toEqual(["jolt", "hothead"]);
    const spent = melee(pages, [TINDER]);
    const attacker = { ...spent.sides.attacker, rulesUsed: [TINDER] };
    expect(
      heroCasts({ ...spent, sides: { ...spent.sides, attacker } }),
    ).toEqual(["jolt"]);
  });

  it("the Thumb and Vow of the Opening: a second page of any school in round 1 only", () => {
    const pages = ["hothead", "jolt"];
    expect(heroCasts(melee(pages, [OPENING]))).toEqual(["jolt", "hothead"]);
    expect(heroCasts(melee(pages, [OPENING], 2))).toEqual(["jolt"]);
  });

  it("the fast mode takes the second cast in the same turn too", () => {
    const pages = ["hothead", "soft-words"];
    for (const rule of [GLOVE, TINDER, OPENING]) {
      const memo = createAiMemo();
      expect(
        heroCasts(melee(pages, [rule]), { mode: "fast", memo }),
        rule,
      ).toEqual(["soft-words", "hothead"]);
    }
    const memo = createAiMemo();
    expect(heroCasts(melee(pages, []), { mode: "fast", memo })).toEqual([
      "soft-words",
    ]);
  });
});
