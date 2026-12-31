// tools/art/painted-ui.mjs (bead border_marches-bzc.322.1): cutting pieces
// out of masters by spans.
import { describe, expect, it } from "vitest";
// prettier-ignore
// @ts-expect-error -- untyped tool module
import { clearPage, cutPiece, seamEdges, spanPixels } from "../../tools/art/painted-ui.mjs";

const RED = [255, 0, 0, 255];
const BLUE = [0, 0, 255, 255];
const raster = (width: number, rows: number[][][]) => ({
  width,
  height: rows.length,
  data: Uint8Array.from(rows.flat(2)),
});
const alphas = (r: { data: Uint8Array }) =>
  [...r.data].filter((_, i) => i % 4 === 3);

describe("painted-ui spans", () => {
  it("take a side whole, in stretches, or forth and back", () => {
    expect(spanPixels(undefined, 4)).toEqual([0, 1, 2, 3]);
    expect(spanPixels([[1, 3]], 4)).toEqual([1, 2]);
    expect(
      spanPixels(
        [
          [0, 1],
          [1, 4, 7],
        ],
        5,
      ),
    ).toEqual([0, 1, 2, 3, 3, 2, 1, 1]);
    expect(() => spanPixels([[2, 6]], 5)).toThrow("outside");
  });

  it("make a stretch longer in place, evenly, with nothing mirrored", () => {
    expect(spanPixels([[1, 5, 8, "evenly"]], 6)).toEqual([
      1, 1, 2, 2, 3, 3, 4, 4,
    ]);
    const long = spanPixels([[0, 4, 6, "evenly"]], 4);
    expect(long).toHaveLength(6);
    expect(long).toEqual([...long].sort((a: number, b: number) => a - b));
  });
});

describe("painted-ui pieces", () => {
  it("clear a colour only where it reaches the edge", () => {
    const src = raster(3, [
      [RED, BLUE, BLUE],
      [BLUE, RED, BLUE],
      [BLUE, BLUE, BLUE],
    ]);
    const cut = cutPiece(src, { clear: ["#ff0000"] });
    expect(alphas(cut)).toEqual([0, 255, 255, 255, 255, 255, 255, 255, 255]);
    const kept = cutPiece(src, { clear: ["#ff0000"], within: [[2, 2, 1, 1]] });
    expect(alphas(kept)).not.toContain(0);
  });

  it("flip mirrors left and right", () => {
    const cut = cutPiece(raster(3, [[RED, BLUE, BLUE]]), { flip: true });
    expect([...cut.data]).toEqual([...BLUE, ...BLUE, ...RED]);
  });

  it("tone multiplies the colours", () => {
    const cut = cutPiece(raster(1, [[RED]]), { tone: [0.5, 1, 1] });
    expect([...cut.data]).toEqual([128, 0, 0, 255]);
  });

  it("key takes a colour out wherever it is", () => {
    const src = raster(3, [
      [BLUE, BLUE, BLUE],
      [BLUE, RED, BLUE],
      [BLUE, BLUE, BLUE],
    ]);
    const cut = cutPiece(src, { key: { colour: "#ff0000", speck: 0 } });
    expect(alphas(cut)[4]).toBe(0);
    expect(alphas(cut).filter((a) => a === 0)).toHaveLength(1);
  });

  it("flip mirrors and erase empties a box", () => {
    const src = raster(2, [[RED, BLUE]]);
    expect([...cutPiece(src, { flip: true }).data]).toEqual([...BLUE, ...RED]);
    expect(alphas(cutPiece(src, { erase: [[0, 0, 1, 1]] }))).toEqual([0, 255]);
  });

  it("fade thins a side out in a grain, never in half-clear pixels", () => {
    const row = Array.from({ length: 32 }, () => RED);
    const src = raster(
      32,
      Array.from({ length: 8 }, () => row),
    );
    const cut = alphas(cutPiece(src, { fade: [16, 0, 0, 0] }));
    expect(new Set(cut)).toEqual(new Set([0, 255]));
    const kept = (from: number, to: number) =>
      cut.filter((a, i) => i % 32 >= from && i % 32 < to && a === 255).length;
    expect(kept(0, 8)).toBeLessThan(kept(8, 16));
    expect(kept(16, 32)).toBe(16 * 8);
  });

  it("seam begins a piece where it is most like what lies under it", () => {
    const under = raster(4, [
      [RED, BLUE, RED, RED],
      [RED, RED, BLUE, RED],
      [RED, BLUE, RED, RED],
    ]);
    const piece = raster(4, [
      [BLUE, BLUE, BLUE, BLUE],
      [BLUE, BLUE, BLUE, BLUE],
      [BLUE, BLUE, BLUE, BLUE],
    ]);
    // The line may move one step a row: it follows the blue of both.
    const joined = seamEdges(piece, under, [0, 0], [3, 0, 0, 0]);
    expect(alphas(joined)).toEqual([
      0, 255, 255, 255, 0, 0, 255, 255, 0, 255, 255, 255,
    ]);
    expect(alphas(piece)).toEqual(Array(12).fill(255));
    // The same from the other side, and nothing without a depth.
    const right = seamEdges(piece, under, [0, 0], [0, 0, 3, 0]);
    expect(alphas(right)).toEqual([
      255, 255, 0, 0, 255, 255, 255, 0, 255, 255, 0, 0,
    ]);
    expect(seamEdges(piece, under, [0, 0], [0, 0, 0, 0]).data).toEqual(
      piece.data,
    );
  });
});

describe("painted-ui pages", () => {
  it("are cleared but for a narrow border and the ends of their tears", () => {
    const PAPER = [239, 221, 186, 255];
    const TAN = [205, 173, 124, 255];
    const DARK = [40, 20, 10, 255];
    const side = 60;
    // Paper in the middle of a tan border 20 px wide, on a dark table; one
    // tear 18 px long comes in from the left.
    const at = (x: number, y: number): number[] => {
      if (Math.min(x, y, side - 1 - x, side - 1 - y) < 4) return DARK;
      if (y >= 30 && y < 33 && x < 22) return DARK;
      return Math.min(x, y, side - 1 - x, side - 1 - y) < 24 ? TAN : PAPER;
    };
    const page = raster(
      side,
      Array.from({ length: side }, (_, y) =>
        Array.from({ length: side }, (_, x) => at(x, y)),
      ),
    );
    clearPage(page, { paper: [26, 26, 8, 8], edge: 4, fold: ["right", 10] });
    const pixel = (x: number, y: number) => [
      ...page.data.slice((y * side + x) * 4, (y * side + x) * 4 + 4),
    ];
    expect(pixel(1, 1)).toEqual(DARK);
    expect(pixel(5, 15)).toEqual(TAN);
    expect(pixel(15, 15)).toEqual(PAPER);
    // The tear keeps its mouth and loses its length.
    expect(pixel(5, 31)).toEqual(DARK);
    expect(pixel(18, 31)).toEqual(PAPER);
    // Towards the spine the shade stays wider.
    expect(pixel(47, 15)).toEqual(TAN);
    expect(pixel(43, 15)).toEqual(PAPER);
  });
});
