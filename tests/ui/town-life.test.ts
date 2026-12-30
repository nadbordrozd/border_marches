// The painted town's clock (bead border_marches-bzc.283): it runs at
// LIFE_FPS, and stands still under a dialog, in a hidden tab, with either
// animation setting off and once the town is left.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { DUST_FRAMES, type LifeLayer } from "../../src/assets/panorama-life.ts";
import type { LifeCanvas } from "../../src/ui/town-life.ts";

const now = vi.hoisted(() => ({
  modal: false,
  terrain: true,
  reduced: false,
  heed: new Set<() => void>(),
}));
const listen = (fn: () => void) => {
  now.heed.add(fn);
  return () => now.heed.delete(fn);
};
vi.mock("../../src/ui/dialog.ts", () => ({
  modalOpen: () => now.modal,
  onModalChange: (fn: () => void) => listen(fn),
}));
vi.mock("../../src/ui/motion.ts", () => ({
  terrainAnimated: () => now.terrain && !now.reduced,
  reducedMotion: () => now.reduced,
  onMotionChange: (fn: () => void) => listen(fn),
}));
const { startTownLife } = await import("../../src/ui/town-life.ts");

let time = 0;
let queue: Array<(t: number) => void> = [];
const doc = {
  hidden: false,
  addEventListener: (_: string, fn: () => void) => void now.heed.add(fn),
  removeEventListener: (_: string, fn: () => void) => void now.heed.delete(fn),
};

beforeEach(() => {
  Object.assign(now, { modal: false, terrain: true, reduced: false });
  now.heed.clear();
  doc.hidden = false;
  time = 0;
  queue = [];
  vi.stubGlobal("document", doc);
  vi.stubGlobal("requestAnimationFrame", (fn: (t: number) => void) =>
    queue.push(fn),
  );
  vi.stubGlobal("cancelAnimationFrame", () => (queue = []));
});
afterEach(() => vi.unstubAllGlobals());

/** Lets the page's clock run: 60 frames a second. */
const run = (ms: number): void => {
  for (const end = time + ms; time < end; time += 1000 / 60)
    for (const fn of queue.splice(0)) fn(time + 1000);
};
const change = (what: Partial<typeof now> & { hidden?: boolean }): void => {
  const { hidden, ...rest } = what;
  Object.assign(now, rest);
  if (hidden !== undefined) doc.hidden = hidden;
  for (const fn of [...now.heed]) fn();
};

function town(withDust = false) {
  const drawn: number[] = [];
  const puffs: number[] = [];
  const sprites: Array<number | null> = [];
  const cleared = vi.fn();
  const removed = vi.fn();
  const canvas = (ticks: number[]): LifeCanvas => ({
    layer: {
      box: [0, 0, 4, 4],
      draw: (t) => void ticks.push(t),
    } satisfies LifeLayer,
    node: {
      width: 0,
      height: 0,
      remove: removed,
      getContext: () => ({ clearRect: cleared, fillRect: () => undefined }),
    } as unknown as HTMLCanvasElement,
  });
  const view = { isConnected: true };
  startTownLife({
    view: view as unknown as HTMLElement,
    layers: [canvas(drawn)],
    dust: withDust ? canvas(puffs) : null,
    zoom: () => 2,
    sprites: (t) => sprites.push(t),
  });
  return { drawn, puffs, sprites, view, cleared, removed };
}

describe("startTownLife", () => {
  it("draws about seven frames a second, one after another", () => {
    const t = town();
    run(2000);
    expect(t.drawn.length).toBeGreaterThanOrEqual(12);
    expect(t.drawn.length).toBeLessThanOrEqual(15);
    t.drawn.forEach((tick, i) => expect(tick).toBe(t.drawn[0]! + i));
    expect(t.sprites).toEqual(t.drawn);
  });

  it("stands still under a dialog and in a hidden tab, then goes on", () => {
    const t = town();
    run(500);
    for (const [off, on] of [
      [{ modal: true }, { modal: false }],
      [{ hidden: true }, { hidden: false }],
    ]) {
      change(off!);
      const n = t.drawn.length;
      run(3000);
      expect(t.drawn.length).toBe(n);
      expect(queue.length).toBe(0);
      // The last frame stays on screen under the dialog.
      expect(t.sprites.at(-1)).not.toBeNull();
      change(on!);
      run(500);
      expect(t.drawn.length).toBeGreaterThan(n);
      // It goes on where it stopped: no jump.
      expect(t.drawn[n]).toBe(t.drawn[n - 1]! + 1);
    }
  });

  it("goes back to the bare painting when a setting turns motion off", () => {
    for (const off of [{ reduced: true }, { terrain: false }]) {
      const t = town();
      run(500);
      const n = t.drawn.length;
      t.cleared.mockClear();
      change(off);
      expect(t.sprites.at(-1)).toBeNull();
      expect(t.cleared).toHaveBeenCalled();
      run(2000);
      expect(t.drawn.length).toBe(n);
      expect(queue.length).toBe(0);
      change({ reduced: false, terrain: true });
      t.view.isConnected = false;
      run(100);
    }
  });

  it("shows one still frame when the town is redrawn behind a dialog", () => {
    now.modal = true;
    const t = town();
    run(3000);
    expect(t.drawn.length).toBe(1);
    expect(queue.length).toBe(0);
  });

  it("never starts with reduced motion", () => {
    now.reduced = true;
    const t = town();
    run(2000);
    expect(t.drawn).toEqual([]);
    expect(t.sprites).toEqual([]);
  });

  it("goes on after a frame that failed to draw, and says so once", () => {
    const said = vi.spyOn(console, "error").mockImplementation(() => undefined);
    const t = town();
    run(500);
    const push = t.sprites.push.bind(t.sprites);
    t.sprites.push = () => {
      throw new Error("no context");
    };
    run(1000);
    expect(said).toHaveBeenCalledTimes(1);
    t.sprites.push = push;
    const n = t.sprites.length;
    run(1000);
    expect(t.sprites.length).toBeGreaterThan(n + 4);
    said.mockRestore();
  });

  it("stops for good, and stops listening, once the town is left", () => {
    const t = town();
    run(500);
    t.view.isConnected = false;
    const n = t.drawn.length;
    run(1000);
    expect(t.drawn.length).toBe(n);
    expect(queue.length).toBe(0);
    expect(now.heed.size).toBe(0);
  });

  it("plays a new building's dust once, also with still terrain", () => {
    for (const terrain of [true, false]) {
      now.terrain = terrain;
      const t = town(true);
      run(4000);
      expect(t.puffs.filter((p) => p >= 0)).toEqual(
        Array.from({ length: DUST_FRAMES }, (_, i) => i),
      );
      expect(t.removed).toHaveBeenCalledTimes(1);
      if (!terrain) expect(queue.length).toBe(0);
      t.view.isConnected = false;
      run(100);
    }
  });

  it("lets no dust fly once a dialog has covered it", () => {
    const t = town(true);
    run(200);
    change({ modal: true });
    change({ modal: false });
    const n = t.puffs.length;
    run(2000);
    expect(t.puffs.length).toBe(n);
  });
});
