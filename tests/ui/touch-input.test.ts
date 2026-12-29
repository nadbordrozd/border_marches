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
  realKeyPress,
  touchWords,
  withoutKeys,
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
    expect(
      touchWords("Click: move the picked stack here. Shift-click: move half."),
    ).toBe("Tap: move the picked stack here.");
    // Other words stay.
    expect(touchWords("Clicked clicks")).toBe("Clicked clicks");
  });
});

describe("withoutKeys (bead bzc.286)", () => {
  it.each([
    ["Enter: use Bomb (Backspace goes back, Esc cancels)", "Bomb: tap Use"],
    [
      "Choose a hex. Enter uses it now.",
      "Choose a hex. Tap Use to use it now.",
    ],
    [
      "Click a green hex to step there after the attack, or Enter to stay (Esc cancels the attack)",
      "Click a green hex to step there after the attack, or tap Stay",
    ],
    [
      "click a green hex (up to 3 hexes from where they strike), or Stay (Enter).",
      "click a green hex (up to 3 hexes from where they strike), or Stay.",
    ],
    [
      "Press H to spend it. (A move or a Wait",
      "Tap it to spend it. (A move or a Wait",
    ],
    [
      "Every hero has moved. Press E to end the turn.",
      "Every hero has moved. Tap End turn.",
    ],
    [
      "Ada is tired. H selects the next hero; E ends the turn.",
      "Ada is tired. Pick another hero or end the turn.",
    ],
    ["; D stokes: Steam 1 to 2", "; Defend stokes: Steam 1 to 2"],
    [
      "; Steam 3 is full, D only Defends",
      "; Steam 3 is full, so Defend only defends",
    ],
    [
      "Enemy turn: Ogres ×19 · click or Space skips the animation",
      "Enemy turn: Ogres ×19 · click skips the animation",
    ],
    [
      "Auto-combat plays your side (A takes over)",
      "Auto-combat plays your side (tap Auto to take over)",
    ],
    [
      "Haste: click a glowing target to cast. Esc cancels.",
      "Haste: click a glowing target to cast. Tap Spells to cancel.",
    ],
    [
      "Not a valid target: click a glowing cell, or Esc to cancel.",
      "Not a valid target: click a glowing cell, or tap Spells to cancel.",
    ],
    [
      "No effect: full. Click a glowing cell, or Esc.",
      "No effect: full. Click a glowing cell.",
    ],
    ["Click a stack for Nettle (Esc to cancel)", "Click a stack for Nettle"],
    [
      "Wait for the animation (click or Space skips it)",
      "Wait for the animation (click skips it)",
    ],
    ["place them (Esc puts them back)", "place them"],
    [
      "Animation speed (S); a click on the field or Space skips an animation",
      "Animation speed; a click on the field skips an animation",
    ],
    ["Keys and how to play a battle (?)", "How to play a battle"],
    [
      "Click a piece on the field, or ↑ ↓ and Enter; 0 for automatic.",
      "Click a piece on the field.",
    ],
    [
      "aim the next throws (↑ ↓ and Enter; 0 automatic; Esc cancels)",
      "aim the next throws",
    ],
    ["aim · key 0", "aim"],
    ["key 3", ""],
    ["Click or press M to open it.", "Click to open it."],
    ["Click or Esc to close", "Click to close"],
    [
      "No heroes: hire one in a town's tavern (T opens the town).",
      "No heroes: hire one in a town's tavern.",
    ],
    [
      "Dig for buried treasure on the hero's cell (G).",
      "Dig for buried treasure on the hero's cell.",
    ],
    ["Cancel Esc", "Cancel"],
    ["Back ⌫", "Back"],
    ["Stay ⏎", "Stay"],
    ["Close (Esc)", "Close"],
    ["Echo (E)", "Echo"],
  ])("%s", (text, without) => {
    expect(withoutKeys(text)).toBe(without);
  });

  it("leaves everything else alone", () => {
    for (const text of [
      "Esc",
      "Enter Oathmere",
      "Goblins (3)",
      "Move here (3 hexes)",
      "Accord 4, Bloom 3",
      "Tap Enter",
      "Attack Ogres: 52 damage · no retaliation",
    ])
      expect(withoutKeys(text)).toBe(text);
  });
});

describe("realKeyPress (bead bzc.286)", () => {
  it("counts characters and a keyboard's own keys", () => {
    for (const key of ["e", " ", "?", "é", "Escape", "Enter", "ArrowUp", "F5"])
      expect(realKeyPress(key, false), key).toBe(true);
  });

  it("does not count a text field's keys or a tablet's buttons", () => {
    for (const key of ["e", "Enter", "Backspace"])
      expect(realKeyPress(key, true), key).toBe(false);
    for (const key of [
      "Unidentified",
      "Process",
      "AudioVolumeUp",
      "GoBack",
      "BrowserBack",
      "Shift",
    ])
      expect(realKeyPress(key, false), key).toBe(false);
  });
});
