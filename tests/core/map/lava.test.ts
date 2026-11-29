/**
 * Lava lakes and streams (bead bzc.183, gen/waters.ts): irregular lakes on
 * volcanic ground that block like a wall and close no way, passable streams
 * that cost more than water's (none over a bridge), and their minimap
 * colours and hover text. Maps without volcanic ground are untouched.
 */
import { describe, expect, it } from "vitest";
import { HEAVY_TIMEOUT } from "../../timeouts.ts";
import { LAVA_FORD_COST } from "../../../src/data/movement.ts";
import { newGame } from "../../../src/core/game/index.ts";
import { stepCost } from "../../../src/core/game/pathfinding.ts";
import { openGround } from "../../../src/core/map/chokepoints.ts";
import { generateMapWithInfo } from "../../../src/core/map/generate.ts";
import type { MapSize } from "../../../src/core/map/generate.ts";
import { DEFAULT_GEN_CONFIG } from "../../../src/core/map/gen/config.ts";
import { addLava } from "../../../src/core/map/gen/waters.ts";
import { buildNamedMap } from "../../../src/core/map/named.ts";
import {
  DIRECTIONS_8,
  createMap,
  inBounds,
  isPassable,
  makeCell,
  objectCells,
  validateMap,
} from "../../../src/core/map/types.ts";
import type { GameMap } from "../../../src/core/map/types.ts";
import { describeCell } from "../../../src/ui/format.ts";
import { LAVA, LAVA_STREAM, minimapPixels } from "../../../src/ui/minimap.ts";
import {
  LAVA_GROUP,
  lavaDepth,
  lavaTexture,
} from "../../../src/render/map/lava.ts";
import { streamBridges, streamLines } from "../../../src/render/map/stream.ts";
import { isHot } from "../../../src/render/map/terrain-motion.ts";

/** Maps with volcanic ground (the generator rolls it on some seeds). */
const CASES: ReadonlyArray<readonly [MapSize, number]> = [
  ["S", 4],
  ["M", 5],
  ["M", 15],
  ["L", 5],
];

const NO_LAVA = {
  waters: { lava: { ...DEFAULT_GEN_CONFIG.waters.lava, minRegion: Infinity } },
};

