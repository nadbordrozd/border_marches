/**
 * Heroes ride on the road (bead border_marches-bzc.291): the hooves of every
 * hero, in all eight facings, land inside the dirt of a horizontal road, and
 * wandering monsters stand on the same line.
 */
import { describe, expect, it } from "vitest";
import {
  HERO_ASSETS,
  HERO_TURN_ASSETS,
  UNIT_ASSETS,
} from "../../src/assets/manifest.ts";
import type { UnitAsset } from "../../src/assets/manifest.ts";
import type { GameMap, MapObject } from "../../src/core/map/types.ts";
import { artFor, PICKUP_LIFT } from "../../src/assets/object-art.ts";
import { groundPatches } from "../../src/render/map/ground.ts";
import {
  ROAD_PIXEL,
  roadPixelAt,
  roadSegments,
} from "../../src/render/map/road.ts";
import {
  UNIT_GROUND_Y,
  atBuilding,
  objectEntries,
  overFog,
  raisedOver,
  unitEntry,
  unitLift,
} from "../../src/render/map/scene.ts";

const CELL = 80;
const ROAD_ROW = 2;
const WIDTH = 20;
/** A road straight across the map along row 2. */
const map: GameMap = {
  width: WIDTH,
  height: 5,
  seed: 0,
  cells: Array.from({ length: WIDTH * 5 }, (_, i) => ({
    terrain: "grass",
    obstacle: "none",
    road: Math.floor(i / WIDTH) === ROAD_ROW,
  })),
  objects: [],
};

/**
 * The rows of the road's cell that are dirt in every column: the narrowest
 * the wobbling band gets.
 */
function dirtBand(): { top: number; bottom: number } {
  const segments = roadSegments(map);
  let top = 0;
  let bottom = CELL;
  for (let x = CELL; x < (WIDTH - 1) * CELL; x += 1) {
    const rows = Array.from({ length: CELL }, (_, y) => y).filter(
      (y) => roadPixelAt(segments, x, ROAD_ROW * CELL + y) >= ROAD_PIXEL.DIRT,
    );
    top = Math.max(top, rows[0] ?? CELL);
    bottom = Math.min(bottom, rows.at(-1) ?? 0);
  }
  return { top, bottom };
}

/** One past the lowest row of a unit drawn on the road, in its cell. */
function contact(unit: UnitAsset, anchored = false): number {
  const e = unitEntry(unit, 3, ROAD_ROW, { anchored });
  return (e.sprites[0]?.dy ?? 0) + unit.feet.contactY - ROAD_ROW * CELL;
}

const object = (over: Partial<MapObject>): MapObject => ({
  id: "o",
  kind: "mine",
  x: 3,
  y: ROAD_ROW,
  footprint: { w: 1, h: 1 },
  blocked: [],
  data: {},
  ...over,
});

describe("heroes on a road", () => {
  const heroes = [...HERO_ASSETS, ...HERO_TURN_ASSETS];

  it("land their hooves inside the dirt, in all eight facings", () => {
    const band = dirtBand();
    expect(heroes).toHaveLength(HERO_ASSETS.length * 8);
    for (const hero of heroes) {
      // The hooves lie in the four rows above the contact line (UnitFeet).
      expect(contact(hero) - 4, hero.key).toBeGreaterThanOrEqual(band.top);
      expect(contact(hero) - 1, hero.key).toBeLessThanOrEqual(band.bottom);
    }
  });

  it("share the line with the monsters of the land", () => {
    for (const unit of [...heroes, ...UNIT_ASSETS])
      expect(contact(unit), unit.key).toBe(UNIT_GROUND_Y);
    const troll = objectEntries([
      object({ kind: "monster", data: { creature: "troll", count: 4 } }),
    ])[0];
    expect(troll?.lift).toBeGreaterThan(0);
  });

  it("are raised by less than half a cell, so a cell's centre stays its own", () => {
    for (const unit of [...heroes, ...UNIT_ASSETS]) {
      expect(unitLift(unit), unit.key).toBeGreaterThan(0);
      expect(unitLift(unit), unit.key).toBeLessThan(CELL / 2);
    }
  });

  it("cast their shadow at their feet", () => {
    for (const hero of heroes) {
      const e = unitEntry(hero, 3, ROAD_ROW);
      const s = e.shadows[0];
      if (s === undefined) throw new Error("no shadow");
      const foot = ROAD_ROW * CELL + UNIT_GROUND_Y;
      expect(s.cy - s.ry).toBeLessThan(foot);
      expect(s.cy + s.ry).toBeGreaterThan(foot);
    }
  });

  it("keep the building's own ground line on its doorstep", () => {
    const at = (o: Partial<MapObject>): boolean =>
      atBuilding([object(o)], 3, ROAD_ROW);
    expect(at({ kind: "mine" })).toBe(true);
    expect(at({ kind: "town" })).toBe(true);
    expect(at({ kind: "dwelling", data: { type: "no-such-type" } })).toBe(true);
    expect(at({ kind: "pickup", data: { resource: "gold" } })).toBe(false);
    expect(at({ kind: "monster", data: { creature: "troll" } })).toBe(false);
    expect(at({ kind: "artifact", data: { artifact: "x" } })).toBe(false);
    expect(at({ kind: "hero-start" })).toBe(false);
    expect(at({ x: 4 })).toBe(false);
    for (const hero of heroes)
      expect(contact(hero, true), hero.key).toBe(
        CELL / 2 - hero.anchor.y + hero.feet.contactY,
      );
  });
});

