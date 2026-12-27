/**
 * Which way each hero and ship on the adventure map faces (bead
 * border_marches-bzc.290): a hero turns with every step it walks and, at
 * the end, to what it attacks, takes, meets or visits; the ship it rides
 * turns with it and keeps its heading when left moored. Only a matter of
 * the picture: the rules and the saves know nothing of it, and a new or
 * loaded game starts with everyone looking south-east. Pure (unit-tested).
 */
import { DEFAULT_FACING, FACINGS } from "../assets/hero-turns.ts";
import type { Facing } from "../assets/hero-turns.ts";
import type { GameEvent, GameState } from "../core/game/types.ts";
import { objectBounds } from "../core/map/types.ts";
import type { MapObject, MapObjectKind } from "../core/map/types.ts";
import { stepDirection } from "../render/map/path-markers.ts";
import { carriedAtStart, carryStep } from "./ships.ts";

interface Point {
  readonly x: number;
  readonly y: number;
}

type Moved = Extract<GameEvent, { type: "moved" }>;

/** The facing from one point toward another; null when they are the same. */
export function facingToward(from: Point, to: Point): Facing | null {
  if (from.x === to.x && from.y === to.y) return null;
  return FACINGS[stepDirection(from.x, from.y, to.x, to.y)] ?? null;
}

/** The kinds visited from their entrance cell. */
const VISITED: ReadonlySet<MapObjectKind> = new Set([
  "town",
  "mine",
  "dwelling",
  "site",
  "bank",
  "teleport",
]);

const centreOf = (obj: MapObject): Point => {
  const b = objectBounds(obj);
  return { x: b.x + (b.w - 1) / 2, y: b.y + (b.h - 1) / 2 };
};

/**
 * What a hero has before it once its move is over: the stack, hero or
 * building it fights, the pickup or own hero beside it, the middle of the
 * building whose entrance it stands on. Null: nothing. `state` is the game
 * before the move, `path` the way it was sent.
 */
export function facedAtEnd(
  state: GameState,
  moved: Moved,
  events: readonly GameEvent[],
  path: readonly Point[],
): Point | null {
  const objectAt = (id: string): Point | null => {
    const obj = state.map.objects.find((o) => o.id === id);
    return obj === undefined ? null : centreOf(obj);
  };
  for (const e of events) {
    if (e.type !== "battle" || e.battle.heroId !== moved.heroId) continue;
    if (e.battle.kind !== "hero") return objectAt(e.battle.objectId);
    return state.heroes.find((h) => h.id === e.battle.objectId) ?? null;
  }
  switch (moved.stop) {
    case "attack":
    case "pickup":
    case "meet":
      return path[path.length - 1] ?? null;
    case "arrived":
    case "object": {
      const [x, y] = moved.cells[moved.cells.length - 1] ?? [];
      const obj = state.map.objects.find(
        (o) => o.x === x && o.y === y && VISITED.has(o.kind),
      );
      return obj === undefined ? null : centreOf(obj);
    }
    default:
      return null;
  }
}

/** The facings of one game's heroes and ships, by id. */
export class Facings {
  private readonly byId = new Map<string, Facing>();

  of(id: string): Facing {
    return this.byId.get(id) ?? DEFAULT_FACING;
  }

  /** Turns a hero or ship at `from` toward `to`. */
  turn(id: string, from: Point, to: Point): void {
    const facing = facingToward(from, to);
    if (facing !== null) this.byId.set(id, facing);
  }

  /**
   * A whole move, shown or not: every step of it, the ship along, then what
   * the hero has before it at the end. The arguments of {@link facedAtEnd}.
   */
  moved(
    state: GameState,
    moved: Moved,
    events: readonly GameEvent[],
    path: readonly Point[],
  ): void {
    const hero = state.heroes.find((h) => h.id === moved.heroId);
    if (hero === undefined) return;
    let at: Point = { x: hero.x, y: hero.y };
    let carried = carriedAtStart(state, hero);
    for (const [x, y] of moved.cells) {
      carried = carryStep(state, carried, x, y);
      this.turn(hero.id, at, { x, y });
      if (carried !== null) this.turn(carried.shipId, at, { x, y });
      at = { x, y };
    }
    const faced = facedAtEnd(state, moved, events, path);
    if (faced === null) return;
    this.turn(hero.id, at, faced);
    if (carried !== null) this.turn(carried.shipId, at, faced);
  }

  /** Forgets everyone but these: a hero hired again starts anew. */
  keep(ids: Iterable<string>): void {
    const kept = new Set(ids);
    for (const id of this.byId.keys()) if (!kept.has(id)) this.byId.delete(id);
  }
}
