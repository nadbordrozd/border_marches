import { describe, expect, it } from "vitest";
import {
  BIT_N,
  BIT_NE,
  BIT_W,
  COAST,
  GROUND_CALM,
  buildGroundLayout,
  calmTexture,
  cellField,
  coastAt,
  edgeDistance,
  GROUND_RANK,
  paintGround,
  EDGE,
  RIM_BAND,
  RIM_LINE,
  edgeValue,
  groundEdgeAt,
  groundPatches,
} from "../../src/render/map/ground.ts";
import type { GroundSources, PixelImage } from "../../src/render/map/ground.ts";
import {
  NO_REVIEW,
  parseGroundReview,
  setGroundReview,
} from "../../src/render/map/ground-review.ts";
import type { GroundReview } from "../../src/render/map/ground-review.ts";
import { paintFog } from "../../src/render/map/fog.ts";
import { SeaPainter, seaStyle } from "../../src/render/map/sea-texture.ts";
import { BANK } from "../../src/render/map/stream.ts";
import { createMap } from "../../src/core/map/types.ts";
import type { MapObject } from "../../src/core/map/types.ts";
import type { GroundTerrain } from "../../src/assets/manifest.ts";

/** A flat 80 x 80 raster of one colour. */
const flat = (r: number, g: number, b: number): PixelImage => {
  const data = new Uint8ClampedArray(80 * 80 * 4);
  for (let i = 0; i < data.length; i += 4) data.set([r, g, b, 255], i);
  return { width: 80, height: 80, data };
};

const COLOURS: Record<GroundTerrain, [number, number, number]> = {
  grass: [10, 200, 10],
  steppe: [200, 200, 10],
  jungle: [10, 120, 10],
  badlands: [200, 80, 10],
  wasteland: [80, 80, 80],
  volcanic: [40, 20, 20],
  snow: [230, 236, 242],
  sand: [230, 190, 100],
  frosting: [240, 190, 210],
  swamp: [90, 92, 54],
};

const SOURCES: GroundSources = {
  textures: Object.fromEntries(
    GROUND_RANK.map((t) => [t, flat(...COLOURS[t])]),
  ) as Record<GroundTerrain, PixelImage>,
  water: { shallow: [flat(140, 210, 220)], deep: [flat(60, 120, 165)] },
};

const pixel = (out: Uint8ClampedArray, w: number, x: number, y: number) =>
  Array.from(out.subarray((y * w + x) * 4, (y * w + x) * 4 + 3));

describe("distance fields", () => {
  it("measures to edges and corners", () => {
    expect(edgeDistance(BIT_N, 10, 7)).toBe(7);
    expect(edgeDistance(BIT_W | BIT_N, 3, 7)).toBe(3);
    expect(edgeDistance(BIT_NE, 77, 4)).toBeCloseTo(5);
    expect(edgeDistance(0, 10, 10)).toBe(Infinity);
  });

  it("reads the edge brush within its range, tiled, per ground", () => {
    const mask = {
      size: 4,
      values: Uint8Array.from([
        0, 64, 128, 255, 9, 9, 9, 9, 9, 9, 9, 9, 9, 9, 9, 9,
      ]),
    };
    expect(edgeValue(mask, 0, 0, 0)).toBeCloseTo(-EDGE.range);
    expect(edgeValue(mask, 3, 0, 0)).toBeCloseTo(EDGE.range);
    expect(edgeValue(mask, 7, 4, 0)).toBe(edgeValue(mask, 3, 0, 0));
    expect(edgeValue(undefined, 5, 5, 2)).toBe(0);
    // The lobes stay inside the 3 x 3 rank neighbourhood (bzc.127: <= 11).
    expect(EDGE.amp).toBeLessThanOrEqual(11);
  });

  it("puts sand on the land side of the shore and surf on the water side", () => {
    expect(coastAt(true, 0.5, 10, 10)).toBe("wet");
    expect(coastAt(true, 30, 10, 10)).toBe("none");
    expect(["wet", "surf"]).toContain(coastAt(false, 0.2, 10, 10));
    expect(coastAt(false, 40, 10, 10)).toBe("none");
  });

  it("interpolates a smooth field whose 0.5 contour is the cell edge", () => {
    const values = [1, 0];
    expect(cellField(values, 2, 1, 80, 40).f).toBeCloseTo(0.5);
    expect(cellField(values, 2, 1, 40, 40).f).toBeCloseTo(1);
    // A lone land cell's corner is cut: f < 0.5 at its corner point.
    const lone = [0, 0, 0, 1];
    expect(cellField(lone, 2, 2, 80, 80).f).toBeLessThan(0.5);
  });
});

