import { describe, expect, it } from "vitest";
import { cpuMs } from "./cpu-time.ts";

describe("cpuMs", () => {
  it("does not count time asleep", () => {
    const t = cpuMs();
    Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 1000);
    expect(cpuMs() - t).toBeLessThan(500);
  });

  it("counts work", () => {
    const t = process.cpuUsage().user;
    const from = cpuMs();
    while (process.cpuUsage().user - t < 200_000) {
      // busy
    }
    expect(cpuMs() - from).toBeGreaterThanOrEqual(200);
  });
});
