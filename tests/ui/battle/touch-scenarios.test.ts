/**
 * The hand-built battles tests/ui/tablet-check.mjs taps through (bead
 * border_marches-bzc.285). The check used to look for its attack a few AI
 * actions into the Realm battle, and lost it when balance and the battle AI
 * moved on; these pin what the check needs, so the unit tier says so first.
 */
import { describe, expect, it } from "vitest";
import {
  applyAction,
  createBattle,
  getStack,
  legalActions,
} from "../../../src/core/battle/index.ts";
import type {
  BattleAction,
  BattleState,
} from "../../../src/core/battle/index.ts";
import { giveTurn, scenarioSetup } from "../../../src/ui/battle/scenarios.ts";

function open(name: string): BattleState {
  const sc = scenarioSetup(name, 1);
  if (sc === null) throw new Error(`no scenario ${name}`);
  return giveTurn(createBattle(sc.engine).state, "a0");
}

type Melee = Extract<BattleAction, { type: "attack" }>;
const attacks = (s: BattleState): Melee[] =>
  legalActions(s).filter((a): a is Melee => a.type === "attack");

describe("the tablet check's battles", () => {
  it("touch: one enemy to strike from several sides, and both live", () => {
    const s = open("touch");
    const on = attacks(s).filter((a) => a.targetId === "d0");
    const from = new Set(on.map((a) => `${a.from.col},${a.from.row}`));
    expect(from.size).toBeGreaterThanOrEqual(2);
    for (const a of on) {
      const after = applyAction(s, a).state;
      expect(after.winner).toBeNull();
      expect(getStack(after, "a0").count).toBeGreaterThan(0);
      expect(getStack(after, "d0").count).toBeGreaterThan(0);
    }
  });

  it("touch: the next own stack has room to move", () => {
    const s = giveTurn(open("touch"), "a1");
    expect(legalActions(s).some((a) => a.type === "move")).toBe(true);
  });

  it("last-blow: any attack ends the battle", () => {
    const s = open("last-blow");
    const all = attacks(s);
    expect(all.length).toBeGreaterThan(0);
    for (const a of all)
      expect(applyAction(s, a).state.winner).toBe("attacker");
  });
});
