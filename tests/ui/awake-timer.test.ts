/**
 * The time limit of the browser checks (bead bzc.311) counts awake time
 * only: a Mac that slept through a cast made a healthy page look hung.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
// @ts-expect-error -- untyped check helper
import { awakeTimeout } from "./awake-timer.mjs";

describe("awakeTimeout", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  /** The wall clock jumps and no timer runs, as in system sleep. */
  const computerSleeps = (ms: number): void => {
    vi.setSystemTime(Date.now() + ms);
  };

  it("fires once its time has passed", () => {
    const limit = vi.fn();
    awakeTimeout(30_000, limit);
    vi.advanceTimersByTime(29_000);
    expect(limit).not.toHaveBeenCalled();
    vi.advanceTimersByTime(60_000);
    expect(limit).toHaveBeenCalledTimes(1);
  });

  it("does not fire at the wake after a sleep longer than the limit", () => {
    const limit = vi.fn();
    const slept = vi.fn();
    awakeTimeout(30_000, limit, slept);
    vi.advanceTimersByTime(3_000);
    computerSleeps(16 * 60_000);
    vi.advanceTimersByTime(3_000);
    expect(limit).not.toHaveBeenCalled();
    expect(slept).toHaveBeenCalledTimes(1);
    expect(slept.mock.calls[0]?.[0]).toBeGreaterThanOrEqual(16 * 60_000);
    // A page that is really stuck still runs into the limit.
    vi.advanceTimersByTime(30_000);
    expect(limit).toHaveBeenCalledTimes(1);
  });

  it("stays silent once cancelled", () => {
    const limit = vi.fn();
    const cancel: () => void = awakeTimeout(5_000, limit);
    cancel();
    vi.advanceTimersByTime(60_000);
    expect(limit).not.toHaveBeenCalled();
  });
});
