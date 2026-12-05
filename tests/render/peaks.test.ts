/**
 * Mountain ranges as a crowd of front-view peaks (bead border_marches-xaj.30):
 * placement is deterministic, peaks obey the height cap, feet keep off roads,
 * objects, entrances and water, and the sprites really close a range.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { inflateSync } from "node:zlib";
import { describe, expect, it } from "vitest";
import { CELL_PX, GROUND_TERRAINS } from "../../src/assets/manifest.ts";
import type { GroundTerrain } from "../../src/assets/manifest.ts";
import {
  PEAK_ASSETS,
  PEAK_BORROW,
  PEAK_CLIPPED,
  PEAK_FAMILY,
  peaksOf,
} from "../../src/assets/peaks.ts";
import { createMap } from "../../src/core/map/types.ts";
import type { GameMap, MapObject } from "../../src/core/map/types.ts";
import { generateMap } from "../../src/core/map/generate.ts";
import { canopyBands, treeRow } from "../../src/render/map/canopy.ts";
import {
  PEAKS,
  PEAK_APRON,
  PEAK_UNDER_MIX,
  buildPeakField,
  paintPeakUnder,
  peakDepth,
  placePeaks,
  rangeTop,
} from "../../src/render/map/peaks.ts";
import type { PeakField, PlacedPeak } from "../../src/render/map/peaks.ts";
import {
  CHUNKY_MOUNTAINS_DEFAULT,
  CLASSIC_PEAK_SPRITES,
  PEAK_SPRITES,
  chunkyMountains,
  featuredCells,
  peakTable,
} from "../../src/render/map/scene.ts";
import {
  PEAK_TONE,
  paintsAsMassif,
  toneRgba,
} from "../../src/render/map/peak-paint.ts";

const CELL = CELL_PX;
const PUBLIC = join(import.meta.dirname, "..", "..", "public");

/** Pixels of a baked studio PNG (8-bit RGBA, filter 0 rows). */
function rgbaOf(path: string): { w: number; h: number; rgba: Uint8Array } {
  const file = readFileSync(join(PUBLIC, path));
  let at = 8;
  let w = 0;
  let h = 0;
  const idat: Buffer[] = [];
  while (at < file.length) {
    const length = file.readUInt32BE(at);
    const type = file.subarray(at + 4, at + 8).toString("latin1");
    const data = file.subarray(at + 8, at + 8 + length);
    if (type === "IHDR") {
      w = data.readUInt32BE(0);
      h = data.readUInt32BE(4);
    } else if (type === "IDAT") idat.push(data);
    at += 12 + length;
  }
  const raw = inflateSync(Buffer.concat(idat));
  const rgba = new Uint8Array(w * h * 4);
  for (let y = 0; y < h; y += 1)
    rgba.set(
      raw.subarray(y * (w * 4 + 1) + 1, (y + 1) * (w * 4 + 1)),
      y * w * 4,
    );
  return { w, h, rgba };
}

/** Alpha of a baked studio PNG. */
function alphaOf(path: string): { w: number; h: number; alpha: Uint8Array } {
  const { w, h, rgba } = rgbaOf(path);
  const alpha = new Uint8Array(w * h);
  for (let i = 0; i < w * h; i += 1) alpha[i] = rgba[i * 4 + 3] ?? 0;
  return { w, h, alpha };
}

/**
 * The longest straight run down the outermost painted column on each side
 * of a peak image, counting only paint that is not outline (bead bzc.167):
 * a drawn side ends in its dark line or meets the edge in a corner, while
 * art that runs off the image leaves a vertical cut of rock or slope.
 */
function sideCuts(path: string): { left: number; right: number } {
  const { w, h, rgba } = rgbaOf(path);
  const paint = (x: number, y: number): boolean => {
    const o = (y * w + x) * 4;
    const grey = 0.3 * rgba[o]! + 0.59 * rgba[o + 1]! + 0.11 * rgba[o + 2]!;
    return rgba[o + 3]! > 128 && grey >= PEAK_TONE.outlineGrey;
  };
  let x0 = w;
  let x1 = -1;
  for (let y = 0; y < h; y += 1)
    for (let x = 0; x < w; x += 1)
      if (rgba[(y * w + x) * 4 + 3] !== 0) {
        x0 = Math.min(x0, x);
        x1 = Math.max(x1, x);
      }
  const run = (x: number): number => {
    let best = 0;
    let now = 0;
    for (let y = 0; y < h; y += 1) {
      now = paint(x, y) ? now + 1 : 0;
      best = Math.max(best, now);
    }
    return best;
  };
  return { left: run(x0), right: run(x1) };
}

