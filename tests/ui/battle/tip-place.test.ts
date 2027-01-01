// The attack's forecast stands where it hides the least (bzc.321.6).
import { describe, expect, it } from "vitest";
import { tipSpot } from "../../../src/ui/battle/tip-place.ts";
import type { TipBox } from "../../../src/ui/battle/tip-place.ts";

const VIEW = { w: 1000, h: 600 };
const TIP = { w: 220, h: 90 };
const stack = (x: number, y: number) => ({
  head: { x: x - 14, y: y - 60, w: 28, h: 26 },
  body: { x: x - 24, y: y - 60, w: 48, h: 80 },
});
const cross = (a: TipBox, b: TipBox): boolean =>
  a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;

describe("tipSpot", () => {
  it("hangs right over a lone stack", () => {
    const s = stack(500, 300);
    const p = tipSpot(TIP, VIEW, s.body, [s]);
    expect(p.x + TIP.w / 2).toBe(500);
    expect(p.y + TIP.h).toBe(s.body.y - 6);
  });

  it("keeps clear of the banners over the field's first row", () => {
    // The stack stands just under them: no room above it.
    for (const x of [60, 500, 960]) {
      const s = stack(x, 150);
      const p = tipSpot(TIP, { ...VIEW, top: 80 }, s.body, [s]);
      expect(p.y).toBeGreaterThanOrEqual(80);
      expect(cross({ ...p, ...TIP }, s.head)).toBe(false);
      expect(cross({ ...p, ...TIP }, s.body)).toBe(false);
    }
  });

  it("leaves every head of a crowd in view and stays in the window", () => {
    const crowd = [];
    for (let row = 0; row < 4; row++)
      for (let col = 0; col < 4; col++)
        crowd.push(stack(400 + col * 55 + (row % 2) * 27, 200 + row * 48));
    for (const s of crowd) {
      const p = tipSpot(TIP, VIEW, s.body, crowd);
      const box = { ...p, ...TIP };
      for (const o of crowd) expect(cross(box, o.head)).toBe(false);
      expect(p.x).toBeGreaterThanOrEqual(0);
      expect(p.y).toBeGreaterThanOrEqual(0);
      expect(p.x + TIP.w).toBeLessThanOrEqual(VIEW.w);
      expect(p.y + TIP.h).toBeLessThanOrEqual(VIEW.h);
    }
  });
});
