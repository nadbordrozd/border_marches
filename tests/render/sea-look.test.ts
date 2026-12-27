/**
 * Things on the water (bead border_marches-bzc.201): nothing on the sea
 * floats above or stands on the surface. Sea sites and pickups and every
 * creature on a sea cell are drawn without a ground shadow, sunk at a
 * waterline, collared in foam or perched on a rock; the Corsair is the
 * pirate ship; sea scenery is strewn on open water only.
 */
import { describe, expect, it } from "vitest";
import { HEAVY_TIMEOUT } from "../timeouts.ts";
import { CELL_PX } from "../../src/assets/manifest.ts";
import { SHIP_ART } from "../../src/assets/map-objects.ts";
import { artFor } from "../../src/assets/object-art.ts";
import { SEA_SCENERY_ASSETS } from "../../src/assets/sea-scenery.ts";
import { generateMap } from "../../src/core/map/generate.ts";
import { buildNamedMap } from "../../src/core/map/named.ts";
import { createMap, objectCells } from "../../src/core/map/types.ts";
import type { GameMap, MapObject } from "../../src/core/map/types.ts";
import { SEA_OBJECT_TYPE_IDS } from "../../src/data/sea-objects.ts";
import { mapAssetList } from "../../src/render/map/asset-list.ts";
import { groundOf, objectEntries } from "../../src/render/map/scene.ts";
import {
  PERCH_ROCKS,
  SEA_CREATURE_LOOKS,
  SEA_SITE_LOOKS,
} from "../../src/render/map/sea-look.ts";
import {
  paintSea,
  SEA_PAINT,
  seaBox,
  type Raster,
  type SeaBake,
} from "../../src/render/map/sea-paint.ts";
import {
  seaPickupCount,
  seaSceneryCap,
} from "../../src/render/map/sea-scenery.ts";
import { seaShowcase } from "../../src/render/map/sea-showcase.ts";
import { planTerrain } from "../../src/render/map/terrain-plan.ts";

const CELL = CELL_PX;

/** A solid w x h block of one colour. */
function block(w: number, h: number): Raster {
  const data = new Uint8ClampedArray(w * h * 4);
  for (let o = 0; o < data.length; o += 4) {
    data[o] = 200;
    data[o + 1] = 40;
    data[o + 2] = 40;
    data[o + 3] = 255;
  }
  return { width: w, height: h, data };
}

const alpha = (r: Raster, x: number, y: number): number =>
  r.data[(y * r.width + x) * 4 + 3] ?? 0;

const red = (r: Raster, x: number, y: number): boolean =>
  r.data[(y * r.width + x) * 4] === 200 &&
  r.data[(y * r.width + x) * 4 + 1] === 40;

function site(
  type: string,
  kind: MapObject["kind"],
  x: number,
  y: number,
  size = 1,
  data: Record<string, unknown> = {},
): MapObject {
  return {
    id: `${type}-${x}-${y}`,
    kind,
    x,
    y,
    footprint: { w: size, h: size },
    blocked: [],
    data: { type, ...data },
  };
}

