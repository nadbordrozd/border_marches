/**
 * What a player has been told about buried things (bead bzc.325.2): a
 * rumour of the Roadside Inn or a Message in a Bottle leaves a lead, an
 * area that stays marked on the map and the minimap until the thing is
 * found. Told twice of the same thing, the player keeps what both tales
 * agree on.
 *
 * A hole dug there in vain tells how near the thing is (bead bzc.325.3),
 * and the ring shrinks to the places that still fit: {@link leadCells}.
 * With {@link DIG_BANDS} three digs always find it with good play, whatever
 * part of the 5x5 area is water, taken or off the map
 * (tests/core/game/digging.test.ts tries every case).
 */
import { cellAt, isPassable, objectCells } from "../map/types.ts";
import type { MapObject } from "../map/types.ts";
import type { Rng } from "../rng.ts";
import { markedCells } from "./artifacts.ts";
import type { MapArea } from "./places.ts";
import { isGone } from "./site-state.ts";
import { findObject, findPlayer } from "./state.ts";
import type { GameState, LeadState } from "./types.ts";

/** Remembers in place that `player` was told `objectId` lies in `area`. */
export function addLead(
  state: GameState,
  player: number,
  objectId: string,
  area: MapArea,
): void {
  const p = findPlayer(state, player);
  if (p === undefined) return;
  const old = p.leads?.find((l) => l.objectId === objectId);
  const from = old ?? { x: 0, y: 0, w: state.map.width, h: state.map.height };
  const x = Math.max(area.x, from.x);
  const y = Math.max(area.y, from.y);
  const lead: LeadState = {
    objectId,
    x,
    y,
    w: Math.min(area.x + area.w, from.x + from.w) - x,
    h: Math.min(area.y + area.h, from.y + from.h) - y,
    ...(old?.holes === undefined ? {} : { holes: old.holes }),
  };
  p.leads = [...(p.leads ?? []).filter((l) => l !== old), lead];
}

/** Cells along each side of the land a tale speaks of. */
export const TALE_SIDE = 5;

/** The land a tale of `o` speaks of: it may lie anywhere in it. */
export function taleArea(rng: Rng, o: MapObject): MapArea {
  return {
    x: o.x - rng.int(0, TALE_SIDE - 1),
    y: o.y - rng.int(0, TALE_SIDE - 1),
    w: TALE_SIDE,
    h: TALE_SIDE,
  };
}

/**
 * The squared distance in cells up to which a hole is in each band, the
 * nearest band first; beyond the last one it is ice cold. Three words
 * could never do: three digs would tell 13 places apart, not 25.
 */
export const DIG_BANDS = [1, 2, 5, 10, 16] as const;

/** What the ground of a hole is like, by its band. */
export const DIG_WORDS = [
  "burning hot",
  "hot",
  "warm",
  "cool",
  "cold",
  "ice cold",
] as const;

/** The band of a hole (dx, dy) cells off: 0 burning hot to 5 ice cold. */
export function nearness(dx: number, dy: number): number {
  const d = dx * dx + dy * dy;
  const band = DIG_BANDS.findIndex((far) => d <= far);
  return band < 0 ? DIG_BANDS.length : band;
}

/**
 * Remembers in place a hole dug in vain, where an open lead speaks of the
 * cell. Returns how near the nearest such thing is (see {@link nearness})
 * and in how many places it can still be, or null when no tale speaks of the
 * cell.
 */
export function digInVain(
  state: GameState,
  player: number,
  x: number,
  y: number,
): { near: number; left: number } | null {
  const p = findPlayer(state, player);
  if (p?.leads === undefined) return null;
  const open = openLeads(state, player);
  let told: { near: number; left: number } | null = null;
  const leads: LeadState[] = [];
  for (const l of p.leads) {
    leads.push(l);
    const o = findObject(state.map, l.objectId);
    if (o?.kind !== "buried" || !open.includes(l) || !inLead(l, x, y)) continue;
    const near = nearness(o.x - x, o.y - y);
    const others = (l.holes ?? []).filter((c) => c[0] !== x || c[1] !== y);
    const next: LeadState = { ...l, holes: [...others, [x, y, near]] };
    leads[leads.length - 1] = next;
    if (told === null || near < told.near)
      told = { near, left: leadCells(state, next).length };
  }
  p.leads = leads;
  return told;
}

/** Remembers in place the pit where `objectId` was dug up, if told of it. */
export function digUp(
  state: GameState,
  player: number,
  objectId: string,
  x: number,
  y: number,
): void {
  const p = findPlayer(state, player);
  if (p?.leads === undefined) return;
  p.leads = p.leads.map((l) =>
    l.objectId === objectId ? { ...l, holes: [...(l.holes ?? []), [x, y]] } : l,
  );
}

