// The price of a fight on the card, the status line, the path and in the
// window before battle (bead border_marches-bzc.321.28): worked out once off
// the page's thread, filled in when ready, and never for a rival.
import { beforeAll, describe, expect, it, vi } from "vitest";
import { battleSetup } from "../../src/core/game/index.ts";
import type {
  BattleSetup,
  FightPrice,
  GameState,
} from "../../src/core/game/index.ts";
import { preBattleModel } from "../../src/ui/dialog-kinds.ts";
import { about, aboutLost, priceOdds } from "../../src/ui/fight-odds.ts";
import { FightPrices } from "../../src/ui/fight-prices.ts";
import type { PriceMaker } from "../../src/ui/fight-prices.ts";
import { fightView } from "../../src/ui/fight-view.ts";
import { mapCard } from "../../src/ui/map-card.ts";
import { mapAction } from "../../src/ui/map-clicks.ts";
import {
  field,
  gameOn,
  heroStart,
  monster,
  town,
} from "../core/game/helpers.ts";
import { useFakeDocument, type FakeElement } from "./fake-dom.ts";

useFakeDocument();
// No card is on this page: filling one in is the browser check's part.
beforeAll(() => {
  Object.assign(document, { querySelector: () => null });
});

const price = (over: Partial<FightPrice> = {}): FightPrice => ({
  win: true,
  lost: [
    { creature: "squire", count: 19 },
    { creature: "longbowman", count: 3 },
  ],
  lossFv: 900,
  lossShare: 0.3,
  mana: 0,
  scrolls: [],
  rounds: 5,
  ...over,
});

/** A maker that answers when told to. */
function slowMaker() {
  const asked: Array<{
    ahead: readonly BattleSetup[];
    done: (p: FightPrice | null) => void;
  }> = [];
  const maker: PriceMaker = {
    ask: (ahead, done) => void asked.push({ ahead, done }),
    close: () => {},
  };
  return { asked, maker };
}

/** The whole map explored. */
function seen(s: GameState): GameState {
  for (const p of s.players) p.explored = p.explored.map(() => true);
  return s;
}
const world = (n = 1): GameState =>
  seen(
    gameOn(
      field(20, 3),
      Array.from({ length: n }, (_, i) =>
        monster(`m${i}`, 4 + 3 * i, 1, "goblin", 10 + i),
      ),
      1,
      1,
    ),
  );
const threat = (s: GameState, prices: FightPrices, x = 4) => {
  const line = mapCard(s, 0, x, 1, "hero-0", prices.reader(s))!.lines.find(
    (l) => l.kind === "threat",
  );
  if (line?.kind !== "threat") throw new Error("no threat line");
  return line;
};

describe("words and numbers", () => {
  it("takes the word from the price, and a lost fight is Deadly", () => {
    const word = (lossShare: number, win = true) =>
      priceOdds(price({ lossShare, win }));
    expect([0, 0.1, 0.3, 0.6].map((x) => word(x))).toEqual([
      "easy",
      "likely",
      "even",
      "risky",
    ]);
    expect(word(1, false)).toBe("deadly");
  });

  it("says about, in round numbers, never more than there are", () => {
    expect([1, 7, 12, 19, 48, 93, 214].map(about)).toEqual([
      1, 7, 12, 20, 50, 90, 200,
    ]);
    const p = price({ lost: [{ creature: "squire", count: 48 }] });
    expect(aboutLost(p, [{ creature: "squire", count: 49 }])).toEqual([
      { creature: "squire", count: 49 },
    ]);
  });

  it("draws the losses, none, or the whole army lost", () => {
    const army = [
      { creature: "squire", count: 30 },
      { creature: "longbowman", count: 9 },
    ];
    const view = (p: FightPrice) =>
      fightView(
        { odds: priceOdds(p), price: p, id: "f" },
        army,
        "Wat",
      ) as unknown as FakeElement;
    const cost = view(price());
    expect(cost.textContent).toBe(
      "An even fight for WatQuick combat costs about203",
    );
    expect(cost.one("gm-card-portrait")).toBeDefined();
    expect(view(price({ lost: [], lossShare: 0 })).textContent).toBe(
      "Easy victory for WatNo losses in quick combat.",
    );
    // The mana and the scrolls it uses stand beside them (bzc.321.32).
    expect(view(price({ mana: 12, scrolls: ["nettle"] })).textContent).toBe(
      "An even fight for WatQuick combat costs about20312scroll",
    );
    expect(view(price({ lost: [], lossShare: 0, mana: 7 })).textContent).toBe(
      "Easy victory for WatNo losses; quick combat uses about7",
    );
    expect(view(price({ win: false, lossShare: 1 })).textContent).toBe(
      "Deadly for WatYour whole army would fall.",
    );
  });
});

