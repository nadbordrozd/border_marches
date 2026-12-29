/**
 * The Lost World's data against FACTION_LOST_WORLD.md (sections 1 to 9 and
 * 12): the roster, the faction record, the Big Rock, the classes, the named
 * heroes, the guild, the War Paint page and the named-map T-Rex guard. Not
 * playable until its integration bead.
 */
import { describe, expect, it } from "vitest";
import { ability, act } from "../../src/core/battle/index.ts";
import { fightValue } from "../../src/core/game/progression.ts";
import { spellInfo } from "../../src/core/magic/catalog.ts";
import {
  FACTION_SCHOOL_WEIGHTS,
  guildSpells,
} from "../../src/core/magic/guild.ts";
import {
  poolBattleSpells,
  registerSpells,
} from "../../src/core/magic/spells.ts";
import {
  COMMANDS,
  NAMED_HEROES,
  getHeroClass,
} from "../../src/data/classes.ts";
import { CREATURES, getCreature } from "../../src/data/creatures.ts";
import {
  LOST_WORLD_CREATURES,
  rosterOf,
} from "../../src/data/factionCreatures.ts";
import {
  findFaction,
  playableFactions,
  townTree,
} from "../../src/data/factions.ts";
import { NAMED_MAPS } from "../../src/data/named-maps.ts";
import {
  HERO_ROSTER,
  RETIRED_HERO_IDS,
  rosterFor,
} from "../../src/data/players.ts";
import { TOWN_BUILDING_IDS } from "../../src/assets/town-buildings.ts";
import { HERO_CLASS_ART, unitArt } from "../../src/assets/unit-art.ts";

registerSpells();

const LOST = findFaction("lost-world")!;
const TREE = townTree("lost-world")!;

describe("Lost World roster (section 4)", () => {
  it("six creatures, tier order, the documented stats and week", () => {
    expect(rosterOf("lost-world")).toBe(LOST_WORLD_CREATURES);
    const rows = LOST_WORLD_CREATURES.map((c) => [
      c.id,
      c.tier,
      c.hp,
      c.attack,
      c.defense,
      c.damage,
      c.speed,
      c.shots,
      c.growth,
      c.fightValue,
    ]);
    expect(rows).toEqual([
      ["caveman", 1, 9, 4, 3, 3, 5, 0, 14, 70],
      ["spitter", 2, 14, 6, 3, 4, 4, 8, 9, 136],
      ["raptor", 3, 17, 7, 3, 5, 7, 0, 7, 138],
      ["shaman", 4, 40, 9, 9, 10, 5, 0, 4, 380],
      ["triceratops", 5, 95, 12, 13, 16, 5, 0, 2, 877],
      // The heavyweight: one every two weeks (BALANCE.md 17).
      ["t-rex", 6, 320, 20, 16, 60, 7, 0, 0.5, 3880],
    ]);
    const week = [0, 0, 0, 0, 0];
    for (const c of LOST_WORLD_CREATURES) {
      expect(c.fightValue, c.id).toBe(fightValue(c));
      week[0]! += c.growth * (c.cost.gold ?? 0);
      week[1]! += c.growth * (c.cost.wood ?? 0);
      week[2]! += c.growth * (c.cost.ore ?? 0);
      week[3]! += c.growth * (c.cost.essence ?? 0);
      week[4]! += c.growth * c.fightValue;
    }
    // Section 4: 11,271 gold and 2 essence; fight value 8384 (deeper tiers
    // 4-6 since bzc.253, BALANCE.md 17; balance round 7, BALANCE.md 20,
    // raised tiers 1-5 because the Lost World won 64% pooled).
    expect(week).toEqual([11271, 0, 0, 2, 8384]);
  });

  it("abilities registered, remains and tags, the MVP's sprites", () => {
    expect(LOST_WORLD_CREATURES.map((c) => c.abilities ?? [])).toEqual([
      ["spear-toss"],
      ["blinding-spit"],
      ["pounce"],
      [],
      ["gore"],
      ["roar"],
    ]);
    expect(LOST_WORLD_CREATURES.map((c) => c.tags?.remains)).toEqual([
      "corpse",
      "bones",
      "bones",
      "corpse",
      "bones",
      "bones",
    ]);
    for (const c of LOST_WORLD_CREATURES) {
      for (const a of c.abilities ?? []) expect(() => ability(a)).not.toThrow();
      expect(c.tags?.cannotBear).toEqual([]);
      expect(c.faction).toBe("lost-world");
      expect(c.ability).toBeNull();
      expect(c.sprite).toBe(unitArt(c.id).key);
    }
    // The T-Rex keeps the giant sprite of bead bzc.213.
    expect(getCreature("t-rex").sprite).toBe("dinosaur-t-rex-giant");
    // The Shamans cast War Paint and no longer shoot.
    const shaman = getCreature("shaman");
    expect(shaman.caster?.pages).toEqual(["war-paint"]);
    expect(shaman.casterCard?.name).toBe("War Paint");
    // The Drills' abilities, the Keystone's and the trait.
    for (const id of [
      "bolas",
      "acid-spit",
      "fern-dash",
      "the-hot-springs",
      "running-start",
    ])
      expect(() => ability(id)).not.toThrow();
  });

  it("the MVP abilities stay registered for old saves", () => {
    for (const id of [
      "mob",
      "venom",
      "pack-hunter",
      "war-drums",
      "charge",
      "terror",
    ])
      expect(() => ability(id)).not.toThrow();
  });

  it("keeps the creatures' place in the creature record (outpost rolls)", () => {
    expect(Object.keys(CREATURES).slice(0, 6)).toEqual(
      LOST_WORLD_CREATURES.map((c) => c.id),
    );
  });
});