describe("paintGround", () => {
  it("never draws a straight border between two grounds", () => {
    const map = createMap(4, 4, 1, "grass");
    for (let y = 0; y < 4; y += 1)
      for (let x = 2; x < 4; x += 1)
        map.cells[y * 4 + x]!.terrain = "wasteland";
    const layout = buildGroundLayout(map);
    const out = new Uint8ClampedArray(320 * 320 * 4);
    paintGround(layout, SOURCES, 0, 0, 320, 320, out);
    const edges = new Set<number>();
    for (let y = 40; y < 280; y += 1) {
      let x = 0;
      while (x < 320 && pixel(out, 320, x, y)[0] === COLOURS.grass[0]) x += 1;
      edges.add(x);
    }
    // The darker ground runs into the lighter one and the border wanders.
    expect(Math.min(...edges)).toBeLessThan(160);
    expect(edges.size).toBeGreaterThan(5);
  });

  it("is a pure function of world coordinates (chunks agree)", () => {
    const map = createMap(4, 4, 1, "grass");
    map.cells[5]!.terrain = "water";
    map.cells[6]!.terrain = "jungle";
    map.cells[9]!.obstacle = "forest";
    map.cells[1]!.road = true;
    map.cells[2]!.road = true;
    const layout = buildGroundLayout(map);
    const whole = new Uint8ClampedArray(320 * 320 * 4);
    paintGround(layout, SOURCES, 0, 0, 320, 320, whole);
    const part = new Uint8ClampedArray(100 * 90 * 4);
    paintGround(layout, SOURCES, 130, 70, 100, 90, part);
    for (const [x, y] of [
      [0, 0],
      [55, 33],
      [99, 89],
    ] as const)
      expect(pixel(part, 100, x, y)).toEqual(
        pixel(whole, 320, 130 + x, 70 + y),
      );
  });

  it("rounds a lone water cell into a pond with its ground's bank", () => {
    const map = createMap(3, 3, 1, "grass");
    map.cells[4]!.terrain = "water";
    const out = new Uint8ClampedArray(240 * 240 * 4);
    paintGround(buildGroundLayout(map), SOURCES, 0, 0, 240, 240, out);
    // The centre is water; the cell's corner is not (convex water corner).
    // The water is painted (bead bzc.206): the lake's calm shallow water.
    const sea = new SeaPainter(seaStyle());
    const water = (x: number, y: number): number[] =>
      sea.colour(x, y, 0, true).map(Math.round);
    expect(pixel(out, 240, 120, 120)).toEqual(water(120, 120));
    expect(pixel(out, 240, 81, 81)).not.toEqual(water(81, 81));
    // A lake (bead bzc.182) is banked in its ground's own earth, not sand.
    const row = Array.from({ length: 80 }, (_, x) =>
      pixel(out, 240, 40 + x, 120).join(),
    );
    expect(row).toContain(BANK.grass.wet.join());
    expect(row).not.toContain(COAST.wet.join());
  });

  it("keeps the sandy beach of water as big as a sea", () => {
    // Sixty cells of water: no lake.
    const map = createMap(10, 10, 1, "grass");
    for (let i = 0; i < 60; i += 1) map.cells[i]!.terrain = "water";
    const out = new Uint8ClampedArray(800 * 800 * 4);
    paintGround(buildGroundLayout(map), SOURCES, 0, 0, 800, 800, out);
    const column = Array.from({ length: 80 }, (_, y) =>
      pixel(out, 800, 400, 440 + y).join(),
    );
    expect(column).toContain(COAST.wet.join());
  });
});

