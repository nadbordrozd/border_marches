/**
 * Every strait guard keeps its door (bead bzc.173, NAVAL 8.5). A channel cut
 * where three sea zones meet, or a way opened through a reef cut off, could
 * also open on a third zone: a ship would then pass a weak guard into deeper
 * waters (seed 3174, Islands: past an outer guard into the Hold's).
 *
 * A strait guard's zone of control is the sea cells round it. With every
 * other strait guard standing, beating one must open only the two sea zones
 * its strait joins. Where it opens a third, a cell of that way turns to reef
 * rock (in a 2x2 block where one fits, else a wooded islet), never a channel
 * cell while another will do and never one that cuts any water off. Maps
 * whose straits already hold are not changed, and no random number is drawn.
 */
import { inMountainBlock } from "./clusters.ts";
import { N4 } from "./grid.ts";
import { O, T } from "./state.ts";
import type { GenState } from "./state.ts";

export interface SealInput {
  st: GenState;
  /** Sea zone of each cell; a sealed cell becomes -1. */
  zoneOf: Int32Array;
  /** Cells a ship may sail (the seas' water). */
  water(i: number): boolean;
  /** 1 on the channels' cells. */
  channel: Uint8Array;
  /** 1 on reef rock; sealed cells are added. */
  reef: Uint8Array;
  /** The straits: their two zones and their guard's cell. */
  straits: ReadonlyArray<{ a: number; b: number; cell: number }>;
}

/** The sea cells of a guard's zone of control, its own included. */
function guardZone(input: SealInput, cell: number): number[] {
  const { g } = input.st;
  const out = [cell];
  for (let dy = -1; dy <= 1; dy++) {
    for (let dx = -1; dx <= 1; dx++) {
      if (dx === 0 && dy === 0) continue;
      const x = g.x(cell) + dx;
      const y = g.y(cell) + dy;
      if (g.inside(x, y) && input.water(g.idx(x, y))) out.push(g.idx(x, y));
    }
  }
  return out;
}

/**
 * The way from strait `k`'s guard, once beaten, to a sea zone that is not
 * one of its two (cells from the guard outwards), or null.
 */
function leak(input: SealInput, k: number): number[] | null {
  const { st, zoneOf, straits, water } = input;
  const { g } = st;
  const strait = straits[k];
  if (strait === undefined || !water(strait.cell)) return null;
  const closed = new Uint8Array(g.n);
  const watched = new Uint8Array(g.n);
  straits.forEach((s, j) => {
    for (const i of guardZone(input, s.cell)) {
      watched[i] = 1;
      if (j !== k) closed[i] = 1;
    }
  });
  const prev = new Int32Array(g.n).fill(-2);
  const queue: number[] = [];
  for (const i of guardZone(input, strait.cell)) {
    if (closed[i] === 1) continue;
    prev[i] = -1;
    queue.push(i);
  }
  for (let q = 0; q < queue.length; q++) {
    const i = queue[q] ?? 0;
    const z = zoneOf[i] ?? -1;
    if (watched[i] !== 1 && z >= 0 && z !== strait.a && z !== strait.b) {
      const way: number[] = [];
      for (let m = i; m >= 0; m = prev[m] ?? -1) way.push(m);
      return way.reverse();
    }
    const x = g.x(i);
    const y = g.y(i);
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        if (!g.inside(x + dx, y + dy)) continue;
        const j = g.idx(x + dx, y + dy);
        if (prev[j] !== -2 || closed[j] === 1 || !water(j)) continue;
        // A ship never squeezes between two closed corners.
        if (
          dx !== 0 &&
          dy !== 0 &&
          !water(g.idx(x + dx, y)) &&
          !water(g.idx(x, y + dy))
        )
          continue;
        prev[j] = i;
        queue.push(j);
      }
    }
  }
  return null;
}

