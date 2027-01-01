import { describe, expect, it } from "vitest";
import { fitZoom } from "../../../src/render/battle/geometry.ts";
import { railFit } from "../../../src/ui/battle/rail.ts";

describe("railFit", () => {
  // What the old top bar, action bar and status line took of the window.
  const BARS = 32 + 72 + 32;
  const windows = [
    [1024, 768],
    [1280, 800],
    [1366, 768],
    [1440, 900],
    [1920, 1080],
    [2560, 1440],
  ] as const;

  it("leaves the field at least the size it had between the old bars", () => {
    for (const dpr of [1, 2])
      for (const [w, h] of windows)
        expect(
          fitZoom(w, h - railFit(w, h, dpr).height, dpr),
        ).toBeGreaterThanOrEqual(fitZoom(w, h - BARS, dpr));
  });

  it("gives every picture pixel a whole number of screen pixels", () => {
    for (const dpr of [1, 2, 3])
      for (const [w, h] of windows)
        expect(Number.isInteger(railFit(w, h, dpr).scale * dpr)).toBe(true);
  });

  it("is as wide as a small window, and never wider than the window", () => {
    expect(railFit(1024, 768)).toMatchObject({ width: 1024, wide: false });
    expect(railFit(1280, 800)).toMatchObject({ width: 1280, wide: true });
    expect(railFit(1440, 900)).toMatchObject({ width: 1248, wide: true });
    for (const [w, h] of windows) {
      const fit = railFit(w, h);
      expect(fit.width * fit.scale).toBeLessThanOrEqual(w);
    }
  });

  it("shrinks as a whole in a window narrower than the rail", () => {
    const fit = railFit(800, 600);
    expect(fit.scale).toBeLessThan(1);
    expect(fit.width * fit.scale).toBeCloseTo(800, 0);
  });
});