describe("The faction record (sections 1, 2, 3)", () => {
  it("has its schools, colour, trait and classes, playable (bzc.217)", () => {
    expect(LOST).toMatchObject({
      name: "The Lost World",
      available: true,
      heroClasses: ["chieftain", "beastcaller"],
      colour: "#fe7500",
      birthright: { name: "Running Start", ability: "running-start" },
      // Five levels for every faction since bead bzc.303 (MAGIC_V3 rule 1).
      guildCap: 5,
    });
    expect(ability("running-start").name).toBe("Running Start");
    expect(playableFactions().map((f) => f.id)).toContain("lost-world");
  });

  it("school weights and guild cap match the guild's", () => {
    expect(LOST.schools).toEqual({
      bloom: 4,
      accord: 3,
      clock: 0,
      hush: 1,
      storm: 2,
    });
    expect(FACTION_SCHOOL_WEIGHTS["lost-world"]).toEqual({
      weights: LOST.schools,
      cap: LOST.guildCap,
    });
  });

  it("the guild: five levels, a Bloom page at level 1, never Clock", () => {
    const { weights, cap } = FACTION_SCHOOL_WEIGHTS["lost-world"]!;
    for (const seed of [1, 2, 3, 17, 99]) {
      const levels = guildSpells(seed, weights, cap);
      // MAGIC_V3 rule 1: five levels (four before bead bzc.303).
      expect(levels).toHaveLength(5);
      expect(levels[0]!.some((id) => spellInfo(id).school === "bloom")).toBe(
        true,
      );
      for (const id of levels.flat())
        expect(spellInfo(id).school, id).not.toBe("clock");
    }
  });

  it("War Paint is a Bloom tier 1 faction page, mana 4, not in the pool", () => {
    expect(spellInfo("war-paint")).toMatchObject({
      school: "bloom",
      tier: 1,
    });
    expect(act("war-paint").kind).toBe("cast");
    expect(act("war-paint").mana).toBe(4);
    expect(poolBattleSpells().map((s) => s.id)).not.toContain("war-paint");
  });
});

