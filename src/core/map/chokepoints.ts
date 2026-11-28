/**
 * Bottlenecks (bead bzc.181, docs/design/MAP_COMPOSITION.md section 11):
 * the narrow ways between areas, whether a pass between zones, a gap in a
 * wall of woods or rock, or the mouth of a dead end.
 *
 * A cell is a bottleneck when it is narrow (walls within two cells on both
 * sides along one of the four lines through it) and a guard on it would
 * close it: with its zone of control (the 3x3 round it) shut, the open
 * cells just outside fall into two or more parts within a window round it.
 * Cells close together are one bottleneck.
 */
import { isPassable } from "./types.ts";
import type { GameMap } from "./types.ts";

/** Half-width of the window the parts are told apart in. */
const WINDOW = 7;
/** A part smaller than this that stays inside the window is a mere nook. */
const NOOK = 4;
/** Bottlenecks keep this far apart (Chebyshev); closer cells are one. */
export const CHOKE_SPACING = 5;
/** The four lines through a cell. */
const LINES: ReadonlyArray<readonly [number, number]> = [
  [1, 0],
  [0, 1],
  [1, 1],
  [1, -1],
];
const N8: ReadonlyArray<readonly [number, number]> = [
  [-1, -1],
  [0, -1],
  [1, -1],
  [-1, 0],
  [1, 0],
  [-1, 1],
  [0, 1],
  [1, 1],
];

export interface Chokepoint {
  /** The cell a guard would stand on. */
  cell: number;
  /** Open cells across it, at its narrowest. */
  width: number;
  /**
   * The cells of a dead end behind it (a part that never leaves the
   * window), smallest first; empty for a way through.
   */
  behind: number[];
  /** Every part the guard tells apart (its open cells in the window). */
  sides: number[][];
}

/** Open ground: passable and under no footprint. */
export function openGround(map: GameMap): Uint8Array {
  const out = new Uint8Array(map.width * map.height);
  map.cells.forEach((c, i) => {
    if (isPassable(c)) out[i] = 1;
  });
  for (const o of map.objects)
    for (const [x, y] of o.blocked) out[y * map.width + x] = 0;
  return out;
}

/** The parts round `c` with a guard on it (null when it closes nothing). */
function parts(
  open: Uint8Array,
  w: number,
  h: number,
  c: number,
): { behind: number[]; sides: number[][] } | null {
  const cx = c % w;
  const cy = (c - cx) / w;
  const free = (x: number, y: number): boolean =>
    x >= 0 &&
    y >= 0 &&
    x < w &&
    y < h &&
    Math.abs(x - cx) <= WINDOW &&
    Math.abs(y - cy) <= WINDOW &&
    !(Math.abs(x - cx) <= 1 && Math.abs(y - cy) <= 1) &&
    open[y * w + x] === 1;
  const seen = new Set<number>();
  const found: Array<{ cells: number[]; leaves: boolean }> = [];
  for (let dy = -2; dy <= 2; dy++) {
    for (let dx = -2; dx <= 2; dx++) {
      if (Math.max(Math.abs(dx), Math.abs(dy)) !== 2) continue;
      if (!free(cx + dx, cy + dy)) continue;
      const s = (cy + dy) * w + cx + dx;
      if (seen.has(s)) continue;
      seen.add(s);
      const cells = [s];
      let leaves = false;
      for (let k = 0; k < cells.length; k++) {
        const i = cells[k] as number;
        const x = i % w;
        const y = (i - x) / w;
        if (Math.max(Math.abs(x - cx), Math.abs(y - cy)) === WINDOW)
          leaves = true;
        for (const [ex, ey] of N8) {
          if (!free(x + ex, y + ey)) continue;
          const j = (y + ey) * w + x + ex;
          if (seen.has(j)) continue;
          // A diagonal step needs one of its two sides open.
          if (
            ex !== 0 &&
            ey !== 0 &&
            open[y * w + x + ex] !== 1 &&
            open[(y + ey) * w + x] !== 1
          )
            continue;
          seen.add(j);
          cells.push(j);
        }
      }
      if (leaves || cells.length >= NOOK) found.push({ cells, leaves });
    }
  }
  if (found.length < 2) return null;
  const dead = found
    .filter((p) => !p.leaves)
    .sort((a, b) => a.cells.length - b.cells.length);
  return { behind: dead[0]?.cells ?? [], sides: found.map((p) => p.cells) };
}