const MASKS = new Map(PEAK_ASSETS.map((p) => [p.key, alphaOf(p.path)]));

function rangeMap(rows: readonly string[], terrain: GroundTerrain): GameMap {
  const height = rows.length;
  const width = rows[0]?.length ?? 0;
  const map = createMap(width, height, 7);
  rows.forEach((row, y) =>
    [...row].forEach((c, x) => {
      const cell = map.cells[y * width + x]!;
      cell.terrain = c === "~" ? "water" : terrain;
      if (c === "M") cell.obstacle = "mountain";
      if (c === "F") cell.obstacle = "forest";
      if (c === "#") cell.road = true;
    }),
  );
  return map;
}

const RANGE = [
  "................",
  "...MMMMMMMM.....",
  "..MMMMMMMMMMM...",
  "..MMMMMMMMMMMM..",
  "...MMMMMMMMMM#..",
  "....MMMMMMM.~#..",
  "............~#..",
  "................",
];

const place = (map: GameMap, objects: readonly MapObject[] = []) =>
  placePeaks(buildPeakField(map, featuredCells(map, objects)), PEAK_SPRITES);

/** Share of deep range pixels the sprites alone cover. */
function coverage(field: PeakField, peaks: readonly PlacedPeak[]): number {
  const W = field.width * CELL;
  const H = field.height * CELL;
  const painted = new Uint8Array(W * H);
  for (const peak of peaks) {
    const mask = MASKS.get(peak.key)!;
    for (let y = 0; y < mask.h; y += 1)
      for (let x = 0; x < mask.w; x += 1)
        if (mask.alpha[y * mask.w + x] !== 0)
          painted[(peak.y + y) * W + peak.x + x] = 1;
  }
  let inside = 0;
  let covered = 0;
  for (let y = 0; y < H; y += 2)
    for (let x = 0; x < W; x += 2) {
      if (peakDepth(field, x, y) < PEAKS.underInset) continue;
      if (
        field.rock[
          Math.floor(y / CELL) * field.width + Math.floor(x / CELL)
        ] !== 1
      )
        continue;
      inside += 1;
      covered += painted[y * W + x] ?? 0;
    }
  return covered / inside;
}

describe("peak assets", () => {
  it("gives every ground all three tiers", () => {
    for (const terrain of GROUND_TERRAINS)
      for (const tier of ["foothill", "peak", "summit"] as const)
        expect(
          peaksOf(terrain).filter((p) => p.tier === tier).length,
          `${terrain} ${tier}`,
        ).toBeGreaterThanOrEqual(3);
  });

  it("match the sizes in the table, with paint on the foot row", () => {
    for (const asset of PEAK_ASSETS) {
      const mask = MASKS.get(asset.key)!;
      expect([mask.w, mask.h], asset.key).toEqual([asset.w, asset.h]);
      const foot = mask.alpha.subarray((mask.h - 1) * mask.w);
      expect(
        foot.some((a) => a !== 0),
        asset.key,
      ).toBe(true);
    }
  });
});

