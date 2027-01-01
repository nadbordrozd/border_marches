/**
 * Where something is, in the words of somebody who has been there (bead
 * bzc.325.2): "just south of Oathmere, by the lake". Rumours, messages in
 * bottles, quests and waystones speak like this instead of in map
 * coordinates.
 *
 * Only what the player has seen is named: the towns it knows, and the land
 * and buildings it has uncovered. A rumour uncovers the land it speaks of
 * first, so it may tell what stands there. The words are true: each one is
 * read off the map (tests/core/game/places.test.ts checks them on several).
 */
import { OBJECT_TYPES } from "../../data/objectTypes.ts";
import type { MapCell, MapObject, Terrain } from "../map/types.ts";
import { isGone, isPickup, objectTypeOf } from "./site-state.ts";
import { findPlayer } from "./state.ts";
import type { GameState } from "./types.ts";

export interface MapArea {
  readonly x: number;
  readonly y: number;
  readonly w: number;
  readonly h: number;
}

/** The smallest area that holds the cells (at least one). */
export function boxOf(
  cells: ReadonlyArray<readonly [number, number]>,
): MapArea {
  const xs = cells.map((c) => c[0]);
  const ys = cells.map((c) => c[1]);
  const x = Math.min(...xs);
  const y = Math.min(...ys);
  return { x, y, w: Math.max(...xs) - x + 1, h: Math.max(...ys) - y + 1 };
}

/** East first, then by eighths of a turn; y grows to the south. */
const COMPASS = [
  "east",
  "south-east",
  "south",
  "south-west",
  "west",
  "north-west",
  "north",
  "north-east",
] as const;

/** Cells from a town within which a place is "just" outside it. */
export const NEAR_TOWN = 9;
/** Cells from a town beyond which a place is "far" from it. */
export const FAR_FROM_TOWN = 26;
/** A water this large, or one at the map's edge, is the sea. */
export const SEA_CELLS = 150;
/** A smaller water than this is a pond. */
export const LAKE_CELLS = 5;

const GROUND: Readonly<Record<Terrain, string>> = {
  grass: "in the meadows",
  jungle: "in the jungle",
  steppe: "out on the steppe",
  badlands: "in the badlands",
  wasteland: "in the wasteland",
  volcanic: "on the black volcanic ground",
  snow: "in the snow",
  sand: "in the desert sand",
  frosting: "on the frosting",
  swamp: "in the swamp",
  water: "out on the water",
};

/** The compass word for a step of (dx, dy) cells. */
export function compassWord(dx: number, dy: number): string {
  const eighth = Math.round((Math.atan2(dy, dx) * 4) / Math.PI);
  return COMPASS[(eighth + 8) % 8] ?? "east";
}

const middleOf = (a: MapArea): { x: number; y: number } => ({
  x: a.x + (a.w - 1) / 2,
  y: a.y + (a.h - 1) / 2,
});

/** The middle of an object's cells. */
export function objectMiddle(o: MapObject): { x: number; y: number } {
  const cells = [[o.x, o.y] as const, ...o.blocked];
  return {
    x: cells.reduce((n, c) => n + c[0], 0) / cells.length,
    y: cells.reduce((n, c) => n + c[1], 0) / cells.length,
  };
}

const TOWN_STEP = (away: number): string =>
  away <= NEAR_TOWN ? "just " : away > FAR_FROM_TOWN ? "far to the " : "";

/** "just south of Oathmere", from the nearest town the player knows. */
function fromTown(
  state: GameState,
  seen: (x: number, y: number) => boolean,
  player: number,
  at: { x: number; y: number },
): string | null {
  let best: { name: string; dx: number; dy: number; away: number } | null =
    null;
  for (const o of state.map.objects) {
    const town = o.kind === "town" ? state.towns[o.id] : undefined;
    if (town === undefined) continue;
    const known =
      town.owner === player ||
      [[o.x, o.y] as const, ...o.blocked].some(([x, y]) => seen(x, y));
    if (!known) continue;
    const m = objectMiddle(o);
    const dx = at.x - m.x;
    const dy = at.y - m.y;
    const away = Math.hypot(dx, dy);
    if (best === null || away < best.away)
      best = { name: town.name, dx, dy, away };
  }
  if (best === null) return null;
  if (best.away < 2) return `right beside ${best.name}`;
  return `${TOWN_STEP(best.away)}${compassWord(best.dx, best.dy)} of ${best.name}`;
}

/** "in the far north-west" of the map, for a player who knows no town. */
function fromMap(state: GameState, at: { x: number; y: number }): string {
  const { width, height } = state.map;
  const third = (v: number, n: number): number =>
    v < n / 3 ? -1 : v >= (2 * n) / 3 ? 1 : 0;
  const dx = third(at.x, width);
  const dy = third(at.y, height);
  return dx === 0 && dy === 0
    ? "in the middle of the land"
    : `in the far ${compassWord(dx, dy)}`;
}

