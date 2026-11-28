/**
 * Sea reefs on the adventure map (bead border_marches-bzc.176,
 * docs/art/classes/reefs.md). A naval map's strait reefs (NAVAL 8.2) are
 * plain wasteland mountain (or forest) cells in the map data; drawn as land
 * they looked like black walls across the sea. This module finds them again
 * ({@link reefCells}), lets the terrain plan see water there
 * ({@link reefView}: no ground, no sand, no peaks), and stands rocks in that
 * water ({@link placeReefs}) with foam round their feet
 * ({@link paintReefWater}). Render only: the map, its rules and its
 * fingerprints are untouched. Everything is a pure function of the map.
 */
import { CELL_PX } from "../../assets/manifest";
import { REEF_ASSETS } from "../../assets/reefs";
import type { ReefAsset, ReefKind } from "../../assets/reefs";
import type { GameMap, MapCell } from "../../core/map/types";
import { borderLevel, cellField, openWaterAt } from "./ground";
import type { GroundLayout } from "./ground";
import { hash4 } from "./hash";

const CELL = CELL_PX;

// ------------------------------------------------------------- detection

/**
 * How a reef is told from land mountains. The map does not record its reefs,
 * so they are read off its shape; the numbers were fitted against the
 * generator's own reef cells on 40 naval maps (about 19 in 20 found, few
 * land cells taken).
 */
export const REEF_DETECT = {
  /** Thin rock: at most this many cells from water to water, straight. */
  thinRun: 3,
  /** ... and at most this many along a diagonal. */
  thinDiagonal: 2,
  /** Rounds of growth into the thick bends and junctions of a reef. */
  grow: 2,
  /** ... into cells with this much water in the 5 x 5 round them. */
  growWater: 11,
  /** A group keeps its reef only with this share of water (not rock) by it. */
  waterShare: 0.75,
  /** Islands maps: under this share of dry zone borders. */
  dryBorders: 0.08,
  /** Leftover rock groups of up to this many cells join the reef by them. */
  scrap: 6,
} as const;

const AROUND: readonly (readonly [number, number])[] = [
  [0, -1],
  [1, -1],
  [1, 0],
  [1, 1],
  [0, 1],
  [-1, 1],
  [-1, 0],
  [-1, -1],
];

/** The four lines through a cell: two straight, two diagonal. */
const AXES: readonly (readonly [number, number])[] = [
  [1, 0],
  [0, 1],
  [1, 1],
  [1, -1],
];

