/**
 * Unit and hero sprites of the v0.2 factions and neutrals (bead
 * border_marches-bzc.14, docs/art/V02_UNIT_ART.md), spread into UNIT_ASSETS
 * and HERO_ASSETS by manifest.ts; look them up by game id with
 * `unitArt` / `heroArt` in unit-art.ts.
 *
 * Two kinds of file, as in the rest of the manifest:
 *
 * - byte-identical Pulp Wars imports (provenance table in
 *   docs/art/IMPORTED_FROM_PULP_WARS.md), with the feet Pulp Wars measured
 *   and its class-default anchors (the Ghoul's is its own);
 * - studio outputs of the sets `faction-units`, `strays` and `class-heroes`,
 *   whose feet were measured by art/review/measure-units.mjs (the Pulp Wars
 *   rule) and whose anchor is the class default (w / 2, h - 40).
 *
 * Every unit has a 48x48 portrait at assets/portraits/<key>.png: the Pulp
 * Wars portrait for imports, a generated bust for heroes, and a 1:1
 * head-and-shoulders crop of the sprite's master for the new creatures.
 */
import type {
  Point,
  PortraitAsset,
  UnitAsset,
  UnitArtFaction,
  UnitFeet,
} from "./manifest";

type Row = readonly [
  key: string,
  faction: UnitArtFaction,
  w: number,
  h: number,
  feet: readonly [number, number, number, number, number],
  anchor?: Point,
];

function sizeClass(w: number): UnitAsset["sizeClass"] {
  return w >= 88 ? "giant" : w >= 72 ? "large" : "standard";
}

function toAsset([key, faction, w, h, f, anchor]: Row): UnitAsset {
  const feet: UnitFeet = {
    contactY: f[0],
    footLeft: f[1],
    footRight: f[2],
    baseLeft: f[3],
    baseRight: f[4],
  };
  return {
    key,
    path: `assets/units/${key}.png`,
    w,
    h,
    category: "unit",
    faction,
    sizeClass: sizeClass(w),
    anchor: anchor ?? { x: w / 2, y: h - 40 },
    feet,
    portrait: `portrait-${key}`,
  };
}

