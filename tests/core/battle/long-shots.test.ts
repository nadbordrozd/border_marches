/**
 * Long shots (RULES_V2 1.8, bead bzc.321.7): a shooter's shot from farther
 * than 8 hexes does half damage, for both sides, in the forecast as in the
 * battle; Marksmanship 3 lifts it, thrown spears never had it.
 */
import { describe, expect, it } from "vitest";
import {
  applyAction,
  battleStatsFromCreature,
  createBattle,
  previewAttack,
} from "../../../src/core/battle/index.ts";
import type {
  BattleStackSetup,
  BattleState,
  Hex,
} from "../../../src/core/battle/index.ts";
import { registerSpells } from "../../../src/core/magic/spells.ts";
import { getCreature } from "../../../src/data/creatures.ts";
import type { CreatureId } from "../../../src/data/types.ts";
import { damageEvents } from "./helpers.ts";

registerSpells();

const at = (col: number, row: number): Hex => ({ col, row });
const unit = (id: CreatureId, count: number, hex: Hex): BattleStackSetup => ({
  creature: battleStatsFromCreature(getCreature(id)),
  count,
  hex,
});

/** Longbowmen `gap` hexes from Orc Brutes; the shooter's turn. */
function range(
  gap: number,
  shooter: "attacker" | "defender",
  rules: readonly string[] = [],
  siege = false,
): BattleState {
  const bows = unit("longbowman", 20, at(shooter === "attacker" ? 0 : 14, 5));
  const orcs = unit(
    "orc-brute",
    20,
    at(shooter === "attacker" ? gap : 14 - gap, 5),
  );
  const side = (stacks: BattleStackSetup[], r: readonly string[]) => ({
    hero: { attack: 2, defense: 2 },
    stacks,
    rules: r,
  });
  const s = createBattle({
    seed: 1,
    obstacles: [],
    attacker: side(
      [shooter === "attacker" ? bows : orcs],
      shooter === "attacker" ? rules : [],
    ),
    defender: side(
      [shooter === "defender" ? bows : orcs],
      shooter === "defender" ? rules : [],
    ),
    ...(siege ? { siege: { fortLevel: 1 as const } } : {}),
  }).state;
  return { ...s, activeStackId: shooter === "attacker" ? "a0" : "d0" };
}

const shot = (s: BattleState) => {
  const stackId = s.activeStackId as string;
  const action = {
    type: "shoot" as const,
    stackId,
    targetId: stackId === "a0" ? "d0" : "a0",
  };
  const p = previewAttack(s, action);
  const done = damageEvents(applyAction(s, action).events)[0];
  return {
    damage: p.damage,
    dealt: done?.damage,
    sources: p.strike?.breakdown.abilityMultipliers.map((m) => m.source),
  };
};

describe("a shot beyond 8 hexes does half damage", () => {
  it.each(["attacker", "defender"] as const)("for the %s", (side) => {
    const near = shot(range(8, side));
    const far = shot(range(9, side));
    expect(near.sources).toEqual([]);
    expect(far.sources).toEqual(["long-shot"]);
    expect(far.damage).toBe(Math.floor(near.damage / 2));
    // The forecast is the blow.
    expect(near.dealt).toBe(near.damage);
    expect(far.dealt).toBe(far.damage);
  });

  it("not for Marksmanship 3", () => {
    const sure = shot(range(14, "attacker", ["sure-shot"]));
    expect(sure.sources).toEqual([]);
    expect(sure.damage).toBe(shot(range(8, "attacker")).damage);
  });
});