describe("paintFog", () => {
  it("fills unexplored cells and leaves explored ground far from fog clear", () => {
    const w = 6;
    const explored = (x: number): boolean => x < 4;
    const out = new Uint8ClampedArray(480 * 80 * 4);
    expect(paintFog(explored, w, 1, 0, 0, 480, 80, out)).toBe(true);
    const alpha = (x: number, y: number): number => out[(y * 480 + x) * 4 + 3]!;
    expect(alpha(400, 40)).toBe(255);
    expect(alpha(100, 40)).toBe(0);
    // The edge reaches a little into the explored cell next to the fog.
    let covered = false;
    for (let x = 300; x < 320; x += 1) if (alpha(x, 40) === 255) covered = true;
    expect(covered).toBe(true);
  });

  it("returns false where nothing is fog", () => {
    const out = new Uint8ClampedArray(80 * 80 * 4);
    expect(paintFog(() => true, 4, 4, 0, 0, 80, 80, out)).toBe(false);
  });
});

describe("mountain cells (xaj.29)", () => {
  it("paint as their own ground: the peaks draw the rock, not the ground", () => {
    const map = createMap(5, 5, 1, "wasteland");
    map.cells.forEach((c) => (c.obstacle = "mountain"));
    const out = new Uint8ClampedArray(240 * 240 * 4);
    paintGround(buildGroundLayout(map), SOURCES, 0, 0, 240, 240, out);
    for (const [x, y] of [
      [0, 0],
      [120, 120],
      [239, 17],
    ] as const)
      // The wasteland, give or take the colour drift (bead bzc.138).
      pixel(out, 240, x, y).forEach((v, c) =>
        expect(Math.abs(v - (COLOURS.wasteland[c] ?? 0))).toBeLessThanOrEqual(
          4,
        ),
      );
  });
});

describe("calmed ground textures (bead xaj.27)", () => {
  // A 64 x 64 texture: a slow light/dark patch plus a fine checker.
  const size = 64;
  const data = new Uint8ClampedArray(size * size * 4);
  for (let y = 0; y < size; y += 1)
    for (let x = 0; x < size; x += 1) {
      const slow = 40 * Math.sin((2 * Math.PI * x) / size);
      const fine = (x + y) % 2 === 0 ? 20 : -20;
      const o = (y * size + x) * 4;
      data[o] = 150 + slow + fine;
      data[o + 1] = 130 + slow + fine;
      data[o + 2] = 80 + slow + fine;
      data[o + 3] = 255;
    }
  const image = { width: size, height: size, data };
  const calm = calmTexture(image, {
    radius: 6,
    flatten: 0.85,
    contrast: 0.8,
    dark: 0.6,
  });
  const red = (img: PixelImage, x: number, y: number): number =>
    img.data[(y * size + x) * 4] ?? 0;
  const mean = (img: PixelImage): number => {
    let sum = 0;
    for (let p = 0; p < size * size; p += 1) sum += img.data[p * 4] ?? 0;
    return sum / (size * size);
  };

  it("calms no ground since the textures are baked (bead bzc.138)", () => {
    expect(Object.keys(GROUND_CALM)).toEqual([]);
  });

  it("keeps the size, alpha and mean colour", () => {
    expect(calm.width).toBe(size);
    expect(calm.height).toBe(size);
    expect(calm.data[3]).toBe(255);
    expect(Math.abs(mean(calm) - mean(image))).toBeLessThan(3);
  });

  it("flattens the slow patches and softens the fine detail", () => {
    // Slow: the light and dark quarter columns move toward each other.
    const slow = (img: PixelImage): number =>
      Math.abs(red(img, size / 4, 0) - red(img, (3 * size) / 4, 0));
    expect(slow(calm)).toBeLessThan(slow(image) * 0.4);
    // Fine: the checker survives, quieter.
    const fine = (img: PixelImage): number =>
      Math.abs(red(img, 0, 0) - red(img, 1, 0));
    expect(fine(calm)).toBeGreaterThan(10);
    expect(fine(calm)).toBeLessThan(fine(image));
  });

  it("stays tileable", () => {
    const step = (img: PixelImage, y: number): number =>
      Math.abs(red(img, size - 1, y) - red(img, 0, y));
    for (const y of [0, 17, 40])
      expect(step(calm, y)).toBeLessThanOrEqual(step(image, y) + 1);
  });
});