export function inLead(l: MapArea, x: number, y: number): boolean {
  return x >= l.x && y >= l.y && x < l.x + l.w && y < l.y + l.h;
}

/**
 * The cells of a lead where the thing can still be: ground that can be dug,
 * at the distance every hole told of. Only what the player can know goes
 * in, so the thing itself is always among them. A tale of something that
 * lies there for all to see (a Marvel piece) is the cells it speaks of.
 */
export function leadCells(
  state: GameState,
  lead: LeadState,
): Array<[number, number]> {
  const { map } = state;
  const buried = findObject(map, lead.objectId)?.kind === "buried";
  // Things taken away since still say that nothing was buried under them.
  const taken = new Set<string>();
  if (buried)
    for (const o of map.objects) {
      if (o.kind === "buried" || o.kind === "hero-start") continue;
      for (const [x, y] of objectCells(o))
        if (inLead(lead, x, y)) taken.add(`${x},${y}`);
    }
  const out: Array<[number, number]> = [];
  for (let y = lead.y; y < lead.y + lead.h; y++)
    for (let x = lead.x; x < lead.x + lead.w; x++) {
      const cell = cellAt(map, x, y);
      if (cell === undefined) continue;
      if (buried && (!isPassable(cell) || taken.has(`${x},${y}`))) continue;
      const fits = (lead.holes ?? []).every(
        ([hx, hy, near]) =>
          (hx !== x || hy !== y) &&
          (near === undefined || nearness(x - hx, y - hy) === near),
      );
      if (fits) out.push([x, y]);
    }
  return out;
}

/** The cells a dig at `at` leaves possible, one group for each answer. */
function answers(
  cells: ReadonlyArray<[number, number]>,
  at: readonly [number, number],
): Array<Array<[number, number]>> {
  const out: Array<Array<[number, number]>> = [];
  for (const c of cells) {
    if (c[0] === at[0] && c[1] === at[1]) continue;
    (out[nearness(c[0] - at[0], c[1] - at[1])] ??= []).push(c);
  }
  return out.filter((group) => group.length > 0);
}

/** Where to dig first so that `digs` digs are enough for sure, or null. */
function digWithin(
  cells: ReadonlyArray<[number, number]>,
  digs: number,
): [number, number] | null {
  if (digs < 1) return null;
  return (
    cells.find((at) =>
      answers(cells, at).every((rest) => digWithin(rest, digs - 1) !== null),
    ) ?? null
  );
}

/**
 * Where a good digger digs next when the thing is in one of `cells`, and
 * how many digs then find it at most; null when there is no place left.
 */
export function bestDig(
  cells: ReadonlyArray<[number, number]>,
): { at: [number, number]; digs: number } | null {
  for (let digs = 1; digs <= cells.length; digs++) {
    const at = digWithin(cells, digs);
    if (at !== null) return { at, digs };
  }
  return null;
}

/** Leads of things still buried. */
function buriedLeads(state: GameState, player: number): LeadState[] {
  return (findPlayer(state, player)?.leads ?? []).filter((l) => {
    const o = findObject(state.map, l.objectId);
    return o?.kind === "buried" && !isGone(state, o);
  });
}

/** Cells where a tale and the holes leave no other place for the thing. */
export function solvedCells(
  state: GameState,
  player: number,
): Array<[number, number]> {
  return buriedLeads(state, player).flatMap((l) => {
    const cells = leadCells(state, l);
    return cells.length === 1 ? cells : [];
  });
}

/** Where a good digger of `player` digs next, one cell for each hunt. */
export function digTargets(
  state: GameState,
  player: number,
): Array<[number, number]> {
  const open = openLeads(state, player);
  return buriedLeads(state, player).flatMap((l) => {
    const cells = leadCells(state, l);
    const next = cells.length === 1 || open.includes(l) ? bestDig(cells) : null;
    return next === null ? [] : [next.at];
  });
}

/** Every hole of the player's hunts, the finished ones too. */
export function dugHoles(
  state: GameState,
  player: number,
): ReadonlyArray<readonly [number, number, number?]> {
  return (findPlayer(state, player)?.leads ?? []).flatMap((l) => l.holes ?? []);
}

/**
 * The leads that still lead somewhere: the thing is there, and its exact
 * cell is not marked already (Dowse, the Dog-Eared Map, a hunt with one
 * place left).
 */
export function openLeads(
  state: GameState,
  player: number,
): readonly LeadState[] {
  const leads = findPlayer(state, player)?.leads ?? [];
  if (leads.length === 0) return leads;
  const marked = markedCells(state, player);
  return leads.filter((l) => {
    const o = findObject(state.map, l.objectId);
    return (
      o !== undefined &&
      !isGone(state, o) &&
      !marked.some(([x, y]) => x === o.x && y === o.y)
    );
  });
}