describe("peak sides (bead bzc.167)", () => {
  it("lists every sprite whose art runs off its image, and none worse than 24 rows", () => {
    const found: Record<string, string> = {};
    for (const asset of PEAK_ASSETS) {
      const { left, right } = sideCuts(asset.path);
      // A cut this tall is a clipped subject: retired, not placed with care.
      expect(Math.max(left, right), asset.key).toBeLessThanOrEqual(24);
      const side =
        left >= 8 && right >= 8
          ? "both"
          : left >= 8
            ? "left"
            : right >= 8
              ? "right"
              : undefined;
      if (side !== undefined) found[asset.key] = side;
    }
    expect(found).toEqual(PEAK_CLIPPED);
    for (const asset of PEAK_ASSETS)
      expect(asset.clipped, asset.key).toBe(PEAK_CLIPPED[asset.key]);
  });

  // Cartographer's Folly, column 10, rows 39-41: a range whose east side
  // is a wood. Every peak used to stop within its foot's inset of the wood's
  // cell edge, so their sides stood in one vertical line.
  const BESIDE_WOOD = [
    "..............",
    "..MMMMMMFFFF..",
    "..MMMMMMFFFF..",
    "..MMMMMMFFFF..",
    "..MMMMMMFFFF..",
    "..MMMMMMFFFF..",
    "..............",
  ];
  const WALL = 8 * CELL;

  it("lets the flanks of a range run in among the trees of a wood beside it", () => {
    for (const terrain of ["steppe", "snow", "grass"] as const) {
      const map = rangeMap(BESIDE_WOOD, terrain);
      const field = buildPeakField(map);
      const peaks = placePeaks(field, PEAK_SPRITES);
      const reach = peaks
        .filter((p) => p.baseY > CELL * 2 && p.baseY < CELL * 6)
        .map((p) => p.x + p.w - WALL);
      // Before bead bzc.167 no side passed the wall by more than the
      // foot's inset (15 px on a summit).
      expect(Math.max(...reach), terrain).toBeGreaterThan(20);
      // ...and the sides along the wall no longer share one line.
      const along = reach.filter((r) => r > -8);
      expect(Math.max(...along) - Math.min(...along), terrain).toBeGreaterThan(
        20,
      );
      // The foot itself never stands in the wood.
      for (const p of peaks)
        expect(field.wood[cellOfFoot(map, p)], p.key).toBe(0);
    }
  });

  it("keeps a clipped side's corner on rock inside the range", () => {
    let seen = 0;
    for (const terrain of ["grass", "snow", "frosting"] as const)
      for (const rows of [RANGE, BESIDE_WOOD]) {
        const map = rangeMap(rows, terrain);
        const field = buildPeakField(map);
        for (const p of placePeaks(field, PEAK_SPRITES)) {
          const clip = PEAK_CLIPPED[p.key];
          if (clip === undefined) continue;
          seen += 1;
          const right = p.x + p.w - 1;
          const corners =
            clip === "both" ? [p.x, right] : clip === "left" ? [p.x] : [right];
          for (const cx of corners) {
            const i =
              Math.floor((p.baseY - 3) / CELL) * map.width +
              Math.floor(cx / CELL);
            expect(field.rock[i], p.key).toBe(1);
            expect(
              peakDepth(field, cx, p.baseY - 3),
              p.key,
            ).toBeGreaterThanOrEqual(0);
          }
        }
      }
    expect(seen).toBeGreaterThan(0);
  });
});

/** Row-major index of the cell under a peak's foot centre. */
const cellOfFoot = (map: GameMap, p: PlacedPeak): number =>
  Math.floor((p.baseY - 3) / CELL) * map.width + Math.floor(p.baseX / CELL);

