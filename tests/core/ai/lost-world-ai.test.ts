/**
 * The adventure AI's Lost World (FACTION_LOST_WORLD.md section 12, bead
 * bzc.216) on small fixed states: the first-week opening, the Amber Pit
 * and the Stamping Ground in the build order, the wander range and the
 * classes' magic leaning.
 */
import { describe, expect, it } from "vitest";
import { buildQueue, chooseBuild } from "../../../src/core/ai/index.ts";
import {
  OPENINGS,
  SPECIAL_RANK,
  buildingRank,
} from "../../../src/core/ai/economy.ts";
import {
  WANDER_DAYS,
  leansToMagic,
} from "../../../src/core/ai/adventure-ai.ts";
import { townTree } from "../../../src/data/factions.ts";
import type { BuildingDef, Resources } from "../../../src/data/types.ts";
import { newGame } from "../../../src/core/game/index.ts";
import type { GameState, TownState } from "../../../src/core/game/index.ts";
import { build } from "../../../src/core/game/town.ts";
import { registerSpells } from "../../../src/core/magic/index.ts";
import { buildMap, field, heroStart, ok, town } from "../game/helpers.ts";

registerSpells();

const RICH = { gold: 100000, wood: 500, ore: 500, essence: 100 };

function lostWorld(): GameState {
  return newGame(
    buildMap(field(16, 5), [town("t0", 0, 2, 0), heroStart(1, 2, 0)]),
    { players: [{ kind: "ai", faction: "lost-world" }] },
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

const at = (t: TownState, id: string): number =>
  buildQueue(t).findIndex((d) => d.id === id);

function def(faction: string, id: string): BuildingDef {
  const d = townTree(faction as never)?.buildings[id];
  if (d === undefined) throw new Error(`${faction} has no ${id}`);
  return d;
}

describe("the Big Rock's build order", () => {
  it("opens with the Spitter Nest, Town Hall, Log Palisade and Raptor Pen", () => {
    expect(OPENINGS["lost-world"]).toEqual([
      "spitter-nest",
      "town-hall",
      "fort-1",
      "raptor-pen",
    ]);
    let s = funds(lostWorld(), RICH);
    expect(s.towns["t0"]!.faction).toBe("lost-world");
    const built: string[] = [];
    for (let day = 1; day <= 4; day++) {
      const choice = chooseBuild({ ...s, day }, s.towns["t0"]!);
      expect(choice.build).not.toBeNull();
      built.push(choice.build as string);
      s = ok(build({ ...s, day }, "t0", choice.build as string)).state;
      s = withTown(s, { builtToday: false });
    }
    expect(built).toEqual(OPENINGS["lost-world"]);
  });

  it("ranks the Amber Pit with the income buildings, the Stamping Ground before the Tyrant's Lair", () => {
    expect(SPECIAL_RANK["amber-pit"]).toBe(SPECIAL_RANK["deep-shaft"]);
    expect(buildingRank(def("lost-world", "amber-pit"))).toBe(
      buildingRank(def("humans", "tithe-barn")),
    );
    const t = lostWorld().towns["t0"]!;
    expect(at(t, "marketplace")).toBeLessThan(at(t, "amber-pit"));
    expect(at(t, "amber-pit")).toBeLessThan(at(t, "resource-silo"));
    expect(at(t, "horn-grounds")).toBeLessThan(at(t, "stamping-ground"));
    expect(at(t, "stamping-ground")).toBeLessThan(at(t, "tyrants-lair"));
  });

  it("other factions' specials keep their ranks", () => {
    expect(buildingRank(def("humans", "tithe-barn"))).toBe(52);
    expect(buildingRank(def("candy", "larder"))).toBe(45);
    expect(buildingRank(def("dwarves", "deep-shaft"))).toBe(52);
    expect(buildingRank(def("dwarves", "repair-yard"))).toBe(62);
  });

  const built = (extra: string[]): GameState => {
    const s0 = lostWorld();
    return funds(
      withTown(s0, {
        buildings: [
          ...s0.towns["t0"]!.buildings,
          ...OPENINGS["lost-world"]!,
          ...extra,
        ],
      }),
      RICH,
    );
  };

  it("builds the Amber Pit once the Marketplace stands", () => {
    const s = built([
      "city-hall",
      "spirit-lodge",
      "marketplace",
      "magic-guild-1",
      "horn-grounds",
    ]);
    expect(chooseBuild({ ...s, day: 20 }, s.towns["t0"]!).build).toBe(
      "amber-pit",
    );
  });

  it("builds the Stamping Ground once the Horn Grounds stand, before the Tyrant's Lair", () => {
    const s = built([
      "city-hall",
      "spirit-lodge",
      "marketplace",
      "magic-guild-1",
      "horn-grounds",
      "amber-pit",
      "resource-silo",
    ]);
    expect(chooseBuild({ ...s, day: 20 }, s.towns["t0"]!).build).toBe(
      "stamping-ground",
    );
  });
});

describe("the Lost World's adventure play", () => {
  it("ranges two days from home in the first weeks", () => {
    expect(WANDER_DAYS["lost-world"]).toBe(2);
  });

  it("the Beastcaller leans to magic (the guild moves up), the Chieftain does not", () => {
    const h = lostWorld().heroes[0]!;
    expect(leansToMagic({ ...h, heroClass: "beastcaller" })).toBe(true);
    expect(leansToMagic({ ...h, heroClass: "chieftain", skills: [] })).toBe(
      false,
    );
  });
});
