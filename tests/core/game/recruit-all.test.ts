// The town's "Recruit all" (bead border_marches-bzc.104): from the highest
// tier dwelling down, as many creatures as the stock and the treasury allow,
// into the visiting hero's army or the garrison by the recruit rules.
import { describe, expect, it } from "vitest";
import {
  moveHeroAlong,
  recruitAll,
  recruitAllPlan,
  type GameState,
} from "../../../src/core/game/index.ts";
import type { CreatureId, Resources } from "../../../src/data/types.ts";
import { errorOf, field, gameOn, ok, town } from "./helpers.ts";

/**
 * Hero at (0,0), own town "t" at (2,0) (hero outside): the default
 * faction's (the Realm's), its hero a Knight Errant with 13 Squires and 6
 * Longbowmen.
 */
function start(): GameState {
  return gameOn(field(5, 1), [town("t", 2, 0, 0)], 0, 0);
}

/** Test surgery: the treasury and the dwellings' stock. */
function stocked(
  s: GameState,
  resources: Partial<Resources>,
  dwellings: Partial<Record<CreatureId, number>>,
): GameState {
  const next = structuredClone(s);
  next.players[0]!.resources = {
    gold: 0,
    wood: 0,
    ore: 0,
    essence: 0,
    ...resources,
  };
  const t = next.towns["t"]!;
  t.dwellings = {};
  for (const [c, n] of Object.entries(dwellings)) {
    t.dwellings[c as CreatureId] = { available: n, remainder: 0 };
  }
  return next;
}

function heroInTown(s: GameState): GameState {
  return ok(
    moveHeroAlong(s, "hero-0", [
      { x: 1, y: 0 },
      { x: 2, y: 0 },
    ]),
  ).state;
}

const RICH = { gold: 100000, wood: 100, ore: 100, essence: 100 };

/** Seven stacks of creatures the Realm town does not sell. */
const FULL_OTHERS: Array<{ creature: CreatureId; count: number }> = (
  [
    "goblin",
    "wolf-rider",
    "ogre",
    "troll",
    "gingerbread-man",
    "skeleton",
    "banshee",
  ] as const
).map((creature) => ({ creature, count: 1 }));