describe("The Big Rock (section 9)", () => {
  const b = (id: string) => TREE.buildings[id]!;

  it("starts with the Village Hall, the Cave and a Tavern", () => {
    expect(TREE.order.filter((id) => b(id).startBuilt)).toEqual([
      "village-hall",
      "tavern",
      "cave",
    ]);
    expect([b("fort-1").name, b("fort-2").name, b("fort-3").name]).toEqual([
      "Log Palisade",
      "Boulder Wall",
      "Thunder Rock",
    ]);
  });

  it("dwellings, Drills and specials with the documented costs and needs", () => {
    const rows = [
      "spitter-nest",
      "raptor-pen",
      "spirit-lodge",
      "horn-grounds",
      "tyrants-lair",
      "bola-pit",
      "acid-pool",
      "fern-thicket",
      "amber-pit",
      "stamping-ground",
    ].map((id) => [id, b(id).cost, b(id).requires]);
    expect(rows).toEqual([
      ["spitter-nest", { gold: 800, wood: 8 }, ["cave"]],
      ["raptor-pen", { gold: 1200, wood: 10 }, ["fort-1"]],
      // Tiers 4-6 at Heroes prices since bead bzc.243 (BALANCE.md 14).
      ["spirit-lodge", { gold: 5000, wood: 15, essence: 5 }, ["spitter-nest"]],
      [
        "horn-grounds",
        { gold: 12000, wood: 25, ore: 5, essence: 4 },
        ["raptor-pen"],
      ],
      [
        "tyrants-lair",
        { gold: 25000, wood: 25, ore: 10, essence: 18 },
        ["horn-grounds", "spirit-lodge"],
      ],
      ["bola-pit", { gold: 800, wood: 5 }, ["cave"]],
      ["acid-pool", { gold: 1000, wood: 5, essence: 1 }, ["spitter-nest"]],
      ["fern-thicket", { gold: 1500, wood: 10 }, ["raptor-pen"]],
      ["amber-pit", { gold: 2000, wood: 5, ore: 5 }, ["marketplace"]],
      [
        "stamping-ground",
        { gold: 3000, wood: 10, ore: 5, essence: 2 },
        ["horn-grounds"],
      ],
    ]);
    expect(
      TREE.order.flatMap((id) => (b(id).dwelling ? [b(id).dwelling] : [])),
    ).toEqual(LOST_WORLD_CREATURES.map((c) => c.id));
    expect(
      ["bola-pit", "acid-pool", "fern-thicket"].map((id) => b(id).drill),
    ).toEqual([
      { creature: "caveman", ability: "bolas" },
      { creature: "spitter", ability: "acid-spit" },
      { creature: "raptor", ability: "fern-dash" },
    ]);
    expect(b("amber-pit").evenDayIncome).toEqual({ essence: 1 });
    expect(b("stamping-ground").special).toBe("stamping-ground");
  });

  it("The Hot Springs is the Keystone Hall", () => {
    expect(b("the-hot-springs")).toMatchObject({
      name: "The Hot Springs",
      needsKeystone: true,
      requires: ["city-hall"],
      special: "the-hot-springs",
      growthBonus: true,
    });
    expect(TREE.order[TREE.order.length - 1]).toBe("the-hot-springs");
  });

  it("the totals of section 9; the town art's building ids", () => {
    for (const id of TREE.order)
      for (const r of b(id).requires) expect(TREE.order, id).toContain(r);
    const sum = (ids: readonly string[]) => {
      const total = [0, 0, 0, 0];
      for (const id of ids) {
        const c = b(id).cost;
        total[0]! += c.gold ?? 0;
        total[1]! += c.wood ?? 0;
        total[2]! += c.ore ?? 0;
        total[3]! += c.essence ?? 0;
      }
      return total;
    };
    expect(
      sum([
        "spitter-nest",
        "fort-1",
        "raptor-pen",
        "spirit-lodge",
        "horn-grounds",
        "tyrants-lair",
      ]),
      // Bead bzc.243: 15,000 gold, 73 wood, 8 ore, 7 essence before.
    ).toEqual([46000, 98, 15, 27]);
    const own = TREE.order.filter((id) => b(id).harbour === undefined);
    // Magic Guild 5 joined (bead bzc.303): 3500 gold, 10 wood, 10 ore,
    // 6 essence more.
    expect(own).toHaveLength(26);
    expect(sum(own)).toEqual([82800, 208, 97, 48]);
    // bzc.215 drew a sprite for each, by the building's name in kebab case.
    const kebab = (name: string) =>
      name
        .toLowerCase()
        .replace(/'/g, "")
        .replace(/[^a-z0-9]+/g, "-");
    const named = TREE.order
      .filter((id) => !id.startsWith("magic-guild-") || id === "magic-guild-1")
      .map((id) =>
        id === "magic-guild-1" || b(id).harbour !== undefined
          ? id.replace(/-1$/, "")
          : kebab(b(id).name),
      );
    expect([...named].sort()).toEqual(
      [...TOWN_BUILDING_IDS["lost-world"]].sort(),
    );
  });

  it("the neutral garrison and town names", () => {
    const fv = TREE.neutralGarrison.reduce(
      (n, g) => n + g.count * getCreature(g.creature).fightValue,
      0,
    );
    expect(fv).toBe(2352);
    expect(TREE.townNames).toEqual([
      "Stonejaw",
      "Ashfern",
      "Tuskridge",
      "Emberfen",
      "Bonehollow",
    ]);
  });
});

describe("Classes, Commands and named heroes (sections 7, 8)", () => {
  it("the Chieftain and the Beastcaller", () => {
    const chief = getHeroClass("chieftain");
    const bc = getHeroClass("beastcaller");
    expect([chief.leaning, chief.nativeTerrain, chief.command]).toEqual([
      "might",
      "jungle",
      "stampede",
    ]);
    expect([bc.leaning, bc.nativeTerrain, bc.command]).toEqual([
      "magic",
      "jungle",
      "tame",
    ]);
    expect(chief.stats).toEqual({ attack: 2, defense: 2, power: 1, lore: 1 });
    expect(bc.stats).toEqual({ attack: 1, defense: 1, power: 2, lore: 2 });
    expect(bc.pattern.join(" ")).toBe(
      "power lore power attack power lore defense power lore attack",
    );
    // Banner in place of Trailcraft since balance round 6 (BALANCE.md 12).
    expect(chief.startingSkills).toEqual(["onslaught", "banner"]);
    expect(bc.startingSkills).toEqual(["greencraft", "wayfaring"]);
    expect(bc.startingPage).toBe("nettle");
    // Clock 0 for both; Offence leads the Chieftain, Bloom the Beastcaller.
    expect([chief.weights.horology, bc.weights.horology]).toEqual([0, 0]);
    expect([chief.weights.onslaught, bc.weights.greencraft]).toEqual([10, 10]);
    expect([chief.weights.vanguard, chief.weights.banner]).toEqual([8, 8]);
    expect(chief.weights.riposte).toBe(3);
    const fv = (id: string) =>
      getHeroClass(id).startingArmy.reduce(
        (n, s) => n + s.count * getCreature(s.creature).fightValue,
        0,
      );
    expect([fv("chieftain"), fv("beastcaller")]).toEqual([1800, 1764]);
    // bzc.214 registered the Beastcaller's art under its id.
    expect(HERO_CLASS_ART["beastcaller"]).toBe(bc.sprite);
  });

  it("both Commands are written and registered", () => {
    for (const id of ["stampede", "tame"]) {
      expect(COMMANDS[id]?.text.length).toBeGreaterThan(20);
      expect(act(id).kind).toBe("command");
    }
  });

  it("eight named heroes on eight kept MVP ids; the other eight retire", () => {
    const lost = NAMED_HEROES.filter((h) => h.faction === "lost-world");
    expect(lost.map((h) => [h.id, h.name, h.heroClass])).toEqual([
      ["grok", "Grok Thunderfoot", "chieftain"],
      ["mogra", "Mogra Swiftclaw", "chieftain"],
      ["ula", "Big Mama Ula", "chieftain"],
      ["tusk", "Old Tusk", "chieftain"],
      ["ysra", "Ysra Fernwhisper", "beastcaller"],
      ["dura", "Granny Dura", "beastcaller"],
      ["orla", "Orla Bonesinger", "beastcaller"],
      ["imra", "Imra Eggwatcher", "beastcaller"],
    ]);
    expect(lost.map((h) => h.specialty)).toEqual([
      { kind: "creature", creature: "triceratops" },
      { kind: "creature", creature: "raptor" },
      { kind: "command", command: "stampede" },
      { kind: "resource", resource: "wood-ore" },
      // The Beastcaller already starts with Nettle (bzc.296).
      { kind: "spell", spell: "nettle", benefit: "class-page" },
      { kind: "spell", spell: "regrow" },
      expect.objectContaining({ kind: "knack" }), // orla (bzc.296)
      { kind: "creature", creature: "spitter" },
    ]);
    expect(spellInfo("regrow")).toMatchObject({ school: "bloom", tier: 2 });
    const ids = lost.map((h) => h.id);
    expect(HERO_ROSTER.filter((h) => h.faction === "lost-world")).toHaveLength(
      8,
    );
    for (const id of RETIRED_HERO_IDS)
      expect(
        HERO_ROSTER.some((h) => h.id === id),
        id,
      ).toBe(false);
    // Playable (bzc.217): in every game's pool, as every faction's heroes.
    expect(rosterFor(["humans"])).toEqual(expect.arrayContaining(ids));
    expect(rosterFor(["lost-world"])).toEqual(expect.arrayContaining(ids));
  });
});

describe("The named map's T-Rex guard (section 12)", () => {
  it("three T-Rexes keep the Odd Cufflink's guard value", () => {
    const edits = NAMED_MAPS.flatMap((m) => m.edits ?? []);
    const guard = edits.find((e) => "id" in e && e.id === "monster-cufflink");
    // Seven before bzc.253 (10353); three of the heavier T-Rex (BALANCE.md 17).
    expect(guard).toMatchObject({ creature: "t-rex", count: 3 });
    expect(3 * getCreature("t-rex").fightValue).toBe(11640);
  });
});
