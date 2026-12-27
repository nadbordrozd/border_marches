/**
 * Which way the heroes and ships of the adventure map look (bead
 * border_marches-bzc.290): the step's direction, then what the hero
 * attacks, takes, meets or visits. Hand-built games only.
 */
import { describe, expect, it } from "vitest";
import {
  moveHeroAlong,
  type GameEvent,
  type GameState,
} from "../../src/core/game/index.ts";
import type { MapObject } from "../../src/core/map/types.ts";
import { Facings, facingToward } from "../../src/ui/hero-facing.ts";
import { mapShips } from "../../src/ui/ships.ts";
import {
  field,
  gameOn,
  heroStart,
  mine,
  monster,
  ok,
  pickup,
  town,
} from "../core/game/helpers.ts";
import { STRAIT, boat, navalGame } from "../core/game/naval-helpers.ts";

type Cells = readonly (readonly [number, number])[];

/** Walks the hero there and gives the facings as the screen keeps them. */
function walk(
  state: GameState,
  cells: Cells,
  facings = new Facings(),
  heroId = "hero-0",
): { facings: Facings; state: GameState; events: GameEvent[] } {
  const path = cells.map(([x, y]) => ({ x, y }));
  const result = ok(moveHeroAlong(state, heroId, path));
  const moved = result.events.find((e) => e.type === "moved");
  if (moved?.type !== "moved") throw new Error("no move");
  facings.moved(state, moved, result.events, path);
  return { facings, ...result };
}

/** An object three cells wide and two high, entered at its bottom middle. */
const big = (obj: MapObject): MapObject => ({
  ...obj,
  footprint: { w: 3, h: 2 },
  blocked: [
    [obj.x - 1, obj.y],
    [obj.x + 1, obj.y],
    [obj.x - 1, obj.y - 1],
    [obj.x, obj.y - 1],
    [obj.x + 1, obj.y - 1],
  ],
});

describe("the direction of a step", () => {
  it("is one of eight, north up the screen", () => {
    const from = { x: 5, y: 5 };
    const around: [number, number, string][] = [
      [6, 5, "east"],
      [6, 6, "south-east"],
      [5, 6, "south"],
      [4, 6, "south-west"],
      [4, 5, "west"],
      [4, 4, "north-west"],
      [5, 4, "north"],
      [6, 4, "north-east"],
    ];
    for (const [x, y, facing] of around)
      expect(facingToward(from, { x, y })).toBe(facing);
  });

  it("is none on the spot", () => {
    expect(facingToward({ x: 2, y: 2 }, { x: 2, y: 2 })).toBeNull();
  });
});

describe("a hero's facing", () => {
  it("is south-east until it moves", () => {
    expect(new Facings().of("hero-0")).toBe("south-east");
  });

  it("is that of its last step, and stays", () => {
    const s = gameOn(field(8, 8), [], 4, 4);
    const west = walk(s, [
      [5, 4],
      [4, 3],
      [3, 3],
    ]);
    expect(west.facings.of("hero-0")).toBe("west");
    walk(west.state, [[4, 2]], west.facings);
    expect(west.facings.of("hero-0")).toBe("north-east");
  });

  it("turns to the stack it attacks, also without a step", () => {
    const s = gameOn(field(8, 8), [monster("m", 3, 5)], 4, 4);
    const { facings, events } = walk(s, [[3, 5]]);
    expect(events.some((e) => e.type === "battle")).toBe(true);
    expect(facings.of("hero-0")).toBe("south-west");
  });

  it("turns to the stack that stops it on the way", () => {
    // Riding east under the stack at (4, 1): its zone of control bites.
    const s = gameOn(field(9, 6), [monster("m", 4, 1)], 1, 2);
    const { facings, events } = walk(s, [
      [2, 2],
      [3, 2],
      [4, 2],
      [5, 2],
    ]);
    expect(events).toContainEqual(expect.objectContaining({ stop: "guarded" }));
    expect(facings.of("hero-0")).toBe("north-east");
  });

  it("turns to the pickup it takes from beside it", () => {
    const wood = pickup("p", 4, 2, { resource: "wood", amount: 5 });
    const s = gameOn(field(8, 8), [wood], 2, 3);
    const { facings, events } = walk(s, [
      [3, 3],
      [4, 3],
      [4, 2],
    ]);
    expect(events.some((e) => e.type === "pickup")).toBe(true);
    expect(facings.of("hero-0")).toBe("north");
  });

  it("turns to the building whose entrance it rode onto", () => {
    const s = gameOn(field(9, 8), [big(town("t", 5, 4, 0))], 3, 6);
    const { facings } = walk(s, [
      [4, 5],
      [5, 4],
    ]);
    expect(facings.of("hero-0")).toBe("north");
  });

  it("keeps the last step's on a site of one cell", () => {
    const s = gameOn(field(8, 8), [mine("m", 5, 4, "ore")], 4, 4);
    const { facings, events } = walk(s, [[5, 4]]);
    expect(events.some((e) => e.type === "mine-flagged")).toBe(true);
    expect(facings.of("hero-0")).toBe("east");
  });

  it("turns to the enemy hero it attacks", () => {
    const s = gameOn(field(8, 8), [heroStart(5, 3, 1)], 3, 4);
    const enemy = s.heroes.find((h) => h.owner === 1);
    if (enemy === undefined) throw new Error("no enemy hero");
    const { facings, events } = walk(s, [
      [4, 4],
      [enemy.x, enemy.y],
    ]);
    expect(events.some((e) => e.type === "battle")).toBe(true);
    expect(facings.of("hero-0")).toBe("north-east");
    expect(facings.of(enemy.id)).toBe("south-east");
  });

  it("is forgotten when the hero leaves the map", () => {
    const { facings } = walk(gameOn(field(8, 8), [], 4, 4), [[3, 4]]);
    facings.keep(["hero-0"]);
    expect(facings.of("hero-0")).toBe("west");
    facings.keep([]);
    expect(facings.of("hero-0")).toBe("south-east");
  });
});

describe("a ship's facing", () => {
  it("is its hero's while it sails, and its own once left", () => {
    const start = navalGame(STRAIT, [], [boat("boat-1", 5, 5)]);
    const s = {
      ...start,
      heroes: start.heroes.map((h) => ({ ...h, mp: 1500, seaMaxMp: 1500 })),
    };
    const { facings, state } = walk(s, [
      [5, 5],
      [6, 4],
      [5, 4],
    ]);
    expect(facings.of("ship-1")).toBe("west");
    expect(facings.of("hero-0")).toBe("west");
    const ashore = walk(state, [[4, 3]], facings);
    expect(ashore.facings.of("hero-0")).toBe("north-west");
    const [ship] = mapShips(ashore.state, [], new Map(), (id) =>
      ashore.facings.of(id),
    );
    expect(ship).toMatchObject({ x: 5, y: 4, facing: "west" });
  });
});
