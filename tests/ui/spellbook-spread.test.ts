/**
 * Spellbook v3 (bead border_marches-bzc.99): the open book's school ribbons
 * and Combat / Adventure tabs filter the spells, two pages hold a
 * spread and more turn the page, and a spell is gilded when the hero has rank
 * in its school. The DOM is checked by the screen tour; this covers what the book
 * is built from.
 */

import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import type { GameState, HeroState } from "../../src/core/game/index.ts";
import { cloneState } from "../../src/core/game/state.ts";
import { heroMagic, withHeroMagic } from "../../src/core/magic/index.ts";
import { assetByKey } from "../../src/assets/manifest.ts";
import { bookCards, bookPages, IN_BATTLE } from "../../src/ui/spellbook.ts";
import { battleCards, ON_THE_MAP } from "../../src/ui/battle/spellbook.ts";
import type { BookView } from "../../src/ui/battle/spellbook.ts";
import type { BookEntry, EntryStatus } from "../../src/ui/battle/magic.ts";
import {
  arrowTarget,
  BOOK_SCHOOLS,
  FRAME_SIZE,
  HOLES,
  mastered,
  masteryText,
  perSpread,
  RIBBONS,
  spreadAt,
  spreadCards,
  spreadCount,
} from "../../src/ui/spellbook-spread.ts";
import type { SchoolRanks, SpreadCard } from "../../src/ui/spellbook-spread.ts";
import { field, gameOn } from "../core/game/helpers.ts";

const ROOT = join(import.meta.dirname, "../..");

function hero(s: GameState): HeroState {
  return s.heroes.find((h) => h.id === "hero-0") as HeroState;
}

/** A hero with these school skills (id, rank), pages and scrolls. */
function learn(
  skills: [string, number][],
  pages: string[],
  scrolls: string[] = [],
): GameState {
  const s = cloneState(gameOn(field(9, 5), [], 2, 1));
  const h = hero(s);
  h.power = 1;
  h.lore = 1;
  h.feats = [];
  h.worn = h.worn.map(() => null);
  h.skills = skills.map(([id, rank]) => ({ id, rank }));
  withHeroMagic(h, { knownSpells: pages, mana: 30 });
  h.scrolls = [...scrolls];
  return s;
}

const ids = (cards: readonly SpreadCard[]): string[] => cards.map((c) => c.id);

describe("the adventure book's ribbons and tabs", () => {
  // Bloom: nettle (combat), green-road (adventure); Storm: jolt (combat);
  // Clock: saved-hour (adventure); a Hush scroll: lullaby (combat).
  const s = learn(
    [["greencraft", 2]],
    ["nettle", "green-road", "jolt", "saved-hour"],
    ["lullaby"],
  );
  const cards = bookCards(bookPages(s, hero(s)));

  it("puts adventure spells under Adventure and combat ones under Combat", () => {
    expect(ids(spreadCards(cards, "adventure", "all")).sort()).toEqual([
      "green-road",
      "saved-hour",
    ]);
    expect(ids(spreadCards(cards, "combat", "all")).sort()).toEqual([
      "jolt",
      "lullaby",
      "nettle",
    ]);
  });

  it("narrows a tab to one school's ribbon, scrolls included", () => {
    expect(ids(spreadCards(cards, "combat", "bloom"))).toEqual(["nettle"]);
    expect(ids(spreadCards(cards, "combat", "hush"))).toEqual(["lullaby"]);
    expect(ids(spreadCards(cards, "adventure", "bloom"))).toEqual([
      "green-road",
    ]);
    expect(spreadCards(cards, "adventure", "storm")).toEqual([]);
    // Every ribbon's spells together are the All ribbon's.
    for (const t of ["combat", "adventure"] as const)
      expect(
        BOOK_SCHOOLS.flatMap((school) => spreadCards(cards, t, school)).length,
      ).toBe(spreadCards(cards, t, "all").length);
    expect(RIBBONS).toEqual(["all", ...BOOK_SCHOOLS]);
  });

  it("dims combat spells on the map, lightly, with the reason", () => {
    for (const c of spreadCards(cards, "combat", "all")) {
      expect(c.reason).toBe(IN_BATTLE);
      expect(c.away).toBe(true);
    }
    const scroll = cards.find((c) => c.id === "lullaby");
    expect(scroll?.note).toBe("scroll");
  });
});

function entry(
  id: string,
  school: BookEntry["school"],
  status: EntryStatus = "ready",
  extra: Partial<BookEntry> = {},
): BookEntry {
  return {
    id,
    name: id,
    school,
    tier: 1,
    mana: 4,
    power: 3,
    text: "",
    source: "page",
    count: 1,
    status,
    reason: status === "ready" ? null : "Needs 4 mana",
    fuel: null,
    ...extra,
  };
}

