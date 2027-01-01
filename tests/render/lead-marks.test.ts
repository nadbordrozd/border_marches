// The marks of a treasure hunt (bead border_marches-bzc.325.3): patches and
// the lines round them, what a hole shows, and what fades.
import { describe, expect, it } from "vitest";
import {
  drawHoles,
  holeSigns,
  outlines,
  patches,
  ruledOut,
} from "../../src/render/map/lead-marks.ts";

type Cell = [number, number];
const block = (w: number, h: number): Cell[] =>
  Array.from({ length: w * h }, (_, i) => [i % w, Math.floor(i / w)]);

describe("the line round the places left", () => {
  it("goes once round a block, its corners in order", () => {
    const [loop, ...more] = outlines(block(5, 5));
    expect(more).toHaveLength(0);
    expect(loop).toHaveLength(4);
    expect(new Set(loop!.map((c) => `${c.x},${c.y}`))).toEqual(
      new Set(["0,0", "5,0", "5,5", "0,5"]),
    );
    // Every corner is drawn inside the block.
    for (const c of loop!) {
      expect(c.x + c.inX * 0.1).toBeGreaterThan(0);
      expect(c.x + c.inX * 0.1).toBeLessThan(5);
      expect(c.y + c.inY * 0.1).toBeGreaterThan(0);
      expect(c.y + c.inY * 0.1).toBeLessThan(5);
    }
  });

  it("goes round a gap in the middle too", () => {
    const ring = block(3, 3).filter(([x, y]) => x !== 1 || y !== 1);
    const loops = outlines(ring);
    expect(loops.map((l) => l.length)).toEqual([4, 4]);
  });

  it("keeps cells that only touch at a corner apart", () => {
    const cells: Cell[] = [
      [0, 0],
      [1, 1],
      [1, 2],
    ];
    expect(patches(cells).map((p) => p.length)).toEqual([1, 2]);
    // Joined round the outside, they still pinch at the shared corner.
    const pinched = outlines([
      [0, 0],
      [1, 0],
      [0, 1],
      [2, 1],
      [2, 0],
      [0, 2],
      [1, 2],
      [2, 2],
    ]);
    expect(pinched).toHaveLength(2);
  });
});

describe("a hole", () => {
  it("shows three flames beside the treasure, three frosts far off", () => {
    expect([0, 1, 2, 3, 4, 5].map((n) => holeSigns(n))).toEqual([
      { hot: true, count: 3 },
      { hot: true, count: 2 },
      { hot: true, count: 1 },
      { hot: false, count: 1 },
      { hot: false, count: 2 },
      { hot: false, count: 3 },
    ]);
  });

  it("stays inside its own cell", () => {
    const at: number[][] = [];
    const ctx = {
      fillStyle: "",
      fillRect: (...r: number[]) => at.push(r),
    } as unknown as CanvasRenderingContext2D;
    drawHoles(ctx, [
      [2, 1, 0],
      [2, 1, 5],
    ]);
    for (const [x = 0, y = 0, w = 0, h = 0] of at) {
      expect(x).toBeGreaterThanOrEqual(160);
      expect(x + w).toBeLessThanOrEqual(240);
      expect(y).toBeGreaterThanOrEqual(80);
      expect(y + h).toBeLessThanOrEqual(160);
      expect(x % 2).toBe(0);
    }
  });
});

describe("what a new hole rules out", () => {
  it("fades away from the hole", () => {
    const last = [{ id: "a", cells: block(3, 1) }];
    const next = [{ id: "a", cells: [[2, 0]] as Cell[] }];
    expect(ruledOut(last, next, [[0, 0, 1]], 50)).toEqual({
      cells: [
        [0, 0],
        [1, 0],
      ],
      from: [0, 0],
      start: 50,
    });
    expect(ruledOut(last, last, [[0, 0, 1]], 50)).toBeNull();
    expect(ruledOut(last, [], [], 50)).toBeNull();
  });
});