describe("recruit all plan", () => {
  it("buys from the highest tier down, the whole stock when affordable", () => {
    const s = stocked(start(), RICH, {
      squire: 14,
      "man-at-arms": 5,
      dragonslayer: 1,
      longbowman: 8,
    });
    const plan = recruitAllPlan(s, "t");
    expect(plan.blocked).toBeNull();
    expect(plan.steps).toEqual([
      { creature: "dragonslayer", count: 1, to: "garrison" },
      { creature: "man-at-arms", count: 5, to: "garrison" },
      { creature: "longbowman", count: 8, to: "garrison" },
      { creature: "squire", count: 14, to: "garrison" },
    ]);
    // 3000 + 5 x 200 + 8 x 115 + 14 x 42 (prices of balance round 6, the
    // Dragonslayer's of balance round 7: 3000 since BALANCE.md 20); the
    // Dragonslayer's essence.
    expect(plan.cost).toEqual({ gold: 5508, wood: 0, ore: 0, essence: 2 });
  });

  it("spends the gold on the top tier first and fills down with the rest", () => {
    // 3 x 1000 = 3000 on knights, 820 left: 4 men-at-arms (800), 20 left
    // (prices of balance round 6, the Knight's of balance round 7, 1000:
    // the gold is 3820 so the plan stays the same).
    const s = stocked(
      start(),
      { gold: 3820 },
      { squire: 10, "man-at-arms": 6, knight: 3 },
    );
    expect(recruitAllPlan(s, "t").steps).toEqual([
      { creature: "knight", count: 3, to: "garrison" },
      { creature: "man-at-arms", count: 4, to: "garrison" },
    ]);
  });

  it("is limited by every resource of the cost, not only gold", () => {
    // Plenty of gold, ore for three Ironclads but essence for one; the ore
    // left (9 - 3) buys three Steam Tanks of the four (bzc.253's ore; the
    // gold of balance round 7: Ironclad 2600, Steam Tank 1200).
    const s = stocked(
      start(),
      { gold: 100000, ore: 9, essence: 1 },
      { ironclad: 4, "steam-tank": 4 },
    );
    const plan = recruitAllPlan(s, "t");
    expect(plan.steps).toEqual([
      { creature: "ironclad", count: 1, to: "garrison" },
      { creature: "steam-tank", count: 3, to: "garrison" },
    ]);
    expect(plan.cost).toEqual({ gold: 6200, wood: 0, ore: 9, essence: 1 });
  });

  it("buys no more than the dwelling has", () => {
    const s = stocked(start(), RICH, { "man-at-arms": 2, squire: 0 });
    expect(recruitAllPlan(s, "t").steps).toEqual([
      { creature: "man-at-arms", count: 2, to: "garrison" },
    ]);
  });

  it("merges into a stack of the same creature and skips a full army", () => {
    const s = stocked(start(), RICH, {
      squire: 5,
      "man-at-arms": 4,
      longbowman: 3,
    });
    const t = s.towns["t"]!;
    // Seven slots, all taken, one of them squires: only squires fit.
    t.garrison = [
      { creature: "squire", count: 14 },
      ...FULL_OTHERS.slice(1).map((x) => ({ ...x })),
    ];
    const plan = recruitAllPlan(s, "t");
    expect(plan.steps).toEqual([
      { creature: "squire", count: 5, to: "garrison" },
    ]);
    // With one free slot, the highest tier takes it.
    t.garrison[6] = null;
    expect(recruitAllPlan(s, "t").steps).toEqual([
      { creature: "man-at-arms", count: 4, to: "garrison" },
      { creature: "squire", count: 5, to: "garrison" },
    ]);
  });

  it("puts recruits in the visiting hero's army, the garrison when it is full", () => {
    let s = heroInTown(
      stocked(start(), RICH, { "man-at-arms": 4, longbowman: 3 }),
    );
    expect(recruitAllPlan(s, "t").steps).toEqual([
      { creature: "man-at-arms", count: 4, to: "hero" },
      { creature: "longbowman", count: 3, to: "hero" },
    ]);
    s = structuredClone(s);
    const hero = s.heroes.find((h) => h.id === "hero-0")!;
    // Seven other creatures: no free slot and nothing to merge with.
    hero.army = FULL_OTHERS.map((x) => ({ ...x }));
    expect(recruitAllPlan(s, "t").steps).toEqual([
      { creature: "man-at-arms", count: 4, to: "garrison" },
      { creature: "longbowman", count: 3, to: "garrison" },
    ]);
  });

  it("sends a creature the hero's vow bars to the garrison", () => {
    let s = heroInTown(stocked(start(), RICH, { bellhop: 2, squire: 3 }));
    s = structuredClone(s);
    s.heroes
      .find((h) => h.id === "hero-0")!
      .feats.push("vow-of-flesh-and-blood");
    const steps = recruitAllPlan(s, "t").steps;
    expect(steps.find((x) => x.creature === "bellhop")?.to).toBe("garrison");
    expect(steps.find((x) => x.creature === "squire")?.to).toBe("hero");
  });

  it("is a no-op, with the reason, when nothing can be bought", () => {
    const empty = recruitAllPlan(
      stocked(start(), RICH, { squire: 0, "man-at-arms": 0 }),
      "t",
    );
    expect(empty).toEqual({
      steps: [],
      cost: { gold: 0, wood: 0, ore: 0, essence: 0 },
      blocked: "no-stock",
    });
    // One gold short of a Squire (42 since balance round 6).
    expect(
      recruitAllPlan(stocked(start(), { gold: 41 }, { squire: 5 }), "t")
        .blocked,
    ).toBe("resources");
    expect(recruitAllPlan(stocked(start(), RICH, {}), "t").blocked).toBe(
      "no-dwellings",
    );
    expect(recruitAllPlan(start(), "nowhere").blocked).toBe("not-owner");
  });
});

describe("recruit all command", () => {
  it("applies the plan: stock, treasury and armies", () => {
    // 3 x 1000 on knights and 4 x 200 on men-at-arms (balance rounds 6 and
    // 7: the Knight 1000 since BALANCE.md 20), 20 left.
    const s = stocked(
      start(),
      { gold: 3820, ore: 10 },
      { squire: 10, "man-at-arms": 6, knight: 3 },
    );
    const { state } = ok(recruitAll(s, "t"));
    const t = state.towns["t"]!;
    expect(t.dwellings.knight!.available).toBe(0);
    expect(t.dwellings["man-at-arms"]!.available).toBe(2);
    expect(t.dwellings.squire!.available).toBe(10);
    expect(state.players[0]!.resources).toEqual({
      gold: 20,
      wood: 0,
      ore: 10,
      essence: 0,
    });
    expect(t.garrison.filter((x) => x !== null)).toEqual([
      { creature: "squire", count: 14 },
      { creature: "knight", count: 3 },
      { creature: "man-at-arms", count: 4 },
    ]);
    // The original state is untouched.
    expect(s.players[0]!.resources.gold).toBe(3820);
  });

  it("fails when nothing can be bought", () => {
    expect(
      errorOf(recruitAll(stocked(start(), { gold: 10 }, { squire: 5 }), "t")),
    ).toBe("resources");
    expect(errorOf(recruitAll(stocked(start(), RICH, {}), "t"))).toBe(
      "no-dwelling",
    );
  });
});