/** [key, faction, w, h, [contactY, footL, footR, baseL, baseR], anchor?] */
const UNIT_ROWS: readonly Row[] = [
  // The Realm: Pulp Wars Human (crimson heraldic) imports.
  ["marksman", "human", 56, 80, [76, 11, 39, 2, 43]],
  ["swordsman", "human", 56, 80, [66, 13, 36, 4, 39]],
  ["knight", "human", 72, 88, [83, 38, 46, 14, 53]],
  // The Realm: new (set faction-units).
  ["human-squire", "human", 56, 80, [76, 12, 38, 7, 49]],
  ["human-friar", "human", 56, 80, [78, 7, 48, 4, 49]],
  ["human-dragonslayer", "human", 88, 104, [99, 23, 66, 8, 67]],
  // The Restless: imports (skeleton and vampire were imported by xaj.4).
  ["undead-ghoul", "undead", 72, 88, [83, 10, 22, 6, 48]],
  ["undead-banshee", "undead", 56, 80, [69, 19, 31, 3, 37]],
  ["undead-necromancer", "undead", 56, 80, [67, 10, 38, 3, 38]],
  // The Restless: new.
  ["undead-late-king", "undead", 88, 104, [97, 49, 64, 18, 78]],
  // The Goblin Horde: new (the other five were imported by xaj.4).
  ["goblin-boomshaman", "goblin", 56, 80, [72, 14, 32, 7, 47]],
  // The Orc Warboss redrawn at the tier 6 canvas (bead bzc.29).
  ["goblin-orc-warboss-giant", "goblin", 88, 104, [90, 24, 37, 7, 61]],
  // The Candy Kingdom: new (set faction-units, bead bzc.112). The Gingerbread
  // Man is a small take padded into 56x80; the Sugarplum hovers.
  ["candy-gingerbread-man", "candy", 56, 80, [73, 9, 41, 8, 41]],
  ["candy-peppermint-archer", "candy", 56, 80, [75, 14, 35, 13, 44]],
  ["candy-taffy-wrangler", "candy", 56, 80, [68, 12, 47, 1, 53]],
  ["candy-sugarplum", "candy", 56, 80, [68, 17, 28, 7, 40]],
  ["candy-gummy-bear", "candy", 72, 88, [82, 15, 47, 11, 52]],
  ["candy-rock-candy-dragon", "candy", 88, 104, [95, 32, 63, 17, 69]],
  // The Deepforge: new (set faction-units, bead bzc.131). The Tinker is a
  // small take padded into 56x80; the Gyrocopter hovers.
  ["dwarves-tinker", "dwarves", 56, 80, [69, 17, 25, 11, 39]],
  ["dwarves-rivet-gunner", "dwarves", 56, 80, [75, 11, 23, 10, 41]],
  ["dwarves-gyrocopter", "dwarves", 56, 80, [68, 18, 29, 10, 45]],
  ["dwarves-mortar", "dwarves", 56, 80, [77, 30, 38, 7, 47]],
  ["dwarves-steam-tank", "dwarves", 72, 88, [87, 18, 37, 6, 67]],
  ["dwarves-ironclad", "dwarves", 88, 104, [91, 29, 44, 13, 72]],
  // The Lost World: the T-Rex redrawn at the tier 6 canvas, facing right
  // (set faction-units, bead bzc.213, FACTION_LOST_WORLD 10.2); the imported
  // 72x88 dinosaur-t-rex stays registered. The other five creatures keep
  // their manifest.ts sprites.
  ["dinosaur-t-rex-giant", "dinosaur", 88, 104, [95, 24, 42, 23, 70]],
  // Strays and caretakers: imports from other Pulp Wars rosters.
  ["cult-imp", "neutral", 56, 80, [72, 12, 20, 12, 47]],
  ["cult-tentacle", "neutral", 56, 80, [76, 11, 44, 2, 53]],
  ["cult-frog-unit", "neutral", 56, 80, [64, 7, 47, 2, 49]],
  ["dwarf-clockwork-gunner", "neutral", 56, 80, [71, 13, 42, 7, 43]],
  ["dwarf-engineer", "neutral", 56, 80, [76, 14, 41, 12, 50]],
  ["dwarf-brass-titan", "neutral", 88, 104, [95, 24, 40, 5, 70]],
  ["ice-folk-walrus", "neutral", 56, 80, [70, 25, 49, 2, 55]],
  // Strays, caretakers and summons: new (set strays). Small takes are padded
  // bottom-centred into 56x80; the Shade hovers (its tail is its contact).
  ["stray-bellhop", "neutral", 56, 80, [74, 22, 41, 7, 42]],
  ["stray-whipping-boy", "neutral", 56, 80, [68, 18, 41, 14, 47]],
  ["stray-lamplighter", "neutral", 56, 80, [75, 10, 40, 3, 41]],
  ["stray-newsie", "neutral", 56, 80, [72, 18, 36, 10, 37]],
  ["stray-notary", "neutral", 56, 80, [78, 8, 43, 0, 43]],
  ["stray-crooner", "neutral", 56, 80, [76, 17, 44, 16, 44]],
  ["stray-loan-shark", "neutral", 56, 80, [69, 4, 26, 4, 37]],
  ["stray-groundskeeper", "neutral", 56, 80, [68, 6, 37, 6, 40]],
  ["stray-gumshoe", "neutral", 56, 80, [77, 15, 37, 9, 39]],
  ["stray-deep-sea-diver", "neutral", 56, 80, [77, 8, 41, 7, 41]],
  ["stray-sexton", "neutral", 56, 80, [75, 9, 39, 6, 40]],
  ["stray-fire-eater", "neutral", 56, 80, [70, 11, 35, 5, 35]],
  ["stray-prize-pumpkin", "neutral", 72, 88, [80, 18, 60, 17, 60]],
  ["stray-beanstalk-giant", "neutral", 88, 104, [96, 26, 65, 16, 66]],
  ["stray-seedling", "neutral", 56, 80, [77, 19, 38, 10, 43]],
  ["stray-shade", "neutral", 56, 80, [60, 12, 36, 9, 44]],
  // Sea guardians and the summoned Hermit Crab: new (set sea-units, bead
  // bzc.157, docs/design/NAVAL.md section 10.2). The Jellyfish, the Giant
  // Crab and the Hermit Crab are small takes padded bottom-centred into
  // 56x80; no water is baked in (the battle code draws the waterline).
  ["sea-jellyfish", "neutral", 56, 80, [75, 3, 35, 3, 40]],
  ["sea-drowned-sailor", "neutral", 56, 80, [77, 14, 42, 4, 44]],
  ["sea-giant-crab", "neutral", 56, 80, [77, 8, 43, 2, 49]],
  ["sea-corsair", "neutral", 56, 80, [75, 11, 39, 11, 39]],
  ["sea-siren", "neutral", 56, 80, [75, 6, 39, 2, 44]],
  ["sea-hammerhead", "neutral", 56, 80, [72, 21, 35, 11, 39]],
  ["sea-sea-serpent", "neutral", 72, 88, [82, 19, 53, 9, 58]],
  ["sea-kraken", "neutral", 88, 104, [88, 39, 68, 13, 79]],
  ["sea-hermit-crab", "neutral", 56, 80, [75, 17, 40, 12, 46]],
];

