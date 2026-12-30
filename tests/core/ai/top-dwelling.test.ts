/**
 * The adventure AI saves for its tier 6 dwelling (bead bzc.243): at
 * 24,000-25,000 gold it is weeks of income, so it is a key building at its
 * own rank. Buildings ranked before it still come first; drills, upper
 * forts and guilds after it wait; a missing resource is bought at the
 * market once the gold is there.
 */
import { describe, expect, it } from "vitest";
import {
  buildingRank,
  buildQueue,
  chooseBuild,
  isKeyBuilding,
  tradeFor,
} from "../../../src/core/ai/economy.ts";
import { newGame } from "../../../src/core/game/index.ts";
import type { GameState, TownState } from "../../../src/core/game/index.ts";
import { getCreature } from "../../../src/data/creatures.ts";
import { playableFactions, townTree } from "../../../src/data/factions.ts";
import type { BuildingDef, Resources } from "../../../src/data/types.ts";
import { buildMap, field, heroStart, town } from "../game/helpers.ts";

function realm(): GameState {
  return newGame(
    buildMap(field(16, 5), [town("t0", 0, 2, 0), heroStart(1, 2, 0)]),
    { players: [{ kind: "ai", faction: "humans" }] },
  );
}

function withTown(s: GameState, patch: Partial<TownState>): GameState {
  return { ...s, towns: { ...s.towns, t0: { ...s.towns["t0"]!, ...patch } } };
}

function funds(s: GameState, resources: Resources): GameState {
  return {
    ...s,
    players: s.players.map((p) => ({ ...p, resources: { ...resources } })),
  };
}

/** A Realm town with everything ranked before the Slayers' Lodge. */
function beforeLodge(resources: Resources): GameState {
  const s0 = realm();
  const tree = townTree("humans")!;
  const lodge = tree.buildings["slayers-lodge"]!;
  const before = buildQueue(s0.towns["t0"]!)
    .filter((d) => buildingRank(d) < buildingRank(lodge))
    .map((d) => d.id);
  const s = withTown(s0, {
    buildings: [...s0.towns["t0"]!.buildings, ...before],
  });
  return { ...funds(s, resources), day: 22 };
}

describe("the tier 6 dwelling in the AI's build order (bead bzc.243)", () => {
  it("is a key building in every faction; the drills after it are not", () => {
    for (const f of playableFactions().map((x) => x.id)) {
      const tree = townTree(f)!;
      const defs = Object.values(tree.buildings) as BuildingDef[];
      const top = defs.find(
        (d) => d.dwelling !== undefined && getCreature(d.dwelling).tier === 6,
      )!;
      expect(isKeyBuilding(top), f).toBe(true);
      for (const d of defs.filter((x) => x.drill !== undefined))
        expect(isKeyBuilding(d), `${f} ${d.id}`).toBe(false);
    }
  });

  it("saves for the Slayers' Lodge instead of building a Drill or the Keep", () => {
    // Two days short: nothing else is built (a longer wait may put up what
    // it spares, bead bzc.324.2, adventure-ai-iteration6.test.ts).
    const s = beforeLodge({ gold: 23000, wood: 50, ore: 50, essence: 30 });
    const choice = chooseBuild(s, s.towns["t0"]!);
    expect(choice.build).toBeNull();
    expect(choice.saving?.id).toBe("slayers-lodge");
  });

  it("builds it once the gold is there", () => {
    const s = beforeLodge({ gold: 26000, wood: 50, ore: 50, essence: 30 });
    expect(chooseBuild(s, s.towns["t0"]!).build).toBe("slayers-lodge");
  });

  it("buys the missing essence at the market instead of stalling", () => {
    const s = beforeLodge({ gold: 40000, wood: 50, ore: 50, essence: 5 });
    const choice = chooseBuild(s, s.towns["t0"]!);
    expect(choice.saving?.id).toBe("slayers-lodge");
    expect(tradeFor(s, 0, choice.saving!)).toEqual({
      type: "trade",
      give: "gold",
      amount: 10 * 600,
      get: "essence",
    });
  });
});
