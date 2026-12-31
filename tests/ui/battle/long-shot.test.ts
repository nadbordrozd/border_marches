// Long shots on screen (bead bzc.321.7): the forecast knows one from the
// Strike's own numbers and names it, and the stack card says the distance
// once, or that Marksmanship 3 has lifted it.
import { describe, expect, it } from "vitest";
import { previewAttack } from "../../../src/core/battle/index.ts";
import type { BattleState } from "../../../src/core/battle/index.ts";
import { stackInfo } from "../../../src/ui/battle/info.ts";
import {
  LONG_SHOT_SENTENCE,
  longShot,
} from "../../../src/ui/battle/long-shot.ts";
import { breakdownBonuses } from "../../../src/ui/battle/preview.ts";
import { at, battle, unit } from "./helpers.ts";

const shoot = (s: BattleState) =>
  previewAttack(
    { ...s, activeStackId: "a0" },
    { type: "shoot", stackId: "a0", targetId: "d0" },
  ).strike?.breakdown;

const field = (col: number): BattleState =>
  battle(
    [unit("longbowman", 10, at(0, 5))],
    [unit("orc-brute", 10, at(col, 5))],
  );

describe("a long shot on screen", () => {
  it("is known from the forecast: 9 hexes off, not 8", () => {
    expect(longShot(shoot(field(8)))).toBe(false);
    const far = shoot(field(9));
    expect(longShot(far)).toBe(true);
    expect(far && breakdownBonuses(far)).toContain("Long shot −50%");
    expect(longShot(null)).toBe(false);
  });

  it("is one sentence on the card, and gone with Marksmanship 3", () => {
    expect(LONG_SHOT_SENTENCE).toBe("Beyond 8 hexes its shots do half damage.");
    const s = field(9);
    const note = (x: BattleState): string | undefined =>
      stackInfo(x, x.stacks[0]!).stats.find((l) => l.label === "Shots")?.note;
    expect(note(s)).toBe("half damage beyond 8 hexes");
    const sure = {
      ...s,
      sides: {
        ...s.sides,
        attacker: { ...s.sides.attacker, rules: ["sure-shot"] },
      },
    } as BattleState;
    expect(note(sure)).toBe("as strong from any distance");
  });
});
