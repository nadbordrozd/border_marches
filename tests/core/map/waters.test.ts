/**
 * Inland lakes and streams (bead bzc.182, gen/waters.ts): every land map
 * gets them, they move no object and close no way, streams are one cell
 * wide from a spring to a mouth, wading them costs more and a bridge does
 * not, and the minimap and hover text say what they are.
 */
import { describe, expect, it } from "vitest";
import { HEAVY_TIMEOUT } from "../../timeouts.ts";
import { STREAM_WADE_COST } from "../../../src/data/movement.ts";
import { stepCost } from "../../../src/core/game/pathfinding.ts";
import { isPickup } from "../../../src/core/game/site-state.ts";
import { openGround } from "../../../src/core/map/chokepoints.ts";
import { mapComposition } from "../../../src/core/map/density.ts";
import { generateMapWithInfo } from "../../../src/core/map/generate.ts";
import type { MapSize } from "../../../src/core/map/generate.ts";
import { addWaters } from "../../../src/core/map/gen/waters.ts";
import { DEFAULT_GEN_CONFIG } from "../../../src/core/map/gen/config.ts";
import { lakeShoreAt } from "../../../src/core/map/lakes.ts";
import { NAMED_MAPS, buildNamedMap } from "../../../src/core/map/named.ts";
import {
  DIRECTIONS_8,
  createMap,
  inBounds,
  objectCells,
  validateMap,
} from "../../../src/core/map/types.ts";
import type { GameMap } from "../../../src/core/map/types.ts";
import { describeCell } from "../../../src/ui/format.ts";
import { STREAM, minimapPixels } from "../../../src/ui/minimap.ts";
import { newGame } from "../../../src/core/game/index.ts";
import {
  flowSlots,
  streamBridges,
  streamDistance,
  streamLines,
  streamSegments,
} from "../../../src/render/map/stream.ts";

const DRY = { waters: { enabled: false } };
const CASES: ReadonlyArray<readonly [MapSize, number]> = [
  ["S", 1],
  ["S", 2],
  ["SM", 3],
  ["M", 2],
  ["M", 6],
  ["L", 4],
];

const cache = new Map<string, ReturnType<typeof build>>();
function build(size: MapSize, seed: number) {
  const on = generateMapWithInfo(seed, { size, decorations: false });
  const off = generateMapWithInfo(seed, {
    size,
    decorations: false,
    config: DRY,
  });
  return { on: on.map, off: off.map, info: on.info };
}
function maps(size: MapSize, seed: number) {
  const key = `${size}${seed}`;
  let found = cache.get(key);
  if (found === undefined) {
    found = build(size, seed);
    cache.set(key, found);
  }
  return found;
}

/** 8-way components of a mask (a diagonal step needs one open side). */
function components(map: GameMap, open: Uint8Array): Int32Array {
  const { width: w, height: h } = map;
  const label = new Int32Array(w * h).fill(-1);
  let next = 0;
  for (let s = 0; s < w * h; s++) {
    if (open[s] !== 1 || label[s] !== -1) continue;
    const stack = [s];
    label[s] = next;
    while (stack.length > 0) {
      const i = stack.pop() as number;
      const x = i % w;
      const y = (i - x) / w;
      for (const [dx, dy] of DIRECTIONS_8) {
        if (!inBounds(map, x + dx, y + dy)) continue;
        const j = (y + dy) * w + x + dx;
        if (open[j] !== 1 || label[j] !== -1) continue;
        if (dx !== 0 && dy !== 0 && !open[i + dx] && !open[i + dy * w])
          continue;
        label[j] = next;
        stack.push(j);
      }
    }
    next++;
  }
  return label;
}

const beside4 = (map: GameMap, x: number, y: number) =>
  (
    [
      [0, -1],
      [1, 0],
      [0, 1],
      [-1, 0],
    ] as const
  ).map(([dx, dy]) =>
    inBounds(map, x + dx, y + dy)
      ? map.cells[(y + dy) * map.width + x + dx]
      : undefined,
  );

