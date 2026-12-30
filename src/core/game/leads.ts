/**
 * What a player has been told about buried things (bead bzc.325.2): a
 * rumour of the Roadside Inn or a Message in a Bottle leaves a lead, an
 * area that stays marked on the map and the minimap until the thing is
 * found. Holes dug there in vain are remembered. Told twice of the same
 * thing, the player keeps what both tales agree on.
 */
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

/** Remembers in place a hole dug in vain, where a lead speaks of the cell. */
export function digInVain(
  state: GameState,
  player: number,
  x: number,
  y: number,
): void {
  const p = findPlayer(state, player);
  if (p?.leads === undefined) return;
  p.leads = p.leads.map((l) =>
    inLead(l, x, y) && !(l.holes ?? []).some((c) => c[0] === x && c[1] === y)
      ? { ...l, holes: [...(l.holes ?? []), [x, y]] }
      : l,
  );
}

export function inLead(l: MapArea, x: number, y: number): boolean {
  return x >= l.x && y >= l.y && x < l.x + l.w && y < l.y + l.h;
}

/**
 * The leads that still lead somewhere: the thing is there, and its exact
 * cell is not marked already (Dowse, the Dog-Eared Map).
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
