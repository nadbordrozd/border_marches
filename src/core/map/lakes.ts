/**
 * Which water is a lake, and what lies round it (bead bzc.182): the renderer
 * gives a lake its ground's own shore (ice on snow) and the hover text names
 * it. A lake is a body of water too small to be a sea (NAVAL 2.1); a dry
 * map's coast along an edge is bigger and is not one.
 */
import { seaMinFor } from "../game/naval.ts";
import { DIRECTIONS_8, TERRAINS, inBounds } from "./types.ts";
import type { GameMap, Terrain } from "./types.ts";

const cache = new WeakMap<GameMap, Uint8Array>();

/**
 * Per cell 0, or 1 + the index in TERRAINS of the ground most round the
 * lake, on a lake's water cells and the land cells beside it. Cached per
 * map (a game never changes its map's ground).
 */
export function lakeShores(map: GameMap): Uint8Array {
  const found = cache.get(map);
  if (found !== undefined) return found;
  const { width, height } = map;
  const n = width * height;
  const out = new Uint8Array(n);
  const seen = new Uint8Array(n);
  const min = seaMinFor(map);
  const wet = (i: number): boolean => map.cells[i]?.terrain === "water";
  const beside = (i: number): number[] => {
    const x = i % width;
    const y = (i - x) / width;
    return DIRECTIONS_8.filter(([dx, dy]) => inBounds(map, x + dx, y + dy)).map(
      ([dx, dy]) => (y + dy) * width + x + dx,
    );
  };
  for (let start = 0; start < n; start++) {
    if (seen[start] === 1 || !wet(start)) continue;
    const body = [start];
    seen[start] = 1;
    const shore = new Set<number>();
    for (let k = 0; k < body.length; k++) {
      const i = body[k] ?? 0;
      for (const j of beside(i)) {
        if (!wet(j)) shore.add(j);
        else if (
          seen[j] !== 1 &&
          // 4-connected, as a sea is measured.
          (j % width === i % width || Math.abs(j - i) === 1)
        ) {
          seen[j] = 1;
          body.push(j);
        }
      }
    }
    if (body.length >= min) continue;
    const tally = TERRAINS.map(() => 0);
    for (const j of shore) {
      const k = TERRAINS.indexOf(map.cells[j]?.terrain ?? "grass");
      tally[k] = (tally[k] ?? 0) + 1;
    }
    const most = 1 + tally.indexOf(Math.max(...tally));
    for (const i of body) out[i] = most;
    for (const j of shore) out[j] = most;
  }
  cache.set(map, out);
  return out;
}

/** The ground round the lake at (x, y), or null: no lake there or beside. */
export function lakeShoreAt(
  map: GameMap,
  x: number,
  y: number,
): Terrain | null {
  if (!inBounds(map, x, y)) return null;
  const k = lakeShores(map)[y * map.width + x] ?? 0;
  return k === 0 ? null : (TERRAINS[k - 1] ?? null);
}