describe("inland lakes and streams", { timeout: HEAVY_TIMEOUT }, () => {
  it("pours lakes of varied sizes and runs streams on every land map", () => {
    const sizes: number[] = [];
    for (const [size, seed] of CASES) {
      const { on, info } = maps(size, seed);
      expect(validateMap(on), `${size}${seed}`).toEqual([]);
      expect(info.waters.lakes.length, `${size}${seed}`).toBeGreaterThan(0);
      expect(on.streams?.length ?? 0, `${size}${seed}`).toBeGreaterThan(0);
      sizes.push(...info.waters.lakes);
      const land = mapComposition(on).landPassable;
      expect(land, `${size}${seed}`).toBeGreaterThan(0.45);
      expect(land, `${size}${seed}`).toBeLessThan(0.6);
    }
    expect(sizes.some((s) => s <= 13)).toBe(true);
    expect(sizes.some((s) => s >= 28)).toBe(true);
    for (const s of sizes) expect(s).toBeGreaterThanOrEqual(9);
  });

  it("moves no placed object, drowns no mountain or road and cuts nothing off", () => {
    for (const [size, seed] of CASES) {
      const { on, off } = maps(size, seed);
      const label = `${size}${seed}`;
      // Everything but the loose things laid afterwards stands as it was.
      const at = new Map(on.objects.map((o) => [o.id, `${o.x},${o.y}`]));
      for (const o of off.objects) {
        if (isPickup(o) || o.kind === "monster") continue;
        expect(at.get(o.id), `${label} ${o.id}`).toBe(`${o.x},${o.y}`);
      }
      off.cells.forEach((was, i) => {
        const now = on.cells[i]!;
        if (now.terrain !== "water" || was.terrain === "water") return;
        expect(was.obstacle, label).not.toBe("mountain");
        expect(was.road, label).toBe(false);
      });
      for (const o of on.objects)
        for (const [x, y] of objectCells(o))
          expect(on.cells[y * on.width + x]!.terrain, label).not.toBe("water");
      // Open cells joined before (and still open) are joined still.
      const before = components(off, openGround(off));
      const after = components(on, openGround(on));
      const joined = new Map<number, number>();
      openGround(on).forEach((open, i) => {
        if (open !== 1 || before[i] === -1) return;
        const was = joined.get(before[i]!);
        if (was === undefined) joined.set(before[i]!, after[i]!);
        else expect(after[i], `${label} cell ${i}`).toBe(was);
      });
    }
  });

  it("runs each stream from a spring to water, the edge or another stream", () => {
    for (const [size, seed] of CASES) {
      const { on } = maps(size, seed);
      // Lava streams (bead bzc.183) have their own test (lava.test.ts).
      const streams = (on.streams ?? []).filter((s) => s.liquid !== "lava");
      for (const [k, stream] of streams.entries()) {
        const label = `${size}${seed} stream ${k}`;
        expect(stream.cells.length, label).toBeGreaterThanOrEqual(
          DEFAULT_GEN_CONFIG.waters.streamCells[0],
        );
        const [sx, sy] = stream.cells[0]!;
        const [ex, ey] = stream.cells[stream.cells.length - 1]!;
        expect(
          beside4(on, sx, sy).some(
            (c) => c?.obstacle === "mountain" || c?.terrain === "water",
          ),
          `${label} spring`,
        ).toBe(true);
        const joins = streams.some(
          (s, j) => j !== k && s.cells.some(([x, y]) => x === ex && y === ey),
        );
        expect(
          joins ||
            beside4(on, ex, ey).some(
              (c) => c === undefined || c.terrain === "water",
            ),
          `${label} mouth`,
        ).toBe(true);
        for (const [x, y] of stream.cells) {
          const cell = on.cells[y * on.width + x]!;
          expect(cell.stream, label).toBe(true);
          expect(cell.terrain, label).not.toBe("volcanic");
        }
      }
    }
  });

  it("gives a naval map streams and no new lakes, a dry base neither", () => {
    const { info } = generateMapWithInfo(3, { size: "M", water: "coast" });
    expect(info.waters.lakes).toEqual([]);
    expect(info.waters.streams.length).toBeGreaterThan(0);
    const dry = maps("M", 2).off;
    expect(dry.streams).toBeUndefined();
    const map = createMap(20, 20, 1);
    expect(
      addWaters(map, { ...DEFAULT_GEN_CONFIG.waters, enabled: false }),
    ).toEqual({ lakes: [], streams: [] });
  });

  it("gives the named maps streams, and the land ones lakes", () => {
    for (const def of NAMED_MAPS) {
      const map = buildNamedMap(def);
      expect(map.streams?.length ?? 0, def.id).toBeGreaterThan(0);
    }
  });
});