describe("massifs (bead xaj.32)", () => {
  const FAMILIES = [
    "grass",
    "jungle",
    "steppe",
    "badlands",
    "wasteland",
    "snow",
    "sand",
    // Bead bzc.140: the candy, swamp and volcanic ranges.
    "frosting",
    "swamp",
    "volcanic",
  ] as const;

  it("gives every family its big forms", () => {
    for (const terrain of FAMILIES)
      expect(
        peaksOf(terrain).filter((p) => p.tier === "massif").length,
        terrain,
      ).toBeGreaterThanOrEqual(3);
  });

  it("stands every massif wholly on the range", () => {
    for (const terrain of FAMILIES) {
      const map = rangeMap(RANGE, terrain);
      const field = buildPeakField(map);
      const massifs = placePeaks(field, PEAK_SPRITES).filter((p) =>
        p.key.includes("-massif-"),
      );
      expect(massifs.length, terrain).toBeGreaterThan(0);
      for (const peak of massifs) {
        const inset = Math.max(4, Math.round(peak.w * 0.14));
        for (let x = peak.x + inset; x <= peak.x + peak.w - 1 - inset; x += 4) {
          const i =
            Math.floor((peak.baseY - 3) / CELL) * map.width +
            Math.floor(x / CELL);
          expect(field.rock[i], peak.key).toBe(1);
        }
      }
    }
  });

  it("paints a massif's foot without the outline, a peak's with it", () => {
    // A 4 x 4 green block outlined in black on all sides.
    const image = (): Uint8ClampedArray => {
      const px = new Uint8ClampedArray(4 * 4 * 4);
      for (let y = 0; y < 4; y += 1)
        for (let x = 0; x < 4; x += 1) {
          const edge = x === 0 || y === 0 || x === 3 || y === 3;
          px.set(edge ? [0, 0, 0, 255] : [120, 180, 90, 255], (y * 4 + x) * 4);
        }
      return px;
    };
    const grey = (px: Uint8ClampedArray, x: number, y: number): number => {
      const o = (y * 4 + x) * 4;
      return 0.3 * px[o]! + 0.59 * px[o + 1]! + 0.11 * px[o + 2]!;
    };
    const massif = image();
    toneRgba(massif, 4, 4, "grass", "massif");
    const peak = image();
    toneRgba(peak, 4, 4, "grass", "peak");
    // The foot row: open on the massif, a dark line on the peak.
    for (const x of [1, 2]) {
      expect(grey(massif, x, 3)).toBeGreaterThan(100);
      expect(grey(peak, x, 3)).toBeLessThan(60);
    }
    // The top keeps its line on both.
    expect(grey(massif, 1, 0)).toBeLessThan(100);
  });

  it("paints every badlands tier with an open foot (bead bzc.198)", () => {
    const px = new Uint8ClampedArray(4 * 4 * 4);
    for (let y = 0; y < 4; y += 1)
      for (let x = 0; x < 4; x += 1) {
        const edge = x === 0 || y === 0 || x === 3 || y === 3;
        px.set(edge ? [0, 0, 0, 255] : [196, 106, 60, 255], (y * 4 + x) * 4);
      }
    toneRgba(px, 4, 4, "badlands", "foothill");
    for (const x of [1, 2]) {
      const o = (3 * 4 + x) * 4;
      expect(
        0.3 * px[o]! + 0.59 * px[o + 1]! + 0.11 * px[o + 2]!,
      ).toBeGreaterThan(100);
    }
    expect(paintsAsMassif("badlands", "peak")).toBe(true);
    expect(paintsAsMassif("steppe", "peak")).toBe(false);
    expect(paintsAsMassif("steppe", "great")).toBe(true);
  });

  it("opens the level top edge of a low skirt in the foot band (bead bzc.140)", () => {
    // 4 x 6: transparent above, a dark line along the skirt's top (row 3),
    // pale icing below it.
    const px = new Uint8ClampedArray(4 * 6 * 4);
    for (let x = 0; x < 4; x += 1) {
      px.set([20, 10, 20, 255], (3 * 4 + x) * 4);
      for (const y of [4, 5]) px.set([250, 214, 222, 255], (y * 4 + x) * 4);
    }
    toneRgba(px, 4, 6, "frosting", "massif");
    for (let x = 0; x < 4; x += 1) {
      const o = (3 * 4 + x) * 4;
      expect(
        0.3 * px[o]! + 0.59 * px[o + 1]! + 0.11 * px[o + 2]!,
      ).toBeGreaterThan(180);
    }
  });

  it("gives volcanic ranges every tier of their own (bead bzc.177)", () => {
    const peaks = peaksOf("volcanic");
    expect(peaks.every((p) => p.terrain === "volcanic")).toBe(true);
    for (const tier of ["foothill", "peak", "summit", "massif"] as const)
      expect(
        peaks.filter((p) => p.tier === tier).length,
        tier,
      ).toBeGreaterThanOrEqual(3);
    // The wasteland keeps its own mountains.
    expect(peaksOf("wasteland").every((p) => p.terrain === "wasteland")).toBe(
      true,
    );
  });

  it("builds a range from fewer sprites, the massifs first", () => {
    const peaks = place(rangeMap(RANGE, "grass"));
    const area = (key: string): number =>
      peaks
        .filter((p) => p.key.includes(key))
        .reduce((sum, p) => sum + p.w * p.h, 0);
    // The big forms carry most of the range's paint.
    const big = area("-massif-") + area("-great-");
    expect(big).toBeGreaterThan(area("-foothill-"));
    expect(big).toBeGreaterThan(area("-peak-"));
  });
});

