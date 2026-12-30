/**
 * The hand-drawn maps of the war table (bead border_marches-bzc.322.5): the
 * same map every time, in the free middle of its sheet, with the sea, the
 * hills and the towns where the map has them.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
// @ts-expect-error -- untyped tool module
import { decodePng } from "../../tools/art/lib/png.mjs";
import { TITLE_SCENE } from "../../src/assets/painted-ui.ts";
import { PAINTED_MAP, paintMap } from "../../src/ui/map-painter.ts";
import { DEEP_WATER, MOUNTAIN, TERRAIN_COLOURS } from "../../src/ui/minimap.ts";
import { titleFit } from "../../src/ui/title.ts";

const N = 36;
/** A square map with the colour `of` gives each cell. */
function map(of: (x: number, y: number) => readonly number[]) {
  const pixels = new Uint8ClampedArray(N * N * 4).fill(255);
  for (let i = 0; i < N * N; i++)
    pixels.set(of(i % N, Math.floor(i / N)), i * 4);
  return { width: N, height: N, pixels };
}
/** The mean colour of a box of the painted map, in shares of the side. */
function mean(out: Uint8ClampedArray, x: number, y: number, side = 0.12) {
  const sum = [0, 0, 0];
  let n = 0;
  for (let py = 0; py < PAINTED_MAP * side; py++)
    for (let px = 0; px < PAINTED_MAP * side; px++) {
      const i =
        (Math.floor(y * PAINTED_MAP + py) * PAINTED_MAP +
          Math.floor(x * PAINTED_MAP + px)) *
        4;
      for (let k = 0; k < 3; k++) sum[k]! += out[i + k]!;
      n++;
    }
  return sum.map((v) => v / n) as [number, number, number];
}

describe("a painted map", () => {
  const grass = TERRAIN_COLOURS.grass;
  const halves = paintMap(map((x) => (x < N / 2 ? DEEP_WATER : grass)));

  it("has the sea and the land where the map has them", () => {
    const [seaRed, , seaBlue] = mean(halves, 0.15, 0.4);
    const [landRed, , landBlue] = mean(halves, 0.75, 0.4);
    expect(seaBlue).toBeGreaterThan(seaRed + 40);
    expect(landRed).toBeGreaterThan(landBlue + 20);
  });

  it("is the same every time, whole and bare at its edge", () => {
    expect(paintMap(map((x) => (x < N / 2 ? DEEP_WATER : grass)))).toEqual(
      halves,
    );
    expect(halves).toHaveLength(PAINTED_MAP * PAINTED_MAP * 4);
    // White: the parchment under it shows.
    expect([...halves.subarray(0, 4)]).toEqual([255, 255, 255, 255]);
  });

  it("darkens where hills stand", () => {
    const hills = paintMap(map((x) => (x < N / 2 ? MOUNTAIN : grass)));
    const light = (c: number[]): number => c.reduce((a, b) => a + b, 0);
    expect(light(mean(hills, 0.2, 0.4))).toBeLessThan(
      light(mean(hills, 0.75, 0.4)) - 60,
    );
  });

  it("knows every colour of a real poster but its towns and mines", () => {
    const poster = decodePng(
      readFileSync(
        join(
          import.meta.dirname,
          "../../src/assets/posters/saltglass-isles.png",
        ),
      ),
    );
    const out = paintMap({
      width: poster.width,
      height: poster.height,
      pixels: new Uint8ClampedArray(poster.data),
    });
    const inked = [...out].filter((v, i) => i % 4 === 0 && v < 110).length;
    expect(inked).toBeGreaterThan(1500);
  });
});

describe("the title in a window", () => {
  const shown = (w: number, h: number, dpr = 1) => {
    const f = titleFit({ w, h }, dpr);
    return {
      ...f,
      right: (w - f.left) / f.scale,
      l: -f.left / f.scale,
      t: -f.top / f.scale,
    };
  };
  it.each([
    [1280, 800],
    [1920, 1080],
    [1024, 768],
    [1366, 768],
    [1280, 720],
    [768, 1024],
    [390, 844],
    [844, 390],
    [2560, 1440],
    [3440, 1440],
  ])("covers %i x %i and shows the signpost", (w, h) => {
    const s = shown(w, h);
    expect(s.l).toBeGreaterThanOrEqual(-1);
    expect(s.t).toBeGreaterThanOrEqual(-1);
    expect(s.right).toBeLessThanOrEqual(TITLE_SCENE.w + 1);
    // The boards lie between x 1050 and 1334.
    expect(s.l).toBeLessThanOrEqual(1050);
    expect(s.right).toBeGreaterThanOrEqual(1334);
    expect(s.logo).toBeGreaterThanOrEqual(s.t);
  });

  it("draws whole pixels unless the window is small", () => {
    expect(shown(1280, 800).scale).toBe(1);
    expect(shown(1920, 1080).scale).toBe(1);
    expect(shown(2560, 1440).scale).toBe(2);
    expect(shown(2560, 1440, 2).scale).toBe(1.5);
    expect(shown(1024, 768).scale).toBe(1);
    expect(shown(960, 640).scale).toBeLessThan(1);
  });
});
