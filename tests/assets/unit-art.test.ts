import { existsSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  assetByKey,
  HERO_ASSETS,
  UNIT_ASSETS,
} from "../../src/assets/manifest";
import {
  artId,
  CREATURE_ART,
  HERO_CLASS_ART,
  hasHeroArt,
  hasNamedHeroPortrait,
  hasUnitArt,
  heroArt,
  heroPicture,
  heroPortrait,
  namedHeroPortrait,
  PLACEHOLDER_HERO,
  PLACEHOLDER_UNIT,
  unitArt,
  unitPortrait,
} from "../../src/assets/unit-art";
import { NAMED_HEROES } from "../../src/data/classes";
import { CREATURES } from "../../src/data/creatures";
import { SUMMONED_CREATURES } from "../../src/core/magic";
import { RETIRED_HERO_IDS } from "../../src/data/players";

const PUBLIC = join(import.meta.dirname, "..", "..", "public");

/** The v0.2 rosters as the design docs name them (kebab-case ids). */
const FACTION_CREATURES = [
  // docs/design/FACTION_HUMANS.md section 4
  "squire",
  "longbowman",
  "man-at-arms",
  "friar",
  "knight",
  "dragonslayer",
  // FACTION_UNDEAD.md section 4
  "skeleton",
  "ghoul",
  "banshee",
  "gravecaller",
  "vampire",
  "late-king",
  // FACTION_GOBLINS.md section 4
  "goblin",
  "bomb-chucker",
  "wolf-rider",
  "boomshaman",
  "ogre",
  "orc-warboss",
  // FACTION_CANDY.md section 4 (art: bead bzc.112)
  "gingerbread-man",
  "peppermint-archer",
  "taffy-wrangler",
  "sugarplum",
  "gummy-bear",
  "rock-candy-dragon",
  // FACTION_DWARVES.md section 4 (art: bead bzc.131)
  "tinker",
  "rivet-gunner",
  "gyrocopter",
  "mortar",
  "steam-tank",
  "ironclad",
];
/** The MVP neutrals that are not faction units (src/data/neutrals.ts). */
const MVP_NEUTRALS = ["orc-brute", "troll"];
/** docs/design/CONTENT_CREATURES.md sections 1 and 4. */
const NEUTRALS = [
  "bellhop",
  "whipping-boy",
  "gremlin",
  "lamplighter",
  "newsie",
  "notary",
  "crooner",
  "bog-leech",
  "loan-shark",
  "winder",
  "groundskeeper",
  "rigger",
  "gumshoe",
  "deep-sea-diver",
  "sexton",
  "lagoon-lurker",
  "fire-eater",
  "rime-walrus",
  "tin-titan",
  "prize-pumpkin",
  "beanstalk-giant",
  "seedling",
  "shade",
];
/**
 * docs/design/NAVAL.md sections 4 and 10.2 (art: bead bzc.157): the eight
 * sea guardians in tier order, then the Conch of the Deep's Hermit Crab,
 * each with its canvas (sizes rise with tier).
 */
