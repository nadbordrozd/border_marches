/**
 * Streams on the adventure map (bead bzc.182), drawn in code and painted
 * with the ground (ground.ts): a narrow winding ribbon of bright shallow
 * water with pebbles showing through and low banks of the ground beside it,
 * so it reads as something to wade (a lake is broad, plain and shored). A
 * road crosses on a little plank bridge. This is the pure part.
 *
 * A stream's cells are 4-connected; its line runs through the middles of
 * the steps between them (so a slanting run is straight, not a staircase),
 * is rounded off and set wandering a little, but runs true through a
 * bridge. It is narrow at its spring, wider at its mouth, and reaches into
 * the mountain it rises from, the water it meets or the map's edge.
 *
 * The look is a palette ({@link STREAM_LOOK}) and per-ground banks; lava
 * (bead bzc.183, lava.ts) pours along the same lines in its own colours.
 */
import { CELL_PX } from "../../assets/manifest";
import type { GroundTerrain } from "../../assets/manifest";
import type { GameMap, MapCell, MapStream } from "../../core/map/types";
import { hash4, hashUnit } from "./hash";

const CELL = CELL_PX;

type Rgb = readonly [number, number, number];

export const STREAM_LOOK = {
  /** Half-width of the water at the spring and at the mouth, world px. */
  halfSpring: 6.5,
  halfMouth: 10.5,
  /** How far the line wanders off its course, world px. */
  wander: 7,
  /** Mixed into the water tile: shallow water is light. */
  shallow: [126, 196, 228] as Rgb,
  shallowMix: 0.3,
  /** The darker rim of the water and its width. */
  rim: [48, 108, 148] as Rgb,
  rimWidth: 1.8,
  /** Stones under the water: lit and shaded. */
  pebble: [182, 170, 138] as Rgb,
  pebbleShade: [72, 96, 108] as Rgb,
  /** Width of the bank, world px. */
  bank: 3.6,
} as const;

/** What runs in a stream. */
export type StreamLiquid = "water" | "lava";

/** A lava stream is a touch narrower than a water stream, px half-width. */
export const LAVA_HALF = { spring: 7.5, mouth: 9.5 } as const;

const liquidOf = (s: MapStream): StreamLiquid => s.liquid ?? "water";

/** Whether a cell is part of a lake (or sea) of the liquid. */
const inBody = (cell: MapCell | undefined, liquid: StreamLiquid): boolean =>
  liquid === "lava" ? cell?.obstacle === "lava" : cell?.terrain === "water";

/** The bank beside a stream (and the shore of a lake) on each ground. */
export const BANK: Readonly<
  Record<GroundTerrain, { readonly dry: Rgb; readonly wet: Rgb }>
> = {
  grass: { dry: [150, 128, 80], wet: [108, 92, 62] },
  jungle: { dry: [132, 108, 72], wet: [92, 78, 54] },
  steppe: { dry: [190, 162, 104], wet: [148, 124, 82] },
  badlands: { dry: [190, 140, 96], wet: [138, 98, 68] },
  wasteland: { dry: [150, 140, 124], wet: [104, 96, 86] },
  volcanic: { dry: [96, 82, 78], wet: [66, 56, 54] },
  snow: { dry: [234, 244, 252], wet: [164, 196, 226] },
  sand: { dry: [230, 210, 148], wet: [178, 162, 112] },
  frosting: { dry: [250, 224, 214], wet: [208, 162, 190] },
  swamp: { dry: [104, 94, 58], wet: [72, 68, 44] },
};

/** One straight piece of a stream's line, world px. */
export interface StreamSegment {
  readonly ax: number;
  readonly ay: number;
  readonly cx: number;
  readonly cy: number;
  readonly length: number;
  /** Half-width of the water at its start and end. */
  readonly wa: number;
  readonly wb: number;
}

/** A point of a stream's line with its half-width. */
export interface StreamPoint {
  readonly x: number;
  readonly y: number;
  readonly half: number;
}

const centre = (x: number, y: number): [number, number] => [
  x * CELL + CELL / 2,
  y * CELL + CELL / 2,
];

/**
 * Where a stream's end reaches beyond its end cell: into its liquid's lake
 * (or sea) beside it, else to the map's edge, else (a spring) into a
 * mountain.
 */