describe("prices for what the player looks at", () => {
  it("waits without a word, then says the same everywhere", () => {
    const { asked, maker } = slowMaker();
    const ready = vi.fn();
    const prices = new FightPrices(ready, maker);
    const s = world();
    const line = (): string =>
      mapAction({
        state: s,
        player: 0,
        heroId: "hero-0",
        x: 4,
        y: 1,
        planned: null,
        aiming: null,
        read: prices.reader(s),
      }).text;
    expect(threat(s, prices)).toMatchObject({ odds: null, word: "" });
    expect(line()).toBe("Attack 10 Goblins");
    // Asked once, however often it is looked at.
    expect(asked).toHaveLength(1);
    asked[0]!.done(price());
    expect(ready).toHaveBeenCalledTimes(1);
    expect(threat(s, prices)).toMatchObject({ odds: "even" });
    expect(line()).toBe("Attack 10 Goblins: an even fight");
    // The window before that battle knows it already.
    const battle = {
      ...s,
      pendingBattle: {
        kind: "monster" as const,
        objectId: "m0",
        heroId: "hero-0",
        back: { x: 3, y: 1 },
      },
    };
    const m = preBattleModel(
      battle,
      battleSetup(battle)!,
      0,
      "m0",
      prices.reader(battle),
    );
    expect(m).toMatchObject({ odds: "even", share: null });
    expect(m.fight?.price).toEqual(price());
    expect(asked).toHaveLength(1);
  });

  it("works out what is looked at now before what was passed over", () => {
    const { asked, maker } = slowMaker();
    const prices = new FightPrices(() => {}, maker);
    const s = world(5);
    const of = (k: number): number =>
      asked[k]!.ahead[0]!.defender.stacks.reduce((n, x) => n + x.count, 0);
    for (let i = 0; i < 5; i++) threat(s, prices, 4 + 3 * i);
    expect(asked).toHaveLength(1);
    asked[0]!.done(price());
    expect(of(1)).toBe(14);
  });

  it("falls back to fight values when no price can be had", () => {
    const { asked, maker } = slowMaker();
    const prices = new FightPrices(() => {}, maker);
    const s = world();
    threat(s, prices);
    asked[0]!.done(null);
    const line = threat(s, prices);
    expect(line.odds).not.toBeNull();
    expect(line.fight.price).toBeNull();
  });

  it("never prices a rival's hero or town, but a neutral town", () => {
    const { asked, maker } = slowMaker();
    const prices = new FightPrices(() => {}, maker);
    const s = seen(
      gameOn(field(16, 3), [heroStart(8, 1, 1), town("t", 12, 1, 1)], 1, 1),
    );
    const foe = s.heroes.find((h) => h.owner === 1)!;
    s.towns["t"]!.garrison[0] = { creature: "goblin", count: 9 };
    expect(threat(s, prices, foe.x).odds).not.toBeNull();
    expect(threat(s, prices, 12).odds).not.toBeNull();
    expect(asked).toHaveLength(0);
    const free = { ...s, towns: { t: { ...s.towns["t"]!, owner: null } } };
    expect(threat(free, prices, 12).odds).toBeNull();
    expect(asked[0]!.ahead[0]!.battle.kind).toBe("town");
  });
});