function findReefs(map: GameMap): Uint8Array {
  const { width: w, height: h, cells } = map;
  const n = w * h;
  const reef = new Uint8Array(n);
  if (map.naval !== true) return reef;
  const at = (x: number, y: number): number =>
    x < 0 || y < 0 || x >= w || y >= h ? -1 : y * w + x;
  // Off the map counts as water: a reef runs out over the edge.
  const water = (j: number): boolean => j < 0 || cells[j]?.terrain === "water";
  // Reefs are raised as grey rock (wasteland), mountain or wooded.
  const rock = (j: number): boolean =>
    cells[j]?.terrain === "wasteland" && cells[j]?.obstacle !== "none";
  const open = (j: number): boolean => {
    const c = cells[j];
    return (
      c !== undefined &&
      c.terrain !== "water" &&
      c.obstacle === "none" &&
      c.prop !== true
    );
  };

  // 1. Thin rock with water on both sides.
  const run = (x: number, y: number, dx: number, dy: number): number => {
    for (let k = 1; k <= REEF_DETECT.thinRun; k += 1) {
      const j = at(x + dx * k, y + dy * k);
      if (water(j)) return k - 1;
      if (!rock(j)) break;
    }
    return Infinity;
  };
  for (let i = 0; i < n; i += 1) {
    if (!rock(i)) continue;
    const x = i % w;
    const y = Math.floor(i / w);
    const thin = AXES.some(
      ([dx, dy]) =>
        1 + run(x, y, dx, dy) + run(x, y, -dx, -dy) <=
        (dx !== 0 && dy !== 0 ? REEF_DETECT.thinDiagonal : REEF_DETECT.thinRun),
    );
    if (thin) reef[i] = 1;
  }

  // 2. An Islands map parts its land zones by water, so rock on a zone
  // border was raised out of the sea.
  const zones = map.zones;
  if (zones !== undefined) {
    const border = new Uint8Array(n);
    let all = 0;
    let dry = 0;
    for (let i = 0; i < n; i += 1) {
      const x = i % w;
      const y = Math.floor(i / w);
      for (const [dx, dy] of AROUND) {
        const j = at(x + dx, y + dy);
        if (j < 0 || zones[j] === zones[i]) continue;
        border[i] = 1;
        all += 1;
        if (!water(i) && !water(j) && !rock(i) && !rock(j)) dry += 1;
      }
    }
    if (all > 0 && dry / all < REEF_DETECT.dryBorders)
      for (let i = 0; i < n; i += 1)
        if (rock(i) && border[i] === 1) reef[i] = 1;
  }

  // 3. The thick bends and junctions: rock beside a reef, out at sea and
  // beside no open ground.
  for (let round = 0; round < REEF_DETECT.grow; round += 1) {
    const add: number[] = [];
    for (let i = 0; i < n; i += 1) {
      if (!rock(i) || reef[i] === 1) continue;
      const x = i % w;
      const y = Math.floor(i / w);
      let touches = false;
      let dry = false;
      for (const [dx, dy] of AROUND) {
        const j = at(x + dx, y + dy);
        if (j >= 0 && reef[j] === 1) touches = true;
        if (j >= 0 && open(j)) dry = true;
      }
      if (!touches || dry) continue;
      let wet = 0;
      for (let dy = -2; dy <= 2; dy += 1)
        for (let dx = -2; dx <= 2; dx += 1)
          if (water(at(x + dx, y + dy))) wet += 1;
      if (wet >= REEF_DETECT.growWater) add.push(i);
    }
    for (const i of add) reef[i] = 1;
    if (add.length === 0) break;
  }

  // 4. A group mostly walled in by other grey rock is part of a land range.
  const seen = new Uint8Array(n);
  for (let i = 0; i < n; i += 1) {
    if (reef[i] !== 1 || seen[i] === 1) continue;
    const group = [i];
    seen[i] = 1;
    let wet = 0;
    let land = 0;
    for (let k = 0; k < group.length; k += 1) {
      const c = group[k] ?? 0;
      for (const [dx, dy] of AROUND) {
        const j = at((c % w) + dx, Math.floor(c / w) + dy);
        if (j < 0) continue;
        if (reef[j] === 1) {
          if (seen[j] !== 1) {
            seen[j] = 1;
            group.push(j);
          }
        } else if (water(j)) wet += 1;
        else if (cells[j]?.terrain === "wasteland") land += 1;
      }
    }
    if (wet / Math.max(1, wet + land) < REEF_DETECT.waterShare)
      for (const c of group) reef[c] = 0;
  }

  // 5. Scraps: a few rock cells left beside a reef, with no grey ground to
  // belong to, would stand in it as a lone peak or a dead bush.
  const done = new Uint8Array(n);
  const greyGround = (j: number): boolean =>
    open(j) && cells[j]?.terrain === "wasteland";
  for (let i = 0; i < n; i += 1) {
    if (!rock(i) || reef[i] === 1 || done[i] === 1) continue;
    const group = [i];
    done[i] = 1;
    let beside = false;
    let grounded = false;
    for (let k = 0; k < group.length; k += 1) {
      const c = group[k] ?? 0;
      for (const [dx, dy] of AROUND) {
        const j = at((c % w) + dx, Math.floor(c / w) + dy);
        if (j < 0) continue;
        if (reef[j] === 1) beside = true;
        else if (greyGround(j)) grounded = true;
        else if (rock(j) && done[j] !== 1) {
          done[j] = 1;
          group.push(j);
        }
      }
    }
    if (beside && !grounded && group.length <= REEF_DETECT.scrap)
      for (const c of group) reef[c] = 1;
  }
  return reef;
}

const REEFS = new WeakMap<GameMap, Uint8Array>();

/**
 * 1 per cell (row-major) that is drawn as a sea reef: always 0 off naval
 * maps. Worked out once per map object (its terrain never changes).
 */
export function reefCells(map: GameMap): Uint8Array {
  let out = REEFS.get(map);
  if (out === undefined) {
    out = findReefs(map);
    REEFS.set(map, out);
  }
  return out;
}

/**
 * The map as the terrain art sees it: every reef cell shallow water. The
 * map itself when it has no reef.
 */
export function reefView(map: GameMap): GameMap {
  const reef = reefCells(map);
  if (!reef.includes(1)) return map;
  const cells: MapCell[] = map.cells.map((cell, i) =>
    reef[i] === 1 ? { terrain: "water", obstacle: "none", road: false } : cell,
  );
  return { ...map, cells };
}

// ------------------------------------------------------------- placement

