// tools/art/painted-ui.mjs (bead border_marches-bzc.322.1): cutting pieces
// out of masters by spans.
import { describe, expect, it } from "vitest";
// prettier-ignore
// @ts-expect-error -- untyped tool module
import { clearPage, cutPiece, spanPixels } from "../../tools/art/painted-ui.mjs";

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
