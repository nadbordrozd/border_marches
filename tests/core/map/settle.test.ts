/**
 * Broad biomes (bead border_marches-bzc.186): the last pass over a map's
 * ground (gen/settle.ts) smooths its borders and leaves no small region of
 * one ground inside another, without touching anything else.
 */
import { describe, expect, it } from "vitest";
import {
  DEFAULT_GEN_CONFIG,
  generateMapWithInfo,
  type GenerateOptions,
} from "../../../src/core/map/generate.ts";
import { keptGround, settleGround } from "../../../src/core/map/gen/settle.ts";
import { NAMED_MAPS, buildNamedMap } from "../../../src/core/map/named.ts";
import { OBJECT_TYPES } from "../../../src/data/objectTypes.ts";
import type { ObjectTypeId } from "../../../src/data/objectTypes.ts";
import type { GameMap, MapCell, Terrain } from "../../../src/core/map/types.ts";
import { HEAVY_TIMEOUT } from "../../timeouts.ts";

const CFG = DEFAULT_GEN_CONFIG.terrain.settle;
const BIOMES: ReadonlySet<Terrain> = new Set([
  "volcanic",
  "snow",
  "sand",
  "frosting",
  "swamp",
]);

/**
 * The 4-connected regions of one land ground that touch another one, with
 * `reefs` counted as water.
 */
function enclaves(
  map: GameMap,
  reefs: ReadonlySet<number> = new Set(),
): Array<{ terrain: Terrain; cells: number[] }> {
  const { width: w, height: h } = map;
  const ground = map.cells.map((c, i) => (reefs.has(i) ? "water" : c.terrain));
  const seen = new Uint8Array(ground.length);
  const out: Array<{ terrain: Terrain; cells: number[] }> = [];
  ground.forEach((terrain, s) => {
    if (terrain === "water" || seen[s] === 1) return;
    seen[s] = 1;
    const cells = [s];
    let other = false;
    for (let k = 0; k < cells.length; k++) {
      const i = cells[k] as number;
      const x = i % w;
      const y = (i - x) / w;
      for (const [dx, dy] of [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ] as const) {
        if (x + dx < 0 || x + dx >= w || y + dy < 0 || y + dy >= h) continue;
        const j = (y + dy) * w + x + dx;
        if (ground[j] === terrain) {
          if (seen[j] === 1) continue;
          seen[j] = 1;
          cells.push(j);
        } else if (ground[j] !== "water") other = true;
      }
    }
    if (other) out.push({ terrain, cells });
  });
  return out;
}

const small = (map: GameMap, reefs?: ReadonlySet<number>): string[] =>
  enclaves(map, reefs)
    .filter((r) => r.cells.length < CFG.minPatch)
    .map((r) => `${r.terrain} ${r.cells.length} at ${r.cells[0]}`);

/** A map of grass with `at` cells of another ground. */
function field(
  size: number,
  at: ReadonlyArray<[number, number, number, number, Terrain]>,
): GameMap {
  const cells: MapCell[] = Array.from({ length: size * size }, () => ({
    terrain: "grass" as Terrain,
    obstacle: "none" as const,
    road: false,
  }));
  for (const [x0, y0, w, h, terrain] of at)
    for (let y = y0; y < y0 + h; y++)
      for (let x = x0; x < x0 + w; x++)
        cells[y * size + x] = { terrain, obstacle: "none", road: false };
  return { width: size, height: size, seed: 1, cells, objects: [], zones: [] };
}

const count = (map: GameMap, terrain: Terrain): number =>
  map.cells.filter((c) => c.terrain === terrain).length;

