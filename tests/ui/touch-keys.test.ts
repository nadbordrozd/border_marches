// The one switch that hides the keyboard on a touch-first device until a
// real key is pressed (bead border_marches-bzc.286), and the words that
// follow it. The badges' CSS is in the browser check (tablet-check.mjs).
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { FakeElement } from "./fake-dom.ts";

class Input extends FakeElement {
  isContentEditable = false;
  constructor(readonly type: string) {
    super("input");
  }
}
const None = vi.fn();

async function load(tablet: boolean) {
  const listeners = new Map<string, (e: unknown) => void>();
  const root = new FakeElement("html");
  vi.stubGlobal("window", {
    matchMedia: () => ({ matches: tablet }),
    addEventListener: (type: string, fn: (e: unknown) => void) => {
      if (!listeners.has(type)) listeners.set(type, fn);
    },
  });
  vi.stubGlobal("document", {
    documentElement: root,
    createElement: (tag: string) => new FakeElement(tag),
  });
  vi.stubGlobal("HTMLInputElement", Input);
  vi.stubGlobal("HTMLTextAreaElement", None);
  vi.stubGlobal("HTMLSelectElement", None);
  vi.stubGlobal("HTMLElement", FakeElement);
  const touch = await import("../../src/ui/touch.ts");
  const { el, kbd } = await import("../../src/ui/dom.ts");
  touch.installTouch();
  const press = (key: string, target: unknown = root, isTrusted = true) =>
    listeners.get("keydown")?.({ key, target, isTrusted });
  return { ...touch, el, kbd, press, root };
}

beforeEach(() => vi.resetModules());
afterEach(() => vi.unstubAllGlobals());

const LINE = "Click a stack for Nettle (Esc to cancel)";

describe("keys on a touch-first device", () => {
  it("are hidden until a real key is pressed", async () => {
    const t = await load(true);
    expect(t.keysShown()).toBe(false);
    expect(t.words(LINE)).toBe("Tap a stack for Nettle");
    t.press("e");
    expect(t.keysShown()).toBe(true);
    expect(t.root.classList.contains("bm-keyboard")).toBe(true);
    // Still a finger: "tap" stays, the keys are named again.
    expect(t.words(LINE)).toBe("Tap a stack for Nettle (Esc to cancel)");
  });

  it("stay hidden while typing into a field, or for a scripted key", async () => {
    const t = await load(true);
    t.press("e", new Input("text"));
    t.press("7", new Input("number"));
    t.press("e", t.root, false);
    expect(t.keysShown()).toBe(false);
    // A slider opens no on-screen keyboard.
    t.press("ArrowRight", new Input("range"));
    expect(t.keysShown()).toBe(true);
  });

  it("every built text is converted, a badge's own key is not", async () => {
    const t = await load(true);
    expect(t.el("div", LINE).textContent).toBe("Tap a stack for Nettle");
    expect(t.kbd("Click").textContent).toBe("Click");
  });
});

describe("keys on a desktop", () => {
  it("are always shown and every text stays as written", async () => {
    const t = await load(false);
    expect(t.keysShown()).toBe(true);
    expect(t.words(LINE)).toBe(LINE);
    expect(t.el("div", LINE).textContent).toBe(LINE);
  });
});
