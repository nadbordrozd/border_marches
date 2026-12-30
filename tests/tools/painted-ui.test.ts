// tools/art/painted-ui.mjs (bead border_marches-bzc.322.1): cutting pieces
// out of masters by spans.
import { describe, expect, it } from "vitest";
// @ts-expect-error -- untyped tool module
import { cutPiece, spanPixels } from "../../tools/art/painted-ui.mjs";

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

  it("tone multiplies the colours", () => {
    const cut = cutPiece(raster(1, [[RED]]), { tone: [0.5, 1, 1] });
    expect([...cut.data]).toEqual([128, 0, 0, 255]);
  });
});