function reachBeyond(
  map: GameMap,
  [x, y]: readonly [number, number],
  spring: boolean,
  liquid: StreamLiquid,
): [number, number] | null {
  const [px, py] = centre(x, y);
  const sides = [
    [0, -1],
    [1, 0],
    [0, 1],
    [-1, 0],
  ] as const;
  const cellOf = (dx: number, dy: number) =>
    x + dx < 0 || y + dy < 0 || x + dx >= map.width || y + dy >= map.height
      ? undefined
      : map.cells[(y + dy) * map.width + x + dx];
  for (const [dx, dy] of sides)
    if (inBody(cellOf(dx, dy), liquid))
      return [px + dx * CELL * 0.8, py + dy * CELL * 0.8];
  if (!spring) {
    for (const [dx, dy] of sides)
      if (cellOf(dx, dy) === undefined)
        return [px + dx * CELL * 0.6, py + dy * CELL * 0.6];
  }
  if (spring) {
    // The mountain to the north first: the water comes down out of it.
    for (const [dx, dy] of sides)
      if (cellOf(dx, dy)?.obstacle === "mountain")
        return [px + dx * CELL * 0.6, py + dy * CELL * 0.6];
  }
  return null;
}

/** Each smoothed line of `liquid`'s streams, spring to mouth. */
export function streamLines(
  map: GameMap,
  liquid: StreamLiquid = "water",
): StreamPoint[][] {
  const out: StreamPoint[][] = [];
  const streams = (map.streams ?? []).filter((s) => liquidOf(s) === liquid);
  const wide =
    liquid === "lava"
      ? LAVA_HALF
      : { spring: STREAM_LOOK.halfSpring, mouth: STREAM_LOOK.halfMouth };
  streams.forEach((stream, index) => {
    const cells = stream.cells;
    const first = cells[0];
    const last = cells[cells.length - 1];
    if (first === undefined || last === undefined) return;
    const course: [number, number][] = [];
    const before = reachBeyond(map, first, true, liquid);
    if (before !== null) course.push(before);
    course.push(centre(...first));
    for (let k = 0; k + 1 < cells.length; k++) {
      const a = centre(...(cells[k] as [number, number]));
      const b = centre(...(cells[k + 1] as [number, number]));
      course.push([(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]);
    }
    course.push(centre(...last));
    // A mouth on another stream (its cell is shared) ends there.
    const joins = streams.some(
      (s, j) =>
        j !== index && s.cells.some(([x, y]) => x === last[0] && y === last[1]),
    );
    const after = joins ? null : reachBeyond(map, last, false, liquid);
    if (after !== null) course.push(after);
    // Catmull-Rom through the course, sampled about every 5 px.
    const smooth: [number, number][] = [];
    const at = (k: number): [number, number] =>
      course[Math.max(0, Math.min(course.length - 1, k))] as [number, number];
    for (let k = 0; k + 1 < course.length; k++) {
      const p0 = at(k - 1);
      const p1 = at(k);
      const p2 = at(k + 1);
      const p3 = at(k + 2);
      const steps = Math.max(
        1,
        Math.round(Math.hypot(p2[0] - p1[0], p2[1] - p1[1]) / 5),
      );
      for (let n = 0; n < steps; n++) {
        const t = n / steps;
        const f = (c: 0 | 1): number =>
          0.5 *
          (2 * p1[c] +
            (p2[c] - p0[c]) * t +
            (2 * p0[c] - 5 * p1[c] + 4 * p2[c] - p3[c]) * t * t +
            (3 * p1[c] - p0[c] - 3 * p2[c] + p3[c]) * t * t * t);
        smooth.push([f(0), f(1)]);
      }
    }
    smooth.push(at(course.length - 1));
    // Bridges: where the line must run true.
    const bridges = cells
      .filter(([x, y]) => map.cells[y * map.width + x]?.road === true)
      .map(([x, y]) => centre(x, y));
    let s = 0;
    const lengths = smooth.map((p, k) => {
      const prev = smooth[k - 1];
      if (prev !== undefined) s += Math.hypot(p[0] - prev[0], p[1] - prev[1]);
      return s;
    });
    const total = Math.max(1, s);
    const phase = hashUnit(first[0], first[1], 0x57e) * Math.PI * 2;
    out.push(
      smooth.map(([x, y], k) => {
        const along = lengths[k] ?? 0;
        const prev = smooth[k - 1] ?? [x, y];
        const next = smooth[k + 1] ?? [x, y];
        const dx = next[0] - prev[0];
        const dy = next[1] - prev[1];
        const len = Math.hypot(dx, dy) || 1;
        const nearBridge = bridges.reduce(
          (least, [bx, by]) =>
            Math.min(least, (Math.hypot(x - bx, y - by) - 20) / 50),
          1,
        );
        const ends = Math.min(1, along / 60, (total - along) / 60);
        const off =
          STREAM_LOOK.wander *
          Math.max(0, Math.min(nearBridge, ends)) *
          (0.7 * Math.sin(along / 23 + phase) +
            0.45 * Math.sin(along / 11.3 + phase * 2.3));
        const half =
          wide.spring +
          (wide.mouth - wide.spring) * (along / total) +
          0.9 * Math.sin(along / 9 + phase * 1.7);
        return { x: x - (dy / len) * off, y: y + (dx / len) * off, half };
      }),
    );
  });
  return out;
}

/** The straight pieces of every stream's line. */
export function streamSegments(
  lines: readonly (readonly StreamPoint[])[],
): StreamSegment[] {
  const out: StreamSegment[] = [];
  for (const line of lines) {
    for (let k = 0; k + 1 < line.length; k++) {
      const a = line[k] as StreamPoint;
      const b = line[k + 1] as StreamPoint;
      const cx = b.x - a.x;
      const cy = b.y - a.y;
      const length = Math.hypot(cx, cy);
      if (length < 1e-6) continue;
      out.push({
        ax: a.x,
        ay: a.y,
        cx,
        cy,
        length,
        wa: a.half,
        wb: b.half,
      });
    }
  }
  return out;
}

/** Furthest a stream colours a pixel from its line, world px. */
export const STREAM_REACH = STREAM_LOOK.halfMouth + 1 + STREAM_LOOK.bank;

/**
 * Signed distance (px) from the water's edge at pixel (wx, wy) to the
 * nearest of `segments`: negative in the water.
 */
export function streamDistance(
  segments: readonly StreamSegment[],
  wx: number,
  wy: number,
): number {
  let best = Infinity;
  const px = wx + 0.5;
  const py = wy + 0.5;
  for (const s of segments) {
    const t = Math.max(
      0,
      Math.min(
        1,
        ((px - s.ax) * s.cx + (py - s.ay) * s.cy) / (s.length * s.length),
      ),
    );
    const d =
      Math.hypot(px - s.ax - s.cx * t, py - s.ay - s.cy * t) -
      (s.wa + (s.wb - s.wa) * t);
    if (d < best) best = d;
  }
  return best;
}

/** A stone in the stream's bed at (wx, wy): 0 none, 1 lit, 2 its shade. */
export function pebbleAt(wx: number, wy: number): 0 | 1 | 2 {
  const size = 11;
  const gx = Math.floor(wx / size);
  const gy = Math.floor(wy / size);
  const h = hash4(gx, gy, 0x9eb, 0x31);
  if (h % 100 >= 46) return 0;
  const wide = 2 + ((h >>> 24) % 2);
  const ox = wide + ((h >>> 8) % (size - 2 * wide));
  const oy = 2 + ((h >>> 16) % (size - 4));
  const dx = wx - gx * size - ox;
  const dy = wy - gy * size - oy;
  // A flat rounded stone, lit on top, shaded under.
  if (dy === -1 && Math.abs(dx) < wide) return 1;
  if (dy === 0 && Math.abs(dx) <= wide) return 1;
  if (dy === 1 && Math.abs(dx) < wide) return 2;
  return 0;
}

// ---------------------------------------------------------------- bridges

/**
 * A little bridge (planks over water, stone over lava): its middle and the
 * unit heading of its road.
 */
export interface Bridge {
  /** Stone, over a lava stream (bead bzc.183). */
  readonly stone: boolean;
  readonly x: number;
  readonly y: number;
  readonly ux: number;
  readonly uy: number;
}

/** Half the bridge's length along the road, and half its width. */
export const BRIDGE = { length: 22, width: 11 } as const;

/** Where a road crosses a stream. */
export function streamBridges(map: GameMap): Bridge[] {
  const out: Bridge[] = [];
  const road = (x: number, y: number): boolean =>
    x >= 0 &&
    y >= 0 &&
    x < map.width &&
    y < map.height &&
    map.cells[y * map.width + x]?.road === true;
  map.cells.forEach((cell, i) => {
    if (!cell.road || cell.stream !== true) return;
    const x = i % map.width;
    const y = Math.floor(i / map.width);
    // Along the road's own links: straight first, then slanting.
    const heading = (
      [
        [1, 0],
        [0, 1],
        [1, 1],
        [1, -1],
      ] as const
    )
      .map(([dx, dy]) => ({
        dx,
        dy,
        score:
          (Number(road(x + dx, y + dy)) + Number(road(x - dx, y - dy))) *
          (dx !== 0 && dy !== 0 ? 1 : 1.5),
      }))
      .reduce((best, d) => (d.score > best.score ? d : best));
    const len = Math.hypot(heading.dx, heading.dy);
    const [px, py] = centre(x, y);
    out.push({
      stone: cell.molten === true,
      x: px,
      y: py,
      ux: heading.dx / len,
      uy: heading.dy / len,
    });
  });
  return out;
}

export type BridgePixel = "none" | "plank" | "gap" | "rail" | "shadow";

/** What a bridge draws at pixel (wx, wy). */
export function bridgeAt(b: Bridge, wx: number, wy: number): BridgePixel {
  const dx = wx + 0.5 - b.x;
  const dy = wy + 0.5 - b.y;
  const along = dx * b.ux + dy * b.uy;
  const across = dy * b.ux - dx * b.uy;
  if (Math.abs(along) > BRIDGE.length) return "none";
  const side = Math.abs(across);
  if (side > BRIDGE.width + 2.5) return "none";
  if (side > BRIDGE.width) return "shadow";
  if (side > BRIDGE.width - 2.5) return "rail";
  if (Math.abs(along) > BRIDGE.length - 2) return "rail";
  return (((along + BRIDGE.length) % 5) + 5) % 5 < 1.2 ? "gap" : "plank";
}

export const BRIDGE_COLOURS: Readonly<
  Record<Exclude<BridgePixel, "none" | "shadow">, Rgb>
> = {
  plank: [170, 122, 70],
  gap: [104, 70, 40],
  rail: [84, 54, 32],
};

// ------------------------------------------------------------------ flow

export const FLOW = {
  /** Spacing of the slots along a stream, px. */
  spacing: 6,
  /** The pattern repeats every so many px; a lit streak is this long. */
  period: 66,
  lit: 18,
  /** px per second downstream. */
  speed: 26,
  colour: "rgba(232, 248, 255, 0.72)",
} as const;

/** A pixel pair of moving light on a stream, world px. */
export interface FlowSlot {
  readonly x: number;
  readonly y: number;
  /** Distance along its stream, px. */
  readonly s: number;
}

/**
 * The slots of light on every stream: two broken threads either side of
 * the middle, each offset along the water.
 */
export function flowSlots(
  lines: readonly (readonly StreamPoint[])[],
): FlowSlot[] {
  const out: FlowSlot[] = [];
  for (const line of lines) {
    let s = 0;
    let next = 0;
    for (let k = 0; k + 1 < line.length; k++) {
      const a = line[k] as StreamPoint;
      const b = line[k + 1] as StreamPoint;
      const length = Math.hypot(b.x - a.x, b.y - a.y);
      while (length > 0 && next <= s + length) {
        const t = (next - s) / length;
        const side = Math.floor(next / FLOW.period) % 2 === 0 ? 1 : -1;
        const aside = (side * a.half) / 3;
        out.push({
          x: Math.round(a.x + (b.x - a.x) * t - ((b.y - a.y) / length) * aside),
          y: Math.round(a.y + (b.y - a.y) * t + ((b.x - a.x) / length) * aside),
          s: next,
        });
        next += FLOW.spacing;
      }
      s += length;
    }
  }
  return out;
}

/** Whether a flow slot is lit at time `t` ms (0: the still picture). */
export function flowLit(
  slot: FlowSlot,
  t: number,
  speed: number = FLOW.speed,
): boolean {
  const at = slot.s - (t / 1000) * speed;
  return ((at % FLOW.period) + FLOW.period) % FLOW.period < FLOW.lit;
}