describe("sea paint (bead bzc.201)", () => {
  const bake: SeaBake = {
    base: "x",
    w: 20,
    h: 30,
    mode: "sink",
    footX: 10,
    footY: 29,
    depth: 12,
  };

  it("cuts a sunk sprite at its waterline: faded under it, gone below", () => {
    const out = paintSea(block(20, 30), bake);
    const box = seaBox(bake);
    expect([out.width, out.height]).toEqual([box.w, box.h]);
    // Well above the waterline the sprite is itself.
    const top = box.oy + 2;
    expect(red(out, box.ox + 10, top)).toBe(true);
    expect(alpha(out, box.ox + 10, top)).toBe(255);
    // Just under it the sprite is never itself: tinted, faint or foam.
    for (let dy = 2; dy < SEA_PAINT.ghostRows; dy += 1)
      expect(red(out, box.ox + 10, box.waterY + dy)).toBe(false);
    // Past the ghost rows, nothing of the sprite is left.
    const gone = box.waterY + SEA_PAINT.ghostRows + 2;
    for (let x = box.ox + 6; x < box.ox + 14; x += 1)
      if (gone < out.height) expect(red(out, x, gone)).toBe(false);
  });

  it("lays foam across the sprite where it meets the water", () => {
    const out = paintSea(block(20, 30), bake);
    const box = seaBox(bake);
    let foam = 0;
    for (let x = box.ox; x < box.ox + 20; x += 1)
      for (let dy = -2; dy <= 2; dy += 1) {
        const o = ((box.waterY + dy) * out.width + x) * 4;
        if ((out.data[o] ?? 0) > 230 && (out.data[o + 2] ?? 0) > 230) foam += 1;
      }
    expect(foam).toBeGreaterThan(15);
  });

  it("collars a site: foam beside and under its base, the site whole", () => {
    const collar: SeaBake = { ...bake, mode: "collar", depth: 0 };
    const out = paintSea(block(20, 30), collar);
    const box = seaBox(collar);
    // The site above its base is untouched.
    expect(red(out, box.ox + 10, box.oy + 10)).toBe(true);
    // Foam beside the base, outside the sprite.
    const bottom = box.oy + 29;
    let beside = 0;
    for (let x = box.ox - 3; x < box.ox; x += 1)
      if (alpha(out, x, bottom) > 0) beside += 1;
    expect(beside).toBeGreaterThan(0);
  });

  it("perches a creature on a rock: feet on the rock's top, waterline at its foot", () => {
    const rock = PERCH_ROCKS[0]!;
    const perch: SeaBake = { ...bake, mode: "perch", depth: 0, rock };
    const box = seaBox(perch);
    expect(box.waterY).toBe(box.oy + bake.footY - rock.seat + rock.h - 1);
    const out = paintSea(block(20, 30), perch, block(rock.w, rock.h));
    expect(out.height).toBe(box.h);
    // The creature is drawn whole over the rock.
    expect(red(out, box.ox + 10, box.oy + bake.footY)).toBe(true);
  });
});

describe("sea looks (bead bzc.201)", () => {
  it("covers every sea type that stands in the water", () => {
    const coastal = new Set([
      "fishing-village",
      "pirate-cove",
      "shipwright",
      "ferry-landing",
      "moored-boat",
    ]);
    for (const type of SEA_OBJECT_TYPE_IDS)
      if (!coastal.has(type)) expect(SEA_SITE_LOOKS[type], type).toBeDefined();
  });

  it("draws no ground shadow under anything on the water", () => {
    const map = seaShowcase();
    const entries = objectEntries(map.objects, groundOf(map));
    expect(entries.length).toBe(map.objects.length);
    for (const e of entries) expect(e.shadows, e.objectId).toEqual([]);
  });

  it("sinks the sea pickups, collars the bare sites, keeps the foamy rocks", () => {
    const keys = (type: string, kind: MapObject["kind"], size = 1) =>
      objectEntries([site(type, kind, 2, 2, size)])[0]!.sprites[0]!;
    for (const t of ["flotsam", "sea-chest", "castaway", "message-in-a-bottle"])
      expect(keys(t, "site").sea?.mode, t).toBe("sink");
    expect(keys("siren-grotto", "dwelling", 2).sea?.mode).toBe("collar");
    expect(keys("lighthouse", "site").sea?.mode).toBe("collar");
    expect(keys("buoy", "site").sea).toBeUndefined();
    expect(keys("pearl-bed", "mine", 2).sea).toBeUndefined();
  });

  it("puts a creature on a sea cell in the water, on a rock or a ship", () => {
    const monster = (creature: string): MapObject => ({
      id: `m-${creature}`,
      kind: "monster",
      x: 3,
      y: 3,
      footprint: { w: 1, h: 1 },
      blocked: [],
      data: { creature, count: 5 },
    });
    const on = (creature: string, wet: boolean) =>
      objectEntries([monster(creature)], () => (wet ? "water" : "grass"))[0]!;
    // On land a creature stands with its shadow, as before.
    expect(on("jellyfish", false).shadows.length).toBe(1);
    expect(on("jellyfish", false).sprites[0]!.sea).toBeUndefined();
    // On the water: sunk, perched, or the pirate ship.
    expect(on("jellyfish", true).sprites[0]!.sea?.mode).toBe("sink");
    expect(on("siren", true).sprites[0]!.sea?.mode).toBe("perch");
    expect(on("giant-crab", true).sprites[0]!.sea?.rock).toBeDefined();
    expect(on("corsair", true).sprites[0]!.key).toBe(SHIP_ART.pirate.asset.key);
    // Any other creature on the water sinks too.
    expect(on("goblin", true).sprites[0]!.sea?.mode).toBe("sink");
    // A sunk creature's waterline lies in its own cell.
    const s = on("kraken", true).sprites[0]!;
    const box = seaBox(s.sea!);
    const waterY = s.dy + box.waterY;
    expect(waterY).toBeGreaterThan(3 * CELL);
    expect(waterY).toBeLessThan(4 * CELL);
    expect(SEA_CREATURE_LOOKS["corsair"]?.mode).toBe("ship");
  });

  it("draws the lighthouse, the shipwrecks and the whirlpool bigger", () => {
    expect(artFor("lighthouse")!.asset.h).toBeGreaterThan(95);
    expect(artFor("whirlpool")!.asset.w).toBeGreaterThan(85);
    expect(artFor("shipwreck", "small")!.asset.w).toBeGreaterThan(110);
    expect(artFor("shipwreck", "large")!.asset.w).toBeGreaterThan(135);
  });
});

