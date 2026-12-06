import { describe, expect, it } from "vitest";
import {
  builtStock,
  calendar,
  growthText,
  inSight,
  isGrowthDay,
  levelForXp,
  neutralStackCount,
  splitNeutralStack,
  splitSiteGuard,
  weeklyGrowth,
  xpForLevel,
} from "../../../src/core/game/index.ts";

describe("calendar", () => {
  it("counts 7-day weeks and 4-week months from day 1", () => {
    expect(calendar(1)).toEqual({
      day: 1,
      dayOfWeek: 1,
      week: 1,
      month: 1,
      weekOfGame: 1,
    });
    expect(calendar(7)).toMatchObject({ dayOfWeek: 7, week: 1 });
    expect(calendar(8)).toMatchObject({ dayOfWeek: 1, week: 2, month: 1 });
    expect(calendar(29)).toMatchObject({
      dayOfWeek: 1,
      week: 1,
      month: 2,
      weekOfGame: 5,
    });
  });

  it("grows on day 1 of week 2 onward only", () => {
    expect(isGrowthDay(1)).toBe(false);
    expect(isGrowthDay(7)).toBe(false);
    expect(isGrowthDay(8)).toBe(true);
    expect(isGrowthDay(15)).toBe(true);
    expect(isGrowthDay(16)).toBe(false);
  });
});

describe("experience", () => {
  it("has the documented thresholds", () => {
    // RULES_V2 3.2 / ECONOMY 9: 100 x (L - 1) x (L + 20) (bead bzc.262:
    // was 100 x (L - 1) x (L + 2), several levels in the first two days).
    expect([1, 2, 3, 4, 10, 15, 20].map(xpForLevel)).toEqual([
      0, 2200, 4600, 7200, 27_000, 49_000, 76_000,
    ]);
    expect(xpForLevel(30)).toBe(145_000);
    // Each level costs 200 more than the one before.
    for (let l = 3; l <= 40; l++) {
      expect(
        xpForLevel(l) -
          xpForLevel(l - 1) -
          (xpForLevel(l - 1) - xpForLevel(l - 2)),
      ).toBe(200);
    }
  });

  it("maps XP to levels at the exact thresholds", () => {
    expect(levelForXp(0)).toBe(1);
    // The new curve's thresholds (bead bzc.262).
    expect(levelForXp(2199)).toBe(1);
    expect(levelForXp(2200)).toBe(2);
    expect(levelForXp(4599)).toBe(2);
    expect(levelForXp(4600)).toBe(3);
    expect(levelForXp(48_999)).toBe(14);
    expect(levelForXp(49_000)).toBe(15);
  });
});

describe("weekly growth", () => {
  function weeks(growth: number, stockade: boolean, n: number): number[] {
    let r = 0;
    const out: number[] = [];
    for (let i = 0; i < n; i++) {
      const g = weeklyGrowth(growth, stockade, r);
      out.push(g.added);
      r = g.remainder;
    }
    return out;
  }

  it("adds the base growth without a Stockade", () => {
    expect(weeks(9, false, 3)).toEqual([9, 9, 9]);
  });

  it("alternates odd Stockade growths, lower first (FACTION table)", () => {
    expect(weeks(14, true, 2)).toEqual([21, 21]);
    expect(weeks(9, true, 4)).toEqual([13, 14, 13, 14]);
    expect(weeks(7, true, 2)).toEqual([10, 11]);
    expect(weeks(4, true, 2)).toEqual([6, 6]);
    expect(weeks(2, true, 2)).toEqual([3, 3]);
    expect(weeks(1, true, 4)).toEqual([1, 2, 1, 2]);
  });

  // Half growths (bead bzc.253, BALANCE.md 17): the heavyweight tier 6s
  // grow one every two weeks, the light ones 1.5 a week.
  it("grows a half a week as one every two weeks", () => {
    expect(weeks(0.5, false, 4)).toEqual([0, 1, 0, 1]);
    expect(weeks(1.5, false, 4)).toEqual([1, 2, 1, 2]);
    // With the +50% Keystone: 0.75 and 2.25 a week.
    expect(weeks(0.5, true, 4)).toEqual([0, 1, 1, 1]);
    expect(weeks(1.5, true, 4)).toEqual([2, 2, 2, 3]);
  });

  it("stocks a new dwelling with at least one creature", () => {
    expect(builtStock(0.5, false)).toEqual({ added: 1, remainder: 0 });
    expect(builtStock(0.5, true)).toEqual({ added: 1, remainder: 0 });
    expect(builtStock(1.5, false)).toEqual({ added: 1, remainder: 2 });
    expect(builtStock(4, false)).toEqual({ added: 4, remainder: 0 });
    expect(builtStock(7, true)).toEqual({ added: 10, remainder: 2 });
  });

  it("says a growth rate in words", () => {
    expect(growthText(4)).toBe("+4 a week");
    expect(growthText(0.5)).toBe("+1 every 2 weeks");
    expect(growthText(0.75)).toBe("+3 every 4 weeks");
    expect(growthText(1.5)).toBe("+1-2 a week");
    expect(growthText(10.5)).toBe("+10-11 a week");
  });
});

