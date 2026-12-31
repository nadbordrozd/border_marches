// The painted market and the builder's table (bead
// border_marches-bzc.322.12): what a bargain costs, and which places the
// plan has, what stands on them and what is in the way. The pictures and
// presses are checked in tests/ui/town-check.mjs --part=rooms.
import { describe, expect, it } from "vitest";
import { PANORAMA_LAYOUTS } from "../../src/assets/town-panorama.ts";
import { marketTrade } from "../../src/core/game/index.ts";
import type { GameState } from "../../src/core/game/index.ts";
import {
  MARKET_BUY_PRICE,
  MARKET_SELL_PRICE,
  RESOURCE_IDS,
} from "../../src/data/economy.ts";
import { townTree } from "../../src/data/factions.ts";
import type { BuildingId } from "../../src/data/types.ts";
import {
  bargain,
  mostBargains,
  panPile,
  priceTag,
} from "../../src/ui/town-market.ts";
import { missingFor, planSites, siteOf } from "../../src/ui/town-plan.ts";
import { field, gameOn, ok, town } from "../core/game/helpers.ts";

const PAIRS = RESOURCE_IDS.flatMap((give) =>
  RESOURCE_IDS.filter((get) => get !== give).map((get) => [give, get] as const),
);

describe("a bargain at the market", () => {
  it.each(PAIRS)("%s for %s: the least that buys so many", (give, get) => {
    for (const n of [1, 2, 7]) {
      const b = bargain(give, get, n);
      const worth = b.give * MARKET_SELL_PRICE[give];
      expect(b.receive * MARKET_BUY_PRICE[get] + b.change).toBe(worth);
      if (get === "gold") expect(b.give).toBe(n);
      else {
        expect(b.receive).toBe(n);
        // One piece less would not do.
        expect((b.give - 1) * MARKET_SELL_PRICE[give]).toBeLessThan(
          n * MARKET_BUY_PRICE[get],
        );
      }
    }
    // All one has is never more than one has.
    for (const have of [0, 1, 9, 260, 5000]) {
      const most = mostBargains(give, get, have);
      if (most > 0)
        expect(bargain(give, get, most).give).toBeLessThanOrEqual(have);
      if (get !== "gold")
        expect(bargain(give, get, most + 1).give).toBeGreaterThan(have);
    }
  });

  it("is what the game then does", () => {
    const s = gameOn(field(16, 9), [town("t", 6, 5, 0)], 1, 1);
    s.towns["t"]!.buildings = [...s.towns["t"]!.buildings, "marketplace"];
    s.players[0]!.resources = { gold: 100, wood: 30, ore: 0, essence: 0 };
    const b = bargain("wood", "essence", 1);
    expect(b).toEqual({ give: 24, receive: 1, change: 0 });
    const after = ok(marketTrade(s, 0, "wood", b.give, "essence")).state;
    expect(after.players[0]!.resources).toEqual({
      gold: 100 + b.change,
      wood: 6,
      ore: 0,
      essence: 1,
    });
  });

  it("has its price on the tag, and a pile that grows with it", () => {
    expect(priceTag("wood", "gold")).toEqual({
      give: 1,
      receive: 25,
      change: 0,
    });
    expect(priceTag("gold", "ore")).toEqual({
      give: 250,
      receive: 1,
      change: 0,
    });
    expect([0, 1, 3, 8, 40].map((n) => panPile(n, "ore"))).toEqual([
      0, 1, 2, 3, 5,
    ]);
    expect(panPile(250, "gold")).toBe(1);
  });
});

describe("the builder's plan", () => {
  const start = (
    faction = "humans",
    buildings?: readonly BuildingId[],
    gold = 90000,
  ): GameState => {
    const s = gameOn(field(16, 9), [town("t", 6, 5, 0)], 1, 1);
    const t = s.towns["t"]!;
    Object.assign(t, { faction });
    t.buildings = [...(buildings ?? ["village-hall"])];
    s.players[0]!.resources = { gold, wood: 90, ore: 90, essence: 90 };
    return s;
  };

  it.each(Object.keys(PANORAMA_LAYOUTS))(
    "has a place for every building of %s that this game has, once",
    (faction) => {
      const s = start(faction);
      const sites = planSites(s, s.towns["t"]!);
      const tree = townTree(faction)!;
      const dry = tree.order.filter(
        (b) => tree.buildings[b]!.harbour === undefined,
      );
      // No sea on this map: no harbour on the plan.
      expect(sites.flatMap((p) => p.stages).sort()).toEqual([...dry].sort());
      // Back to front: what stands nearer is drawn over the rest.
      expect(sites.map((p) => p.y)).toEqual(
        sites.map((p) => p.y).sort((a, b) => a - b),
      );
    },
  );

  it("offers the next level where one stands", () => {
    const s = start("humans", ["village-hall", "town-hall"]);
    const hall = siteOf(planSites(s, s.towns["t"]!), "village-hall")!;
    expect(hall.stands).toBe("town-hall");
    expect(hall.building).toBe("city-hall");
    expect(hall.stages).toHaveLength(3);
    expect(hall.key).toContain("town-hall");
  });

  it("says what is short, and only when that alone is in the way", () => {
    const poor = start("humans", undefined, 100);
    const sites = planSites(poor, poor.towns["t"]!);
    expect(siteOf(sites, "town-hall")).toMatchObject({
      short: ["gold"],
      line: { tone: "short" },
    });
    expect(siteOf(sites, "barracks")).toMatchObject({
      short: [],
      line: { tone: "locked" },
    });
    expect(missingFor(poor.towns["t"]!, "barracks")).toEqual(["fort-1"]);
    expect(missingFor(poor.towns["t"]!, "town-hall")).toEqual([]);
  });

  it("is empty for a people without a painted town", () => {
    const s = start("neutral");
    expect(planSites(s, s.towns["t"]!)).toEqual([]);
  });
});
