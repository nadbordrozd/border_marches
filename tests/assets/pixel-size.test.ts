/**
 * One pixel grid on the map (bead border_marches-bzc.179): every sprite is
 * drawn 1:1, so its art must be drawn on its own grid. PixelLab now and then
 * returns a take drawn at a lower resolution and enlarged inside the canvas
 * (the Candy Kingdom summits of call `candy-peaks/big-b` at 7/3, two great
 * massifs at 2x); art/review/pixel-size.mjs finds that from the pixels.
 */
import { join, relative } from "node:path";
import { describe, expect, it } from "vitest";
import {
  pixelSize,
  pixelSizeOfFile,
  pngFiles,
} from "../../art/review/pixel-size.mjs";
import { doodadSpecs } from "../../src/render/map/doodads.ts";
import {
  decorationEntry,
  objectEntries,
  peakEntries,
} from "../../src/render/map/scene.ts";
import type { SceneEntry } from "../../src/render/map/scene.ts";
import { DECORATIONS } from "../../src/assets/decorations.ts";
import { PEAK_ASSETS } from "../../src/assets/peaks.ts";
import type { MapObject } from "../../src/core/map/types.ts";

const ASSETS = join(import.meta.dirname, "..", "..", "public", "assets");

/** Every folder of sprites the adventure map (or a battle) draws. */
const SPRITE_DIRS = [
  "battle",
  "objects",
  "terrain/decorations",
  "terrain/doodads",
  "terrain/forest",
  "terrain/mountains",
  "terrain/peaks",
  "terrain/trees",
  "towns",
  "units",
];

/**
 * Known and left alone: two imported Pulp Wars badlands clumps (the forest
 * pieces are battle obstacles only; the badlands art is bead bzc.178's).
 */
const KNOWN = new Set([
  "terrain/forest/badlands/piece-2x1-c.png",
  "terrain/forest/badlands/seam-3.png",
]);

/** A block of noise whose "pixels" are `factor` raster pixels wide. */
function noise(side: number, factor: number) {
  const data = new Uint8Array(side * side * 4);
  for (let y = 0; y < side; y += 1)
    for (let x = 0; x < side; x += 1) {
      const u = Math.floor((x + 0.5) / factor);
      const v = Math.floor((y + 0.5) / factor);
      const roll =
        (Math.imul(u * 7919 + v * 104729 + 13, 2654435761) >>> 9) % 3;
      data.set([roll * 100, roll * 80, 40, 255], (y * side + x) * 4);
    }
  return { width: side, height: side, data };
}

function object(
  id: string,
  kind: MapObject["kind"],
  x: number,
  w: number,
  h: number,
  data: Record<string, unknown>,
): MapObject {
  return { id, kind, x, y: 1, footprint: { w, h }, blocked: [], data };
}

describe("the map's pixel grid", () => {
  it("tells native art from enlarged art", () => {
    expect(pixelSize(noise(96, 1)).size).toBe(1);
    expect(pixelSize(noise(96, 2)).size).toBeCloseTo(2, 1);
    expect(pixelSize(noise(96, 7 / 3)).size).toBeCloseTo(7 / 3, 1);
    expect(pixelSize(noise(96, 3)).size).toBeCloseTo(3, 1);
  });

  it("has no enlarged sprite", () => {
    const found = SPRITE_DIRS.flatMap((dir) => pngFiles(join(ASSETS, dir)))
      .map((file) => ({
        file: relative(ASSETS, file),
        size: pixelSizeOfFile(file).size,
      }))
      .filter(({ file, size }) => size > 1 && !KNOWN.has(file))
      .map(({ file, size }) => `${file} (pixels ${size} wide)`);
    expect(found).toEqual([]);
  });

  it("draws peaks, decorations, doodads and objects 1:1", () => {
    const entries: SceneEntry[] = [
      ...peakEntries(
        PEAK_ASSETS.map((p) => ({
          key: p.key,
          x: 0,
          y: 0,
          w: p.w,
          h: p.h,
          baseX: 0,
          baseY: p.h,
          spill: false,
        })),
      ),
      ...DECORATIONS.map((d) => decorationEntry({ id: d.id, x: 3, y: 3 })),
      ...objectEntries([
        object("t", "town", 1, 3, 2, { faction: "candy" }),
        object("m", "mine", 4, 2, 1, { resource: "gold" }),
        object("p", "pickup", 6, 1, 1, { resource: "wood" }),
        object("c", "monster", 8, 1, 1, { creature: "raptor" }),
      ]),
    ];
    const scaled = entries
      .flatMap((e) => e.sprites)
      .filter((s) => (s.dw ?? s.sw) !== s.sw || (s.dh ?? s.sh) !== s.sh);
    expect(scaled).toEqual([]);
    expect(
      Object.values(doodadSpecs())
        .flat()
        .filter((spec) => spec.scale !== 1),
    ).toEqual([]);
  });
});
