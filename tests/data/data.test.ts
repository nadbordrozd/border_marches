import { STRAY_ABILITY_TEXT } from "../../src/data/strays.ts";
import { describe, expect, it } from "vitest";
import { ABILITIES } from "../../src/data/abilities.ts";
import { CREATURES, getCreature, isRanged } from "../../src/data/creatures.ts";
import { MINES, STARTING_RESOURCES } from "../../src/data/economy.ts";
import { CHIEFTAIN, xpCurve } from "../../src/data/hero.ts";
import {
  HOLD_GARRISON,
  NEUTRAL_CREATURE_IDS,
  NEUTRAL_CREATURES,
} from "../../src/data/neutrals.ts";
import { fightValue } from "../../src/core/game/progression.ts";

describe("creatures", () => {
  it("has the neutral roster from GAME_DESIGN.md section 8.1", () => {
    const rows = NEUTRAL_CREATURE_IDS.map((id) => {
      const c = NEUTRAL_CREATURES[id];
      return [c.tier, c.hp, c.attack, c.defense, c.damage, c.speed, c.shots];
    });
    expect(rows).toEqual([
      // The Goblin, Skeleton, Bomb Chucker, Wolf Rider, Ogre and Orc
      // Warboss are the faction creatures' records (one record per id).
      [1, 8, 6, 4, 2, 5, 0],
      [1, 13, 6, 4, 2, 4, 0],
      [2, 15, 7, 4, 3, 4, 8],
      [3, 16, 8, 4, 5, 8, 0],
      [3, 28, 9, 6, 6, 4, 0],
      [4, 50, 11, 9, 10, 5, 0],
      // The Ogre and the Warboss since the deeper tiers (BALANCE.md 17).
      [5, 85, 12, 10, 22, 5, 0],
      [6, 200, 16, 12, 38, 6, 0],
    ]);
    expect(isRanged(NEUTRAL_CREATURES["bomb-chucker"])).toBe(true);
    expect(NEUTRAL_CREATURES.goblin.sprite).toBe("goblin-goblin");
  });

  it("stores fight values that match the formula", () => {
    for (const c of Object.values(CREATURES)) {
      expect(fightValue(c), c.id).toBe(c.fightValue);
    }
  });

  it("matches the documented army fight values", () => {
    const army = CHIEFTAIN.startingArmy.reduce(
      (n, s) => n + s.count * getCreature(s.creature).fightValue,
      0,
    );
    // FACTION_LOST_WORLD 7: 16 Cavemen and 5 Spitters (the Lost World's
    // roster and week: tests/data/lost-world-data.test.ts).
    expect(army).toBe(1800);
    const hold = HOLD_GARRISON.reduce(
      (n, s) => n + s.count * getCreature(s.creature).fightValue,
      0,
    );
    // 29928 before bzc.253: 3 Warbosses and 7 Ogres for 4 and 8.
    expect(hold).toBe(29600);
  });

  it("references only defined abilities", () => {
    for (const c of Object.values(CREATURES)) {
      if (c.ability === null) continue;
      if (c.ability in STRAY_ABILITY_TEXT) continue;
      expect(ABILITIES[c.ability as keyof typeof ABILITIES].id).toBe(c.ability);
    }
    expect(() => getCreature("dragon")).toThrow();
  });
});

describe("economy (ECONOMY.md)", () => {
  it("has the starting resources, mine incomes and XP table", () => {
    expect(STARTING_RESOURCES).toEqual({
      gold: 7500,
      wood: 20,
      ore: 10,
      essence: 4,
    });
    expect(MINES.wood.income).toBe(3);
    expect(MINES.gold.income).toBe(750);
    // RULES_V2 3.2: 100 x (L - 1) x (L + 20) (bead bzc.262: was (L + 2)).
    expect([2, 3, 10, 15, 20].map(xpCurve)).toEqual([
      2200, 4600, 27_000, 49_000, 76_000,
    ]);
  });
});