describe("the battle book's ribbons and tabs", () => {
  const view: BookView = {
    title: "Book",
    status: "Mana 10",
    pages: [
      entry("jolt", "storm"),
      entry("nettle", "bloom", "mana"),
      entry("poultice", "bloom"),
    ],
    scrolls: [
      entry("wind", "clock", "ready", { source: "scroll", mana: 0, count: 2 }),
    ],
    creature: {
      name: "Gravecallers",
      pages: [entry("lullaby", "hush", "ready", { source: "creature" })],
    },
    ranks: { bloom: 1, accord: 0, clock: 0, hush: 0, storm: 3 },
    adventure: [
      {
        id: "green-road",
        name: "Green Road",
        school: "bloom",
        tier: 2,
        mana: 7,
        scroll: false,
      },
    ],
  };
  const { cards, tiles } = battleCards(view);

  it("lists combat pages castable first, then the dimmed ones", () => {
    expect(ids(spreadCards(cards, "combat", "all"))).toEqual([
      "poultice",
      "jolt",
      "wind",
      "lullaby",
      "nettle",
    ]);
    const nettle = cards.find((c) => c.id === "nettle");
    expect(nettle?.reason).toBe("Needs 4 mana");
    expect(nettle?.short).toBe("no mana");
    expect(nettle?.className).toContain("bm-st-mana");
  });

  it("files scrolls and a creature's pages under their school's ribbon", () => {
    expect(ids(spreadCards(cards, "combat", "clock"))).toEqual(["wind"]);
    expect(cards.find((c) => c.id === "wind")?.note).toBe("scroll");
    expect(ids(spreadCards(cards, "combat", "hush"))).toEqual(["lullaby"]);
    expect(cards.find((c) => c.id === "lullaby")?.note).toBe("Gravecallers");
    expect(ids(spreadCards(cards, "combat", "bloom"))).toEqual([
      "poultice",
      "nettle",
    ]);
  });

  it("shows adventure pages on the Adventure tab, dimmed: cast on the map", () => {
    const adventure = spreadCards(cards, "adventure", "all");
    expect(ids(adventure)).toEqual(["green-road"]);
    expect(adventure[0]?.reason).toBe(ON_THE_MAP);
    expect(adventure[0]?.cost).toBe("7 mana");
    expect(spreadCards(cards, "adventure", "storm")).toEqual([]);
  });

  it("maps every combat card back to its page for the detail strip", () => {
    for (const c of spreadCards(cards, "combat", "all"))
      expect(tiles.get(c.key)?.entry.id).toBe(c.id);
  });
});

describe("paging", () => {
  it("holds two pages of spells a spread and turns to the rest", () => {
    const list = Array.from({ length: 13 }, (_, i) => i);
    // The painted book (bzc.322.3): 3 x 3 a page, low in battle 3 x 2.
    expect(perSpread("full")).toBe(18);
    const per = perSpread("low");
    expect(per).toBe(12);
    expect(spreadCount(0, per)).toBe(1);
    expect(spreadCount(12, per)).toBe(1);
    expect(spreadCount(13, per)).toBe(2);
    expect(spreadAt(list, 0, per)).toHaveLength(12);
    expect(spreadAt(list, 1, per)).toEqual([12]);
    // Out of range: the last spread.
    expect(spreadAt(list, 5, per)).toEqual([12]);
  });

  it("moves the arrow keys over both pages as one field", () => {
    // Low book: cells 0-5 on the left page, 6-11 on the right.
    expect(arrowTarget(2, "ArrowRight", 6)).toBe(6);
    expect(arrowTarget(6, "ArrowLeft", 6)).toBe(2);
    expect(arrowTarget(5, "ArrowRight", 6)).toBe(9);
    expect(arrowTarget(1, "ArrowDown", 6)).toBe(4);
    expect(arrowTarget(4, "ArrowDown", 6)).toBe(-1);
    expect(arrowTarget(7, "ArrowUp", 6)).toBe(-1);
    expect(arrowTarget(8, "ArrowRight", 6)).toBe("next");
    expect(arrowTarget(0, "ArrowLeft", 6)).toBe("back");
    expect(arrowTarget(0, "Home", 6)).toBeNull();
    // Full book: nine a page.
    expect(arrowTarget(8, "ArrowRight", 9)).toBe(15);
  });
});

describe("the gold line of mastery", () => {
  const ranks: SchoolRanks = {
    bloom: 2,
    accord: 0,
    clock: 1,
    hush: 0,
    storm: 3,
  };
  it("is gilded when the hero has any rank in the school", () => {
    expect(mastered(ranks, "bloom")).toBe(true);
    expect(mastered(ranks, "clock")).toBe(true);
    expect(mastered(ranks, "accord")).toBe(false);
    expect(mastered(ranks, null)).toBe(false);
  });

  it("follows the hero's school skills", () => {
    const s = learn(
      [
        ["greencraft", 1],
        ["stormcalling", 3],
      ],
      ["nettle", "jolt", "lullaby"],
    );
    const m = heroMagic(hero(s));
    const cards = bookCards(bookPages(s, hero(s)));
    const gilded = (id: string): boolean =>
      mastered(m.schoolRanks, cards.find((c) => c.id === id)?.school ?? null);
    expect(gilded("nettle")).toBe(true);
    expect(gilded("jolt")).toBe(true);
    expect(gilded("lullaby")).toBe(false);
  });

  it("says in words what the rank gives", () => {
    expect(masteryText("hush", 0)).toMatch(/^No Hush rank\./);
    expect(masteryText("storm", 3)).toBe(
      "Storm rank 3: learns levels 1-5, +4 Power. Its spells have a gold line round them.",
    );
  });

  it("has a 96 px plain and gilded frame per school, with the parchment hole inside", () => {
    expect(FRAME_SIZE).toBe(96);
    for (const school of BOOK_SCHOOLS)
      for (const gilded of [false, true]) {
        const a = assetByKey(`frame-spell-${school}${gilded ? "-gilded" : ""}`);
        expect([a.w, a.h]).toEqual([96, 96]);
        const file = join(ROOT, "public", a.path);
        expect(existsSync(file)).toBe(true);
        const head = readFileSync(file).subarray(16, 24);
        expect([head.readUInt32BE(0), head.readUInt32BE(4)]).toEqual([96, 96]);
      }
    for (const school of BOOK_SCHOOLS) {
      const h = HOLES[school];
      // The 64 px icon (centred at 16..80) sits over the hole.
      expect(h.x).toBeGreaterThan(0);
      expect(h.x + h.width).toBeLessThan(96);
      expect(h.width).toBeGreaterThanOrEqual(64);
      expect(h.height).toBeGreaterThanOrEqual(64);
    }
  });
});
