// Touch input rules (bead border_marches-bzc.223): tap to preview, tap
// again to confirm; the long-press timer; double taps; pinch zoom steps;
// touch words. Pure: no DOM.
import { describe, expect, it } from "vitest";
import {
  DOUBLE_TAP_MS,
  DoubleTap,
  LONG_PRESS_MS,
  LongPress,
  TapConfirm,
  TOUCH_SLOP_PX,
  touchWords,
} from "../../src/ui/touch-input.ts";
import {
  DRAG_SLOP_PX,
  MapInput,
  PINCH_STEP,
  PinchSteps,
} from "../../src/render/map/input.ts";

describe("TapConfirm", () => {
  it("previews on the first tap and confirms on a second on the same key", () => {
    const t = new TapConfirm();
    expect(t.tap("move:3,4")).toBe("preview");
    expect(t.current()).toBe("move:3,4");
    expect(t.tap("move:3,4")).toBe("confirm");
    expect(t.current()).toBeNull();
    // After a confirm the next tap on it previews again.
    expect(t.tap("move:3,4")).toBe("preview");
  });

  it("a tap on another target previews that one instead", () => {
    const t = new TapConfirm();
    expect(t.tap("attack:d1@W")).toBe("preview");
    // The same enemy from another side is another target.
    expect(t.tap("attack:d1@NW")).toBe("preview");
    expect(t.current()).toBe("attack:d1@NW");
    expect(t.tap("attack:d1@NW")).toBe("confirm");
  });

  it("a tap on nothing clears the preview", () => {
    const t = new TapConfirm();
    t.tap("move:1,1");
    expect(t.tap(null)).toBe("none");
    expect(t.current()).toBeNull();
    expect(t.tap("move:1,1")).toBe("preview");
  });

  it("reset forgets the preview (the turn passed)", () => {
    const t = new TapConfirm();
    t.tap("move:1,1");
    t.reset();
    expect(t.tap("move:1,1")).toBe("preview");
  });
});

describe("LongPress", () => {
  it("fires once when held still for its time", () => {
    const p = new LongPress();
    p.down(1, 100, 100, 0);
    expect(p.pending()).toBe(true);
    expect(p.due(LONG_PRESS_MS - 1)).toBe(false);
    expect(p.due(LONG_PRESS_MS)).toBe(true);
    // Once only.
    expect(p.due(LONG_PRESS_MS + 500)).toBe(false);
    expect(p.pending()).toBe(false);
    // Its release is eaten.
    expect(p.up(1)).toBe(true);
  });

  it("a short tap never fires and its release goes through", () => {
    const p = new LongPress();
    p.down(1, 10, 10, 0);
    expect(p.up(1)).toBe(false);
    expect(p.due(LONG_PRESS_MS * 2)).toBe(false);
  });

  it("small wobbles keep the hold; a drag past the slop cancels it", () => {
    const p = new LongPress();
    p.down(1, 0, 0, 0);
    p.move(1, TOUCH_SLOP_PX - 2, 3);
    expect(p.pending()).toBe(true);
    p.move(1, TOUCH_SLOP_PX + 1, 0);
    expect(p.pending()).toBe(false);
    expect(p.due(LONG_PRESS_MS)).toBe(false);
    expect(p.up(1)).toBe(false);
  });

  it("a second finger (a pinch) cancels the hold", () => {
    const p = new LongPress();
    p.down(1, 0, 0, 0);
    p.down(2, 50, 50, 10);
    expect(p.pending()).toBe(false);
    expect(p.due(LONG_PRESS_MS + 10)).toBe(false);
  });

  it("another finger's moves and releases do not touch the hold", () => {
    const p = new LongPress();
    p.down(1, 0, 0, 0);
    p.move(2, 500, 500);
    expect(p.up(2)).toBe(false);
    expect(p.pending()).toBe(true);
    expect(p.origin()).toEqual({ x: 0, y: 0 });
  });

  it("cancel drops a held press", () => {
    const p = new LongPress();
    p.down(1, 0, 0, 0);
    p.cancel();
    expect(p.due(LONG_PRESS_MS)).toBe(false);
    expect(p.origin()).toBeNull();
  });
});

