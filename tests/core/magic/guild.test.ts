/**
 * Magic guilds (RULES_V2 2.9, MAGIC_V3.md rules 1 to 5): the faction's own
 * spells always there, seeded guests from the shared schools, five levels
 * for everyone, and learning in an own town by school rank or, for the
 * hero's own faction's spells, by hero level.
 */

import { describe, expect, it } from "vitest";
import { findPath, moveHeroAlong } from "../../../src/core/game/index.ts";
import type { GameState } from "../../../src/core/game/index.ts";
import { cloneState } from "../../../src/core/game/state.ts";
import {
  EVEN_WEIGHTS,
  FACTION_BOOKS,
  FACTION_SCHOOL_WEIGHTS,
  OWN_OFFERS,
  factionSpells,
  guildLevelOf,
  guildSpells,
  heroMagic,
  learnBlock,
  spellInfo,
  townGuild,
} from "../../../src/core/magic/index.ts";
import { HERO_CLASSES } from "../../../src/data/classes.ts";
import { FACTIONS, playableFactions } from "../../../src/data/factions.ts";
import { buildingDef } from "../../../src/data/factions.ts";
import { field, gameOn, ok, town } from "../game/helpers.ts";

const humans = FACTION_SCHOOL_WEIGHTS.humans!;
const undead = FACTION_SCHOOL_WEIGHTS.undead!;
const goblins = FACTION_SCHOOL_WEIGHTS.goblins!;

describe("guild offers", () => {
  it("every faction's guild has five levels: 4, 3, 3, 2, 2 spells of tiers 1 to 5", () => {
    for (const f of playableFactions()) {
      expect(FACTION_SCHOOL_WEIGHTS[f.id]!.cap, f.id).toBe(5);
      expect(buildingDef(f.id, "magic-guild-5"), f.id).toBeDefined();
      for (let seed = 0; seed < 10; seed++) {
        const g = townGuild(seed, { id: "t", faction: f.id });
        expect(
          g.map((l) => l.length),
          f.id,
        ).toEqual([4, 3, 3, 2, 2]);
        g.forEach((l, i) => {
          for (const id of l) expect(spellInfo(id).tier).toBe(i + 1);
        });
        const ids = g.flat();
        expect(new Set(ids).size).toBe(ids.length);
      }
    }
  });

  it("always holds every own spell of its faction, first in its level", () => {
    for (const book of FACTION_BOOKS)
      for (let seed = 0; seed < 10; seed++) {
        const g = townGuild(seed, { id: "t", faction: book.faction });
        for (const s of book.spells) {
          const level = g[s.tier - 1]!;
          expect(level.indexOf(s.id), s.id).toBeGreaterThanOrEqual(0);
          expect(level.indexOf(s.id), s.id).toBeLessThan(
            book.spells.filter((x) => x.tier === s.tier).length,
          );
        }
      }
  });

  it("fills own slots a book does not have yet with guests", () => {
    // The Realm's book is whole; a faction without a book gets guests only.
    expect(
      OWN_OFFERS.map(
        (_, i) =>
          factionSpells("humans").filter((s) => s.tier === i + 1).length,
      ),
    ).toEqual([2, 2, 2, 1, 1]);
    const guests = guildSpells(3, EVEN_WEIGHTS, 5, "nobody");
    expect(guests.map((l) => l.length)).toEqual([4, 3, 3, 2, 2]);
    expect(guests.flat().every((id) => spellInfo(id).faction === null)).toBe(
      true,
    );
  });

  it("is a pure function of the seed, and differs between seeds", () => {
    expect(guildSpells(5, EVEN_WEIGHTS)).toEqual(guildSpells(5, EVEN_WEIGHTS));
    const draws = new Set(
      [1, 2, 3, 4, 5, 6].map((s) =>
        JSON.stringify(townGuild(s, { id: "t", faction: "humans" })),
      ),
    );
    expect(draws.size).toBeGreaterThan(1);
  });

  it("guests are never of a school weighted 0, nor another faction's own", () => {
    for (let seed = 0; seed < 30; seed++) {
      const ids = guildSpells(seed, humans.weights, 5, "humans").flat();
      for (const id of ids) {
        const s = spellInfo(id);
        if (s.faction !== null) {
          expect(s.faction).toBe("humans");
          continue;
        }
        expect(s.school).not.toBe("hush");
        expect(s.pool).toBe(true);
      }
    }
  });

  it("the condition tools are tier 3 guests and never guaranteed (rule 4)", () => {
    let withTool = 0;
    for (let seed = 0; seed < 60; seed++) {
      const g = guildSpells(seed, undead.weights, 5, "undead");
      expect([...g[0]!, ...g[1]!].some((id) => spellInfo(id).tool)).toBe(false);
      if (g[2]!.some((id) => spellInfo(id).tool)) withTool++;
    }
    expect(withTool).toBeGreaterThan(0);
    expect(withTool).toBeLessThan(60);
  });

  it("without a full own level 1, level 1 holds the heaviest school", () => {
    for (let seed = 0; seed < 30; seed++) {
      const h = guildSpells(seed, goblins.weights);
      expect(h[0]!.some((id) => spellInfo(id).school === "bloom")).toBe(true);
    }
  });

  it("weights favour heavy schools", () => {
    const count: Record<string, number> = {};
    for (let seed = 0; seed < 200; seed++) {
      for (const id of guildSpells(seed, goblins.weights).flat()) {
        const s = spellInfo(id).school;
        count[s] = (count[s] ?? 0) + 1;
      }
    }
    expect(count.accord ?? 0).toBe(0);
    // Horde weights since balance round 4: Bloom 4, Clock 2, Hush 2, Storm 2.
    expect(count.bloom!).toBeGreaterThan(count.storm!);
    expect(count.bloom!).toBeGreaterThan(count.clock!);
  });

  it("rejects weights with fewer than two schools above 0", () => {
    expect(() =>
      guildSpells(1, { bloom: 4, accord: 0, clock: 0, hush: 0, storm: 0 }),
    ).toThrow(/two schools/);
  });

  it("a saved game's towns show today's offers: none is stored", () => {
    const s = cloneState(gameOn(field(5, 3), [town("t", 2, 1, 0)], 0, 1));
    s.towns.t!.faction = "humans";
    s.towns.t!.buildings.push("magic-guild-1");
    const saved = JSON.stringify(s);
    expect(saved).not.toContain("hold-the-line");
    const back = JSON.parse(saved) as GameState;
    expect(townGuild(back.seed, back.towns.t!)[0]).toContain("hold-the-line");
  });
});