const SEA_CREATURES: readonly (readonly [string, number, number])[] = [
  ["jellyfish", 56, 80],
  ["drowned-sailor", 56, 80],
  ["giant-crab", 56, 80],
  ["corsair", 56, 80],
  ["siren", 56, 80],
  ["hammerhead", 56, 80],
  ["sea-serpent", 72, 88],
  ["kraken", 88, 104],
  ["hermit-crab", 56, 80],
];
const HERO_CLASSES = [
  "knight-errant",
  "enchanter",
  "revenant",
  "mortician",
  "warlord",
  "weatherwitch",
  "nutcracker",
  "confectioner",
  "thane",
  "artificer",
  "beastcaller",
];
/** FACTION_CANDY.md section 8 (bead bzc.113): their portraits come first. */
const CANDY_NAMED_HEROES: readonly (readonly [string, string])[] = [
  ["kernel", "nutcracker"],
  ["brittle", "nutcracker"],
  ["walnut", "nutcracker"],
  ["humbug", "nutcracker"],
  ["praline", "confectioner"],
  ["treacle", "confectioner"],
  ["fondant", "confectioner"],
  ["gingersnap", "confectioner"],
];
/** FACTION_DWARVES.md section 8 (bead bzc.132): their portraits come first. */
const DWARVES_NAMED_HEROES: readonly (readonly [string, string])[] = [
  ["brakka", "thane"],
  ["gristle", "thane"],
  ["hilde", "thane"],
  ["dunstan", "thane"],
  ["mags", "artificer"],
  ["silas", "artificer"],
  ["valvina", "artificer"],
  ["nell", "artificer"],
];
/** FACTION_LOST_WORLD.md section 8 (bead bzc.214): their portraits come first. */
const LOST_WORLD_NAMED_HEROES: readonly (readonly [string, string])[] = [
  ["grok", "chieftain"],
  ["mogra", "chieftain"],
  ["ula", "chieftain"],
  ["tusk", "chieftain"],
  ["ysra", "beastcaller"],
  ["dura", "beastcaller"],
  ["orla", "beastcaller"],
  ["imra", "beastcaller"],
];