/** What the water at (x, y) is: its cells counted, side by side. */
export function waterWord(
  state: GameState,
  x: number,
  y: number,
): "sea" | "lake" | "pond" {
  const { width, height, cells } = state.map;
  const start = y * width + x;
  const seen = new Set([start]);
  const todo = [start];
  for (let i = todo.pop(); i !== undefined; i = todo.pop()) {
    const cx = i % width;
    const cy = Math.floor(i / width);
    if (cx === 0 || cy === 0 || cx === width - 1 || cy === height - 1)
      return "sea";
    if (seen.size >= SEA_CELLS) return "sea";
    for (const n of [i - 1, i + 1, i - width, i + width]) {
      if (seen.has(n) || cells[n]?.terrain !== "water") continue;
      seen.add(n);
      todo.push(n);
    }
  }
  return seen.size < LAKE_CELLS ? "pond" : "lake";
}

/** A building that stays where it is, by which a place can be found. */
export function isLandmark(o: MapObject): boolean {
  const t = objectTypeOf(o);
  return (
    t !== null &&
    o.kind !== "town" &&
    o.kind !== "monster" &&
    o.kind !== "hero-start" &&
    o.kind !== "buried" &&
    o.kind !== "boat" &&
    !OBJECT_TYPES[t].vanishes &&
    !isPickup(o)
  );
}

/**
 * What lies in the area or right beside it, the clearest thing first; null
 * where the player has seen nothing. `self`: the thing the words are about.
 */
function feature(
  state: GameState,
  seen: (x: number, y: number) => boolean,
  area: MapArea,
  self?: MapObject,
): string | null {
  const { map } = state;
  const at = middleOf(area);
  const near: Array<{ x: number; y: number; cell: MapCell; d: number }> = [];
  for (let y = area.y - 1; y <= area.y + area.h; y++)
    for (let x = area.x - 1; x <= area.x + area.w; x++) {
      if (x < 0 || y < 0 || x >= map.width || y >= map.height) continue;
      const cell = map.cells[y * map.width + x];
      if (cell === undefined || !seen(x, y)) continue;
      near.push({ x, y, cell, d: Math.hypot(x - at.x, y - at.y) });
    }
  if (near.length === 0) return null;
  near.sort((a, b) => a.d - b.d);
  const water = near.find((c) => c.cell.terrain === "water");
  if (water !== undefined)
    return `by the ${waterWord(state, water.x, water.y)}`;
  const beside = new Map(near.map((c) => [`${c.x},${c.y}`, c.d]));
  let landmark: { name: string; d: number } | null = null;
  for (const o of map.objects) {
    if (o === self || !isLandmark(o) || isGone(state, o)) continue;
    const t = objectTypeOf(o);
    if (t === null) continue;
    for (const [x, y] of [[o.x, o.y] as const, ...o.blocked]) {
      const d = beside.get(`${x},${y}`);
      if (d !== undefined && (landmark === null || d < landmark.d))
        landmark = { name: OBJECT_TYPES[t].name, d };
    }
  }
  if (landmark !== null) return `near the ${landmark.name}`;
  const stream = near.find((c) => c.cell.stream === true);
  if (stream !== undefined)
    return stream.cell.molten === true ? "by the lava stream" : "by the stream";
  const count = (what: MapCell["obstacle"]): number =>
    near.filter((c) => c.cell.obstacle === what).length;
  const walls = [
    ["at the foot of the mountains", count("mountain")],
    ["at the edge of the woods", count("forest")],
    ["by the burning lava", count("lava")],
  ] as const;
  const wall = [...walls].sort((a, b) => b[1] - a[1])[0];
  if (wall !== undefined && wall[1] >= 4) return wall[0];
  if (near.some((c) => c.cell.road)) return "by the road";
  return GROUND[near[0]?.cell.terrain ?? "grass"];
}

/**
 * Where `area` is, as `player` would be told: from the nearest town it
 * knows, and by what lies there. Uncover the area first if the telling
 * does. "just south of Oathmere, by the lake"; land it has not seen is only
 * placed: "far to the north of Oathmere".
 */
export function placeWords(
  state: GameState,
  player: number,
  area: MapArea,
  self?: MapObject,
): string {
  const explored = findPlayer(state, player)?.explored;
  const seen = (x: number, y: number): boolean =>
    explored?.[y * state.map.width + x] === true;
  const at = middleOf(area);
  const where = fromTown(state, seen, player, at) ?? fromMap(state, at);
  const what = feature(state, seen, area, self);
  return what === null ? where : `${where}, ${what}`;
}

/** Where a map object is, in the same words (bead bzc.325.3). */
export function whereIs(
  state: GameState,
  player: number,
  obj: MapObject,
): string {
  return placeWords(state, player, { x: obj.x, y: obj.y, w: 1, h: 1 }, obj);
}
