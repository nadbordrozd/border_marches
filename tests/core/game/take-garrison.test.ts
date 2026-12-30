// "Take all" in a town (bead border_marches-bzc.321.11): the garrison joins
// the hero in the gate as far as it fits.
import { describe, expect, it } from "vitest";
import {
  newGame,
  takeGarrison,
  takeGarrisonPlan,
} from "../../../src/core/game/index.ts";
import type { ArmySlots, GameState } from "../../../src/core/game/index.ts";
import type { CreatureId } from "../../../src/data/types.ts";
import { takeAllLeft } from "../../../src/ui/town-armies.ts";
import { buildMap, errorOf, field, heroStart, ok, town } from "./helpers.ts";

type Pair = readonly [CreatureId, number];

const army = (...stacks: Array<Pair | null>): ArmySlots =>
  Array.from({ length: 7 }, (_, i) => {
    const s = stacks[i] ?? null;
    return s === null ? null : { creature: s[0], count: s[1] };
  });

function game(hero: ArmySlots, garrison: ArmySlots): GameState {
  const s = newGame(
    buildMap(field(8, 6), [town("t0", 1, 2, 0), heroStart(1, 3)]),
  );
  s.heroes[0]!.army = hero;
  s.towns["t0"]!.garrison = garrison;
  return s;
}

const SEVEN: readonly Pair[] = [
  ["squire", 9],
  ["longbowman", 9],
  ["man-at-arms", 9],
  ["friar", 9],
  ["goblin", 9],
  ["skeleton", 9],
];

describe("Take all", () => {
  it("merges equal creatures and fills the free slots", () => {
    const s = game(
      army(["squire", 13], null, ["longbowman", 6]),
      army(["squire", 14], ["friar", 3], null, ["friar", 2]),
    );
    const next = ok(takeGarrison(s, "t0")).state;
    expect(next.heroes[0]!.army).toEqual(
      army(["squire", 27], ["friar", 5], ["longbowman", 6]),
    );
    expect(next.towns["t0"]!.garrison).toEqual(army());
    expect(takeAllLeft(s, "t0")).toBeNull();
    // The state it was asked on is untouched.
    expect(s.heroes[0]!.army[0]).toEqual({ creature: "squire", count: 13 });
  });

  it("gives the last slot to the highest tier; the rest stays put", () => {
    const s = game(
      army(...SEVEN),
      army(["caveman", 5], ["knight", 2], ["squire", 1]),
    );
    const next = ok(takeGarrison(s, "t0")).state;
    expect(next.heroes[0]!.army[6]).toEqual({ creature: "knight", count: 2 });
    expect(next.heroes[0]!.army[0]).toEqual({ creature: "squire", count: 10 });
    expect(next.towns["t0"]!.garrison).toEqual(army(["caveman", 5]));
    expect(takeAllLeft(s, "t0")).toBe("No free slot: 5 Cavemen stay.");
  });

  it("changes nothing when nobody fits, and says so", () => {
    const s = game(
      army(...SEVEN, ["knight", 1]),
      army(["caveman", 5], ["raptor", 1]),
    );
    expect(errorOf(takeGarrison(s, "t0"))).toBe("army-full");
    expect(takeAllLeft(s, "t0")).toBe("No free slot: 2 stacks stay.");
  });

  it("leaves what a vow of the hero bars", () => {
    const s = game(army(["squire", 5]), army(["bellhop", 4], ["squire", 2]));
    s.heroes[0]!.feats.push("vow-of-flesh-and-blood");
    const plan = takeGarrisonPlan(s, "t0");
    expect(plan).toMatchObject({ takes: [1], full: [], barred: [0] });
    const next = ok(takeGarrison(s, "t0")).state;
    expect(next.towns["t0"]!.garrison).toEqual(army(["bellhop", 4]));
    expect(takeAllLeft(s, "t0")).toBe("A vow bars them: 4 Bellhops stay.");
    expect(errorOf(takeGarrison(next, "t0"))).toBe("vow");
  });

  it("needs an own hero in the gate, its turn and somebody to take", () => {
    const s = game(army(["squire", 5]), army());
    expect(errorOf(takeGarrison(s, "t0"))).toBe("empty-slot");
    expect(errorOf(takeGarrison(s, "nowhere"))).toBe("unknown-town");
    s.towns["t0"]!.garrison = army(["squire", 2]);
    s.heroes[0]!.y = 3;
    expect(errorOf(takeGarrison(s, "t0"))).toBe("not-in-town");
    s.heroes[0]!.y = 2;
    s.currentPlayer = 1;
    expect(takeGarrison(s, "t0").ok).toBe(false);
  });
});