describe("unit art lookups", () => {
  it("gives every v0.2 creature its own sprite and portrait", () => {
    for (const id of [...FACTION_CREATURES, ...MVP_NEUTRALS, ...NEUTRALS]) {
      expect({ id, art: hasUnitArt(id) }).toEqual({ id, art: true });
      const unit = unitArt(id);
      expect(unit.category).toBe("unit");
      expect(existsSync(join(PUBLIC, unit.path)), unit.path).toBe(true);
      const portrait = unitPortrait(id);
      expect([portrait.w, portrait.h, portrait.unit]).toEqual([
        48,
        48,
        unit.key,
      ]);
    }
  });

  it("is the one lookup: it agrees with every creature's data sprite", () => {
    // bead border_marches-9is: Orc Brute and Troll drew the placeholder on
    // screens that used unitArt alone.
    for (const def of Object.values(CREATURES)) {
      expect({ id: def.id, own: hasUnitArt(def.id) }).toEqual({
        id: def.id,
        own: true,
      });
      expect({ id: def.id, key: unitArt(def.id).key }).toEqual({
        id: def.id,
        key: def.sprite,
      });
    }
    for (const id of Object.keys(SUMMONED_CREATURES))
      expect({ id, own: hasUnitArt(id) }).toEqual({ id, own: true });
  });

  it("gives the sea guardians and the Hermit Crab sprites and portraits", () => {
    for (const [id, w, h] of SEA_CREATURES) {
      expect({ id, art: hasUnitArt(id) }).toEqual({ id, art: true });
      const unit = unitArt(id);
      expect([unit.key, unit.w, unit.h, unit.faction]).toEqual([
        `sea-${id}`,
        w,
        h,
        "neutral",
      ]);
      expect(existsSync(join(PUBLIC, unit.path)), unit.path).toBe(true);
      const portrait = unitPortrait(id);
      expect(portrait).toBe(assetByKey(`portrait-sea-${id}`));
      expect([portrait.w, portrait.h, portrait.unit]).toEqual([
        48,
        48,
        unit.key,
      ]);
      expect(existsSync(join(PUBLIC, portrait.path)), portrait.path).toBe(true);
    }
  });

  it("agrees with the sea guardians' data (bead bzc.152)", () => {
    // The eight guardians are creatures whose data names sea-<id>; the
    // Hermit Crab is a summon with no data sprite, drawn by its id.
    for (const [id] of SEA_CREATURES) {
      if (id === "hermit-crab") {
        expect(Object.hasOwn(CREATURES, id)).toBe(false);
        expect(Object.hasOwn(SUMMONED_CREATURES, id)).toBe(true);
        expect(unitArt(id).key).toBe("sea-hermit-crab");
        continue;
      }
      expect(Object.hasOwn(CREATURES, id), id).toBe(true);
      const def = CREATURES[id as keyof typeof CREATURES];
      expect({ id, sprite: def.sprite }).toEqual({ id, sprite: `sea-${id}` });
      expect({ id, key: unitArt(id).key }).toEqual({ id, key: def.sprite });
    }
  });

  it("draws the Lost World's T-Rex as a giant and its humans in leopard skins", () => {
    // bead bzc.213 (FACTION_LOST_WORLD 10.2): the T-Rex on the tier 6 canvas;
    // the Caveman and Shaman portraits are crops of their studio sprites.
    const rex = unitArt("t-rex");
    expect([rex.key, rex.w, rex.h, rex.sizeClass, rex.faction]).toEqual([
      "dinosaur-t-rex-giant",
      88,
      104,
      "giant",
      "dinosaur",
    ]);
    expect(unitPortrait("t-rex").key).toBe("portrait-dinosaur-t-rex-giant");
    for (const id of ["caveman", "shaman"])
      expect(unitPortrait(id).key).toBe(`portrait-dinosaur-${id}`);
  });

  it("uses a different sprite for every creature", () => {
    const keys = [
      ...FACTION_CREATURES,
      ...MVP_NEUTRALS,
      ...NEUTRALS,
      ...SEA_CREATURES.map(([id]) => id),
    ].map((id) => unitArt(id).key);
    expect(new Set(keys).size).toBe(keys.length);
  });

  it("gives every hero class a mounted map sprite and a portrait", () => {
    for (const id of HERO_CLASSES) {
      expect({ id, art: hasHeroArt(id) }).toEqual({ id, art: true });
      const hero = heroArt(id);
      expect(HERO_ASSETS).toContain(hero);
      expect([hero.w, hero.h, hero.sizeClass]).toEqual([72, 88, "large"]);
      expect(heroPortrait(id).key).toBe(`portrait-${hero.key}`);
    }
    expect(heroArt("chieftain").key).toBe("dinosaur-chieftain");
  });

  it("gives each of the 48 named heroes a portrait of their own", () => {
    expect(NAMED_HEROES).toHaveLength(48);
    const keys = new Set<string>();
    for (const def of NAMED_HEROES) {
      expect({ id: def.id, own: hasNamedHeroPortrait(def.id) }).toEqual({
        id: def.id,
        own: true,
      });
      const portrait = namedHeroPortrait(def.id);
      expect(portrait).toBe(assetByKey(portrait.key));
      expect([portrait.w, portrait.h, portrait.unit]).toEqual([
        48,
        48,
        heroArt(def.heroClass).key,
      ]);
      expect(portrait.key).not.toBe(heroPortrait(def.heroClass).key);
      expect(existsSync(join(PUBLIC, portrait.path)), portrait.path).toBe(true);
      keys.add(portrait.key);
    }
    expect(keys.size).toBe(48);
  });

  it("gives each named hero a large painting and a face cut from it (bead bzc.295)", () => {
    const keys = new Set<string>();
    for (const { id, heroClass } of NAMED_HEROES)
      for (const [kind, w, h] of [
        ["large", 160, 192],
        ["face", 96, 96],
      ] as const) {
        const asset = assetByKey(`portrait-${kind}-${id}`);
        expect(asset).toMatchObject({
          path: `assets/portraits/${kind}/named-${id}.png`,
          w,
          h,
          category: "portrait",
          unit: heroArt(heroClass).key,
        });
        expect(existsSync(join(PUBLIC, asset.path)), asset.path).toBe(true);
        keys.add(asset.key);
      }
    expect(keys.size).toBe(2 * 48);
  });

  it.each([
    ["Candy Kingdom", CANDY_NAMED_HEROES],
    ["Deepforge", DWARVES_NAMED_HEROES],
    ["Lost World", LOST_WORLD_NAMED_HEROES],
  ] as const)(
    "gives the eight %s heroes portraits of their own",
    (_, heroes) => {
      const keys = new Set<string>();
      for (const [id, heroClass] of heroes) {
        expect({ id, own: hasNamedHeroPortrait(id) }).toEqual({
          id,
          own: true,
        });
        const portrait = namedHeroPortrait(id, heroClass);
        expect(portrait).toBe(assetByKey(portrait.key));
        expect([portrait.w, portrait.h, portrait.unit]).toEqual([
          48,
          48,
          heroArt(heroClass).key,
        ]);
        expect(portrait.key).not.toBe(heroPortrait(heroClass).key);
        expect(existsSync(join(PUBLIC, portrait.path)), portrait.path).toBe(
          true,
        );
        keys.add(portrait.key);
      }
      expect(keys.size).toBe(8);
    },
  );

  it("falls back to the class portrait for heroes without their own", () => {
    // A retired MVP stand-in Chieftain (FACTION_LOST_WORLD 8) that an old
    // save keeps has no bust of its own.
    for (const id of RETIRED_HERO_IDS) {
      expect(hasNamedHeroPortrait(id)).toBe(false);
      expect(namedHeroPortrait(id, "chieftain").key).toBe(
        heroPortrait("chieftain").key,
      );
    }
    expect(namedHeroPortrait("no-such-hero", "chieftain").key).toBe(
      heroPortrait("chieftain").key,
    );
    expect(namedHeroPortrait("no-such-hero", "revenant").key).toBe(
      heroPortrait("revenant").key,
    );
    expect(namedHeroPortrait("no-such-hero").key).toBe(
      heroPortrait(PLACEHOLDER_HERO).key,
    );
    expect(namedHeroPortrait("toString").key).toBe(
      heroPortrait(PLACEHOLDER_HERO).key,
    );
  });

  it("points every table entry at a real asset", () => {
    for (const key of Object.values(CREATURE_ART))
      expect(
        UNIT_ASSETS.some((u) => u.key === key),
        key,
      ).toBe(true);
    for (const key of Object.values(HERO_CLASS_ART))
      expect(
        HERO_ASSETS.some((u) => u.key === key),
        key,
      ).toBe(true);
    expect(assetByKey(PLACEHOLDER_UNIT).category).toBe("unit");
    expect(assetByKey(PLACEHOLDER_HERO).category).toBe("unit");
  });

  it("normalises names and falls back to a placeholder", () => {
    expect(artId("Man-at-Arms")).toBe("man-at-arms");
    expect(artId("late_king")).toBe("late-king");
    expect(artId(" Knight Errant ")).toBe("knight-errant");
    expect(unitArt("Man-at-Arms").key).toBe("swordsman");
    expect(heroArt("Knight Errant").key).toBe("hero-knight-errant");
    expect(hasUnitArt("no-such-creature")).toBe(false);
    expect(unitArt("no-such-creature").key).toBe(PLACEHOLDER_UNIT);
    expect(unitArt("toString").key).toBe(PLACEHOLDER_UNIT);
    expect(hasHeroArt("no-such-class")).toBe(false);
    expect(heroArt("no-such-class").key).toBe(PLACEHOLDER_HERO);
  });

  it("seats every new sprite on its canvas", () => {
    for (const unit of [...UNIT_ASSETS, ...HERO_ASSETS]) {
      const { feet, w, h } = unit;
      expect(feet.contactY, unit.key).toBeGreaterThan(h / 2);
      expect(feet.contactY, unit.key).toBeLessThanOrEqual(h);
      expect(feet.footLeft, unit.key).toBeLessThan(feet.footRight);
      expect(feet.baseRight, unit.key).toBeLessThanOrEqual(w);
    }
  });
});

describe("painted hero portraits (beads bzc.295, bzc.297)", () => {
  it("finds every named hero's painting and its face", () => {
    for (const { id, heroClass } of NAMED_HEROES) {
      const large = heroPicture(id, "large", heroClass);
      expect(large, id).toMatchObject({
        key: `portrait-large-${id}`,
        w: 160,
        h: 192,
      });
      const face = heroPicture(id, "face", heroClass);
      expect(face, id).toMatchObject({
        key: `portrait-face-${id}`,
        w: 96,
        h: 96,
      });
    }
  });

  it("falls back to the class portrait for an unnamed hero", () => {
    for (const size of ["large", "face"] as const)
      expect(heroPicture("nobody", size, "warlord").key).toBe(
        heroPortrait("warlord").key,
      );
  });
});
