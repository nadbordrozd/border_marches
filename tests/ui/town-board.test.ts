// The board of the Build window (bead border_marches-bzc.322.14): every
// building of every people in its place, the state the rules give it, and
// the whole road to a locked one. The pictures, the presses and the words'
// room are checked in tests/ui/town-check.mjs --part=rooms.
import { describe, expect, it } from "vitest";
import { buildStatus } from "../../src/core/game/index.ts";
import type { GameState } from "../../src/core/game/index.ts";
import { RESOURCE_IDS } from "../../src/data/economy.ts";
import { playableFactions, townTree } from "../../src/data/factions.ts";
import type { BuildingId } from "../../src/data/types.ts";
import {
  boardGroups,
  boardTiles,
  tileWords,
  type BoardTile,
} from "../../src/ui/town-board.ts";
import {
  firstChoice,
  roadCost,
  roadTo,
  type BuildTone,
} from "../../src/ui/town-hall.ts";
import { field, gameOn, town } from "../core/game/helpers.ts";
import { navalGame, STRAIT } from "../core/game/naval-helpers.ts";

const FACTIONS = playableFactions().map((f) => f.id);
/** What every town starts with: the cheapest dwelling too. */
const startOf = (faction: string): BuildingId[] => {
  const tree = townTree(faction)!;
  const first = tree.order.find((b) => tree.buildings[b]!.dwelling);
  return ["village-hall", "tavern", ...(first === undefined ? [] : [first])];
};

function at(
  faction: string,
  {
    buildings = startOf(faction),
    gold = 90000,
    rest = 90,
    coast = false,
  }: {
    buildings?: readonly BuildingId[];
    gold?: number;
    rest?: number;
    coast?: boolean;
  } = {},
): GameState {
  const s = coast
    ? navalGame(STRAIT, [town("t", 2, 5, 0)], [], 3, 6)
    : gameOn(field(16, 9), [town("t", 6, 5, 0)], 1, 1);
  const t = s.towns["t"]!;
  Object.assign(t, { faction, buildings: [...buildings], builtToday: false });
  s.players[0]!.resources = { gold, wood: rest, ore: rest, essence: rest };
  return s;
}
const groupsOf = (s: GameState) => boardGroups(s, s.towns["t"]!);
const tilesOf = (s: GameState) => boardTiles(groupsOf(s));
const tileOf = (s: GameState, id: BuildingId): BoardTile =>
  tilesOf(s).find((t) => t.stages.includes(id))!;

describe.each(FACTIONS)("the board of %s", (faction) => {
  const tree = townTree(faction)!;
  const harbour = (b: BuildingId) => tree.buildings[b]!.harbour !== undefined;

  it("has every building this town can have, once", () => {
    const all = (s: GameState) =>
      tilesOf(s)
        .flatMap((t) => t.stages)
        .sort();
    expect(all(at(faction, { coast: true }))).toEqual([...tree.order].sort());
    expect(all(at(faction))).toEqual(
      tree.order.filter((b) => !harbour(b)).sort(),
    );
  });

  it("fits its places: three to a half row, six creatures by tier", () => {
    const groups = groupsOf(at(faction, { coast: true }));
    expect(groups.map((g) => [g.id, g.places.length])).toEqual([
      ["town", 3],
      ["economy", 3],
      ["dwellings", 6],
      ["specials", 3],
      ["harbour", 3],
    ]);
    // A Drill hangs under the dwelling of its creature.
    for (const { tile, drill } of groups[2]!.places)
      if (drill !== null)
        expect(tree.buildings[drill.building]!.drill!.creature).toBe(
          tree.buildings[tile.building]!.dwelling,
        );
  });

  it("says of each what the rules say", () => {
    const half = [
      ...startOf(faction),
      ...tree.order.filter((b) => !harbour(b)).slice(0, 9),
    ];
    for (const s of [
      at(faction, { coast: true }),
      at(faction, { buildings: half }),
      at(faction, { buildings: half, gold: 1500, rest: 4 }),
      at(faction, { buildings: tree.order, coast: true }),
    ]) {
      const tone: Partial<Record<string, BuildTone>> = {
        ok: "can",
        resources: "short",
        requirements: "locked",
        keystone: "locked",
        built: "built",
      };
      for (const t of tilesOf(s)) {
        const status = buildStatus(s, "t", t.building);
        expect([t.building, t.line.tone]).toEqual([t.building, tone[status]]);
        expect(t.short.length > 0).toBe(status === "resources");
        // Never more words than the tile has room for.
        expect(tileWords(t).length, tileWords(t)).toBeLessThanOrEqual(19);
      }
    }
  });

  it("lists the whole road to every building in an order that works", () => {
    const s = at(faction);
    const start = startOf(faction);
    for (const id of tree.order) {
      const road = roadTo(s.towns["t"]!, id);
      if (start.includes(id)) {
        expect(road).toEqual([]);
        continue;
      }
      expect(road.at(-1)).toBe(id);
      expect(new Set(road).size).toBe(road.length);
      const up = new Set<BuildingId>(start);
      for (const b of road) {
        for (const r of tree.buildings[b]!.requires)
          expect(up.has(r), `${b} needs ${r}`).toBe(true);
        up.add(b);
      }
      for (const r of RESOURCE_IDS)
        expect(roadCost(faction, road)[r] ?? 0).toBe(
          road.reduce((n, b) => n + (tree.buildings[b]!.cost[r] ?? 0), 0),
        );
    }
  });
});

describe("a tile", () => {
  it("offers the next level and keeps what stands", () => {
    const s = at("humans", { buildings: ["village-hall", "town-hall"] });
    expect(tileOf(s, "village-hall")).toMatchObject({
      building: "city-hall",
      stands: "town-hall",
      line: { tone: "locked" },
    });
  });

  it("says in few words what it waits for", () => {
    const words = (s: GameState, id: BuildingId) => tileWords(tileOf(s, id));
    expect(words(at("humans"), "town-hall")).toBe("Build today");
    expect(words(at("humans"), "barracks")).toBe("Needs Palisade");
    expect(words(at("humans"), "slayers-lodge")).toBe("Needs 2 buildings");
    // Too long with "Needs": the padlock says it.
    expect(words(at("dwarves"), "gyro-hangar")).toBe("Riveted Palisade");
    expect(tileOf(at("humans", { gold: 100 }), "town-hall").short).toEqual([
      { resource: "gold", amount: 2400 },
    ]);
  });

  it("is tomorrow's once the town has built", () => {
    const s = at("humans");
    s.towns["t"]!.builtToday = true;
    expect(tileOf(s, "town-hall").line.tone).toBe("wait");
    expect(tilesOf(s).some((t) => t.line.tone === "can")).toBe(false);
  });
});

it("adds up the newcomer's sum for the Tyrant's Lair", () => {
  const s = at("lost-world");
  const road = roadTo(s.towns["t"]!, "tyrants-lair");
  expect(road).toEqual([
    "fort-1",
    "raptor-pen",
    "horn-grounds",
    "spitter-nest",
    "spirit-lodge",
    "tyrants-lair",
  ]);
  expect(roadCost("lost-world", road)).toEqual({
    gold: 46000,
    wood: 98,
    ore: 15,
    essence: 27,
  });
});

it("opens a finished town on its highest hall", () => {
  const s = at("humans", { buildings: townTree("humans")!.order });
  expect(firstChoice(s, s.towns["t"]!)).toBe("city-hall");
});
