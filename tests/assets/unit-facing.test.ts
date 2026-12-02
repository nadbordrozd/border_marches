/**
 * Battle facing (ART_DIRECTION.md section 8, beads bzc.207 and bzc.232):
 * every creature's sprite, and every hero class's mounted sprite, faces
 * right, and the battle mirrors a stack that faces left. Facing takes an
 * eye, so art/review/unit-facing.json records what was seen on the review
 * sheet (node art/review/unit-facing.mjs sheet <out.png>) with the pixel
 * hash of the file seen; a changed or new sprite fails here until it is
 * looked at and recorded. The feet anchors are re-measured from the pixels,
 * since a flip moves them.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
// @ts-expect-error the studio's PNG helper has no types
import { decodePng, pixelSha256 } from "../../tools/art/lib/png.mjs";
import {
  HERO_ASSETS,
  UNIT_ASSETS,
  type UnitAsset,
  type UnitFeet,
} from "../../src/assets/manifest.ts";
import { CREATURE_ART, HERO_CLASS_ART } from "../../src/assets/unit-art.ts";

interface Raster {
  readonly width: number;
  readonly height: number;
  readonly data: Uint8Array;
}

interface FacingTable {
  readonly sprites: Readonly<
    Record<string, { readonly facing: string; readonly pixels: string }>
  >;
}

const ROOT = join(import.meta.dirname, "../..");
const TABLE = JSON.parse(
  readFileSync(join(ROOT, "art/review/unit-facing.json"), "utf8"),
) as FacingTable;

function raster(asset: UnitAsset): Raster {
  return decodePng(readFileSync(join(ROOT, "public", asset.path))) as Raster;
}

/**
 * The Pulp Wars measure (manifest.ts UnitFeet): `contactY` one past the
 * lowest opaque row, foot the opaque extent of the 4 rows above it, base of
 * the 14 rows above it (right exclusive).
 */
function measureFeet(r: Raster): UnitFeet {
  const opaque = (x: number, y: number) =>
    (r.data[(y * r.width + x) * 4 + 3] ?? 0) > 0;
  let contactY = 0;
  for (let y = r.height - 1; y >= 0 && contactY === 0; y--)
    for (let x = 0; x < r.width; x++)
      if (opaque(x, y)) {
        contactY = y + 1;
        break;
      }
  const extent = (rows: number): [number, number] => {
    let left = r.width;
    let right = 0;
    for (let y = Math.max(0, contactY - rows); y < contactY; y++)
      for (let x = 0; x < r.width; x++)
        if (opaque(x, y)) {
          left = Math.min(left, x);
          right = Math.max(right, x + 1);
        }
    return [left, right];
  };
  const [footLeft, footRight] = extent(4);
  const [baseLeft, baseRight] = extent(14);
  return { contactY, footLeft, footRight, baseLeft, baseRight };
}

const byKey = new Map(
  [...UNIT_ASSETS, ...HERO_ASSETS].map((asset) => [asset.key, asset]),
);
const battleSprites = [
  ...new Set([
    ...Object.values(CREATURE_ART),
    ...Object.values(HERO_CLASS_ART),
  ]),
].sort();

describe("battle sprites face right", () => {
  it("every creature and hero class sprite is in the facing table", () => {
    const missing = battleSprites.filter((key) => !(key in TABLE.sprites));
    expect(
      missing,
      "look at them on `node art/review/unit-facing.mjs sheet`, then `record` them",
    ).toEqual([]);
  });

  it("every recorded sprite faces right", () => {
    const wrong = Object.entries(TABLE.sprites)
      .filter(([, e]) => e.facing !== "right")
      .map(([key, e]) => `${key}: ${e.facing}`);
    expect(wrong, "fix a wrong facing at its source (flipX)").toEqual([]);
  });

  it("every sprite is the one that was looked at", () => {
    const changed = battleSprites.filter((key) => {
      const asset = byKey.get(key);
      const entry = TABLE.sprites[key];
      return (
        asset === undefined ||
        entry === undefined ||
        pixelSha256(raster(asset)) !== entry.pixels
      );
    });
    expect(
      changed,
      "changed sprites: check their facing on the review sheet, then `record` them",
    ).toEqual([]);
  });

  it("the Caveman, Orc Brute and Seedling are mirrored from their takes", () => {
    const recipes = JSON.parse(
      readFileSync(join(ROOT, "art/sets/battle-facing/recipes.json"), "utf8"),
    ) as { outputs: { path: string; steps?: { op: string }[] }[] };
    for (const key of [
      "dinosaur-caveman",
      "goblin-orc-brute",
      "stray-seedling",
    ]) {
      const output = recipes.outputs.find(
        (o) => o.path === `public/assets/units/${key}.png`,
      );
      expect(
        output?.steps?.map((s) => s.op),
        key,
      ).toContain("flipX");
    }
  });
});

describe("unit feet anchors", () => {
  it("match the pixels of every unit and hero sprite", () => {
    for (const asset of [...UNIT_ASSETS, ...HERO_ASSETS])
      expect(measureFeet(raster(asset)), asset.key).toEqual(asset.feet);
  });
});