/** The number of 4-connected pieces of the water, `without` left out. */
function pieces(input: SealInput, without: ReadonlySet<number>): number {
  const { g } = input.st;
  const seen = new Uint8Array(g.n);
  const open = (i: number): boolean => input.water(i) && !without.has(i);
  let count = 0;
  for (let s = 0; s < g.n; s++) {
    if (seen[s] === 1 || !open(s)) continue;
    count++;
    seen[s] = 1;
    const stack = [s];
    while (stack.length > 0) {
      const i = stack.pop() as number;
      for (const j of g.around(i, N4)) {
        if (seen[j] === 1 || !open(j)) continue;
        seen[j] = 1;
        stack.push(j);
      }
    }
  }
  return count;
}

/** Turns the cells to reef rock. */
function rock(input: SealInput, cells: readonly number[]): void {
  const { st, zoneOf, reef, channel } = input;
  for (const i of cells) {
    st.terrain[i] = T.wasteland;
    st.obstacle[i] = O.mountain;
    st.deep[i] = 0;
    zoneOf[i] = -1;
    reef[i] = 1;
    channel[i] = 0;
  }
}

/**
 * The cells to raise to close the way at `pick`: the 2x2 block round it that
 * takes the fewest new cells of open water outside the channels without
 * cutting water off, else the cell alone.
 */
function block(
  input: SealInput,
  pick: number,
  guards: ReadonlySet<number>,
  before: number,
): number[] {
  const { st, channel, water } = input;
  const { g } = st;
  const stone = (i: number): boolean =>
    st.terrain[i] !== T.water && st.obstacle[i] === O.mountain;
  let best: number[] = [pick];
  let cost = Infinity;
  for (const [ox, oy] of [
    [0, 0],
    [-1, 0],
    [0, -1],
    [-1, -1],
  ] as const) {
    const x = g.x(pick) + ox;
    const y = g.y(pick) + oy;
    if (!g.inside(x, y) || !g.inside(x + 1, y + 1)) continue;
    const cells = [
      g.idx(x, y),
      g.idx(x + 1, y),
      g.idx(x, y + 1),
      g.idx(x + 1, y + 1),
    ];
    const add = cells.filter((i) => i === pick || !stone(i));
    if (
      add.some(
        (i) => i !== pick && (!water(i) || channel[i] === 1 || guards.has(i)),
      )
    )
      continue;
    if (add.length >= cost) continue;
    if (pieces(input, new Set(add)) > before) continue;
    best = add;
    cost = add.length;
  }
  return best;
}

/** Seals every way past a strait's guard to a third sea zone, in place. */
export function sealStraits(input: SealInput): void {
  const { st, zoneOf, straits, channel, reef } = input;
  const guards = new Set(straits.map((s) => s.cell));
  let raised = false;
  for (let round = 0; round < 200; round++) {
    let sealed = false;
    for (let k = 0; k < straits.length && !sealed; k++) {
      const way = leak(input, k);
      const strait = straits[k];
      if (way === null || strait === undefined) continue;
      const before = pieces(input, new Set());
      // The third zone's side first, then the strait's own waters; the
      // channels' cells only when nothing else will do.
      const rank = (i: number): number => {
        const z = zoneOf[i] ?? -1;
        const third = z !== strait.a && z !== strait.b;
        return (channel[i] === 1 ? 2 : 0) + (third ? 0 : 1);
      };
      const order = way
        .map((i, n) => ({ i, n }))
        .filter(({ i }) => !guards.has(i))
        .sort((p, q) => rank(p.i) - rank(q.i) || p.n - q.n);
      for (const { i } of order) {
        if (pieces(input, new Set([i])) > before) continue;
        rock(input, block(input, i, guards, before));
        sealed = true;
        raised = true;
        break;
      }
    }
    if (!sealed) break;
  }
  if (!raised) return;
  // A reef cell that found no 2x2 block is a wooded islet instead.
  for (let i = 0; i < st.g.n; i++) {
    if (reef[i] === 1 && st.obstacle[i] === O.mountain) {
      if (!inMountainBlock(st, i)) st.obstacle[i] = O.forest;
    }
  }
}
