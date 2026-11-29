/**
 * Scenery (bead border_marches-bzc.194): the larger non-blocking pieces the
 * renderer strews over open ground, and where they may lie.
 */
import { describe, expect, it } from "vitest";
import { CELL_PX } from "../../src/assets/manifest.ts";
import { SCENERY_ASSETS } from "../../src/assets/scenery.ts";
import { generateMap } from "../../src/core/map/generate.ts";
import { decorationCells, objectCells } from "../../src/core/map/types.ts";
import { decorationKind } from "../../src/data/decorations.ts";
import { tonePixels } from "../../src/render/map/scenery-paint.ts";
import { SCENERY } from "../../src/render/map/scenery.ts";
import type { SceneryPlacement } from "../../src/render/map/scenery.ts";
import { planTerrain } from "../../src/render/map/terrain-plan.ts";

const CELL = CELL_PX;

const map = generateMap(3, { size: "SM" });
const plan = planTerrain(map);
const { patches, clumps } = plan.scenery;

/** The foot of a clump, the middle of a patch: the cell it was placed in. */
const cellOf = (p: SceneryPlacement) => map.cells[p.row * map.width + p.col]!;

describe("scenery", () => {
  it("has clumps and patches for every land ground but the frosting", () => {
    for (const terrain of [
      "grass",
      "jungle",
      "steppe",
      "badlands",
      "wasteland",
      "volcanic",
      "snow",
      "sand",
      "swamp",
    ]) {
      const own = SCENERY_ASSETS.filter((a) => a.terrain === terrain);
      for (const layer of ["clump", "patch"])
        expect(
          own.filter((a) => a.layer === layer).length,
          `${terrain} ${layer}`,
        ).toBeGreaterThanOrEqual(3);
    }
    expect(SCENERY_ASSETS.some((a) => String(a.terrain) === "frosting")).toBe(
      false,
    );
    for (const a of SCENERY_ASSETS) {
      // Bigger than a doodad, smaller than a two-cell building.
      expect(a.w, a.key).toBeGreaterThanOrEqual(40);
      expect(a.w, a.key).toBeLessThanOrEqual(a.layer === "patch" ? 128 : 64);
      expect(a.h, a.key).toBeLessThanOrEqual(64);
    }
  });

  it("strews the open ground, the same every time", () => {
    const open = map.cells.filter(
      (c, i) =>
        c.terrain !== "water" &&
        c.obstacle === "none" &&
        !c.road &&
        !plan.featured.has(i),
    ).length;
    expect(patches.length).toBeGreaterThan(open * 0.2);
    expect(clumps.length).toBeGreaterThan(open * 0.12);
    expect(planTerrain(map).scenery).toEqual(plan.scenery);
  });

  it("stands on bare ground of its own kind, never on a road or an object", () => {
    const things = new Set<number>();
    for (const o of map.objects)
      if (o.kind !== "buried")
        for (const [x, y] of objectCells(o)) things.add(y * map.width + x);
    for (const p of [...patches, ...clumps]) {
      const cell = cellOf(p);
      expect(cell.terrain).toBe(p.asset.terrain);
      expect(cell.obstacle).toBe("none");
      expect(cell.road).toBe(false);
      expect(things.has(p.row * map.width + p.col)).toBe(false);
      expect([p.w, p.h]).toEqual([p.asset.w, p.asset.h]);
    }
    // A clump keeps off every map decoration; a patch only off the props.
    const decorated = new Set<number>();
    const props = new Set<number>();
    for (const d of map.decorations ?? [])
      for (const [x, y] of decorationCells(d)) {
        decorated.add(y * map.width + x);
        if (decorationKind(d.id)?.passable === false)
          props.add(y * map.width + x);
      }
    for (const p of clumps)
      expect(decorated.has(p.row * map.width + p.col)).toBe(false);
    for (const p of patches)
      expect(props.has(p.row * map.width + p.col)).toBe(false);
  });

  it("keeps clumps apart, off the cell's middle column and away from loot", () => {
    const loot = map.objects.filter(
      (o) => o.kind === "pickup" || o.kind === "artifact",
    );
    expect(loot.length).toBeGreaterThan(0);
    for (const p of clumps) {
      const footX = p.x + p.w / 2;
      expect(Math.abs((footX % CELL) - CELL / 2)).toBeGreaterThanOrEqual(
        SCENERY.offCentre - 1,
      );
      for (const o of loot)
        expect(
          Math.max(Math.abs(o.x - p.col), Math.abs(o.y - p.row)),
          `${p.asset.key} beside ${o.id}`,
        ).toBeGreaterThan(0);
    }
    for (let i = 0; i < clumps.length; i += 1)
      for (let j = i + 1; j < clumps.length; j += 1) {
        const a = clumps[i]!;
        const b = clumps[j]!;
        const d = Math.hypot(
          a.x + a.w / 2 - (b.x + b.w / 2),
          a.y + a.h - (b.y + b.h),
        );
        expect(d).toBeGreaterThan(SCENERY.clumpGap - 2);
      }
  });

  it("draws the patches with the ground and the clumps with the bodies", () => {
    expect(plan.flats.length).toBe(patches.length);
    const keys = new Set(
      plan.bodies.flatMap((e) => e.sprites.map((s) => s.key)),
    );
    for (const p of clumps) expect(keys.has(p.asset.key)).toBe(true);
    for (const p of patches) expect(keys.has(p.asset.key)).toBe(false);
    // Neither casts a shadow, so none looks like a prop in the way.
    expect(plan.flats.every((e) => e.shadows.length === 0)).toBe(true);
  });

  it("is toned calmer: the black outline takes the ground's colour", () => {
    const px = new Uint8ClampedArray([
      0, 0, 0, 255, 255, 0, 0, 255, 0, 0, 0, 0,
    ]);
    tonePixels(px, "grass", "clump");
    // The outline lifts to a dark green.
    expect(px[1]).toBeGreaterThan(60);
    expect(px[1]).toBeGreaterThan(px[0]!);
    // A pure red loses some of its strength; clear pixels stay clear.
    expect(px[4]).toBeLessThan(250);
    expect(px[5]).toBeGreaterThan(0);
    expect(px[11]).toBe(0);
  });
});