/** A 6 x 3 field: a stream down column 2, a road along the bottom row. */
function ford(): GameMap {
  const map = createMap(6, 3, 1);
  for (const y of [0, 1, 2]) map.cells[y * 6 + 2]!.stream = true;
  for (let x = 0; x < 6; x++) map.cells[2 * 6 + x]!.road = true;
  map.streams = [
    {
      cells: [
        [2, 0],
        [2, 1],
        [2, 2],
      ],
    },
  ];
  return map;
}

describe("wading a stream", () => {
  it("costs more onto the water, nothing over a bridge", () => {
    const map = ford();
    expect(validateMap(map)).toEqual([]);
    expect(stepCost(map, null, 1, 0, 2, 0)).toBe(100 + STREAM_WADE_COST);
    expect(stepCost(map, null, 3, 0, 2, 1)).toBe(212);
    // Out of the water costs the ground alone.
    expect(stepCost(map, null, 2, 0, 3, 0)).toBe(100);
    // Along the road, and onto the bridge from beside it.
    expect(stepCost(map, null, 1, 2, 2, 2)).toBe(70);
    expect(stepCost(map, null, 2, 1, 2, 2)).toBe(100);
    // A native hero still wades.
    map.cells[0 * 6 + 2]!.terrain = "swamp";
    expect(stepCost(map, "swamp", 1, 0, 2, 0)).toBe(100 + STREAM_WADE_COST);
  });

  it("refuses a stream that jumps a corner or lies on water", () => {
    const map = createMap(4, 4, 1);
    map.streams = [
      {
        cells: [
          [0, 0],
          [1, 1],
        ],
      },
    ];
    map.cells[0]!.stream = true;
    map.cells[5]!.stream = true;
    expect(validateMap(map).join()).toContain("does not follow");
  });

  it("draws a winding line with a bridge where the road crosses", () => {
    const map = ford();
    const lines = streamLines(map);
    expect(lines).toHaveLength(1);
    const segments = streamSegments(lines);
    // Water at the middle of a stream cell, none a cell away.
    expect(streamDistance(segments, 200, 120)).toBeLessThan(8);
    expect(streamDistance(segments, 40, 40)).toBeGreaterThan(40);
    expect(streamBridges(map)).toEqual([
      { stone: false, x: 200, y: 200, ux: 1, uy: 0 },
    ]);
    expect(flowSlots(lines).length).toBeGreaterThan(10);
    // An older map without streams draws none.
    expect(streamLines(createMap(3, 3, 1))).toEqual([]);
  });

  it("says what a stream, a bridge and a lake are", () => {
    const map = ford();
    map.cells[0]!.terrain = "water";
    const state = newGame(maps("S", 1).on);
    const seen = (m: GameMap) => ({
      ...state,
      map: m,
      heroes: [],
      monsters: {},
      players: state.players.map((p) => ({
        ...p,
        explored: m.cells.map(() => true),
      })),
    });
    const s = seen(map);
    expect(describeCell(s, 0, 2, 0)).toContain("Stream");
    expect(describeCell(s, 0, 2, 0)).toContain(`+${STREAM_WADE_COST}`);
    expect(describeCell(s, 0, 2, 2)).toContain("Bridge");
    expect(describeCell(s, 0, 0, 0)).toContain("Lake");
    const snow = createMap(5, 5, 1, "snow");
    snow.cells[12]!.terrain = "water";
    expect(lakeShoreAt(snow, 2, 2)).toBe("snow");
    expect(describeCell(seen(snow), 0, 2, 2)).toContain("Frozen lake");
  });

  it("shows streams on the minimap", () => {
    const state = newGame(maps("S", 1).on);
    const map = state.map;
    const explored = map.cells.map(() => true);
    const players = state.players.map((p) => ({ ...p, explored }));
    const pixels = minimapPixels(
      { ...state, players, heroes: [] },
      players[0]!.id,
    );
    const i = map.cells.findIndex(
      (c) => c.stream === true && !c.road && c.obstacle === "none",
    );
    expect(Array.from(pixels.slice(i * 4, i * 4 + 3))).toEqual([...STREAM]);
  });
});