const cache = new Map<string, ReturnType<typeof build>>();
function build(size: MapSize, seed: number) {
  const on = generateMapWithInfo(seed, { size, decorations: false });
  const off = generateMapWithInfo(seed, {
    size,
    decorations: false,
    config: NO_LAVA,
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

const lavaStreams = (map: GameMap) =>
  (map.streams ?? []).filter((s) => s.liquid === "lava");

describe("lava lakes and streams", { timeout: HEAVY_TIMEOUT }, () => {
  it("pours lakes and streams on volcanic ground", () => {
    for (const [size, seed] of CASES) {
      const { on, info } = maps(size, seed);
      const label = `${size}${seed}`;
      expect(validateMap(on), label).toEqual([]);
      expect(info.lava.lakes.length, label).toBeGreaterThan(0);
      for (const cells of info.lava.lakes)
        expect(cells, label).toBeGreaterThanOrEqual(6);
      expect(lavaStreams(on).length, label).toBe(info.lava.streams.length);
      for (const cell of on.cells)
        if (cell.obstacle === "lava" || cell.molten === true)
          expect(cell.terrain, label).toBe("volcanic");
    }
  });

  it("blocks like a wall, moves no object and cuts nothing off", () => {
    for (const [size, seed] of CASES) {
      const { on, off } = maps(size, seed);
      const label = `${size}${seed}`;
      for (const cell of on.cells)
        if (cell.obstacle === "lava") expect(isPassable(cell)).toBe(false);
      for (const o of on.objects)
        for (const [x, y] of objectCells(o))
          expect(on.cells[y * on.width + x]!.obstacle, label).not.toBe("lava");
      const at = new Map(on.objects.map((o) => [o.id, `${o.x},${o.y}`]));
      for (const o of off.objects)
        if (o.kind === "town" || o.kind === "mine")
          expect(at.get(o.id), `${label} ${o.id}`).toBe(`${o.x},${o.y}`);
      off.cells.forEach((was, i) => {
        if (on.cells[i]!.obstacle !== "lava") return;
        expect(was.road, label).toBe(false);
        expect(was.terrain, label).toBe("volcanic");
      });
      const before = components(off, openGround(off));
      const after = components(on, openGround(on));
      const joined = new Map<number, number>();
      openGround(on).forEach((open, i) => {
        if (open !== 1 || before[i] === -1) return;
        const was = joined.get(before[i]!);
        if (was === undefined) joined.set(before[i]!, after[i]!);
        else expect(after[i], `${label} cell ${i}`).toBe(was);
      });
      // Every mountain left still stands in a 2x2 block if it did before.
      const W = on.width;
      const square = (m: GameMap, x: number, y: number): boolean =>
        [
          [0, 0],
          [-1, 0],
          [0, -1],
          [-1, -1],
        ].some(([ox = 0, oy = 0]) =>
          [
            [0, 0],
            [1, 0],
            [0, 1],
            [1, 1],
          ].every(
            ([dx = 0, dy = 0]) =>
              inBounds(m, x + ox + dx, y + oy + dy) &&
              m.cells[(y + oy + dy) * W + x + ox + dx]!.obstacle === "mountain",
          ),
        );
      on.cells.forEach((cell, i) => {
        if (cell.obstacle !== "mountain") return;
        const x = i % W;
        const y = Math.floor(i / W);
        if (off.cells[i]!.obstacle === "mountain" && square(off, x, y))
          expect(square(on, x, y), `${label} rock ${x},${y}`).toBe(true);
      });
    }
  });

  it("runs each stream from a mountain or a lake to a lake, edge or stream", () => {
    let seen = 0;
    for (const [size, seed] of CASES) {
      const { on } = maps(size, seed);
      const streams = lavaStreams(on);
      for (const [k, stream] of streams.entries()) {
        seen++;
        const label = `${size}${seed} lava stream ${k}`;
        const beside = ([x, y]: [number, number]) =>
          [
            [0, -1],
            [1, 0],
            [0, 1],
            [-1, 0],
          ].map(([dx = 0, dy = 0]) =>
            inBounds(on, x + dx, y + dy)
              ? on.cells[(y + dy) * on.width + x + dx]
              : undefined,
          );
        expect(
          beside(stream.cells[0]!).some(
            (c) => c?.obstacle === "mountain" || c?.obstacle === "lava",
          ),
          `${label} spring`,
        ).toBe(true);
        const [ex, ey] = stream.cells[stream.cells.length - 1]!;
        const joins = streams.some(
          (s, j) => j !== k && s.cells.some(([x, y]) => x === ex && y === ey),
        );
        expect(
          joins ||
            beside([ex, ey]).some(
              (c) => c === undefined || c.obstacle === "lava",
            ),
          `${label} mouth`,
        ).toBe(true);
        for (const [x, y] of stream.cells) {
          const cell = on.cells[y * on.width + x]!;
          expect(cell.molten && cell.stream, label).toBe(true);
          // Never beside water or a water stream.
          for (const [dx, dy] of DIRECTIONS_8) {
            if (!inBounds(on, x + dx, y + dy)) continue;
            const near = on.cells[(y + dy) * on.width + x + dx]!;
            expect(near.terrain, label).not.toBe("water");
          }
        }
      }
    }
    expect(seen).toBeGreaterThan(5);
  });

  it("leaves a map without volcanic ground alone", () => {
    const map = createMap(30, 30, 9);
    const before = JSON.stringify(map);
    expect(addLava(map, DEFAULT_GEN_CONFIG.waters)).toEqual({
      lakes: [],
      streams: [],
    });
    expect(JSON.stringify(map)).toBe(before);
  });

  it("pours on the named maps with volcanic areas only", () => {
    for (const id of ["ninefold-landfall", "cartographers-folly"]) {
      const map = buildNamedMap(id);
      expect(
        map.cells.some((c) => c.obstacle === "lava"),
        id,
      ).toBe(true);
      expect(lavaStreams(map).length, id).toBeGreaterThan(0);
    }
    for (const id of ["keepers-toll", "hourglass-marches", "saltglass-isles"]) {
      const map = buildNamedMap(id);
      expect(
        map.cells.some((c) => c.obstacle === "lava"),
        id,
      ).toBe(false);
      expect(lavaStreams(map), id).toEqual([]);
    }
  });
});

/** Volcanic field: a lava stream down column 2, a road along the bottom. */
function ford(): GameMap {
  const map = createMap(8, 3, 1, "volcanic");
  for (const y of [0, 1, 2])
    map.cells[y * 8 + 2] = {
      ...makeCell("volcanic"),
      stream: true,
      molten: true,
    };
  for (let x = 0; x < 8; x++) map.cells[2 * 8 + x]!.road = true;
  for (const y of [0, 1])
    for (const x of [5, 6]) map.cells[y * 8 + x]!.obstacle = "lava";
  map.streams = [
    {
      cells: [
        [2, 0],
        [2, 1],
        [2, 2],
      ],
      liquid: "lava",
    },
  ];
  return map;
}

describe("fording a lava stream", () => {
  it("costs a step more, nothing on the stone bridge", () => {
    const map = ford();
    expect(validateMap(map)).toEqual([]);
    const plain = stepCost(map, null, 0, 0, 1, 0);
    expect(stepCost(map, null, 1, 0, 2, 0)).toBe(plain + LAVA_FORD_COST);
    expect(stepCost(map, null, 1, 2, 2, 2)).toBe(
      stepCost(map, null, 3, 2, 4, 2),
    );
  });

  it("is refused off volcanic ground or without its flag", () => {
    const off = ford();
    off.cells[5]!.terrain = "grass";
    expect(validateMap(off).join()).toContain("lava off volcanic ground");
    const unflagged = ford();
    delete unflagged.cells[2]!.molten;
    expect(validateMap(unflagged).join()).toContain("molten flag");
  });

  it("draws its own line, a stone bridge and a pool with a shore", () => {
    const map = ford();
    expect(streamLines(map)).toEqual([]);
    expect(streamLines(map, "lava")).toHaveLength(1);
    expect(streamBridges(map).map((b) => b.stone)).toEqual([true]);
    const mask = Uint8Array.from(map.cells, (c) =>
      c.obstacle === "lava" ? 1 : 0,
    );
    const pools = { width: map.width, height: map.height, mask };
    // The middle of the lake is deep in the melt, far ground is dry.
    expect(lavaDepth(pools, 6 * 80, 80)).toBeGreaterThan(20);
    expect(lavaDepth(pools, 40, 40)).toBeLessThan(-40);
  });

  it("has a surface that burns: mostly red and orange, never blue", () => {
    const tex = lavaTexture();
    let warm = 0;
    let glowing = 0;
    const n = tex.size * tex.size;
    for (let i = 0; i < n; i++) {
      const [r, g, b] = [0, 1, 2].map((c) => tex.data[i * 3 + c]!) as [
        number,
        number,
        number,
      ];
      expect(r).toBeGreaterThan(b);
      if (isHot(r, g, b)) glowing++;
      if (r > 2 * b) warm++;
    }
    expect(warm / n).toBeGreaterThan(0.9);
    expect(glowing / n).toBeGreaterThan(0.25);
    expect(glowing / n).toBeLessThan(0.75);
    expect(LAVA_GROUP).toBeGreaterThan(3);
  });

  it("names lava, its stream and its bridge, and colours the minimap", () => {
    const state = newGame(buildNamedMap("cartographers-folly"));
    const map = state.map;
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
    const W = map.width;
    const busy = new Set(
      map.objects.flatMap((o) => objectCells(o)).map(([x, y]) => y * W + x),
    );
    const lake = map.cells.findIndex((c) => c.obstacle === "lava");
    const stream = map.cells.findIndex(
      (c, i) => c.molten === true && !c.road && !busy.has(i),
    );
    const pixels = minimapPixels(seen(map), 0);
    const colour = (i: number) => [...pixels.slice(i * 4, i * 4 + 3)];
    expect(colour(lake)).toEqual(LAVA);
    expect(colour(stream)).toEqual(LAVA_STREAM);
    const say = (i: number) =>
      describeCell(seen(map), 0, i % W, Math.floor(i / W));
    expect(say(lake)).toBe("Lava lake\nMolten rock: no way across.");
    expect(say(stream)).toContain("Lava stream");
    expect(say(stream)).toContain(`+${LAVA_FORD_COST} movement`);
    expect(describeCell(seen(ford()), 0, 2, 2)).toContain("Stone bridge");
  });
});
