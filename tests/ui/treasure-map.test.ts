/**
 * The treasure map (bead bzc.325.2): what it shows with one, half and all
 * of its pieces, and the pixel work of its torn, inked land.
 */
import { describe, expect, it } from "vitest";
import {
  newGame,
  obeliskCount,
  treasureArea,
  type GameState,
} from "../../src/core/game/index.ts";
import { buildNamedMap, NAMED_MAPS } from "../../src/core/map/named.ts";
import { inkLand, scraps, tornGrid, tornPieces } from "../../src/ui/ink-map.ts";
import {
  LAND_CELLS,
  mapmakersObjects,
  treasureModel,
} from "../../src/ui/treasure-map.ts";

const def = NAMED_MAPS.find((d) => d.id === "keepers-toll")!;
const base = newGame(buildNamedMap(def), {
  seed: 11,
  players: def.factions.map((faction, i) => ({
    kind: i === 0 ? ("human" as const) : ("ai" as const),
    faction,
  })),
});

/** The game with `n` obelisks visited by the player. */
function found(n: number): GameState {
  const s = structuredClone(base);
  s.map.objects
    .filter((o) => o.data["type"] === "obelisk")
    .slice(0, n)
    .forEach((o) => {
      s.sites[o.id] = { players: [0], seen: [0] };
    });
  return s;
}

describe("treasureModel", () => {
  const all = obeliskCount(base);
  const middle = (LAND_CELLS * LAND_CELLS - 1) / 2;

  it("is nothing before the first piece", () => {
    expect(treasureModel(found(0), 0)).toBeNull();
  });

  it("grows by a piece at each obelisk and keeps the old ones", () => {
    let before = new Map<number, number>();
    for (let n = 1; n <= all; n++) {
      const m = treasureModel(found(n), 0, true)!;
      for (const [cell, share] of before)
        expect(m.pieces.get(cell)).toBe(share);
      expect(m.fresh.length).toBe(m.pieces.size - before.size);
      expect(m.fresh.length).toBeGreaterThan(0);
      expect(m.fresh.every((c) => !before.has(c))).toBe(true);
      expect(m.pieces.has(middle)).toBe(n === all);
      expect(m.whole).toBe(n === all);
      before = new Map(m.pieces);
    }
    expect(before.size).toBe(LAND_CELLS * LAND_CELLS);
  });

  it("has nothing falling when it is opened again", () => {
    expect(treasureModel(found(2), 0)!.fresh).toEqual([]);
  });

  it("says so when somebody dug the Keystone up", () => {
    const s = found(all);
    const key = s.map.objects.find(
      (o) => o.data["type"] === "buried-keystone",
    )!;
    s.collected.push(key.id);
    const m = treasureModel(s, 0)!;
    expect(m.gone).toBe(true);
    expect(m.words).toMatch(/gone/);
  });

  it("draws no buried thing, monster or pickup", () => {
    const { x, y } = treasureArea(base)!;
    expect(x).toBeTypeOf("number");
    expect(y).toBeTypeOf("number");
    const kinds = new Set(mapmakersObjects(base).map((o) => o.kind));
    for (const secret of ["buried", "monster", "pickup", "artifact"] as const)
      expect(kinds.has(secret)).toBe(false);
    expect(kinds.has("town")).toBe(true);
  });
});

describe("the ink", () => {
  it("draws dark lines dark on light paper, and leaves the void open", () => {
    const w = 60;
    const land = new Uint8ClampedArray(w * w * 4).fill(255);
    for (let i = 0; i < w * w; i++) {
      const line = i % w === 30;
      land.set(line ? [30, 40, 20, 255] : [120, 160, 80, 255], i * 4);
    }
    land[3] = 0;
    const ink = inkLand(land, w, w);
    const light = (i: number): number => ink[i * 4]! + ink[i * 4 + 1]!;
    expect(light(30 * w + 30)).toBeLessThan(light(30 * w + 10) / 2);
    expect(ink[3]).toBe(0);
    expect(ink[7]).toBe(255);
  });

  it("tears pieces that fit: together they cover what the whole does", () => {
    const grid = tornGrid(3, 20, 14, 5);
    const land = new Uint8ClampedArray(60 * 60 * 4).fill(200);
    const filled = (cells: number[]): number[] => {
      const px = tornPieces(grid, land, new Map(cells.map((c) => [c, 1])));
      return [...px.keys()].filter((i) => i % 4 === 3 && px[i]! > 0);
    };
    const parts = [0, 1, 2, 3, 4, 5, 6, 7, 8].map((c) => filled([c]));
    expect(parts.every((p) => p.length > 150)).toBe(true);
    const together = parts.flat();
    expect(new Set(together).size).toBe(together.length);
    expect(together.sort((a, b) => a - b)).toEqual(
      filled([0, 1, 2, 3, 4, 5, 6, 7, 8]),
    );
  });

  it("lets neighbours fall as one scrap, not over the edge of a row", () => {
    expect(scraps([0, 1, 7, 20], 7)).toEqual([[0, 1, 7], [20]]);
    expect(scraps([6, 7], 7)).toEqual([[6], [7]]);
  });
});