describe("settleGround on hand-built ground", () => {
  it("swallows a small patch and keeps a broad one", () => {
    const map = field(30, [
      [3, 3, 4, 4, "steppe"],
      [15, 0, 15, 30, "badlands"],
    ]);
    settleGround(map, CFG);
    expect(count(map, "steppe")).toBe(0);
    expect(count(map, "badlands")).toBeGreaterThan(420);
    expect(small(map)).toEqual([]);
  });

  it("removes one-cell tongues from a ragged border", () => {
    const map = field(30, [[15, 0, 15, 30, "steppe"]]);
    for (let y = 1; y < 29; y += 3)
      map.cells[y * 30 + 14] = {
        terrain: "steppe",
        obstacle: "none",
        road: false,
      };
    // Without the bend, so the border stays on its line.
    settleGround(map, { ...CFG, bend: 0 });
    for (let y = 0; y < 30; y++)
      expect(map.cells[y * 30 + 14]?.terrain, `row ${y}`).toBe("grass");
  });

  it("leaves water, obstacles and roads, and changes only the ground", () => {
    const map = field(20, [
      [0, 0, 4, 20, "water"],
      [10, 10, 2, 2, "steppe"],
    ]);
    map.cells[10 * 20 + 10] = {
      terrain: "steppe",
      obstacle: "forest",
      road: false,
    };
    map.cells[11 * 20 + 11] = {
      terrain: "steppe",
      obstacle: "none",
      road: true,
    };
    settleGround(map, CFG);
    expect(count(map, "water")).toBe(80);
    expect(count(map, "steppe")).toBe(0);
    expect(map.cells[10 * 20 + 10]?.obstacle).toBe("forest");
    expect(map.cells[11 * 20 + 11]?.road).toBe(true);
  });

  it("lets an islet of one ground stay small, and joins one of two", () => {
    const map = field(20, [
      [0, 0, 20, 20, "water"],
      [2, 2, 3, 3, "steppe"],
      [10, 10, 6, 4, "grass"],
      [14, 10, 2, 4, "steppe"],
    ]);
    settleGround(map, CFG);
    expect(count(map, "steppe")).toBe(9);
    expect(count(map, "grass")).toBe(24);
  });

  it("grows a patch round a biome's site instead of removing it", () => {
    const map = field(30, [[10, 10, 3, 3, "swamp"]]);
    map.objects.push({
      id: "witchs-hut-1",
      kind: "site",
      x: 11,
      y: 11,
      footprint: { w: 1, h: 1 },
      blocked: [],
      data: { type: "witchs-hut" },
    });
    expect([...keptGround(map)]).toEqual([11 * 30 + 11]);
    settleGround(map, CFG);
    expect(map.cells[11 * 30 + 11]?.terrain).toBe("swamp");
    expect(count(map, "swamp")).toBe(CFG.minPatch);
    expect(small(map)).toEqual([]);
  });

  it("leaves painted cells and the sea reefs as they are", () => {
    const map = field(20, [
      [3, 3, 2, 2, "steppe"],
      [0, 10, 20, 10, "water"],
      [5, 14, 2, 2, "wasteland"],
    ]);
    const painted = [3 * 20 + 3];
    const reefs = [14 * 20 + 5, 14 * 20 + 6, 15 * 20 + 5, 15 * 20 + 6];
    settleGround(map, { ...CFG, minPatch: 1 }, { painted, reefs });
    expect(map.cells[3 * 20 + 3]?.terrain).toBe("steppe");
    for (const i of reefs) expect(map.cells[i]?.terrain).toBe("wasteland");
  });
});

describe("broad biomes on generated maps", { timeout: HEAVY_TIMEOUT }, () => {
  const runs: Array<[number, GenerateOptions]> = [];
  for (let seed = 1; seed <= 8; seed++)
    for (const size of ["S", "SM", "M"] as const) runs.push([seed, { size }]);
  for (let seed = 1; seed <= 3; seed++) runs.push([seed, { size: "L" }]);
  runs.push([1, { size: "XL" }]);
  for (const water of ["coast", "inland", "islands"] as const)
    for (let seed = 1; seed <= 3; seed++)
      runs.push([seed, { size: "M", water }]);

  const options = (o: GenerateOptions): GenerateOptions => ({
    ...o,
    decorations: false,
  });

  it("leaves no small patch of one ground inside another", () => {
    for (const [seed, o] of runs) {
      const { map, info } = generateMapWithInfo(seed, options(o));
      expect(
        small(map, new Set(info.sea?.reefs)),
        `seed ${seed} ${o.size} ${o.water ?? "none"}`,
      ).toEqual([]);
    }
  });

  it("moves nothing: only the ground of land cells differs", () => {
    for (const [seed, o] of runs.filter(([s]) => s <= 2)) {
      // Lava (bead bzc.183) lies on the settled volcanic ground, so it is
      // left out: no area is ever big enough here.
      const noLava = {
        waters: {
          lava: { ...DEFAULT_GEN_CONFIG.waters.lava, minRegion: Infinity },
        },
        // Nor the first fights (bead bzc.321.5): they are placed by the
        // movement cost of the settled ground, and may clear a wood's cell.
        litter: { firstFights: [] },
      };
      const { map, info } = generateMapWithInfo(seed, {
        ...options(o),
        config: noLava,
      });
      const { map: raw } = generateMapWithInfo(seed, {
        ...options(o),
        config: noLava,
        settle: false,
      });
      const label = `seed ${seed} ${o.size} ${o.water ?? "none"}`;
      const shape = (m: GameMap): string =>
        m.cells
          .map((c) => `${c.terrain === "water"}${c.obstacle}${c.road}${c.deep}`)
          .join();
      expect(shape(map), label).toBe(shape(raw));
      // Furnishing comes after, so compare where the raw map's objects are.
      const where = new Set(map.objects.map((x) => `${x.id}@${x.x},${x.y}`));
      for (const x of raw.objects)
        if (x.kind === "town" || x.kind === "mine")
          expect(where.has(`${x.id}@${x.x},${x.y}`), label).toBe(true);
      // A biome's sites that stood on it still do.
      for (const x of raw.objects) {
        const type = x.data["type"] as ObjectTypeId | undefined;
        const listed = type && OBJECT_TYPES[type]?.terrain;
        if (listed?.length !== 1 || !BIOMES.has(listed[0] as Terrain)) continue;
        const i = x.y * raw.width + x.x;
        if (raw.cells[i]?.terrain !== listed[0]) continue;
        expect(map.cells[i]?.terrain, `${label} ${x.id}`).toBe(listed[0]);
      }
      for (const i of info.sea?.reefs ?? [])
        expect(map.cells[i]?.terrain, label).toBe(raw.cells[i]?.terrain);
    }
  });

  it("holds on the named maps", () => {
    for (const def of NAMED_MAPS) {
      // Saltglass's reefs and painted spit: tests/core/map/saltglass.test.ts.
      if (def.gen?.water !== undefined) continue;
      expect(small(buildNamedMap(def)), def.id).toEqual([]);
    }
  });
});
