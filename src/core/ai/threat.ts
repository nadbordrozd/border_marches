/**
 * How far a rival hero really is from a town (bead bzc.324.1). The AI
 * measured threats as the crow flies: on a map of winding valleys a rival
 * behind a mountain "threatened" a town it would have needed a week to
 * reach, and the main hero sat at home for weeks (S map seed 11: days
 * 26-38 with 11,000 fight value, an artifact lying half a day away).
 *
 * One search per town, outward over the ground the player knows: known
 * walls, water and closed ground stop it; ground the player has not seen
 * counts as open plain (the rival may come out of the fog); a neutral
 * stack bars the way, zone and all, to a rival that is not clearly
 * stronger than it. Rough ground counts as plain (it may be the rival's
 * own). Nothing the player has not seen is used.
 */
import { ROAD_MOVE_COST } from "../../data/movement.ts";
import { DIRECTIONS_8, isPassable } from "../map/types.ts";
import { gateOpen } from "../game/index.ts";
import type { GameState } from "../game/index.ts";
import { stackFv } from "./strength.ts";

/** Movement points the search looks ahead: over three days' walk. */
export const THREAT_REACH = 5000;

/**
 * A neutral stack bars the way to a rival with less than this many times
 * its fight value (a stronger one fights its way through).
 */
export const BAR_RATIO = 1.5;

export interface WalkOptions {
  /** How far to look, in movement points (THREAT_REACH by default). */
  limit?: number;
  /**
   * Only ground this player has seen counts, and the gates closed to it
   * are walls: a way the player knows it can walk, not one it fears.
   */
  knownTo?: number;
}

/**
 * What a rival's walk to `goal` costs from every cell within the limit,
 * or Infinity beyond it. `power` is the strongest rival's:
 * what it could fight its way through is open.
 */
export function walkField(
  state: GameState,
  explored: readonly boolean[],
  goal: { x: number; y: number },
  power: number,
  options: WalkOptions = {},
): Float64Array {
  const limit = options.limit ?? THREAT_REACH;
  const { map } = state;
  const w = map.width;
  const n = w * map.height;
  const closed = new Uint8Array(n);
  for (let i = 0; i < n; i++) {
    const cell = map.cells[i];
    if (explored[i] !== true) closed[i] = options.knownTo === undefined ? 0 : 1;
    else if (cell !== undefined && !isPassable(cell)) closed[i] = 1;
  }
  for (const obj of map.objects) {
    if (explored[obj.y * w + obj.x] !== true) continue;
    if (obj.kind === "monster") continue;
    for (const [x, y] of obj.blocked) closed[y * w + x] = 1;
    if (
      options.knownTo !== undefined &&
      obj.kind === "gate" &&
      !gateOpen(state, obj, options.knownTo)
    ) {
      closed[obj.y * w + obj.x] = 1;
    }
  }
  for (const m of Object.values(state.monsters)) {
    if (explored[m.y * w + m.x] !== true) continue;
    if (stackFv(m.creature, m.count) * BAR_RATIO <= power) continue;
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        const x = m.x + dx;
        const y = m.y + dy;
        if (x < 0 || y < 0 || x >= w || y >= map.height) continue;
        closed[y * w + x] = 1;
      }
    }
  }
  const cost = new Float64Array(n).fill(Infinity);
  const start = goal.y * w + goal.x;
  closed[start] = 0;
  cost[start] = 0;
  // Buckets of 10 points: every step costs at least 70, so a cell taken
  // from its bucket is final up to less than one bucket.
  const buckets: number[][] = [];
  const put = (i: number, c: number): void => {
    const b = Math.floor(c / 10);
    (buckets[b] ??= []).push(i);
  };
  put(start, 0);
  for (let b = 0; b < buckets.length; b++) {
    const list = buckets[b];
    if (list === undefined) continue;
    for (const i of list) {
      const c = cost[i] ?? Infinity;
      if (Math.floor(c / 10) !== b) continue;
      const x = i % w;
      const y = (i - x) / w;
      const here = map.cells[i];
      const known = explored[i] === true;
      for (const [dx, dy] of DIRECTIONS_8) {
        const nx = x + dx;
        const ny = y + dy;
        if (nx < 0 || ny < 0 || nx >= w || ny >= map.height) continue;
        const j = ny * w + nx;
        if (closed[j] === 1) continue;
        if (
          dx !== 0 &&
          dy !== 0 &&
          closed[y * w + nx] === 1 &&
          closed[ny * w + x] === 1
        ) {
          continue;
        }
        const step =
          known && here?.road === true && map.cells[j]?.road === true
            ? ROAD_MOVE_COST
            : 100;
        const next = c + (dx !== 0 && dy !== 0 ? step * 1.414 : step);
        if (next > limit || next >= (cost[j] ?? 0)) continue;
        cost[j] = next;
        put(j, next);
      }
    }
  }
  return cost;
}

/**
 * The walk from (x, y) in a field: a hero stands on a cell its own stack
 * or building may close, so the cheapest cell around counts too.
 */
export function walkFrom(
  field: Float64Array,
  width: number,
  x: number,
  y: number,
): number {
  const here = field[y * width + x] ?? Infinity;
  if (here < Infinity) return here;
  let best = Infinity;
  for (const [dx, dy] of DIRECTIONS_8) {
    const nx = x + dx;
    if (nx < 0 || nx >= width) continue;
    const c = field[(y + dy) * width + nx];
    if (c !== undefined && c + 100 < best) best = c + 100;
  }
  return best;
}
