/**
 * The heroes and ships drawn in eight facings (bead border_marches-bzc.290,
 * src/assets/hero-turns.ts): every one has its art, its feet are measured
 * from the PNG, and turning moves neither the ground line nor the size.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
// @ts-expect-error the studio's PNG helper has no types
import { decodePng } from "../../tools/art/lib/png.mjs";
import {
  DEFAULT_FACING,
  FACINGS,
  turnedKey,
} from "../../src/assets/hero-turns.ts";
import { SHIP_ART, shipArt } from "../../src/assets/map-objects.ts";
import {
  HERO_ASSETS,
  HERO_TURN_ASSETS,
  type ImageAsset,
  type UnitAsset,
} from "../../src/assets/manifest.ts";
import { HERO_CLASS_ART } from "../../src/assets/unit-art.ts";

interface Raster {
  readonly width: number;
  readonly height: number;
  readonly data: Uint8Array;
}

const raster = (asset: ImageAsset): Raster =>
  decodePng(
    readFileSync(join(import.meta.dirname, "../../public", asset.path)),
  ) as Raster;

/** The opaque extent of rows [y0, y1): first and one past last column. */
function extent(r: Raster, y0: number, y1: number): [number, number] {
  let left = r.width;
  let right = 0;
  for (let y = Math.max(0, y0); y < y1; y++)
    for (let x = 0; x < r.width; x++)
      if ((r.data[(y * r.width + x) * 4 + 3] ?? 0) > 0) {
        left = Math.min(left, x);
        right = Math.max(right, x + 1);
      }
  return [left, right];
}

const filled = (r: Raster, y: number): boolean => extent(r, y, y + 1)[1] > 0;

function rows(r: Raster): { top: number; bottom: number } {
  let top = 0;
  while (!filled(r, top)) top++;
  let bottom = r.height;
  while (!filled(r, bottom - 1)) bottom--;
  return { top, bottom };
}

const turns = (hero: UnitAsset): UnitAsset[] =>
  FACINGS.filter((f) => f !== DEFAULT_FACING).map((f) => {
    const found = HERO_TURN_ASSETS.find(
      (a) => a.key === turnedKey(hero.key, f),
    );
    if (found === undefined) throw new Error(`${hero.key} has no ${f}`);
    return found;
  });

describe("turned heroes", () => {
  it("exist for every hero class in all eight facings", () => {
    const keys = [...new Set(Object.values(HERO_CLASS_ART))].sort();
    expect(HERO_ASSETS.map((h) => h.key).sort()).toEqual(keys);
    for (const hero of HERO_ASSETS) expect(turns(hero)).toHaveLength(7);
    expect(HERO_TURN_ASSETS).toHaveLength(HERO_ASSETS.length * 7);
  });

  it("have the feet of their PNGs", () => {
    for (const a of HERO_TURN_ASSETS) {
      const r = raster(a);
      const contactY = rows(r).bottom;
      const [footLeft, footRight] = extent(r, contactY - 4, contactY);
      const [baseLeft, baseRight] = extent(r, contactY - 14, contactY);
      expect(
        { footLeft, footRight, baseLeft, baseRight, contactY },
        a.key,
      ).toEqual(a.feet);
    }
  });

  it("stand on their south-east sprite's ground line, at its size", () => {
    for (const hero of HERO_ASSETS) {
      const front = rows(raster(hero));
      for (const a of turns(hero)) {
        expect(a.feet.contactY - a.anchor.y, a.key).toBe(
          hero.feet.contactY - hero.anchor.y,
        );
        const { top, bottom } = rows(raster(a));
        const grown = bottom - top - (front.bottom - front.top);
        expect(Math.abs(grown), a.key).toBeLessThanOrEqual(6);
      }
    }
  });
});

describe("turned ships", () => {
  it("sit on the waterline with a bare mast for the owner's flag", () => {
    for (const look of ["sailing", "moored"] as const)
      for (const facing of FACINGS) {
        const ship = shipArt(look, facing);
        const label = `${look} ${facing}`;
        const r = raster(ship.asset);
        expect([r.width, r.height], label).toEqual([
          SHIP_ART[look].asset.w,
          SHIP_ART[look].asset.h,
        ]);
        expect(ship.foot.y, label).toBe(rows(r).bottom - 1);
        const mast = ship.mast;
        const front = SHIP_ART[look];
        if (mast === null) throw new Error(`${label}: no mast`);
        expect(ship.foot.y - mast.y, label).toBe(
          front.foot.y - (front.mast?.y ?? 0),
        );
        const alpha = (x: number, y: number): number =>
          r.data[(y * r.width + x) * 4 + 3] ?? 0;
        for (let y = rows(r).top + 1; y <= mast.y; y++)
          for (let dx = -2; dx <= 1; dx++)
            expect(alpha(mast.x + dx, y), `${label} ${dx},${y}`).toBe(255);
      }
    expect(shipArt("sailing").asset).toBe(SHIP_ART.sailing.asset);
    expect(shipArt("pirate", "west")).toBe(SHIP_ART.pirate);
  });
});