describe("sea scenery (bead bzc.201)", () => {
  it("loads every piece with the map", () => {
    const keys = new Set(mapAssetList().map((a) => a.key));
    for (const a of SEA_SCENERY_ASSETS)
      expect(keys.has(a.key), a.key).toBe(true);
  });

  it(
    "strews pieces on open water only, clear of objects, the same every time",
    () => {
      const map = buildNamedMap("saltglass-isles");
      const plan = planTerrain(map);
      const pieces = plan.seaScenery;
      // A third of its sea pickups since bead bzc.242 (was over 40).
      expect(pieces.length).toBeGreaterThan(10);
      const objectCellSet = new Set<number>();
      for (const o of map.objects)
        for (const [x, y] of objectCells(o))
          objectCellSet.add(y * map.width + x);
      for (const p of pieces) {
        const col = Math.floor(p.waterX / CELL);
        const row = Math.floor(p.waterY / CELL);
        const i = row * map.width + col;
        expect(map.cells[i]?.terrain).toBe("water");
        expect(objectCellSet.has(i)).toBe(false);
        expect(plan.reefs.cells[i]).not.toBe(1);
      }
      const again = planTerrain(buildNamedMap("saltglass-isles")).seaScenery;
      expect(again.map((p) => `${p.key}@${p.x},${p.y}`)).toEqual(
        pieces.map((p) => `${p.key}@${p.x},${p.y}`),
      );
    },
    HEAVY_TIMEOUT,
  );

  it("strews nothing that looks like loot (bead bzc.242)", () => {
    for (const a of SEA_SCENERY_ASSETS)
      expect(a.key, a.key).not.toMatch(/plank|barrel|crate|chest|bottle/);
  });

  it(
    "leaves the pickups three to one against the scenery on open water (bead bzc.242)",
    () => {
      const maps: Array<[string, GameMap]> = [
        ["saltglass-isles", buildNamedMap("saltglass-isles")],
        ["tenfold-shore", buildNamedMap("tenfold-shore")],
        ["islands M 1", generateMap(1, { size: "M", water: "islands" })],
        ["inland M 2", generateMap(2, { size: "M", water: "inland" })],
        ["coast M 3", generateMap(3, { size: "M", water: "coast" })],
      ];
      for (const [label, map] of maps) {
        const pickups = seaPickupCount(map);
        const pieces = planTerrain(map).seaScenery.length;
        expect(pieces, label).toBe(seaSceneryCap(map));
        expect(pieces, label).toBeGreaterThan(0);
        expect(pickups / pieces, label).toBeGreaterThanOrEqual(2.5);
        expect(pickups / pieces, label).toBeLessThanOrEqual(3.6);
      }
    },
    HEAVY_TIMEOUT,
  );

  it("strews nothing on a dry map", () => {
    const map = createMap(20, 20, 3, "grass");
    expect(planTerrain(map).seaScenery).toEqual([]);
  });
});