/** One rock standing in the water, world (master) pixels. */
export interface PlacedReef {
  readonly key: string;
  readonly kind: ReefKind;
  /** Top-left of the sprite. */
  readonly x: number;
  readonly y: number;
  readonly w: number;
  readonly h: number;
  /** The middle of its waterline (one row below its lowest pixel). */
  readonly baseX: number;
  readonly baseY: number;
}

export interface ReefField {
  readonly width: number;
  readonly height: number;
  readonly rocks: readonly PlacedReef[];
  /** 1 per reef cell (row-major): the reef bank under the water. */
  readonly cells: Uint8Array;
  /** The rocks of each cell (row-major), for the foam painter. */
  readonly byCell: readonly (readonly PlacedReef[] | undefined)[];
}

export const REEF_LAYOUT = {
  /** Rows of a reef shift left and right of their cells (no grid). */
  brick: 9,
  jitterX: 11,
  /** A cluster's waterline sits this far above its cell's bottom edge. */
  seat: 3,
  /** Every other column sits higher, so pairs never line up in rows ... */
  stagger: 24,
  /** ... and each rock a little higher still. */
  jitterY: 14,
  /**
   * Cells in 100 that show only small rocks, never two beside each other:
   * the rows of a straight reef break up.
   */
  lowShare: 18,
  /** One cell in this many may hold a tall stack ... */
  stackOne: 5,
  /** ... with no other stack this near (cells). */
  stackApart: 3,
  /** Chances in 100 of the two small rocks of a cell. */
  stubChance: [65, 30],
} as const;

const pool = (kind: ReefKind): readonly ReefAsset[] =>
  REEF_ASSETS.filter((a) => a.kind === kind);

/**
 * The rocks of a map's reefs: a cluster (now and then a tall stack) in
 * nearly every reef cell, so the barrier reads, a few cells of small rocks
 * only, and small rocks in the water between; no two clusters within two
 * cells look alike.
 */
export function placeReefs(map: GameMap): ReefField {
  const { width, height } = map;
  const reef = reefCells(map);
  const rocks: PlacedReef[] = [];
  const byCell: (PlacedReef[] | undefined)[] = new Array<
    PlacedReef[] | undefined
  >(width * height).fill(undefined);
  const main: (string | undefined)[] = new Array<string | undefined>(
    width * height,
  ).fill(undefined);
  const stacks: [number, number][] = [];
  const low = new Uint8Array(width * height);
  const clusters = pool("cluster");
  const tall = pool("stack");
  const stubs = pool("stub");

  const place = (
    i: number,
    asset: ReefAsset,
    footX: number,
    footY: number,
  ): void => {
    const x = Math.max(
      0,
      Math.min(width * CELL - asset.w, Math.round(footX - asset.w / 2)),
    );
    const rock: PlacedReef = {
      key: asset.key,
      kind: asset.kind,
      x,
      y: footY - asset.h,
      w: asset.w,
      h: asset.h,
      baseX: x + Math.floor(asset.w / 2),
      baseY: footY,
    };
    rocks.push(rock);
    (byCell[i] ??= []).push(rock);
  };

  const L = REEF_LAYOUT;
  for (let cy = 0; cy < height; cy += 1)
    for (let cx = 0; cx < width; cx += 1) {
      const i = cy * width + cx;
      if (reef[i] !== 1) continue;
      const roll = (salt: number): number => hash4(cx, cy, salt, map.seed);
      const span = (salt: number, by: number): number =>
        (roll(salt) % (2 * by + 1)) - by;
      const stack =
        roll(1) % L.stackOne === 0 &&
        stacks.every(
          ([x, y]) =>
            Math.max(Math.abs(x - cx), Math.abs(y - cy)) > L.stackApart,
        );
      if (stack) stacks.push([cx, cy]);
      if (
        !stack &&
        roll(13) % 100 < L.lowShare &&
        (cx === 0 || low[i - 1] === 0) &&
        (cy === 0 || low[i - width] === 0)
      ) {
        low[i] = 1;
        for (const [k, dx] of [-17, 18].entries())
          place(
            i,
            stubs[roll(14 + k) % stubs.length] as ReefAsset,
            cx * CELL + CELL / 2 + dx + span(16 + k, 6),
            cy * CELL + 34 + 22 * k + span(18 + k, 10),
          );
        continue;
      }
      // A sprite no cluster within two cells (before this one) shows.
      const near = new Set<string>();
      for (let dy = -2; dy <= 0; dy += 1)
        for (let dx = -2; dx <= 2; dx += 1) {
          const x = cx + dx;
          if (x < 0 || x >= width || cy + dy < 0) continue;
          const key = main[(cy + dy) * width + x];
          if (key !== undefined) near.add(key);
        }
      const from = stack ? tall : clusters;
      const first = roll(2) % from.length;
      let asset = from[first] as ReefAsset;
      for (let k = 0; k < from.length; k += 1) {
        const next = from[(first + k) % from.length] as ReefAsset;
        if (!near.has(next.key)) {
          asset = next;
          break;
        }
      }
      main[i] = asset.key;
      const shift = (cy % 2 === 0 ? -1 : 1) * L.brick + span(3, L.jitterX);
      const footX = cx * CELL + CELL / 2 + (stack ? shift >> 1 : shift);
      // A stack sits low in its cell, so it hides no ship behind it.
      const rise = (cx % 2) * L.stagger + (roll(4) % (L.jitterY + 1));
      const footY = (cy + 1) * CELL - L.seat - (stack ? 0 : rise);
      place(i, asset, footX, footY);
      // Small rocks in the water the cluster leaves: one on the side it
      // shifted away from, one in front.
      if (roll(5) % 100 < L.stubChance[0]) {
        const side = shift > 0 ? 10 : CELL - 10;
        place(
          i,
          stubs[roll(6) % stubs.length] as ReefAsset,
          cx * CELL + side + span(7, 5),
          cy * CELL + 26 + (roll(8) % 30),
        );
      }
      if (roll(9) % 100 < L.stubChance[1]) {
        place(
          i,
          stubs[roll(10) % stubs.length] as ReefAsset,
          cx * CELL + CELL / 2 + span(11, 26),
          (cy + 1) * CELL - 2 - (roll(12) % 8),
        );
      }
    }
  return { width, height, rocks, cells: reef, byCell };
}

