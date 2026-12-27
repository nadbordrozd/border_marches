/**
 * Sea reefs (bead border_marches-bzc.176): a naval map's strait reefs are
 * found from its shape, planned as water and drawn as rocks standing in it;
 * land mountains, an island's own coast among them, stay mountains.
 */
import { describe, expect, it } from "vitest";
import { HEAVY_TIMEOUT } from "../timeouts.ts";
import { CELL_PX } from "../../src/assets/manifest.ts";
import { REEF_ASSETS } from "../../src/assets/reefs.ts";
import { buildNamedMap } from "../../src/core/map/named.ts";
import { createMap } from "../../src/core/map/types.ts";
import type { GameMap, Obstacle, Terrain } from "../../src/core/map/types.ts";
import { mapAssetList } from "../../src/render/map/asset-list.ts";
import { placeReefs, reefCells, reefView } from "../../src/render/map/reefs.ts";
import { planTerrain } from "../../src/render/map/terrain-plan.ts";

const CELL = CELL_PX;
const SIDE = 24;

/**
 * A naval sea with a grey island (open ground behind a coastal range) in the
 * west, a green island in the east and a two-wide reef down the middle.
 */
function sea(naval = true): GameMap {
  const map = createMap(SIDE, SIDE, 5, "water");
  if (naval) map.naval = true;
  const paint = (
    x0: number,
    y0: number,
    w: number,
    h: number,
    terrain: Terrain,
    obstacle: Obstacle = "none",
  ): void => {
    for (let y = y0; y < y0 + h; y += 1)
      for (let x = x0; x < x0 + w; x += 1)
        map.cells[y * SIDE + x] = { terrain, obstacle, road: false };
  };
  paint(1, 4, 7, 10, "wasteland");
  // The grey island's own mountains along its east coast.
  paint(5, 4, 3, 10, "wasteland", "mountain");
  paint(17, 4, 6, 10, "grass");
  paint(21, 4, 2, 10, "grass", "mountain");
  // The reef, with a wooded rock in it.
  paint(12, 0, 2, SIDE, "wasteland", "mountain");
  paint(12, 20, 1, 1, "wasteland", "forest");
  return map;
}

const at = (x: number, y: number): number => y * SIDE + x;
const column = (reef: Uint8Array, x: number, y0: number, y1: number) =>
  Array.from({ length: y1 - y0 }, (_, k) => reef[at(x, y0 + k)]);

describe("finding reefs", () => {
  it("takes the rock strip in the sea, mountain and wood alike", () => {
    const reef = reefCells(sea());
    expect(column(reef, 12, 0, SIDE)).toEqual(Array(SIDE).fill(1));
    expect(column(reef, 13, 0, SIDE)).toEqual(Array(SIDE).fill(1));
    expect(reef.reduce((n, v) => n + v, 0)).toBe(2 * SIDE);
  });

  it("leaves an island's coastal mountains and other land rock", () => {
    const reef = reefCells(sea());
    for (let y = 4; y < 14; y += 1) {
      for (const x of [5, 6, 7, 21, 22]) expect(reef[at(x, y)]).toBe(0);
    }
  });

  it("finds nothing on a dry map", () => {
    expect(reefCells(sea(false)).includes(1)).toBe(false);
    const dry = sea(false);
    expect(reefView(dry)).toBe(dry);
    expect(placeReefs(dry).rocks).toEqual([]);
  });
});

describe("drawing reefs", () => {
  it("plans the reef as water, without peaks or sand, and keeps the map", () => {
    const map = sea();
    const before = structuredClone(map);
    const plan = planTerrain(map);
    expect(map).toEqual(before);
    const water = plan.base.kind[at(0, 0)];
    for (let y = 0; y < SIDE; y += 1) {
      expect(plan.base.kind[at(12, y)]).toBe(water);
      expect(plan.base.coast[at(12, y)]).toBe(0);
      expect(plan.peakField.rock[at(12, y)]).toBe(0);
    }
    // The grey island keeps its range.
    expect(plan.peakField.rock[at(6, 8)]).toBe(1);
  });

  it("stands rocks in every reef cell and nowhere else", () => {
    const map = sea();
    const field = placeReefs(map);
    const reef = reefCells(map);
    for (let i = 0; i < SIDE * SIDE; i += 1)
      expect(field.byCell[i] !== undefined).toBe(reef[i] === 1);
    for (const rock of field.rocks) {
      expect(rock.baseX).toBeGreaterThan(11 * CELL);
      expect(rock.baseX).toBeLessThan(15 * CELL);
      // Low: a rock never rises half a cell above its own.
      expect(rock.y).toBeGreaterThan(-CELL / 2);
    }
    expect(placeReefs(sea())).toEqual(field);
    const kinds = new Set(field.rocks.map((r) => r.kind));
    expect([...kinds].sort()).toEqual(["cluster", "stack", "stub"]);
    // No cluster twice side by side.
    const main = (x: number, y: number): string | undefined =>
      field.byCell[at(x, y)]?.find((r) => r.kind !== "stub")?.key;
    for (let y = 0; y < SIDE; y += 1) {
      const key = main(12, y);
      if (key === undefined) continue;
      expect(main(13, y)).not.toBe(key);
      if (y > 0) expect(main(12, y - 1)).not.toBe(key);
    }
  });

  it("loads every rock with the map's images", () => {
    const keys = new Set(mapAssetList().map((a) => a.key));
    for (const asset of REEF_ASSETS) expect(keys.has(asset.key)).toBe(true);
  });
});

describe("the Saltglass Isles", { timeout: HEAVY_TIMEOUT }, () => {
  it("draws the strait reefs as reefs and the reef island's range as land", () => {
    const map = buildNamedMap("saltglass-isles");
    const reef = reefCells(map);
    const cell = (x: number, y: number): number => reef[y * map.width + x] ?? 0;
    // Rock the named map lays in its closed channels, and a generated reef.
    for (const [x, y] of [
      [28, 47],
      [37, 44],
      [43, 30],
      [0, 49],
    ] as const)
      expect({ x, y, reef: cell(x, y) }).toEqual({ x, y, reef: 1 });
    // The grey mountains on the island east of the southern reef.
    for (const [x, y] of [
      [40, 56],
      [41, 56],
      [40, 53],
    ] as const) {
      expect(map.cells[y * map.width + x]?.obstacle).toBe("mountain");
      expect({ x, y, reef: cell(x, y) }).toEqual({ x, y, reef: 0 });
    }
  });
});