describe("learning by hero level (MAGIC_V3 rule 5)", () => {
  const magic = {
    schoolRanks: { bloom: 0, accord: 0, clock: 0, hush: 0, storm: 0 },
    faction: "humans",
    level: 1,
  };

  it("opens own spells at hero levels 1, 1, 4, 6 and 9, with no school", () => {
    const opens = (level: number): string[] =>
      factionSpells("humans")
        .map((s) => s.id)
        .filter((id) => learnBlock({ ...magic, level }, id) === null);
    expect(opens(1)).toEqual([
      "mend",
      "hold-the-line",
      "charge",
      "royal-volley",
    ]);
    expect(opens(3)).toHaveLength(4);
    expect(opens(4)).toHaveLength(6);
    expect(opens(5)).toHaveLength(6);
    expect(opens(6)).toHaveLength(7);
    expect(opens(8)).toHaveLength(7);
    expect(opens(9)).toHaveLength(8);
    expect(learnBlock(magic, "shining-armour")).toEqual({
      kind: "level",
      level: 6,
      school: "accord",
      rank: 2,
    });
  });

  it("the school skill opens them too, whichever comes first", () => {
    const skilled = {
      ...magic,
      schoolRanks: { ...magic.schoolRanks, accord: 2 },
    };
    expect(learnBlock(skilled, "shining-armour")).toBeNull();
  });

  it("guests and other factions' heroes need the school", () => {
    expect(learnBlock({ ...magic, level: 20 }, "jolt")).toEqual({
      kind: "rank",
      school: "storm",
      rank: 1,
    });
    expect(
      learnBlock({ ...magic, level: 20, faction: "undead" }, "charge"),
    ).toEqual({ kind: "rank", school: "accord", rank: 1 });
  });

  it("vows still bar", () => {
    expect(
      learnBlock({ ...magic, level: 20, barred: ["accord"] }, "charge"),
    ).toEqual({ kind: "barred", school: "accord" });
    expect(
      learnBlock(
        { ...magic, level: 20, rankCap: { bloom: 1 } },
        "miracle-at-dawn",
      ),
    ).toEqual({ kind: "capped", school: "bloom", rank: 3, cap: 1 });
  });

  it("every hero class belongs to a faction with a book", () => {
    const factions = new Set(FACTIONS.map((f) => f.id));
    for (const c of Object.values(HERO_CLASSES))
      expect(factions.has(c!.faction)).toBe(true);
  });
});

describe("learning in town", () => {
  function withGuild(level: number): GameState {
    const s = cloneState(gameOn(field(5, 3), [town("t", 2, 1, 0)], 0, 1));
    const t = s.towns.t!;
    t.faction = "humans";
    for (let l = 1; l <= level; l++) t.buildings.push(`magic-guild-${l}`);
    // Rank 1 in every school, an empty book, another faction's hero.
    const h = s.heroes[0]!;
    h.heroClass = "mortician";
    h.feats = [];
    h.pages = [];
    h.skills = [
      "greencraft",
      "covenant",
      "horology",
      "quietus",
      "stormcalling",
    ].map((id) => ({ id, rank: 1 }));
    return s;
  }

  it("reads the built guild level from magic-guild-<n> buildings", () => {
    expect(
      guildLevelOf({ buildings: ["fort", "magic-guild-1", "magic-guild-2"] }),
    ).toBe(2);
    expect(guildLevelOf({ buildings: [] })).toBe(0);
  });

  it("a hero entering its own town learns every guild spell it can", () => {
    const s0 = withGuild(3);
    const s1 = ok(
      moveHeroAlong(s0, "hero-0", findPath(s0, "hero-0", 2, 1)!.steps),
    );
    const known = heroMagic(s1.state.heroes[0]!).knownSpells;
    const offer = townGuild(s0.seed, s0.towns.t!);
    // Rank 1 everywhere: tiers 1 and 2 only.
    expect(known).toEqual([...offer[0]!, ...offer[1]!]);
    expect(s1.events).toContainEqual({
      type: "spells-learnt",
      heroId: "hero-0",
      townId: "t",
      spells: known,
    });
  });

  it("a knight with no school learns the Realm's spells its level allows", () => {
    const s0 = withGuild(5);
    const h = s0.heroes[0]!;
    h.heroClass = "knight-errant";
    h.skills = [];
    h.level = 6;
    const s1 = ok(
      moveHeroAlong(s0, "hero-0", findPath(s0, "hero-0", 2, 1)!.steps),
    );
    expect(heroMagic(s1.state.heroes[0]!).knownSpells).toEqual([
      "mend",
      "hold-the-line",
      "charge",
      "royal-volley",
      "royal-pardon",
      "reinforcements",
      "shining-armour",
    ]);
  });
});