/** Hero class map sprites (set class-heroes), all mounted, 72x88. */
const HERO_ROWS: readonly Row[] = [
  ["hero-knight-errant", "human", 72, 88, [81, 35, 49, 12, 49]],
  ["hero-enchanter", "human", 72, 88, [83, 41, 48, 16, 56]],
  ["hero-revenant", "undead", 72, 88, [87, 38, 46, 14, 57]],
  ["hero-mortician", "undead", 72, 88, [86, 33, 44, 18, 62]],
  ["hero-warlord", "goblin", 72, 88, [86, 15, 55, 14, 65]],
  ["hero-weatherwitch", "goblin", 72, 88, [84, 39, 52, 20, 58]],
  // The Candy Kingdom (bead bzc.113): on a rocking horse and a marzipan pig.
  ["hero-nutcracker", "candy", 72, 88, [86, 28, 45, 17, 59]],
  ["hero-confectioner", "candy", 72, 88, [86, 33, 53, 8, 61]],
  // The Deepforge (bead bzc.132): on a clockwork ram and a walking kettle.
  ["hero-thane", "dwarves", 72, 88, [84, 35, 43, 13, 63]],
  ["hero-artificer", "dwarves", 72, 88, [85, 24, 52, 16, 53]],
  // The Lost World (bead bzc.214): the Beastcaller on a little stegosaurus.
  ["hero-beastcaller", "dinosaur", 72, 88, [79, 19, 55, 12, 64]],
];

export const V02_UNIT_ASSETS: readonly UnitAsset[] = UNIT_ROWS.map(toAsset);
export const V02_HERO_ASSETS: readonly UnitAsset[] = HERO_ROWS.map(toAsset);

/**
 * The named heroes' own 48x48 portraits (set named-heroes, beads
 * border_marches-bzc.29 and, Candy, bzc.113; Deepforge bzc.132; Lost
 * World bzc.214): [named hero id, its class's
 * map sprite key]. Each
 * keeps its class costume and is drawn as its own person; look them up with
 * `namedHeroPortrait` in unit-art.ts.
 */
