// Presses on a slow page (bead border_marches-bzc.325.3): a finger's events
// are heard late, and their own times say whether it was a tap or a hold.
import { beforeEach, describe, expect, it, vi } from "vitest";
import { LONG_PRESS_MS } from "../../src/ui/touch-input.ts";

type Handler = (e: unknown) => void;
type Timer = { at: number; run: () => void };

let now = 0;
let handlers: Map<string, Handler>;
let timers: Map<number, Timer>;
let cards = 0;

class FakeElement {
  isConnected = true;
  hasPointerCapture = (): boolean => false;
  dispatchEvent = (e: { type: string }): void => {
    if (e.type === "contextmenu") cards++;
  };
}
const button = new FakeElement();

/** The page hears of a touch event; true when it is eaten. */
function hear(type: string, timeStamp: number, x = 10): boolean {
  let eaten = false;
  handlers.get(type)?.({
    type,
    timeStamp,
    pointerType: "touch",
    pointerId: 1,
    isPrimary: true,
    target: button,
    clientX: x,
    clientY: 10,
    preventDefault: () => undefined,
    stopImmediatePropagation: () => (eaten = true),
  });
  return eaten;
}

/** The timers that are due now run, not the ones they start. */
function runDue(): void {
  for (const [id, t] of [...timers]) {
    if (t.at > now) continue;
    timers.delete(id);
    t.run();
  }
}

beforeEach(async () => {
  now = 0;
  cards = 0;
  handlers = new Map();
  timers = new Map();
  let ids = 0;
  const later = (run: () => void, ms: number): number => {
    timers.set(++ids, { at: now + ms, run });
    return ids;
  };
  vi.resetModules();
  vi.stubGlobal("performance", { now: () => now });
  vi.stubGlobal("Element", FakeElement);
  for (const name of [
    "HTMLElement",
    "HTMLInputElement",
    "HTMLTextAreaElement",
    "HTMLSelectElement",
  ])
    vi.stubGlobal(
      name,
      class {
        type = "";
      },
    );
  vi.stubGlobal(
    "MouseEvent",
    class {
      constructor(readonly type: string) {}
    },
  );
  vi.stubGlobal("window", {
    addEventListener: (type: string, run: Handler) => handlers.set(type, run),
    setTimeout: later,
    clearTimeout: (id: number) => timers.delete(id),
  });
  (await import("../../src/ui/touch.ts")).installTouch();
});

describe("a finger on a busy page", () => {
  it("a tap stays a tap when its release waits behind the timer", () => {
    hear("pointerdown", 0);
    // Busy until 700 ms; the finger lifted at 60.
    now = 700;
    runDue();
    expect(hear("pointerup", 60)).toBe(false);
    for (now = 716; now < 1500; now += 16) runDue();
    expect(cards).toBe(0);
  });

  it("a drag that waits behind the timer opens no card either", () => {
    hear("pointerdown", 0);
    now = 700;
    runDue();
    hear("pointermove", 80, 90);
    for (now = 716; now < 1500; now += 16) runDue();
    expect(cards).toBe(0);
  });

  it("a hold opens its card on release if the page had no time before", () => {
    hear("pointerdown", 0);
    now = 700;
    expect(hear("pointerup", 600)).toBe(true);
    expect(cards).toBe(1);
    runDue();
    expect(cards).toBe(1);
  });

  it("a finger that stays down opens the card once, in its time", () => {
    // Heard of 100 ms late: the time counts from the touch.
    now = 100;
    hear("pointerdown", 0);
    let opened = 0;
    for (; now < 1000; now += 10) {
      runDue();
      if (cards === 1 && opened === 0) opened = now;
    }
    expect(cards).toBe(1);
    expect(opened).toBeGreaterThanOrEqual(LONG_PRESS_MS);
    expect(opened).toBeLessThan(LONG_PRESS_MS + 60);
    expect(hear("pointerup", 990)).toBe(true);
  });
});