// ---------------------------------------------------------------- water

/**
 * What the water shows of a reef: the bank under the surface (one ragged
 * shape along the whole reef, with dim specks of coral, weed and stone, so a
 * strait reads as one barrier), and round each rock a broken ripple ring and
 * a band of foam at the waterline.
 */
export const REEF_WATER = {
  bank: [58, 142, 170] as const,
  bankAlpha: 0.34,
  /** The bank's edge: the level of the smooth reef field it runs along. */
  bankLevel: 0.4,
  specks: [
    [196, 128, 172],
    [70, 140, 112],
    [84, 128, 150],
    [214, 150, 118],
  ] as const,
  speckAlpha: 0.7,
  /** Speck cells (8 x 8 px) in 100 that hold one. */
  speckShare: 9,
  ripple: [228, 248, 250] as const,
  rippleAlpha: 0.75,
  foam: [242, 252, 253] as const,
  foamAlpha: 0.95,
} as const;

/** An ellipse round a rock's waterline: centre and radii. */
function ring(rock: PlacedReef): {
  cx: number;
  cy: number;
  rx: number;
  ry: number;
} {
  const small = rock.kind === "stub";
  return {
    cx: rock.baseX,
    cy: rock.baseY - (small ? 3 : 5),
    rx: rock.w / 2 + (small ? 3 : 4),
    ry: small ? 5 : 8,
  };
}

/**
 * Paints the water of the reefs into the RGBA pixels of the world box (x0,
 * y0, w, h), in 2 px blocks, on open water only. A pure function of the
 * world pixel, so chunks and patches agree. The bank goes first, then every
 * ripple, then every foam band, so neighbours never dim each other.
 */