describe("neutral split and sight", () => {
  // Bead bzc.252: five stacks, six from 24 creatures (three before).
  it("splits a neutral stack into five or six near-equal stacks, larger first", () => {
    expect(splitNeutralStack(0)).toEqual([]);
    expect(splitNeutralStack(1)).toEqual([1]);
    expect(splitNeutralStack(2)).toEqual([1, 1]);
    expect(splitNeutralStack(4)).toEqual([1, 1, 1, 1]);
    expect(splitNeutralStack(5)).toEqual([1, 1, 1, 1, 1]);
    expect(splitNeutralStack(12)).toEqual([3, 3, 2, 2, 2]);
    expect(splitNeutralStack(23)).toEqual([5, 5, 5, 4, 4]);
    expect(splitNeutralStack(24)).toEqual([4, 4, 4, 4, 4, 4]);
    expect(splitNeutralStack(41)).toEqual([7, 7, 7, 7, 7, 6]);
    for (let n = 1; n <= 200; n++) {
      const parts = splitNeutralStack(n);
      expect(parts.reduce((a, b) => a + b, 0)).toBe(n);
      expect(parts.length).toBe(neutralStackCount(n));
      expect(parts.length).toBe(n < 5 ? n : n < 24 ? 5 : 6);
    }
  });

  it("splits a site guard of fewer than five stacks to five", () => {
    const a = { creature: "a", count: 12 };
    const b = { creature: "b", count: 4 };
    const c = { creature: "c", count: 1 };
    // The biggest by creatures per part splits first.
    expect(splitSiteGuard([a, b])).toEqual({
      stacks: [
        { creature: "a", count: 4 },
        { creature: "a", count: 4 },
        { creature: "a", count: 4 },
        { creature: "b", count: 2 },
        { creature: "b", count: 2 },
      ],
      origin: [0, 0, 0, 1, 1],
    });
    // One stack alone splits five ways, as equal as possible.
    expect(splitSiteGuard([a]).stacks.map((s) => s.count)).toEqual([
      3, 3, 2, 2, 2,
    ]);
    // Single creatures never split; too few creatures stay fewer stacks.
    expect(splitSiteGuard([c, { creature: "b", count: 2 }])).toEqual({
      stacks: [
        { creature: "c", count: 1 },
        { creature: "b", count: 1 },
        { creature: "b", count: 1 },
      ],
      origin: [0, 1, 1],
    });
    // Five stacks or more deploy as they are.
    const five = [a, b, c, a, b];
    expect(splitSiteGuard(five)).toEqual({
      stacks: five,
      origin: [0, 1, 2, 3, 4],
    });
  });

  it("uses the dx^2 + dy^2 <= r(r+1) disc", () => {
    expect(inSight(6, 0, 6)).toBe(true);
    expect(inSight(6, 1, 6)).toBe(true);
    expect(inSight(6, 2, 6)).toBe(true);
    expect(inSight(6, 3, 6)).toBe(false);
    expect(inSight(5, 4, 6)).toBe(true);
    expect(inSight(5, 5, 6)).toBe(false);
    expect(inSight(7, 0, 6)).toBe(false);
    let cells = 0;
    for (let dx = -5; dx <= 5; dx++) {
      for (let dy = -5; dy <= 5; dy++) if (inSight(dx, dy, 5)) cells++;
    }
    expect(cells).toBe(97);
  });
});