/** The entry of one object on cell (3, ROAD_ROW), on the given ground. */
const drawn = (over: Partial<MapObject>, ground: "grass" | "water" = "grass") =>
  objectEntries([object(over)], () => ground)[0]!;

const PICKUPS: readonly Partial<MapObject>[] = [
  ...["gold", "wood", "ore", "essence"].map((resource) => ({
    kind: "pickup" as const,
    data: { resource },
  })),
  { kind: "pickup", data: { chest: true } },
  { kind: "site", data: { type: "campfire" } },
  { kind: "site", data: { type: "sealed-box" } },
  { kind: "artifact", data: { type: "loose-scroll" } },
  { kind: "artifact", data: { artifact: "tin-sabre" } },
];

describe("loose pickups", () => {
  it("lie on the road, their base across its middle, level with the units", () => {
    const band = dirtBand();
    for (const p of PICKUPS) {
      const e = drawn(p);
      const name = JSON.stringify(p.data);
      expect(e.lift, name).toBe(PICKUP_LIFT);
      const base = e.sprites[0]!;
      const foot = base.dy + base.sh - ROAD_ROW * CELL;
      // The foot is just past the dirt; the base above it crosses the band.
      expect(foot, name).toBeGreaterThan(band.bottom);
      expect(foot, name).toBeLessThanOrEqual(UNIT_GROUND_Y + 6);
      expect(foot - 14, name).toBeLessThan(band.top);
    }
  });

  it("stay on their seat at sea, and signs and buildings on theirs", () => {
    expect(
      drawn({ kind: "site", data: { type: "sea-chest" } }, "water").lift,
    ).toBeUndefined();
    const site = object({ kind: "site", data: { type: "obelisk" } });
    expect(artFor("obelisk")?.seat).toBe("site");
    expect(objectEntries([site])[0]?.lift).toBe(0);
  });

  it("take their trodden earth with them", () => {
    const cy = (type: string): number =>
      groundPatches([object({ kind: "site", data: { type } })])[0]!.cy;
    expect(cy("obelisk") - cy("campfire")).toBe(PICKUP_LIFT);
  });
});

describe("pointing at what is raised", () => {
  const solid = (): boolean => true;
  const at = (e: ReturnType<typeof drawn>, dx: number, dy: number) =>
    raisedOver([e], (3 + dx) * CELL, ROAD_ROW * CELL + dy, solid);

  it("finds a unit's or a pickup's top in the cell above, by its lift", () => {
    const troll = drawn({ kind: "monster", data: { creature: "troll" } });
    const gold = drawn(PICKUPS[0]!);
    for (const e of [troll, gold]) {
      const lift = e.lift ?? 0;
      expect(at(e, 0.5, -1)).toBe(e);
      expect(at(e, 0.5, -lift)).toBe(e);
      // Above the raised rows, in the next column or in its own cell: no.
      expect(at(e, 0.5, -lift - 1)).toBeUndefined();
      expect(at(e, 1.5, -1)).toBeUndefined();
      expect(at(e, 0.5, 1)).toBeUndefined();
      // The centre of the cell above is never taken.
      expect(at(e, 0.5, -CELL / 2)).toBeUndefined();
    }
  });

  it("only where its picture is, and never a building", () => {
    const gold = drawn(PICKUPS[0]!);
    expect(
      raisedOver([gold], 3.5 * CELL, ROAD_ROW * CELL - 1, () => false),
    ).toBeUndefined();
    expect(at(drawn({ kind: "mine" }), 0.5, -1)).toBeUndefined();
  });
});

describe("at the edge of the fog", () => {
  const troll = drawn({ kind: "monster", data: { creature: "troll" } });
  const over = (
    e: ReturnType<typeof drawn>,
    explored: (x: number, y: number) => boolean,
  ): boolean => overFog(e, explored, map.width, map.height);

  it("shows a raised piece on an explored cell whole", () => {
    expect(over(troll, (_, y) => y >= ROAD_ROW)).toBe(true);
    expect(over(drawn(PICKUPS[0]!), (_, y) => y >= ROAD_ROW)).toBe(true);
    expect(over(unitEntry(HERO_ASSETS[0]!, 3, 2), (x) => x >= 3)).toBe(true);
  });

  it("never one on an unexplored cell, nor one away from the fog", () => {
    expect(over(troll, (_, y) => y > ROAD_ROW)).toBe(false);
    expect(over(troll, () => false)).toBe(false);
    expect(over(troll, () => true)).toBe(false);
  });

  it("leaves the map's top row alone: no fog lies beyond the map", () => {
    const top = unitEntry(HERO_ASSETS[0]!, 3, 0);
    expect(over(top, () => true)).toBe(false);
    expect(top.y0).toBeLessThan(0);
  });

  it("leaves buildings and what is not raised to the fog", () => {
    const explored = (_: number, y: number): boolean => y >= ROAD_ROW;
    expect(over(drawn({ kind: "mine" }), explored)).toBe(false);
    expect(
      over(unitEntry(HERO_ASSETS[0]!, 3, 2, { anchored: true }), explored),
    ).toBe(false);
  });
});