describe("DoubleTap", () => {
  it("two quick taps in one place are a double tap", () => {
    const d = new DoubleTap();
    expect(d.tap(null, 100, 100, 0)).toBe(false);
    expect(d.tap(null, 104, 98, DOUBLE_TAP_MS - 50)).toBe(true);
    // A third tap starts over.
    expect(d.tap(null, 104, 98, DOUBLE_TAP_MS)).toBe(false);
  });

  it("too slow, too far apart or on another target is not one", () => {
    const d = new DoubleTap();
    d.tap("a", 0, 0, 0);
    expect(d.tap("a", 0, 0, DOUBLE_TAP_MS + 1)).toBe(false);
    expect(d.tap("a", 60, 0, DOUBLE_TAP_MS + 50)).toBe(false);
    expect(d.tap("b", 60, 0, DOUBLE_TAP_MS + 60)).toBe(false);
  });
});

describe("PinchSteps", () => {
  it("steps in when the fingers spread, out when they close", () => {
    const p = new PinchSteps();
    expect(p.move(200)).toBe(0); // not started
    p.start(100);
    expect(p.active()).toBe(true);
    expect(p.move(110)).toBe(0);
    expect(p.move(100 * PINCH_STEP)).toBe(1);
    // Re-based: the next step needs another ratio's worth.
    expect(p.move(100 * PINCH_STEP + 5)).toBe(0);
    expect(p.move(100)).toBe(-1);
    p.end();
    expect(p.active()).toBe(false);
    expect(p.move(10)).toBe(0);
  });

  it("a zero spread never starts a pinch", () => {
    const p = new PinchSteps();
    p.start(0);
    expect(p.active()).toBe(false);
  });
});

describe("MapInput with a finger's slop", () => {
  it("a mouse drags past DRAG_SLOP_PX; a finger only past TOUCH_SLOP_PX", () => {
    const mouse = new MapInput();
    mouse.pointerDown(0, 0, 0, 0);
    expect(mouse.pointerMove(DRAG_SLOP_PX + 2, 0, 1).kind).toBe("pan");

    const finger = new MapInput();
    finger.pointerDown(0, 0, 0, 0, TOUCH_SLOP_PX);
    expect(finger.pointerMove(DRAG_SLOP_PX + 2, 0, 1).kind).toBe("press");
    // A wobbly tap is still a click.
    expect(finger.pointerUp()).toBe(true);
    finger.pointerDown(0, 0, 0, 0, TOUCH_SLOP_PX);
    expect(finger.pointerMove(TOUCH_SLOP_PX + 1, 0, 1).kind).toBe("pan");
    expect(finger.pointerUp()).toBe(false);
  });
});

describe("touchWords", () => {
  it("says tap for click and long-press for right-click", () => {
    expect(touchWords("Walk here. Click again to go.")).toBe(
      "Walk here. Tap again to go.",
    );
    expect(touchWords("Pikemen · right-click for details")).toBe(
      "Pikemen · long-press for details",
    );
    expect(
      touchWords("Not a valid target: click a glowing cell, or Esc."),
    ).toBe("Not a valid target: tap a glowing cell, or Esc.");
    expect(touchWords("Double-click to open")).toBe("Double-tap to open");
    expect(
      touchWords(
        "Click the map to plan Abbess Wilhelmina's path; hover anything for details.",
      ),
    ).toBe(
      "Tap the map to plan Abbess Wilhelmina's path; long-press anything for details.",
    );
    // A tablet has no Space key.
    expect(
      touchWords(
        "Click the target again or press Space to walk: arrives today.",
      ),
    ).toBe("Tap the target again to walk: arrives today.");
    // Other words stay.
    expect(touchWords("Clicked clicks")).toBe("Clicked clicks");
  });
});