describe("chunkier mountains (bead bzc.145)", () => {
  /** A broad range: room for forms three cells wide. */
  const BROAD = [
    "..................",
    "..MMMMMMMMMMMMMM..",
    "..MMMMMMMMMMMMMM..",
    "..MMMMMMMMMMMMMM..",
    "..MMMMMMMMMMMMMM..",
    "..................",
  ];
  const GREAT = ["grass", "snow", "badlands", "sand"] as const;
  const tierOf = (key: string): string =>
    /-(foothill|peak|summit|massif|great)-/.exec(key)?.[1] ?? "?";

  it("switches with ?mountains=classic|chunky, chunky by default", () => {
    expect(CHUNKY_MOUNTAINS_DEFAULT).toBe(true);
    expect(chunkyMountains("")).toBe(true);
    expect(chunkyMountains("?view=map&mountains=classic")).toBe(false);
    expect(chunkyMountains("?mountains=chunky")).toBe(true);
    expect(PEAK_SPRITES).toEqual(peakTable(true));
    for (const terrain of GROUND_TERRAINS)
      expect(
        CLASSIC_PEAK_SPRITES[terrain].some((s) => s.tier === "great"),
        terrain,
      ).toBe(false);
  });

  it("gives every family great massifs about three cells wide", () => {
    for (const terrain of GROUND_TERRAINS) {
      const great = peaksOf(terrain).filter((p) => p.tier === "great");
      // The four main families have the most.
      const least = (GREAT as readonly string[]).includes(terrain) ? 3 : 1;
      expect(great.length, terrain).toBeGreaterThanOrEqual(least);
      for (const p of great) {
        expect(p.w, p.key).toBeGreaterThanOrEqual(2.75 * CELL);
        expect(p.terrain, p.key).toBe(PEAK_FAMILY[terrain]);
      }
    }
    // Never borrowed: their slopes are their own ground's colour.
    for (const p of peaksOf("volcanic"))
      if (p.tier === "great") expect(p.terrain).toBe("volcanic");
  });

  it("lays great massifs first, wholly on the range", () => {
    for (const terrain of GREAT) {
      const map = rangeMap(BROAD, terrain);
      const field = buildPeakField(map);
      const great = placePeaks(field, PEAK_SPRITES).filter((p) =>
        p.key.includes("-great-"),
      );
      expect(great.length, terrain).toBeGreaterThan(0);
      for (const peak of great) {
        const inset = Math.max(4, Math.round(peak.w * 0.14));
        for (let x = peak.x + inset; x <= peak.x + peak.w - 1 - inset; x += 4) {
          const i =
            Math.floor((peak.baseY - 3) / CELL) * map.width +
            Math.floor(x / CELL);
          expect(field.rock[i], peak.key).toBe(1);
        }
      }
    }
  });

  it("builds a range from fewer, bigger pieces than the classic ranges", () => {
    for (const terrain of GREAT) {
      const field = buildPeakField(rangeMap(BROAD, terrain));
      const chunky = placePeaks(field, PEAK_SPRITES);
      const classic = placePeaks(field, CLASSIC_PEAK_SPRITES);
      const small = (peaks: readonly PlacedPeak[]): number =>
        peaks.filter((p) => tierOf(p.key) === "foothill").length;
      expect(chunky.length, terrain).toBeLessThan(classic.length);
      expect(small(chunky), terrain).toBeLessThan(small(classic));
      expect(
        classic.some((p) => p.key.includes("-great-")),
        terrain,
      ).toBe(false);
      // Still closed: the sprites alone cover the inside.
      expect(coverage(field, chunky), terrain).toBeGreaterThan(0.97);
    }
  });

  it("paints a great massif's foot without the outline", () => {
    const px = new Uint8ClampedArray(4 * 4 * 4);
    for (let y = 0; y < 4; y += 1)
      for (let x = 0; x < 4; x += 1) {
        const edge = x === 0 || y === 0 || x === 3 || y === 3;
        px.set(edge ? [0, 0, 0, 255] : [120, 180, 90, 255], (y * 4 + x) * 4);
      }
    toneRgba(px, 4, 4, "grass", "great");
    for (const x of [1, 2]) {
      const o = (3 * 4 + x) * 4;
      expect(
        0.3 * px[o]! + 0.59 * px[o + 1]! + 0.11 * px[o + 2]!,
      ).toBeGreaterThan(100);
    }
  });
});