export function paintReefWater(
  field: ReefField,
  layout: GroundLayout,
  x0: number,
  y0: number,
  w: number,
  h: number,
  data: Uint8ClampedArray,
): boolean {
  const near: PlacedReef[] = [];
  const reefNear: [number, number][] = [];
  const c0 = Math.max(0, Math.floor(x0 / CELL) - 1);
  const c1 = Math.min(field.width - 1, Math.floor((x0 + w) / CELL) + 1);
  const r0 = Math.max(0, Math.floor(y0 / CELL) - 1);
  const r1 = Math.min(field.height - 1, Math.floor((y0 + h) / CELL) + 1);
  for (let r = r0; r <= r1; r += 1)
    for (let c = c0; c <= c1; c += 1) {
      if (field.cells[r * field.width + c] !== 1) continue;
      reefNear.push([c, r]);
      near.push(...(field.byCell[r * field.width + c] ?? []));
    }
  if (reefNear.length === 0) return false;
  let painted = false;

  /** Blends one 2 px block (world pixel (wx, wy), even) where it is water. */
  const block = (
    wx: number,
    wy: number,
    colour: readonly [number, number, number],
    alpha: number,
  ): void => {
    if (wx + 1 < x0 || wy + 1 < y0 || wx >= x0 + w || wy >= y0 + h) return;
    if (!openWaterAt(layout, wx + 1, wy + 1, 0)) return;
    for (let dy = 0; dy < 2; dy += 1)
      for (let dx = 0; dx < 2; dx += 1) {
        const px = wx + dx - x0;
        const py = wy + dy - y0;
        if (px < 0 || py < 0 || px >= w || py >= h) continue;
        const o = (py * w + px) * 4;
        for (let c = 0; c < 3; c += 1) {
          const under = data[o + c] ?? 0;
          data[o + c] = under + ((colour[c] ?? 0) - under) * alpha;
        }
        painted = true;
      }
  };
  const fray = (wx: number, wy: number, by: number): number =>
    ((hash4(wx, wy, 0x7ee, 0) % 100) / 100 - 0.5) * by;

  // The bank: every block of the box (and so of the cells round the reef)
  // inside the smooth reef field's wavering contour.
  const xa = Math.floor(x0 / 2) * 2;
  const ya = Math.floor(y0 / 2) * 2;
  for (let wy = ya; wy < y0 + h; wy += 2)
    for (let wx = xa; wx < x0 + w; wx += 2) {
      const f = cellField(
        field.cells,
        field.width,
        field.height,
        wx + 1,
        wy + 1,
      ).f;
      if (f <= 0.1) continue;
      const level =
        REEF_WATER.bankLevel + (borderLevel(wx * 2, wy * 2, 11) - 0.5) * 1.4;
      if (f + fray(wx, wy, 0.07) <= level) continue;
      block(wx, wy, REEF_WATER.bank, REEF_WATER.bankAlpha);
    }
  // Specks on the bank: small dim plus shapes, one per 8 px cell at most.
  for (const [c, r] of reefNear)
    for (let sy = 0; sy < CELL; sy += 8)
      for (let sx = 0; sx < CELL; sx += 8) {
        const wx = c * CELL + sx;
        const wy = r * CELL + sy;
        const roll = hash4(wx, wy, 0x5ec, 1);
        if (roll % 100 >= REEF_WATER.speckShare) continue;
        const colour =
          REEF_WATER.specks[(roll >>> 8) % REEF_WATER.specks.length] ??
          REEF_WATER.specks[0];
        const blocks: [number, number][] = [
          [2, 2],
          [4, 2],
          [2, 4],
          [(roll >>> 12) % 2 === 0 ? 0 : 4, 0],
        ];
        for (const [dx, dy] of blocks)
          block(wx + dx, wy + dy, colour, REEF_WATER.speckAlpha);
      }

  /** Every 2 px block of a rock's grown ellipse that `test` takes. */
  const stamp = (
    rock: PlacedReef,
    grow: { x: number; y: number },
    colour: readonly [number, number, number],
    alpha: number,
    test: (d: number, wx: number, wy: number) => boolean,
  ): void => {
    const e = ring(rock);
    const rx = e.rx + grow.x;
    const ry = e.ry + grow.y;
    const left = Math.floor((e.cx - rx - 4) / 2) * 2;
    const top = Math.floor((e.cy - ry - 4) / 2) * 2;
    for (let wy = top; wy < e.cy + ry + 4; wy += 2)
      for (let wx = left; wx < e.cx + rx + 4; wx += 2) {
        const d = Math.hypot((wx + 1 - e.cx) / rx, (wy + 1 - e.cy) / ry);
        if (test(d, wx, wy)) block(wx, wy, colour, alpha);
      }
  };
  for (const rock of near)
    stamp(
      rock,
      { x: 7, y: 5 },
      REEF_WATER.ripple,
      REEF_WATER.rippleAlpha,
      // Broken: arcs of a ring, the gaps a hash of 12 px runs.
      (d, wx, wy) =>
        d > 0.87 &&
        d <= 1.02 &&
        hash4(Math.floor(wx / 12), Math.floor(wy / 6), rock.baseX, 0x51) % 100 <
          45,
    );
  for (const rock of near)
    stamp(
      rock,
      { x: 0, y: 0 },
      REEF_WATER.foam,
      REEF_WATER.foamAlpha,
      (d, wx, wy) => d + fray(wx, wy, 0.3) <= 1,
    );
  return painted;
}
