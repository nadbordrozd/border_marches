/** The currents' drifting marks (bead bzc.173): the pure drawing data. */
import { describe, expect, it } from "vitest";
import {
  CURRENT_LOOK,
  currentCells,
  currentMarks,
  markStrokes,
} from "../../src/render/map/current-art.ts";
import { CELL_PX } from "../../src/assets/manifest.ts";

const straight = {
  cells: Array.from({ length: 8 }, (_, k): [number, number] => [2 + k, 3]),
};
const slant = {
  cells: [
    [2, 3],
    [3, 3],
    [4, 4],
    [5, 4],
    [6, 5],
    [7, 5],
  ] as Array<[number, number]>,
};
const middle = (y: number): number => y * CELL_PX + CELL_PX / 2;

describe("current art", () => {
  it("heads each cell of a current one way, steadily along a slant", () => {
    expect(currentCells(undefined)).toEqual([]);
    for (const c of currentCells([straight]))
      expect([c.ux, c.uy]).toEqual([1, 0]);
    // The steps alternate east and south-east; the heading does not swing.
    for (const c of currentCells([slant]).slice(2, 4)) {
      expect(c.ux).toBeGreaterThan(0.85);
      expect(c.uy).toBeGreaterThan(0.3);
      expect(c.uy).toBeLessThan(0.55);
    }
  });

  it("scatters the resting marks off the line, a chevron on every cell", () => {
    const marks = currentCells([straight]).map((c) => currentMarks(c, 0));
    for (const pair of marks) {
      expect(pair.map((m) => [m.head, m.alpha])).toEqual([
        [true, 1],
        [false, 1],
      ]);
      // One on each side of the current's middle.
      expect((pair[0]!.y - middle(3)) * (pair[1]!.y - middle(3))).toBeLessThan(
        0,
      );
      for (const m of pair)
        expect(Math.abs(m.y - middle(3))).toBeLessThanOrEqual(
          CURRENT_LOOK.aside[1],
        );
    }
    // No ruler line: the chevrons differ in place along and across.
    const heads = marks.map((p) => p[0]!);
    const across = new Set(heads.map((m) => Math.round(m.y)));
    const along = new Set(heads.map((m, k) => Math.round(m.x - k * CELL_PX)));
    expect(across.size).toBeGreaterThan(4);
    expect(along.size).toBeGreaterThan(4);
    // Small: the chevron and its streak stay well inside a cell.
    const { streak, arms } = markStrokes(heads[0]!);
    expect(arms![0].slice(2)).toEqual([heads[0]!.x, heads[0]!.y]);
    expect(streak[2]).toBeLessThan(streak[0]);
    expect(streak[0] - streak[2]).toBeLessThan(CELL_PX / 4);
    expect(markStrokes(marks[0]![1]!).arms).toBeNull();
  });

  it("drifts downstream, fading in and out, each mark in its own time", () => {
    const cell = currentCells([straight])[3]!;
    const step = CURRENT_LOOK.periodMs / 50;
    let forward = 0;
    let faint = 0;
    let before = currentMarks(cell, 1)[0]!;
    for (let k = 1; k <= 50; k++) {
      const now = currentMarks(cell, 1 + k * step)[0]!;
      if (now.x > before.x) forward++;
      if (now.alpha < 0.5) faint++;
      // It wraps round only where it has all but faded.
      if (now.x < before.x)
        expect(Math.min(now.alpha, before.alpha)).toBeLessThan(0.2);
      before = now;
    }
    expect(forward).toBeGreaterThanOrEqual(48);
    expect(faint).toBeGreaterThan(5);
    const t = 5000;
    const alphas = currentCells([straight]).map(
      (c) => currentMarks(c, t)[0]!.alpha,
    );
    expect(new Set(alphas.map((a) => a.toFixed(2))).size).toBeGreaterThan(2);
  });
});