describe("peak placement", () => {
  it("is deterministic and dense", () => {
    const map = rangeMap(RANGE, "steppe");
    const a = place(map);
    expect(place(map)).toEqual(a);
    expect(a.length).toBeGreaterThan(60);
  });

  it("uses the family of the ground under each foot", () => {
    for (const terrain of GROUND_TERRAINS) {
      const peaks = place(rangeMap(RANGE, terrain));
      expect(peaks.length).toBeGreaterThan(0);
      // The volcanic ground has every tier of its own (bead bzc.177), as
      // have the desert's sandstone (bead bzc.88) and the frosting's
      // gumdrop hills (bead bzc.115).
      const family = PEAK_FAMILY[terrain];
      const lender = PEAK_BORROW[family];
      for (const peak of peaks)
        expect(
          peak.key.startsWith(`peak-${family}-`) ||
            (lender !== undefined &&
              peak.key.startsWith(`peak-${lender}-`) &&
              !peak.key.includes("-massif-")),
          peak.key,
        ).toBe(true);
    }
  });

  it("caps every peak at 40 px above the top of the range", () => {
    for (const seed of [11, 12, 13]) {
      const map = generateMap(seed, { size: "S" });
      const field = buildPeakField(map, featuredCells(map, map.objects));
      for (const peak of placePeaks(field, PEAK_SPRITES)) {
        const row = Math.floor((peak.baseY - 1) / CELL);
        for (const x of [
          peak.x + 3,
          peak.x + (peak.w >> 1),
          peak.x + peak.w - 4,
        ])
          expect(peak.y).toBeGreaterThanOrEqual(
            rangeTop(field, Math.floor(x / CELL), row) - PEAKS.capPx,
          );
      }
    }
  });

  it("keeps every foot off roads, objects, entrances and water", () => {
    const map = rangeMap(RANGE, "grass");
    const mine: MapObject = {
      id: "mine-1",
      kind: "mine",
      x: 7,
      y: 6,
      footprint: { w: 1, h: 1 },
      blocked: [[7, 5]],
      data: { resource: "ore" },
    };
    const field = buildPeakField(map, featuredCells(map, [mine]));
    const peaks = placePeaks(field, PEAK_SPRITES);
    const free = (wx: number, wy: number): boolean => {
      const i = Math.floor(wy / CELL) * map.width + Math.floor(wx / CELL);
      return field.rock[i] === 1 || field.open[i] === 1;
    };
    for (const peak of peaks) {
      const inset = Math.max(4, Math.round(peak.w * 0.14));
      for (const x of [peak.x + inset, peak.baseX, peak.x + peak.w - 1 - inset])
        expect(free(x, peak.baseY - 3), peak.key).toBe(true);
    }
  });

  it("closes a range with sprites alone", () => {
    for (const terrain of GROUND_TERRAINS) {
      const map = rangeMap(RANGE, terrain);
      const field = buildPeakField(map);
      const share = coverage(field, placePeaks(field, PEAK_SPRITES));
      expect(share, terrain).toBeGreaterThan(0.97);
    }
  });

  it("never stands two copies of a sprite close together", () => {
    for (const terrain of GROUND_TERRAINS) {
      const peaks = place(rangeMap(RANGE, terrain));
      for (const [i, a] of peaks.entries())
        for (const b of peaks.slice(i + 1))
          if (a.key === b.key)
            expect(
              Math.hypot(a.baseX - b.baseX, a.baseY - b.baseY),
              a.key,
            ).toBeGreaterThanOrEqual(PEAKS.repeatMinPx);
    }
  });

  it("puts what rises above a row into crown bands of that row", () => {
    const peaks = place(rangeMap(RANGE, "steppe"));
    const bands = canopyBands(peaks);
    const rising = peaks.filter((p) => p.y < treeRow(p) * CELL);
    expect(rising.length).toBeGreaterThan(0);
    for (const peak of rising) {
      const row = treeRow(peak);
      const holding = bands.filter(
        (b) => b.row === row && b.trees.includes(peak),
      );
      expect(holding.length, peak.key).toBeGreaterThan(0);
      for (const band of holding) expect(band.y + band.h).toBe(row * CELL);
    }
  });

  it("paints the underlay only on rock, inside the outline", () => {
    const map = rangeMap(RANGE, "steppe");
    const field = buildPeakField(map);
    const w = map.width * CELL;
    const h = map.height * CELL;
    const data = new Uint8ClampedArray(w * h * 4);
    expect(paintPeakUnder(field, 0, 0, w, h, data)).toBe(true);
    for (let y = 0; y < h; y += 2)
      for (let x = 0; x < w; x += 2) {
        if (data[(y * w + x) * 4 + 3] === 0) continue;
        const i = Math.floor(y / CELL) * map.width + Math.floor(x / CELL);
        expect(field.rock[i]).toBe(1);
        expect(peakDepth(field, x + 1, y + 1)).toBeGreaterThanOrEqual(
          PEAKS.underInset,
        );
      }
  });

  it("runs the badlands underlay out over its own ground beside the range (bead bzc.198)", () => {
    const map = rangeMap(RANGE, "badlands");
    const field = buildPeakField(map);
    const w = map.width * CELL;
    const h = map.height * CELL;
    const data = new Uint8ClampedArray(w * h * 4);
    expect(paintPeakUnder(field, 0, 0, w, h, data)).toBe(true);
    let apron = 0;
    for (let y = 0; y < h; y += 2)
      for (let x = 0; x < w; x += 2) {
        if (data[(y * w + x) * 4 + 3] === 0) continue;
        const cx = Math.floor(x / CELL);
        const cy = Math.floor(y / CELL);
        if (field.rock[cy * map.width + cx] === 1) continue;
        apron += 1;
        // Only beside the range: a rock cell within one cell of it.
        let near = false;
        for (let dy = -1; dy <= 1; dy += 1)
          for (let dx = -1; dx <= 1; dx += 1) {
            const ax = cx + dx;
            const ay = cy + dy;
            if (ax < 0 || ay < 0 || ax >= map.width || ay >= map.height)
              continue;
            if (field.rock[ay * map.width + ax] === 1) near = true;
          }
        expect(near).toBe(true);
      }
    expect(apron).toBeGreaterThan(0);
    // Its tone is the underlay's, at most PEAK_APRON of the way there.
    expect(PEAK_APRON.badlands).toBeLessThan(PEAK_UNDER_MIX.badlands ?? 1);
  });

  it("keeps the badlands apron off another ground beside the range", () => {
    const map = rangeMap(RANGE, "badlands");
    // Every free cell becomes steppe; the Mountain cells stay badlands.
    for (const cell of map.cells)
      if (cell.obstacle !== "mountain" && cell.terrain !== "water")
        cell.terrain = "steppe";
    const field = buildPeakField(map);
    const w = map.width * CELL;
    const h = map.height * CELL;
    // A white ground: what the apron paints shows as a pull toward red.
    const data = new Uint8ClampedArray(w * h * 4).fill(255);
    paintPeakUnder(field, 0, 0, w, h, data);
    let worst = 0;
    for (let y = 0; y < h; y += 2)
      for (let x = 0; x < w; x += 2) {
        const i = Math.floor(y / CELL) * map.width + Math.floor(x / CELL);
        if (field.rock[i] === 1) continue;
        worst = Math.max(worst, 255 - (data[(y * w + x) * 4 + 2] ?? 0));
      }
    // At most a faint fade in a steppe cell's corner between two sides of
    // the range (none along a straight edge): under a third of the pull.
    expect(worst).toBeLessThan(((255 - 50) * (PEAK_APRON.badlands ?? 0)) / 3);
  });
});
