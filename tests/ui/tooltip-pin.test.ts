// Right-click inspects (UI2-18, bead border_marches-bzc.68): what a press
// does while a card is pinned, and where a card goes.
import { describe, expect, it } from "vitest";
import {
  MouseRest,
  placeBeside,
  placeCard,
  placeTip,
  type Box,
  type Spot,
} from "../../src/ui/tip-rules.ts";
import { pinPress } from "../../src/ui/tooltip.ts";

describe("pinPress", () => {
  it("does nothing special while no card is pinned", () => {
    expect(pinPress(false, false, 0)).toBe("none");
    expect(pinPress(false, false, 2)).toBe("none");
  });

  it("keeps the card for a press inside it (hovering keywords, reading)", () => {
    expect(pinPress(true, true, 0)).toBe("none");
    expect(pinPress(true, true, 2)).toBe("none");
  });

  it("closes the card on a left press elsewhere and eats that click", () => {
    expect(pinPress(true, false, 0)).toBe("close-eat");
  });

  it("lets a right press elsewhere through, so it pins the next card", () => {
    expect(pinPress(true, false, 2)).toBe("close");
    expect(pinPress(true, false, 1)).toBe("close");
  });
});

describe("placeBeside (a keyword's box next to a pinned card)", () => {
  const card = { left: 300, top: 100, right: 850, bottom: 400 };
  type Rect = { left: number; top: number; right: number; bottom: number };
  const overlaps = (
    c: Rect,
    at: { left: number; top: number },
    w: number,
    h: number,
  ) =>
    at.left < c.right &&
    c.left < at.left + w &&
    at.top < c.bottom &&
    c.top < at.top + h;

  it("goes to the right of the card when it fits", () => {
    const at = placeBeside(card, 220, 120, 1280, 800);
    expect(at).toEqual({ left: 858, top: 100 });
  });

  it("goes to the left when the right is too narrow", () => {
    const right = { ...card, left: 700, right: 1200 };
    const at = placeBeside(right, 220, 120, 1280, 800);
    expect(at.left + 220).toBeLessThanOrEqual(700);
    expect(overlaps(right, at, 220, 120)).toBe(false);
  });

  it("goes below when neither side fits, and never covers the card", () => {
    const wide = { left: 100, top: 100, right: 1180, bottom: 400 };
    const at = placeBeside(wide, 220, 120, 1280, 800);
    expect(at.top).toBeGreaterThanOrEqual(400);
    expect(overlaps(wide, at, 220, 120)).toBe(false);
  });

  it("goes above when below is out of the window too", () => {
    const wide = { left: 100, top: 500, right: 1180, bottom: 760 };
    const at = placeBeside(wide, 220, 120, 1280, 800);
    expect(at.top + 120).toBeLessThanOrEqual(500);
  });
});

describe("placeTip for a pinned card", () => {
  it("stays inside the window near its edges", () => {
    const at = placeTip(1270, 790, 330, 200, 1280, 800);
    expect(at.left + 330).toBeLessThanOrEqual(1280 - 6);
    expect(at.top + 200).toBeLessThanOrEqual(800 - 6);
    expect(at.left).toBeGreaterThanOrEqual(6);
    expect(at.top).toBeGreaterThanOrEqual(6);
  });
});

describe("placeCard (a card beside the thing it explains)", () => {
  const [W, H] = [1280, 800];
  const box = (left: number, top: number, w: number, h: number): Box => ({
    left,
    top,
    right: left + w,
    bottom: top + h,
  });
  const clear = (thing: Box, s: Spot, w: number, h: number): boolean =>
    s.left >= thing.right ||
    s.left + w <= thing.left ||
    s.top >= thing.bottom ||
    s.top + h <= thing.top;

  it("stands at the right, at the left near the right edge", () => {
    expect(placeCard(box(400, 300, 60, 60), 330, 250, W, H)).toEqual({
      left: 468,
      top: 300,
    });
    expect(placeCard(box(1200, 300, 60, 60), 330, 250, W, H)).toEqual({
      left: 862,
      top: 300,
    });
  });

  it("stands over one of a row, under it at the top of the window", () => {
    const row = { row: true };
    expect(placeCard(box(600, 500, 92, 114), 330, 280, W, H, row)).toEqual({
      left: 481,
      top: 212,
    });
    expect(placeCard(box(600, 40, 92, 114), 330, 280, W, H, row)?.top).toBe(
      162,
    );
  });

  it("never covers the thing, and never leaves the window", () => {
    for (const row of [false, true])
      for (let x = 0; x <= W - 60; x += 61)
        for (let y = 0; y <= H - 50; y += 47)
          for (const [w, h] of [
            [216, 90],
            [340, 300],
            [330, 420],
          ] as const) {
            const thing = box(x, y, 60, 50);
            const s = placeCard(thing, w, h, W, H, { row });
            expect(s, `${x},${y}`).not.toBeNull();
            if (s === null) continue;
            expect(clear(thing, s, w, h), `${x},${y} ${w}x${h}`).toBe(true);
            expect(s.left).toBeGreaterThanOrEqual(6);
            expect(s.top).toBeGreaterThanOrEqual(6);
            expect(s.left + w).toBeLessThanOrEqual(W - 6);
            expect(s.top + h).toBeLessThanOrEqual(H - 6);
          }
  });

  it("is under the pointer's part of a long bar", () => {
    const s = placeCard(box(20, 100, 1200, 40), 300, 120, W, H, { x: 1000 });
    expect(s).toEqual({ left: 850, top: 148 });
  });

  it("gives up where no side has room", () => {
    expect(placeCard(box(100, 60, 1100, 700), 330, 250, W, H)).toBeNull();
  });
});

describe("MouseRest (no card under a mouse that lies still)", () => {
  it("tells a hand from a window that opened under the mouse", () => {
    const mouse = new MouseRest();
    // One move: an over and a move, one time.
    expect(mouse.event(100, 100, 10)).toBe(true);
    expect(mouse.event(100, 100, 10)).toBe(true);
    // A window opens: the browser sends the same place again, later.
    expect(mouse.event(100, 100, 50)).toBe(false);
    expect(mouse.resting()).toBe(true);
    // The hand trembles, then moves.
    expect(mouse.event(101, 101, 60)).toBe(false);
    expect(mouse.event(103, 101, 70)).toBe(true);
    expect(mouse.resting()).toBe(false);
  });

  it("counts a slow hand from where the mouse lay", () => {
    const mouse = new MouseRest();
    mouse.event(10, 10, 1);
    mouse.event(10, 10, 2);
    expect(mouse.event(11, 10, 3)).toBe(false);
    expect(mouse.event(12, 10, 4)).toBe(false);
    expect(mouse.event(13, 10, 5)).toBe(true);
  });
});
