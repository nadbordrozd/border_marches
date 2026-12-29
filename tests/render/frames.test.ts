/** The animation loops go on after a failed frame (bead bzc.314). */
import { afterEach, describe, expect, it, vi } from "vitest";
import { frameLoop, reportOnce } from "../../src/render/frames.ts";

/** Animation frames run by hand. */
function fakeFrames() {
  const booked = new Map<number, (now: number) => void>();
  let id = 0;
  vi.stubGlobal("requestAnimationFrame", (cb: (now: number) => void) => {
    booked.set(++id, cb);
    return id;
  });
  vi.stubGlobal("cancelAnimationFrame", (n: number) => booked.delete(n));
  return {
    booked,
    run(now: number) {
      const due = [...booked.values()];
      booked.clear();
      for (const cb of due) cb(now);
    },
  };
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("frameLoop", () => {
  it("goes on after a frame that throws and reports the error once", () => {
    const said = vi.spyOn(console, "error").mockImplementation(() => {});
    const frames = fakeFrames();
    const drawn: number[] = [];
    frameLoop("The picture", (now) => {
      if (now >= 2 && now <= 4) throw new Error("no art");
      drawn.push(now);
    });
    for (let now = 1; now <= 6; now++) frames.run(now);
    expect(drawn).toEqual([1, 5, 6]);
    expect(frames.booked.size).toBe(1);
    expect(said).toHaveBeenCalledTimes(1);
    expect(said.mock.calls[0]?.[0]).toBe("The picture failed, going on:");
  });

  it("stops when told to, also from inside a frame", () => {
    const frames = fakeFrames();
    let drawn = 0;
    const stop = frameLoop("The picture", () => {
      drawn++;
      if (drawn === 2) stop();
    });
    for (let now = 1; now <= 5; now++) frames.run(now);
    expect(drawn).toBe(2);
    expect(frames.booked.size).toBe(0);
  });
});

describe("reportOnce", () => {
  it("reports each different error once, and not without end", () => {
    const said = vi.spyOn(console, "error").mockImplementation(() => {});
    const report = reportOnce("The picture");
    report(new Error("a"));
    report(new Error("b"));
    report(new Error("a"));
    expect(said).toHaveBeenCalledTimes(2);
    for (let i = 0; i < 100; i++) report(new Error(`at ${i}`));
    expect(said).toHaveBeenCalledTimes(10);
  });
});