const NAMED_HERO_ROWS: readonly (readonly [heroId: string, unit: string])[] = [
  // The Realm.
  ["cuthbert", "hero-knight-errant"],
  ["wat", "hero-knight-errant"],
  ["ysolde", "hero-knight-errant"],
  ["aldous", "hero-knight-errant"],
  ["wilhelmina", "hero-enchanter"],
  ["tobias", "hero-enchanter"],
  ["rosamund", "hero-enchanter"],
  ["maud", "hero-enchanter"],
  // The Restless.
  ["mortimer", "hero-revenant"],
  ["agatha", "hero-revenant"],
  ["bartholomew", "hero-revenant"],
  ["jeb", "hero-revenant"],
  ["graves", "hero-mortician"],
  ["ophelia", "hero-mortician"],
  ["ignatius", "hero-mortician"],
  ["hester", "hero-mortician"],
  // The Goblin Horde.
  ["grukk", "hero-warlord"],
  ["olga", "hero-warlord"],
  ["skarn", "hero-warlord"],
  ["nix", "hero-warlord"],
  ["squall", "hero-weatherwitch"],
  ["zizzik", "hero-weatherwitch"],
  ["snagga", "hero-weatherwitch"],
  ["pim", "hero-weatherwitch"],
  // The Candy Kingdom (bead bzc.113; ids from FACTION_CANDY.md section 8).
  ["kernel", "hero-nutcracker"],
  ["brittle", "hero-nutcracker"],
  ["walnut", "hero-nutcracker"],
  ["humbug", "hero-nutcracker"],
  ["praline", "hero-confectioner"],
  ["treacle", "hero-confectioner"],
  ["fondant", "hero-confectioner"],
  ["gingersnap", "hero-confectioner"],
  // The Deepforge (bead bzc.132; ids from FACTION_DWARVES.md section 8).
  ["brakka", "hero-thane"],
  ["gristle", "hero-thane"],
  ["hilde", "hero-thane"],
  ["dunstan", "hero-thane"],
  ["mags", "hero-artificer"],
  ["silas", "hero-artificer"],
  ["valvina", "hero-artificer"],
  ["nell", "hero-artificer"],
  // The Lost World (bead bzc.214; ids from FACTION_LOST_WORLD.md section 8).
  ["grok", "dinosaur-chieftain"],
  ["mogra", "dinosaur-chieftain"],
  ["ula", "dinosaur-chieftain"],
  ["tusk", "dinosaur-chieftain"],
  ["ysra", "hero-beastcaller"],
  ["dura", "hero-beastcaller"],
  ["orla", "hero-beastcaller"],
  ["imra", "hero-beastcaller"],
];

/** Portrait key of a named hero's own portrait. */
export function namedPortraitKey(heroId: string): string {
  return `portrait-named-${heroId}`;
}

export const NAMED_HERO_PORTRAITS: readonly PortraitAsset[] =
  NAMED_HERO_ROWS.map(([heroId, unit]) => ({
    key: namedPortraitKey(heroId),
    path: `assets/portraits/named-${heroId}.png`,
    w: 48,
    h: 48,
    category: "portrait",
    unit,
  }));

/**
 * The named heroes' large painted portraits (set hero-portraits, bead
 * border_marches-bzc.295; docs/art/classes/portraits.md): 160 x 192, a full
 * picture with a background of its own. No screen preloads them: load one
 * when it is shown.
 */
export const NAMED_HERO_LARGE_PORTRAITS: readonly PortraitAsset[] =
  NAMED_HERO_ROWS.map(([heroId, unit]) => ({
    key: `portrait-large-${heroId}`,
    path: `assets/portraits/large/named-${heroId}.png`,
    w: 160,
    h: 192,
    category: "portrait",
    unit,
  }));

/**
 * The faces of the same pictures: 96 x 96 of their own pixels, for a 48 px
 * slot (one art pixel per device pixel on a 2x screen).
 */
export const NAMED_HERO_FACE_PORTRAITS: readonly PortraitAsset[] =
  NAMED_HERO_ROWS.map(([heroId, unit]) => ({
    key: `portrait-face-${heroId}`,
    path: `assets/portraits/face/named-${heroId}.png`,
    w: 96,
    h: 96,
    category: "portrait",
    unit,
  }));
