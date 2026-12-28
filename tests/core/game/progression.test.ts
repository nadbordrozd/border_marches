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
import { xpPercent } from "../../../src/core/game/effects.ts";
import { gainXp, xpToLevel } from "../../../src/core/game/hero.ts";
import { newHeroState } from "../../../src/core/game/players.ts";
import type { HeroState } from "../../../src/core/game/types.ts";
import { CHEST, RICH_CHEST } from "../../../src/data/economy.ts";
import { HERO_ROSTER } from "../../../src/data/players.ts";
import { SEA_CHEST } from "../../../src/data/sea-objects.ts";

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
    // RULES_V2 3.2 / ECONOMY 9: 100 x (L - 1) x (L + 20) - 1200 from level 2
    // (bead bzc.294 took the 1200 off: the first level came too late).
    expect([1, 2, 3, 4, 10, 15, 20].map(xpForLevel)).toEqual([
      0, 1000, 3400, 6000, 25_800, 47_800, 74_800,
    ]);
    expect(xpForLevel(30)).toBe(143_800);
    // Level 2 costs 1000, level 3 2400, then each 200 more than the last.
    const cost = (l: number): number => xpForLevel(l) - xpForLevel(l - 1);
    expect([2, 3, 4, 5, 6].map(cost)).toEqual([1000, 2400, 2600, 2800, 3000]);
    for (let l = 4; l <= 40; l++) expect(cost(l) - cost(l - 1)).toBe(200);
  });

  it("maps XP to levels at the exact thresholds", () => {
    expect(levelForXp(0)).toBe(1);
    // The new curve's thresholds (bead bzc.294).
    expect(levelForXp(999)).toBe(1);
    expect(levelForXp(1000)).toBe(2);
    expect(levelForXp(3399)).toBe(2);
    expect(levelForXp(3400)).toBe(3);
    expect(levelForXp(47_799)).toBe(14);
    expect(levelForXp(47_800)).toBe(15);
  });
});

describe("the first chest (bead bzc.294)", () => {
  it("is worth exactly the first level, and three are not worth the second", () => {
    expect(levelForXp(CHEST.xp)).toBe(2);
    expect(levelForXp(CHEST.xp - 1)).toBe(1);
    expect(levelForXp(3 * CHEST.xp)).toBe(2);
  });

  it("of any kind gives a new hero one level, even with +20% experience", () => {
    for (const c of [CHEST, RICH_CHEST, SEA_CHEST]) {
      for (const rank of [0, 2]) {
        const h = newHeroState("h", HERO_ROSTER[0]!, 0, 0, 0);
        h.skills = rank === 0 ? [] : [{ id: "quick-study", rank }];
        expect(xpPercent(h)).toBe(10 * rank);
        gainXp(h, c.xp, []);
        expect(h).toMatchObject({ level: 2, pendingLevelUps: 1 });
      }
    }
  });
});

describe("a hero saved on the curve before bead bzc.294", () => {
  const saved = (level: number, xp: number): HeroState => {
    const def = HERO_ROSTER[0]!;
    return { ...newHeroState("h", def, 0, 0, 0), level, xp };
  };
  const old = (l: number): number => 100 * (l - 1) * (l + 20);

  it("never loses a level, and each level it gains waits for its choice", () => {
    for (let l = 1; l <= 30; l++) {
      for (const xp of [old(l), old(l + 1) - 1]) {
        const h = saved(l, xp);
        gainXp(h, 1, []);
        expect(h.level).toBe(Math.max(l, levelForXp(xp + 1)));
        expect(h.pendingLevelUps).toBe(h.level - l);
        expect(h.level - l).toBeLessThanOrEqual(1);
      }
    }
  });

  it("still needs XP for a level it has the XP of, so a Tree gives it", () => {
    // 4500 XP was level 2; the new curve puts level 3 at 3400.
    expect(xpToLevel(saved(2, 4500), 3)).toBe(1);
    // 49,000 XP was level 15; the new curve puts level 16 at 52,800.
    expect(xpToLevel(saved(15, 49_000), 16)).toBe(3800);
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
