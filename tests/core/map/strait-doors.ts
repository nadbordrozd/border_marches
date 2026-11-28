/**
 * The strait invariant (NAVAL 8.5, bead bzc.173), checked on the finished
 * map by the game's own sea: a strait guard's zone of control is the sea
 * cells round it. With every strait guard standing, no ship sails from one
 * sea zone to another; with one beaten, only between the two zones of its
 * strait. (Every other guard counts as beaten; teleports aside.)
 */
import type { SeaReport } from "../../../src/core/map/gen/sea.ts";
import { seaMask } from "../../../src/core/game/naval.ts";
import { DIRECTIONS_8, inBounds } from "../../../src/core/map/types.ts";
import type { GameMap } from "../../../src/core/map/types.ts";

/** The ways that break the invariant, in words (none on a sound map). */
export function strayDoors(map: GameMap, sea: SeaReport): string[] {
  const w = map.width;
  const mask = seaMask(map);
  const blocked = new Set<number>();
  for (const o of map.objects)
    for (const [x, y] of o.blocked) blocked.add(y * w + x);
  const open = (i: number): boolean => mask[i] === 1 && !blocked.has(i);
  const zones = sea.straits.map((s) => {
    const g = map.objects.find((o) => o.id === s.guard);
    const out: number[] = [];
    if (g === undefined) return out;
    for (const [dx, dy] of [[0, 0] as const, ...DIRECTIONS_8]) {
      const i = (g.y + dy) * w + g.x + dx;
      if (inBounds(map, g.x + dx, g.y + dy) && open(i)) out.push(i);
    }
    return out;
  });
  const watched = new Set(zones.flat());
  /** The pieces a ship can sail without entering a closed cell. */
  const pieces = (closed: ReadonlySet<number>): number[][] => {
    const seen = new Uint8Array(mask.length);
    const out: number[][] = [];
    for (let s = 0; s < mask.length; s++) {
      if (seen[s] === 1 || !open(s) || closed.has(s)) continue;
      const piece = [s];
      seen[s] = 1;
      for (let k = 0; k < piece.length; k++) {
        const i = piece[k] ?? 0;
        const x = i % w;
        const y = (i - x) / w;
        for (const [dx, dy] of DIRECTIONS_8) {
          if (!inBounds(map, x + dx, y + dy)) continue;
          const j = (y + dy) * w + x + dx;
          if (seen[j] === 1 || !open(j) || closed.has(j)) continue;
          // A ship never squeezes between two closed corners.
          if (dx !== 0 && dy !== 0 && !open(y * w + x + dx) && !open(j - dx))
            continue;
          seen[j] = 1;
          piece.push(j);
        }
      }
      out.push(piece);
    }
    return out;
  };
  /** The sea zones of a piece, beyond every guard's reach. */
  const zonesIn = (piece: readonly number[]): number[] => [
    ...new Set(
      piece
        .filter((i) => !watched.has(i))
        .map((i) => sea.seaZoneOf[i] ?? -1)
        .filter((z) => z >= 0),
    ),
  ];
  const problems: string[] = [];
  for (const piece of pieces(watched)) {
    const found = zonesIn(piece);
    if (found.length > 1) problems.push(`zones ${found.join("/")} meet`);
  }
  sea.straits.forEach((s, k) => {
    const own = new Set(zones[k]);
    const closed = new Set(zones.filter((_, j) => j !== k).flat());
    for (const piece of pieces(closed)) {
      if (!piece.some((i) => own.has(i))) continue;
      const extra = zonesIn(piece).filter((z) => z !== s.a && z !== s.b);
      if (extra.length > 0)
        problems.push(
          `${s.guard} (zones ${s.a}-${s.b}) also opens ${extra.join("/")}`,
        );
    }
  });
  return problems;
}
