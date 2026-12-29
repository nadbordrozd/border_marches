/**
 * The battle AI and the level-1 pages bead bzc.235 changed: Hothead (a
 * plain +3 Attack on a friendly stack), Close Ranks (friendly stacks
 * only) and Soft Words (an enemy stack, now tier 1). Hand-built boards;
 * the AI reuses its condition scores, so it only needs to aim them right.
 */
import { describe, expect, it } from "vitest";
import {
  act,
  chooseAiAction,
  getStack,
} from "../../../src/core/battle/index.ts";
import type {
  BattleAction,
  BattleState,
} from "../../../src/core/battle/index.ts";
import { registerSpells } from "../../../src/core/magic/index.ts";
import { OGRE, battle } from "../magic/helpers.ts";
import { at } from "./faction-helpers.ts";

registerSpells();

function heroAct(a: BattleAction) {
  expect(a.type).toBe("heroAct");
  return a as Extract<BattleAction, { type: "heroAct" }>;
}

/** Our big stack beside a big enemy, about to strike it. */
function melee(pages: string[]): BattleState {
  return battle({
    mine: [{ creature: OGRE, count: 6, hex: at(7, 5) }, { hex: at(7, 6) }],
    theirs: [{ creature: OGRE, count: 6, hex: at(8, 5) }],
    magic: { pages },
  });
}

function stackTargets(s: BattleState, spell: string): string[] {
  return (act(spell).aiTargets?.(s, s.activeStackId ?? "a0") ?? []).map((t) => {
    const x = t[0];
    return x !== undefined && "stack" in x ? x.stack : "?";
  });
}

describe("battle AI and the simple level-1 pages (bzc.235)", () => {
  it("offers Hothead and Close Ranks only on its own stacks, Soft Words only on the enemy's", () => {
    const s = melee(["hothead", "close-ranks", "soft-words"]);
    for (const spell of ["hothead", "close-ranks"]) {
      const ids = stackTargets(s, spell);
      expect(ids.length, spell).toBeGreaterThan(0);
      for (const id of ids)
        expect(getStack(s, id).side, spell).toBe("attacker");
    }
    const enemies = stackTargets(s, "soft-words");
    expect(enemies).toEqual(["d0"]);
  });

  it("casts Appointment on the enemy: the Harm to come counts (bzc.306)", () => {
    const a = heroAct(chooseAiAction(melee(["appointment"])));
    expect(a.act).toBe("appointment");
    expect(a.targets).toEqual([{ stack: "d0" }]);
  });

  it("casts Hothead on the stack about to strike", () => {
    const a = heroAct(chooseAiAction(melee(["hothead"])));
    expect(a.act).toBe("hothead");
    expect(a.targets).toEqual([{ stack: "a0" }]);
  });

  it("casts Soft Words on the enemy that will strike back", () => {
    const a = heroAct(chooseAiAction(melee(["soft-words"])));
    expect(a.act).toBe("soft-words");
    expect(a.targets).toEqual([{ stack: "d0" }]);
  });
});
