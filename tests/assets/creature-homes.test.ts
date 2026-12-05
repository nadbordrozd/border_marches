/**
 * Bead border_marches-bzc.248: every creature's native landscape, the land
 * its picture stands in on the hero sheet, the town and the meeting.
 */
import { describe, expect, it } from "vitest";
import { BATTLE_SCENERY } from "../../src/assets/battle-scenery.ts";
import {
  FACTION_HOME,
  STRAY_PICK,
  creatureHome,
} from "../../src/assets/creature-homes.ts";
import { CREATURES } from "../../src/data/creatures.ts";
import { STRAY_HOMES } from "../../src/data/strays.ts";
import type { StrayCreatureId } from "../../src/data/types.ts";
import {
  BACKDROP_H,
  BACKDROP_HORIZON,
  BACKDROP_W,
  backdropDecals,
  backdropSides,
} from "../../src/ui/creature-backdrop.ts";
import { ARMY_GROUND_Y } from "../../src/ui/hero-screen.ts";

/** The pinned table: land -> creatures, in CREATURES order. */
const HOMES: Readonly<Record<string, readonly string[]>> = {
  // The Realm, and the strays of the green country.
  grass: [
    "squire",
    "longbowman",
    "man-at-arms",
    "friar",
    "knight",
    "dragonslayer",
    "bellhop",
    "whipping-boy",
    "newsie",
    "notary",
    "crooner",
    "gumshoe",
    "prize-pumpkin",
    "beanstalk-giant",
  ],
  // The Restless on the dead land.
  wasteland: [
    "skeleton",
    "ghoul",
    "banshee",
    "gravecaller",
    "vampire",
    "late-king",
    "sexton",
  ],
  // The Horde and its kin.
  badlands: [
    "goblin",
    "bomb-chucker",
    "wolf-rider",
    "orc-brute",
    "ogre",
    "orc-warboss",
    "boomshaman",
    "gremlin",
    "rigger",
    "tin-titan",
  ],
  frosting: [
    "gingerbread-man",
    "peppermint-archer",
    "taffy-wrangler",
    "sugarplum",
    "gummy-bear",
    "rock-candy-dragon",
  ],
  volcanic: [
    "tinker",
    "rivet-gunner",
    "gyrocopter",
    "mortar",
    "steam-tank",
    "ironclad",
    "fire-eater",
  ],
  jungle: [
    "caveman",
    "spitter",
    "raptor",
    "shaman",
    "triceratops",
    "t-rex",
    "groundskeeper",
  ],
  swamp: ["troll", "bog-leech", "lagoon-lurker"],
  steppe: ["lamplighter", "loan-shark", "winder"],
  snow: ["rime-walrus"],
  sea: [
    "deep-sea-diver",
    "jellyfish",
    "drowned-sailor",
    "giant-crab",
    "corsair",
    "siren",
    "hammerhead",
    "sea-serpent",
    "kraken",
  ],
};

describe("creature homes", () => {
  it("pins every creature's land", () => {
    const by: Record<string, string[]> = {};
    for (const id of Object.keys(CREATURES))
      (by[creatureHome(id)] ??= []).push(id);
    for (const ids of Object.values(by)) ids.sort();
    const want = Object.fromEntries(
      Object.entries(HOMES).map(([land, ids]) => [land, [...ids].sort()]),
    );
    expect(by).toEqual(want);
  });

  it("gives each faction its heroes' native terrain", () => {
    expect(FACTION_HOME).toEqual({
      humans: "grass",
      undead: "wasteland",
      goblins: "badlands",
      candy: "frosting",
      dwarves: "volcanic",
      "lost-world": "jungle",
    });
    for (const def of Object.values(CREATURES)) {
      const home = FACTION_HOME[def.faction];
      if (home !== undefined) expect(creatureHome(def.id)).toBe(home);
    }
  });

  it("picks a stray's land from its own home list", () => {
    for (const [id, land] of Object.entries(STRAY_PICK)) {
      const own = STRAY_HOMES[id as StrayCreatureId].terrain;
      // The sea is a swimmer's home (its sea guard row, NAVAL.md 4.4).
      if (land !== "sea") expect(own).toContain(land);
    }
  });

  it("has a painted scene for every land in use", () => {
    for (const land of Object.keys(HOMES))
      if (land !== "sea") expect(BATTLE_SCENERY).toHaveProperty(land);
  });

  it("falls back to grass for an unknown id", () => {
    expect(creatureHome("no-such-creature")).toBe("grass");
  });
});

describe("backdrop layout", () => {
  it("puts the horizon above the slot's ground line", () => {
    expect(BACKDROP_H).toBe(118);
    expect(BACKDROP_HORIZON).toBeLessThan(ARMY_GROUND_Y - 20);
  });

  it("strews decals on the ground, inside the picture", () => {
    const spots = backdropDecals(7, 5);
    expect(spots.length).toBeGreaterThan(4);
    for (const s of spots) {
      expect(s.y).toBeGreaterThan(BACKDROP_HORIZON);
      expect(s.y).toBeLessThan(BACKDROP_H);
      expect(s.x).toBeGreaterThanOrEqual(0);
      expect(s.x).toBeLessThan(BACKDROP_W);
      expect(s.index).toBeLessThan(5);
    }
    expect(backdropDecals(7, 0)).toEqual([]);
  });

  it("stands side pieces away from the middle, low ones only", () => {
    const spots = backdropSides(3, [40, 90, 30]);
    expect(spots).toHaveLength(4);
    for (const s of spots) {
      expect([0, 2]).toContain(s.index);
      expect(Math.abs(s.x - BACKDROP_W / 2)).toBeGreaterThan(70);
    }
    expect(backdropSides(3, [90])).toEqual([]);
  });
});
