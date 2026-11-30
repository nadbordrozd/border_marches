/**
 * The Big Rock in the game (FACTION_LOST_WORLD.md section 9): the Amber
 * Pit's essence, and Running Start, the Stamping Ground, the Hot Springs
 * and a Drill reaching the battles of their owner's armies.
 */

import { describe, expect, it } from "vitest";
import {
  createBattle,
  engineSetupFromGame,
  getStack,
} from "../../../src/core/battle/index.ts";
import { battleSetup } from "../../../src/core/game/battle.ts";
import { build, buildStatus } from "../../../src/core/game/town.ts";
import { dailyIncome } from "../../../src/core/game/turn.ts";
import { newGame } from "../../../src/core/game/newGame.ts";
import { registerSpells } from "../../../src/core/magic/spells.ts";
import type { GameState } from "../../../src/core/game/types.ts";
import { buildMap, field, heroStart, monster, ok, town } from "./helpers.ts";

// Slowed and Mending are magic's kinds, registered by every game.
registerSpells();

const RICH = { gold: 100000, wood: 500, ore: 500, essence: 100 };

function lostGame(): GameState {
  const map = buildMap(field(10, 10), [
    town("t0", 1, 1, 0),
    heroStart(1, 2, 0),
    town("t1", 8, 8, 1),
    heroStart(8, 7, 1),
    monster("m", 2, 1, "orc-brute", 6),
  ]);
  const s = newGame(map, {
    players: [
      { kind: "human", faction: "lost-world" },
      { kind: "ai", faction: "goblins" },
    ],
  });
  return {
    ...s,
    heroes: s.heroes.map((h) =>
      h.owner === 0
        ? { ...h, x: 1, y: 1, backpack: [...h.backpack, "keystone"] }
        : h,
    ),
    players: s.players.map((p) =>
      p.id === 0 ? { ...p, resources: { ...RICH } } : p,
    ),
  };
}

/** Builds in t0, one a day. */
function buildAll(s0: GameState, ids: readonly string[]): GameState {
  let s = s0;
  for (const id of ids) {
    s = ok(build(s, "t0", id)).state;
    s = {
      ...s,
      towns: { ...s.towns, t0: { ...s.towns["t0"]!, builtToday: false } },
    };
  }
  return s;
}

/** Player 0's hero with this army, about to fight the monster. */
function intoBattle(
  s: GameState,
  army: ReadonlyArray<{ creature: string; count: number }>,
): GameState {
  return {
    ...s,
    heroes: s.heroes.map((h) =>
      h.owner === 0
        ? { ...h, army: h.army.map((_, i) => (army[i] as never) ?? null) }
        : h,
    ),
    pendingBattle: {
      kind: "monster",
      objectId: "m",
      heroId: s.heroes.find((h) => h.owner === 0)!.id,
    },
  };
}

describe("The Big Rock's specials", () => {
  it("the Amber Pit gives 1 essence on even days", () => {
    const s = buildAll(lostGame(), ["marketplace", "amber-pit"]);
    const p = s.players[0]!;
    const even = dailyIncome(s, p.id, 2);
    const odd = dailyIncome(s, p.id, 3);
    expect(even.essence - odd.essence).toBe(1);
  });

  it("Running Start, the Stamping Ground, the Hot Springs and Bolas reach the battle", () => {
    let s = buildAll(lostGame(), [
      "town-hall",
      "fort-1",
      "marketplace",
      "city-hall",
      "raptor-pen",
      "horn-grounds",
      "stamping-ground",
      "bola-pit",
    ]);
    expect(buildStatus(s, "t0", "the-hot-springs")).not.toBe("keystone");
    s = buildAll(s, ["the-hot-springs"]);
    const fight = intoBattle(s, [
      { creature: "caveman", count: 10 },
      { creature: "goblin", count: 10 },
    ]);
    const setup = engineSetupFromGame(battleSetup(fight)!);
    expect(setup.attacker.birthright).toBe("running-start");
    expect(setup.attacker.flags).toContain("stamping-ground");
    const [cavemen, goblins] = setup.attacker.stacks;
    expect(cavemen?.native).toBe(true);
    // The Drill and the Keystone's ability (then the heroes' modifiers).
    expect(cavemen?.creature.abilities.slice(0, 3)).toEqual([
      "spear-toss",
      "bolas",
      "the-hot-springs",
    ]);
    expect(goblins?.creature.abilities).not.toContain("the-hot-springs");
    const b = createBattle({ ...setup, obstacles: [] }).state;
    expect(getStack(b, "a0").creature.abilities).toContain("running-start");
    expect(getStack(b, "a1").creature.abilities).not.toContain("running-start");
    const mending = (id: string) =>
      getStack(b, id).conditions.find((c) => c.kind === "mending")?.size ??
      null;
    expect([mending("a0"), mending("a1")]).toEqual([10, null]);
    // The Cavemen's spears hit the Orc Brutes, who are Slowed by the bolas.
    expect(
      getStack(b, "d0").conditions.find((c) => c.kind === "slowed")?.size,
    ).toBe(1);
  });
});
