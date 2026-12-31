// The battle speed is kept for the next battle and the next visit (bead
// border_marches-bzc.321.27).
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  BATTLE_SPEED_KEY,
  battleSpeedPref,
  setBattleSpeedPref,
} from "../../src/ui/motion.ts";

const kept = new Map<string, string>();

beforeEach(() => {
  kept.clear();
  vi.stubGlobal("window", {
    localStorage: {
      getItem: (k: string) => kept.get(k) ?? null,
      setItem: (k: string, v: string) => void kept.set(k, v),
    },
  });
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.resetModules();
});

/** The setting as a new visit reads it. */
async function nextVisit(): Promise<number> {
  vi.resetModules();
  return (await import("../../src/ui/motion.ts")).battleSpeedPref();
}

describe("battle speed", () => {
  it("starts at 1 and keeps what the player chose, Instant too", async () => {
    expect(await nextVisit()).toBe(1);
    for (const speed of [4, 2, Infinity, 1] as const) {
      setBattleSpeedPref(speed);
      expect(battleSpeedPref()).toBe(speed);
      expect(await nextVisit()).toBe(speed);
    }
  });

  it("takes a value it does not know for 1", async () => {
    kept.set(BATTLE_SPEED_KEY, "7");
    expect(await nextVisit()).toBe(1);
  });
});
