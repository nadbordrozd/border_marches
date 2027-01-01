/**
 * The adventure log's own lines (bead border_marches-bzc.321.37): the
 * player's battles and buildings, which the log used to leave out.
 */
import { describe, expect, it } from "vitest";
import { battleSetup } from "../../src/core/game/index.ts";
import type { BattleResult, GameState } from "../../src/core/game/index.ts";
import { battleLine, builtLines } from "../../src/ui/log-lines.ts";
import { field, gameOn, monster, town } from "../core/game/helpers.ts";

const ME = "hero-0";

function fight(): GameState {
  const s = gameOn(
    field(12, 5),
    [monster("m", 5, 1, "raptor", 14), town("home", 9, 3, 0)],
    1,
    1,
  );
  const hero = s.heroes.find((h) => h.id === ME)!;
  hero.name = "Granny Dura";
  hero.army = [
    { creature: "squire", count: 30 },
    { creature: "squire", count: 5 },
    null,
    null,
    null,
    null,
    null,
  ];
  s.pendingBattle = { kind: "monster", objectId: "m", heroId: ME };
  return s;
}

describe("the log's line of a battle", () => {
  const s = fight();
  const setup = battleSetup(s)!;
  const result = (own: number[], more: object = {}): BattleResult => ({
    winner: "attacker",
    attacker: own,
    defender: setup.defender.stacks.map(() => 0),
    ...more,
  });

  it("says who was beaten and what it cost, stacks of a kind together", () => {
    expect(battleLine(s, setup, result([28, 1]), "attacker")).toBe(
      "Granny Dura beat 14 Raptors and lost 6 Squires.",
    );
    expect(battleLine(s, setup, result([30, 5]), "attacker")).toBe(
      "Granny Dura beat 14 Raptors without a loss.",
    );
  });

  it("says a defeat and a retreat", () => {
    const lost = result([0, 0], { winner: "defender" });
    expect(battleLine(s, setup, lost, "attacker")).toBe(
      "Granny Dura lost to 14 Raptors.",
    );
    expect(
      battleLine(s, setup, { ...lost, retreat: "attacker" }, "attacker"),
    ).toBe("Granny Dura retreated from 14 Raptors.");
  });
});

describe("the log's line of a building", () => {
  it("names what the player's towns have more, not a rival's", () => {
    const before = fight();
    const mine = before.towns["home"]!;
    const after: GameState = {
      ...before,
      towns: {
        ...before.towns,
        [mine.id]: { ...mine, buildings: [...mine.buildings, "town-hall"] },
      },
    };
    expect(builtLines(before, after, 0)).toEqual([
      `${mine.name}: Town Hall built.`,
    ]);
    expect(builtLines(before, after, 1)).toEqual([]);
    expect(builtLines(after, after, 0)).toEqual([]);
  });
});
