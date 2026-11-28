/**
 * Currents of a generated sea (docs/design/NAVAL.md 2.4 and 8.6, bead
 * bzc.173): one or two per sea zone, 6-12 cells, straight along the zone's
 * long axis. A second one in a zone runs the other way, a few cells off.
 * They lie on open water only: never on an object or beside one, in a sea
 * guard's zone of control, in a strait's channel or round a dock (the
 * caller's `open`). Drawn from the "sea-currents" stream alone, so the rest
 * of a map is the same with or without them.
 */
import type { Rng } from "../../rng.ts";
import type { SeaCurrent } from "../types.ts";
import type { Grid } from "./grid.ts";

/** Cells kept between the two currents of a zone (Chebyshev). */
const APART = 3;

/** Turns from the long axis tried, in order, when it has no room. */
const TURNS: readonly number[] = [0, 22.5, -22.5, 45, -45, 90];

/** The angle (radians) of the long axis of a set of cells. */
export function longAxis(g: Grid, cells: readonly number[]): number {
  const n = Math.max(1, cells.length);
  const mx = cells.reduce((s, i) => s + g.x(i), 0) / n;
  const my = cells.reduce((s, i) => s + g.y(i), 0) / n;
  let xx = 0;
  let yy = 0;
  let xy = 0;
  for (const i of cells) {
    const dx = g.x(i) - mx;
    const dy = g.y(i) - my;
    xx += dx * dx;
    yy += dy * dy;
    xy += dx * dy;
  }
  return 0.5 * Math.atan2(2 * xy, xx - yy);
}

/**
 * A straight run from `from` at angle `a`, cell by cell (8 directions),
 * while the cells are open, at most `length` cells.
 */
function run(
  g: Grid,
  from: number,
  a: number,
  length: number,
  open: (i: number) => boolean,
  water: (i: number) => boolean,
): number[] {
  const dx = Math.cos(a);
  const dy = Math.sin(a);
  const major = Math.max(Math.abs(dx), Math.abs(dy));
  const out: number[] = [];
  let px = g.x(from);
  let py = g.y(from);
  for (let t = 0; t < length; t++) {
    const x = g.x(from) + Math.round((t * dx) / major);
    const y = g.y(from) + Math.round((t * dy) / major);
    if (!g.inside(x, y) || !open(g.idx(x, y))) break;
    // A ship never squeezes between two closed corners.
    if (x !== px && y !== py && !water(g.idx(x, py)) && !water(g.idx(px, y)))
      break;
    out.push(g.idx(x, y));
    px = x;
    py = y;
  }
  return out;
}

export interface CurrentInput {
  g: Grid;
  /** The cells of each sea zone. */
  zones: readonly (readonly number[])[];
  /** Whether a current may lie on the cell. */
  open(i: number): boolean;
  /** Whether a ship may sail the cell (for the corners). */
  water(i: number): boolean;
  /** Currents per zone and their length (inclusive ranges). */
  perZone: readonly [number, number];
  length: readonly [number, number];
}

/** The currents of every sea zone. */
export function placeCurrents(rng: Rng, input: CurrentInput): SeaCurrent[] {
  const { g, open, water, perZone, length } = input;
  const out: SeaCurrent[] = [];
  if (perZone[1] <= 0) return out;
  const near = new Uint8Array(g.n);
  for (const zone of input.zones) {
    if (zone.length === 0) continue;
    const want = rng.int(...perZone);
    const axis = longAxis(g, zone);
    const inZone = new Set(zone);
    const mx = zone.reduce((s, i) => s + g.x(i), 0) / zone.length;
    const my = zone.reduce((s, i) => s + g.y(i), 0) / zone.length;
    let way = rng.chance(0.5) ? 0 : Math.PI;
    for (let k = 0; k < want; k++) {
      const target = rng.int(...length);
      const starts = rng.shuffle([...zone]);
      let best: number[] = [];
      let bestScore = -Infinity;
      for (const turn of TURNS) {
        const a = axis + way + (turn * Math.PI) / 180;
        for (const s of starts) {
          const cells = run(
            g,
            s,
            a,
            target,
            (i) => inZone.has(i) && open(i) && near[i] !== 1,
            water,
          );
          if (cells.length < length[0]) continue;
          // As long as wanted, then through the middle of the zone.
          const mid = cells[cells.length >> 1] ?? s;
          const score =
            cells.length * 6 - Math.hypot(g.x(mid) - mx, g.y(mid) - my);
          if (score > bestScore) {
            bestScore = score;
            best = cells;
          }
        }
        if (best.length > 0) break;
      }
      if (best.length === 0) break;
      out.push({ cells: best.map((i) => [g.x(i), g.y(i)]) });
      for (const i of best) {
        for (let y = g.y(i) - APART + 1; y < g.y(i) + APART; y++) {
          for (let x = g.x(i) - APART + 1; x < g.x(i) + APART; x++) {
            if (g.inside(x, y)) near[g.idx(x, y)] = 1;
          }
        }
      }
      way = way === 0 ? Math.PI : 0;
    }
  }
  return out;
}