/** Open cells across `c` along its narrowest walled line (0: not narrow). */
function narrowness(open: Uint8Array, w: number, h: number, c: number): number {
  const cx = c % w;
  const cy = (c - cx) / w;
  const wall = (x: number, y: number): boolean =>
    x < 0 || y < 0 || x >= w || y >= h || open[y * w + x] !== 1;
  let best = 0;
  for (const [dx, dy] of LINES) {
    let a = 1;
    while (a <= 3 && !wall(cx + a * dx, cy + a * dy)) a++;
    let b = 1;
    while (b <= 3 && !wall(cx - b * dx, cy - b * dy)) b++;
    const width = a + b - 1;
    // Covered by one guard: at most three cells across, the walls within
    // two cells of it.
    if (a > 2 || b > 2 || width > 3) continue;
    if (best === 0 || width < best) best = width;
  }
  return best;
}

/** Every bottleneck of the map's land, the narrowest first. */
export function findChokepoints(map: GameMap): Chokepoint[] {
  const w = map.width;
  const h = map.height;
  const open = openGround(map);
  const candidates: Chokepoint[] = [];
  for (let c = 0; c < w * h; c++) {
    if (open[c] !== 1) continue;
    const width = narrowness(open, w, h, c);
    if (width === 0) continue;
    const found = parts(open, w, h, c);
    if (found === null) continue;
    candidates.push({ cell: c, width, ...found });
  }
  candidates.sort((a, b) => a.width - b.width || a.cell - b.cell);
  const out: Chokepoint[] = [];
  const taken = new Uint8Array(w * h);
  for (const p of candidates) {
    if (taken[p.cell] === 1) continue;
    out.push(p);
    const x = p.cell % w;
    const y = (p.cell - x) / w;
    const r = CHOKE_SPACING - 1;
    for (let dy = -r; dy <= r; dy++)
      for (let dx = -r; dx <= r; dx++)
        if (x + dx >= 0 && y + dy >= 0 && x + dx < w && y + dy < h)
          taken[(y + dy) * w + x + dx] = 1;
  }
  return out;
}

/** The zones of control of the neutral stacks, and the gates' cells. */
export function heldCells(map: GameMap): Uint8Array {
  const w = map.width;
  const out = new Uint8Array(w * map.height);
  for (const o of map.objects) {
    const r = o.kind === "monster" ? 1 : o.kind === "gate" ? 0 : -1;
    for (let dy = -r; dy <= r; dy++)
      for (let dx = -r; dx <= r; dx++) {
        const x = o.x + dx;
        const y = o.y + dy;
        if (x >= 0 && y >= 0 && x < w && y < map.height) out[y * w + x] = 1;
      }
  }
  return out;
}

/**
 * Whether a bottleneck is held: near it (in its window) a hero cannot get
 * from one side to another without stepping into a guard's zone of control
 * or through a gate (`held`, {@link heldCells}).
 */
export function guardedChoke(
  map: GameMap,
  choke: Chokepoint,
  held: Uint8Array = heldCells(map),
  open: Uint8Array = openGround(map),
): boolean {
  const w = map.width;
  if (held[choke.cell] === 1) return true;
  const cx = choke.cell % w;
  const cy = (choke.cell - cx) / w;
  const side = new Map<number, number>();
  choke.sides.forEach((cells, k) => {
    for (const i of cells) side.set(i, k);
  });
  const free = (x: number, y: number): boolean =>
    x >= 0 &&
    y >= 0 &&
    x < w &&
    y < map.height &&
    Math.abs(x - cx) <= WINDOW &&
    Math.abs(y - cy) <= WINDOW &&
    open[y * w + x] === 1 &&
    held[y * w + x] !== 1;
  // A walk from each side must meet no other.
  for (let k = 0; k < choke.sides.length; k++) {
    const queue = (choke.sides[k] ?? []).filter((i) => held[i] !== 1);
    const seen = new Set(queue);
    for (let q = 0; q < queue.length; q++) {
      const i = queue[q] as number;
      const other = side.get(i);
      if (other !== undefined && other !== k) return false;
      const x = i % w;
      const y = (i - x) / w;
      for (const [dx, dy] of N8) {
        if (!free(x + dx, y + dy)) continue;
        const j = (y + dy) * w + x + dx;
        if (seen.has(j)) continue;
        if (
          dx !== 0 &&
          dy !== 0 &&
          open[y * w + x + dx] !== 1 &&
          open[(y + dy) * w + x] !== 1
        )
          continue;
        seen.add(j);
        queue.push(j);
      }
    }
  }
  return true;
}
