// The painted market (bead border_marches-bzc.322.12): what a bargain
// costs. The pictures and presses are checked in tests/ui/town-check.mjs
// --part=rooms.
import { describe, expect, it } from "vitest";
import { marketTrade } from "../../src/core/game/index.ts";
import {
  MARKET_BUY_PRICE,
  MARKET_SELL_PRICE,
  RESOURCE_IDS,
} from "../../src/data/economy.ts";
import {
  bargain,
  mostBargains,
  panPile,
  priceTag,
} from "../../src/ui/town-market.ts";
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
