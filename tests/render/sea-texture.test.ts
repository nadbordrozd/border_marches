import { describe, expect, it } from "vitest";
import {
  CREST_GLINT,
  SEA_FEATURE,
  SEA_PALETTES,
  SEA_STYLE,
  SeaPainter,
  cellCrestGlints,
  crestGlintLit,
  parseSeaStyle,
  seaTextureStyle,
} from "../../src/render/map/sea-texture.ts";

const isCrest = (f: number): boolean =>
  f === SEA_FEATURE.crest || f === SEA_FEATURE.bright;

/** The crest pixels of a w x h window at (x0, y0), as a bit string. */
const crestMask = (
  painter: SeaPainter,
  x0: number,
  y0: number,
  w: number,
  h: number,
  calm = false,
): string => {
  let s = "";
  for (let y = y0; y < y0 + h; y += 1)
    for (let x = x0; x < x0 + w; x += 1)
      s += isCrest(painter.feature(x, y, calm)) ? "1" : "0";
  return s;
};

const ones = (s: string): number => s.split("").filter((c) => c === "1").length;

describe("sea texture (bead bzc.206)", () => {
  it("picks the style from the address, B by default", () => {
    expect(SEA_STYLE).toBe("b");
    expect(parseSeaStyle("")).toBe(SEA_STYLE);
    expect(parseSeaStyle("?sea=old")).toBe("old");
    expect(parseSeaStyle("?view=map&sea=c")).toBe("c");
    expect(parseSeaStyle("?sea=zz")).toBe(SEA_STYLE);
    expect(seaTextureStyle("old")).toBe("a");
    expect(seaTextureStyle("b")).toBe("a");
    expect(seaTextureStyle("c")).toBe("c");
  });

  it("is a pure function of the world pixel: rectangles and pixels agree", () => {
    const alone = new SeaPainter("b");
    const chunk = new SeaPainter("b", { x0: 640, y0: 0, w: 640, h: 640 });
    const part = new SeaPainter("b", { x0: 1000, y0: 300, w: 130, h: 90 });
    for (let y = 300; y < 390; y += 1)
      for (let x = 1000; x < 1130; x += 1)
        for (const calm of [false, true]) {
          const f = alone.feature(x, y, calm);
          expect(chunk.feature(x, y, calm)).toBe(f);
          expect(part.feature(x, y, calm)).toBe(f);
        }
    expect(chunk.colour(700, 33, 0.4)).toEqual(alone.colour(700, 33, 0.4));
  });

  it("never repeats the old tile's 80 px grid", () => {
    const painter = new SeaPainter("b");
    const home = crestMask(painter, 800, 800, 80, 80);
    for (const [dx, dy] of [
      [80, 0],
      [0, 80],
      [160, 240],
      [800, 0],
    ] as const) {
      const other = crestMask(painter, 800 + dx, 800 + dy, 80, 80);
      let same = 0;
      for (let i = 0; i < home.length; i += 1)
        if (home[i] === "1" && other[i] === "1") same += 1;
      expect(same).toBeLessThan(ones(home) / 3);
    }
  });

  it("keeps crests sparse at sea and sparser on a lake", () => {
    const painter = new SeaPainter("b");
    const sea = ones(crestMask(painter, 0, 0, 640, 640)) / (640 * 640);
    const lake = ones(crestMask(painter, 0, 0, 640, 640, true)) / (640 * 640);
    expect(sea).toBeGreaterThan(0.01);
    expect(sea).toBeLessThan(0.06);
    expect(lake).toBeLessThan(sea * 0.6);
    expect(lake).toBeGreaterThan(0);
  });

  it("varies how choppy the water is from place to place", () => {
    const painter = new SeaPainter("b");
    const counts: number[] = [];
    for (let k = 0; k < 16; k += 1)
      counts.push(ones(crestMask(painter, k * 400, (k % 4) * 400, 160, 160)));
    expect(Math.max(...counts)).toBeGreaterThan(2 * Math.min(...counts));
  });

  it("mixes the shallow and the deep palette by the shelf's depth share", () => {
    const painter = new SeaPainter("b");
    const { shallow, deep } = SEA_PALETTES.swell;
    const at: [number, number] = [37, 51];
    const f = painter.feature(...at);
    const key = (
      ["base", "dark", "light", "trough", "crest", "bright", "deepest"] as const
    )[f];
    expect(key).toBeDefined();
    expect(painter.colour(...at, 0)).toEqual(shallow[key!]);
    expect(painter.colour(...at, 1)).toEqual(deep[key!]);
    const half = painter.colour(...at, 0.5);
    for (let c = 0; c < 3; c += 1)
      expect(half[c]).toBeCloseTo(
        ((shallow[key!][c] ?? 0) + (deep[key!][c] ?? 0)) / 2,
      );
  });

  it("runs its glints along the crests' own pixels", () => {
    const painter = new SeaPainter("b");
    let glints = 0;
    for (let cy = 0; cy < 6; cy += 1)
      for (let cx = 0; cx < 6; cx += 1)
        for (const g of cellCrestGlints("b", cx, cy)) {
          glints += 1;
          expect(g.points.length).toBeGreaterThanOrEqual(CREST_GLINT.minLen);
          for (const [x, y] of g.points)
            expect(isCrest(painter.feature(x, y))).toBe(true);
          // Its middle is in its own cell, so no crest glints twice.
          const [mx, my] = g.points[g.points.length >> 1]!;
          expect(Math.floor(mx / 80)).toBe(cx);
          expect(Math.floor(my / 80)).toBe(cy);
        }
    expect(glints).toBeGreaterThan(10);
  });

  it("moves a glint's light from one end of its crest to the other", () => {
    const [g] = cellCrestGlints("b", 2, 3).concat(
      cellCrestGlints("b", 4, 4),
      cellCrestGlints("b", 5, 1),
    );
    expect(g).toBeDefined();
    const heads: number[] = [];
    // Every cycle the hash lets it light, the head runs left to right.
    for (let t = 0; t < CREST_GLINT.periodMs * 8; t += 40) {
      const [bright] = crestGlintLit(g!, t);
      for (const i of bright) {
        expect(i).toBeGreaterThanOrEqual(0);
        expect(i).toBeLessThan(g!.points.length);
      }
      if (bright.length > 0) heads.push(Math.max(...bright));
    }
    expect(heads.length).toBeGreaterThan(0);
    expect(new Set(heads).size).toBeGreaterThan(3);
  });
});
