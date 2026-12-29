/**
 * The six tomes (bead bzc.307, CONTENT_ARTIFACTS 3.2): a worn tome lends a
 * faction's own spells of levels 1 to 3, and one whose book is not written
 * yet stays out of the loot.
 */
import { describe, expect, it } from "vitest";
import { cloneState, type HeroState } from "../../../src/core/game/index.ts";
import { heroBattleProfile } from "../../../src/core/game/battle-profile.ts";
import { knownPages, tomeSpells } from "../../../src/core/game/tomes.ts";
import { factionSpells } from "../../../src/core/magic/index.ts";
import {
  ARTIFACT_LIST,
  HELD_ARTIFACTS,
  WORN_SLOTS,
} from "../../../src/data/artifacts.ts";
import { bookPages, bookCards } from "../../../src/ui/spellbook.ts";
import { field, gameOn } from "./helpers.ts";

const TOMES = ARTIFACT_LIST.flatMap((a) =>
  a.kind === "worn"
    ? a.effects.flatMap((e) =>
        e.kind === "knows-faction-spells" ? [{ id: a.id, ...e }] : [],
      )
    : [],
);

const LOW = [
  "mend",
  "hold-the-line",
  "charge",
  "royal-volley",
  "royal-pardon",
  "reinforcements",
];

function reader(pages: string[], tome: string | null) {
  const s = cloneState(gameOn(field(8, 3), [], 1, 1));
  const h = s.heroes[0] as HeroState;
  h.pages = pages;
  h.worn[WORN_SLOTS.indexOf("pocket")] = tome;
  return { s, h };
}

describe("the six tomes", () => {
  it("are one for each faction, for levels 1 to 3", () => {
    expect(TOMES.map((t) => [t.faction, t.maxTier])).toEqual(
      ["humans", "undead", "goblins", "candy", "dwarves", "lost-world"].map(
        (f) => [f, 3],
      ),
    );
  });

  it("the Royal Hymnal lends the Realm's six low spells while worn", () => {
    const { s, h } = reader(["jolt", "mend"], "the-royal-hymnal");
    expect(knownPages(h)).toEqual(["jolt", ...LOW]);
    // One the hero knows already is its own, and the book itself is untouched.
    expect(tomeSpells(h)).not.toContain("mend");
    expect(h.pages).toEqual(["jolt", "mend"]);
    // In battle they are pages like any other.
    expect(heroBattleProfile(h).pages).toEqual(["jolt", ...LOW]);
    // The book on the map shows them, and says where they come from.
    const notes = Object.fromEntries(
      bookCards(bookPages(s, h)).map((c) => [c.id, c.note]),
    );
    expect(Object.keys(notes).sort()).toEqual(["jolt", ...LOW].sort());
    expect(notes["royal-volley"]).toBe("from a tome");
    expect(notes["mend"]).not.toBe("from a tome");
    // Taken off, they are gone.
    const off = reader(["jolt"], null);
    expect(knownPages(off.h)).toEqual(["jolt"]);
    expect(heroBattleProfile(off.h).pages).toEqual(["jolt"]);
  });

  it("wait outside the loot until their faction's book is written", () => {
    // A tome whose book lacks some of its six low spells must be held. One
    // whose book is complete may still be: bead bzc.312 releases the five
    // together (HELD_ARTIFACTS in src/data/artifacts.ts), leaves them out of
    // the named maps' loot (lootWithout in src/core/map/named.ts) and re-pins
    // the random maps once.
    for (const t of TOMES) {
      const low = factionSpells(t.faction).filter((x) => x.tier <= t.maxTier);
      if (low.length < 6) expect(HELD_ARTIFACTS.has(t.id), t.id).toBe(true);
    }
  });
});