describe("the ground rollout (bead bzc.138)", () => {
  /** A brush of hard blots: bytes 0 and 255 in 24 px squares. */
  const size = 96;
  const mask = {
    size,
    values: Uint8Array.from({ length: size * size }, (_, p) =>
      (Math.floor((p % size) / 24) + Math.floor(p / size / 24)) % 2 === 0
        ? 0
        : 255,
    ),
  };

  it("cuts the border with the brush both ways and rims the lower ground", () => {
    const map = createMap(4, 2, 1, "grass");
    for (const i of [2, 3, 6, 7]) map.cells[i]!.terrain = "wasteland";
    const layout = buildGroundLayout(map);
    const ranks = layout.ranks[1]!;
    const wasteland = GROUND_RANK.indexOf("wasteland");
    let line = 0;
    let band = 0;
    const reach: number[] = [];
    for (let y = 0; y < 160; y += 1) {
      let first = -1;
      for (let x = 100; x < 220; x += 1) {
        const code = groundEdgeAt(layout.atLeast, 4, 2, ranks, x, y, mask);
        if ((code & 15) === wasteland && first < 0) first = x;
        if (code >> 4 === RIM_LINE) {
          line += 1;
          expect(code & 15).not.toBe(wasteland);
        }
        if (code >> 4 === RIM_BAND) band += 1;
      }
      reach.push(first);
    }
    // Lobes of the brush both ways of the cell edge (x = 160).
    expect(Math.min(...reach)).toBeLessThan(160 - 8);
    expect(Math.max(...reach)).toBeGreaterThan(160);
    expect(line).toBeGreaterThan(100);
    expect(band).toBeGreaterThan(100);
  });

  it("drifts the colour in flat palettes, never a gradient", () => {
    const map = createMap(12, 12, 1, "grass");
    const out = new Uint8ClampedArray(960 * 960 * 4);
    paintGround(buildGroundLayout(map), SOURCES, 0, 0, 960, 960, out);
    const greens = new Set<number>();
    for (let p = 0; p < 960 * 960; p += 1) greens.add(out[p * 4 + 1] ?? 0);
    // The texture's green, darker and lighter: three palettes.
    expect(greens.size).toBe(3);
  });

  it("drifts at the ground intensity: G2 under the default under G1", () => {
    const map = createMap(12, 12, 1, "grass");
    const spread = (review: GroundReview): number => {
      setGroundReview(review);
      const out = new Uint8ClampedArray(480 * 480 * 4);
      paintGround(buildGroundLayout(map), SOURCES, 0, 0, 480, 480, out);
      let lo = 255;
      let hi = 0;
      for (let p = 0; p < 480 * 480; p += 1) {
        const g = out[p * 4 + 1] ?? 0;
        lo = Math.min(lo, g);
        hi = Math.max(hi, g);
      }
      return hi - lo;
    };
    try {
      const g1 = spread(parseGroundReview("?groundReview=G1"));
      const mid = spread(parseGroundReview("?groundIntensity=0.5"));
      const g2 = spread(parseGroundReview("?groundReview=G2"));
      expect(g1).toBeGreaterThan(mid);
      expect(mid).toBeGreaterThan(g2);
      expect(g2).toBeGreaterThan(0);
    } finally {
      setGroundReview(NO_REVIEW);
    }
  });

  const site = (kind: MapObject["kind"], x: number, y: number): MapObject => ({
    id: `${kind}-${x}`,
    kind,
    x,
    y,
    footprint: { w: 1, h: 1 },
    blocked: [],
    data: {},
  });

  it("lays trodden earth under buildings only", () => {
    const objects = [site("mine", 1, 1), site("pickup", 3, 3)];
    expect(groundPatches(objects)).toHaveLength(1);
    const map = createMap(5, 5, 1, "grass");
    map.objects = objects;
    const plain = new Uint8ClampedArray(400 * 400 * 4);
    const trodden = new Uint8ClampedArray(400 * 400 * 4);
    paintGround(buildGroundLayout(map), SOURCES, 0, 0, 400, 400, plain);
    paintGround(
      buildGroundLayout(map, [], new Set(), objects),
      SOURCES,
      0,
      0,
      400,
      400,
      trodden,
    );
    // Under the mine: the earth; under the pickup: the grass as it was.
    expect(pixel(trodden, 400, 120, 125)).not.toEqual(
      pixel(plain, 400, 120, 125),
    );
    expect(pixel(trodden, 400, 280, 285)).toEqual(pixel(plain, 400, 280, 285));
  });
});
