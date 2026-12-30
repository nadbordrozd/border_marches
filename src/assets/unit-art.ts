/**
 * Art lookups by game id (bead border_marches-bzc.14): the battle and map
 * sprite of a creature, the map sprite of a hero class, and their 48x48
 * portraits. Ids are the kebab-case of the names in docs/design (`squire`,
 * `man-at-arms`, `late-king`, `knight-errant`); {@link artId} also accepts
 * display names and snake_case. An id with no art resolves to a placeholder
 * instead of throwing, so new content can ship before its art.
 *
 * Which sprite each id uses, new or reused, is recorded in
 * docs/art/V02_UNIT_ART.md. The 48 named heroes have their own portraits
 * (beads border_marches-bzc.29 and bzc.295): {@link heroPicture} for the
 * painted ones the screens show, {@link namedHeroPortrait} for the 48 px one.
 */
import { findHeroDef } from "../data/players.ts";
import { assetByKey, HERO_ASSETS, UNIT_ASSETS } from "./manifest";
import type { PortraitAsset, UnitAsset } from "./manifest";
import { artMissing } from "./missing-art.ts";
import {
  NAMED_HERO_FACE_PORTRAITS,
  NAMED_HERO_LARGE_PORTRAITS,
  NAMED_HERO_PORTRAITS,
} from "./v02-units";

/** Creature id -> UNIT_ASSETS key. */
export const CREATURE_ART: Readonly<Record<string, string>> = {
  // The Lost World (FACTION_LOST_WORLD.md section 10.2, bead bzc.213): the
  // Caveman in a leopard skin, the T-Rex on the giant canvas, the rest reused.
  caveman: "dinosaur-caveman",
  spitter: "dinosaur-spitter",
  raptor: "dinosaur-raptor",
  shaman: "dinosaur-shaman",
  triceratops: "dinosaur-triceratops",
  "t-rex": "dinosaur-t-rex-giant",
  // The Realm (docs/design/FACTION_HUMANS.md section 10).
  squire: "human-squire",
  longbowman: "marksman",
  "man-at-arms": "swordsman",
  friar: "human-friar",
  knight: "knight",
  dragonslayer: "human-dragonslayer",
  // The Restless (FACTION_UNDEAD.md section 10).
  skeleton: "undead-skeleton",
  ghoul: "undead-ghoul",
  banshee: "undead-banshee",
  gravecaller: "undead-necromancer",
  vampire: "undead-vampire",
  "late-king": "undead-late-king",
  // The Goblin Horde (FACTION_GOBLINS.md section 10).
  goblin: "goblin-goblin",
  "bomb-chucker": "goblin-bomb-chucker",
  "wolf-rider": "goblin-wolf-rider",
  boomshaman: "goblin-boomshaman",
  ogre: "goblin-ogre",
  "orc-warboss": "goblin-orc-warboss-giant",
  // The Candy Kingdom (FACTION_CANDY.md section 10.2).
  "gingerbread-man": "candy-gingerbread-man",
  "peppermint-archer": "candy-peppermint-archer",
  "taffy-wrangler": "candy-taffy-wrangler",
  sugarplum: "candy-sugarplum",
  "gummy-bear": "candy-gummy-bear",
  "rock-candy-dragon": "candy-rock-candy-dragon",
  // The Deepforge (FACTION_DWARVES.md section 10.2).
  tinker: "dwarves-tinker",
  "rivet-gunner": "dwarves-rivet-gunner",
  gyrocopter: "dwarves-gyrocopter",
  mortar: "dwarves-mortar",
  "steam-tank": "dwarves-steam-tank",
  ironclad: "dwarves-ironclad",
  // The MVP neutrals that are not faction units (src/data/neutrals.ts).
  "orc-brute": "goblin-orc-brute",
  troll: "goblin-troll",
  // Strays and caretakers (CONTENT_CREATURES.md section 1).
  bellhop: "stray-bellhop",
  "whipping-boy": "stray-whipping-boy",
  gremlin: "cult-imp",
  lamplighter: "stray-lamplighter",
  newsie: "stray-newsie",
  notary: "stray-notary",
  crooner: "stray-crooner",
  "bog-leech": "cult-tentacle",
  "loan-shark": "stray-loan-shark",
  winder: "dwarf-clockwork-gunner",
  groundskeeper: "stray-groundskeeper",
  rigger: "dwarf-engineer",
  gumshoe: "stray-gumshoe",
  "deep-sea-diver": "stray-deep-sea-diver",
  sexton: "stray-sexton",
  "lagoon-lurker": "cult-frog-unit",
  "fire-eater": "stray-fire-eater",
  "rime-walrus": "ice-folk-walrus",
  "tin-titan": "dwarf-brass-titan",
  "prize-pumpkin": "stray-prize-pumpkin",
  "beanstalk-giant": "stray-beanstalk-giant",
  // Summons (CONTENT_CREATURES.md section 4).
  seedling: "stray-seedling",
  shade: "stray-shade",
  // Sea guardians and the Conch of the Deep's summon (NAVAL.md sections 4
  // and 10.2, bead bzc.157).
  jellyfish: "sea-jellyfish",
  "drowned-sailor": "sea-drowned-sailor",
  "giant-crab": "sea-giant-crab",
  corsair: "sea-corsair",
  siren: "sea-siren",
  hammerhead: "sea-hammerhead",
  "sea-serpent": "sea-sea-serpent",
  kraken: "sea-kraken",
  "hermit-crab": "sea-hermit-crab",
};

/** Hero class id -> HERO_ASSETS key (adventure-map sprite). */
export const HERO_CLASS_ART: Readonly<Record<string, string>> = {
  chieftain: "dinosaur-chieftain",
  "knight-errant": "hero-knight-errant",
  enchanter: "hero-enchanter",
  revenant: "hero-revenant",
  mortician: "hero-mortician",
  warlord: "hero-warlord",
  weatherwitch: "hero-weatherwitch",
  // The Candy Kingdom (FACTION_CANDY.md section 10.2, bead bzc.113).
  nutcracker: "hero-nutcracker",
  confectioner: "hero-confectioner",
  // The Deepforge (FACTION_DWARVES.md section 10.2, bead bzc.132).
  thane: "hero-thane",
  artificer: "hero-artificer",
  // The Lost World (FACTION_LOST_WORLD.md section 10.2, bead bzc.214).
  beastcaller: "hero-beastcaller",
};

/** Drawn for a creature id with no art: a featureless shadow spirit. */
export const PLACEHOLDER_UNIT = "stray-shade";
/**
 * Drawn for a hero class with no art: the Knight Errant, the first class of
 * the default faction (src/data/defaults.ts).
 */
export const PLACEHOLDER_HERO = "hero-knight-errant";

/** "Man-at-Arms", "man_at_arms" and "man-at-arms" all give "man-at-arms". */
export function artId(id: string): string {
  return id
    .trim()
    .toLowerCase()
    .replace(/['’]/g, "")
    .replace(/[\s_]+/g, "-");
}

const UNITS = new Map(UNIT_ASSETS.map((asset) => [asset.key, asset]));
const HEROES = new Map(HERO_ASSETS.map((asset) => [asset.key, asset]));

function lookup(
  table: Readonly<Record<string, string>>,
  id: string,
): string | undefined {
  const key = artId(id);
  return Object.hasOwn(table, key) ? table[key] : undefined;
}

/** True when the creature id has its own sprite (not the placeholder). */
export function hasUnitArt(creatureId: string): boolean {
  const key = lookup(CREATURE_ART, creatureId);
  return key !== undefined && UNITS.has(key);
}

/** True when the hero class id has its own map sprite. */
export function hasHeroArt(classId: string): boolean {
  const key = lookup(HERO_CLASS_ART, classId);
  return key !== undefined && HEROES.has(key);
}

/** The battle and map sprite of a creature; the placeholder when unknown. */
export function unitArt(creatureId: string): UnitAsset {
  const key = lookup(CREATURE_ART, creatureId);
  const own = key === undefined ? undefined : UNITS.get(key);
  if (own !== undefined) return own;
  artMissing(`creature ${creatureId}`);
  return UNITS.get(PLACEHOLDER_UNIT) as UnitAsset;
}

/** The adventure-map sprite of a hero class; the placeholder when unknown. */
export function heroArt(classId: string): UnitAsset {
  const key = lookup(HERO_CLASS_ART, classId);
  const own = key === undefined ? undefined : HEROES.get(key);
  if (own !== undefined) return own;
  artMissing(`hero class "${classId}"`);
  return HEROES.get(PLACEHOLDER_HERO) as UnitAsset;
}

/** The 48x48 portrait of a creature (the placeholder's when unknown). */
export function unitPortrait(creatureId: string): PortraitAsset {
  return assetByKey(unitArt(creatureId).portrait) as PortraitAsset;
}

/** The 48x48 portrait of a hero class (the placeholder's when unknown). */
export function heroPortrait(classId: string): PortraitAsset {
  return assetByKey(heroArt(classId).portrait) as PortraitAsset;
}

const NAMED = new Map(
  NAMED_HERO_PORTRAITS.map((asset) => [
    asset.key.slice("portrait-named-".length),
    asset,
  ]),
);

/** True when the named hero (by definition id) has its own portrait. */
export function hasNamedHeroPortrait(heroId: string): boolean {
  return NAMED.has(artId(heroId));
}

/**
 * The 48x48 portrait of a named hero by its definition id (`cuthbert`, a
 * hero's `defId`). A hero without its own portrait shows its class
 * portrait: `heroClass` when given, else the class of its definition, else
 * the placeholder hero's.
 */
export function namedHeroPortrait(
  heroId: string,
  heroClass?: string,
): PortraitAsset {
  const own = NAMED.get(artId(heroId));
  if (own !== undefined) return own;
  return heroPortrait(heroClass ?? findHeroDef(heroId)?.heroClass ?? "");
}

/** `large`: the painting, 160x192; `face`: its 96x96 crop. */
export type HeroPictureSize = "large" | "face";

const PAINTED: Readonly<
  Record<HeroPictureSize, ReadonlyMap<string, PortraitAsset>>
> = {
  large: new Map(
    NAMED_HERO_LARGE_PORTRAITS.map((a) => [
      a.key.slice("portrait-large-".length),
      a,
    ]),
  ),
  face: new Map(
    NAMED_HERO_FACE_PORTRAITS.map((a) => [
      a.key.slice("portrait-face-".length),
      a,
    ]),
  ),
};

/**
 * The painted portrait of a named hero (bead border_marches-bzc.295), whole
 * or the face alone; the 48x48 portrait of its class when it has none (an
 * unnamed hero): a caller sizes the box, not the picture.
 */
export function heroPicture(
  heroId: string,
  size: HeroPictureSize,
  heroClass?: string,
): PortraitAsset {
  return (
    PAINTED[size].get(artId(heroId)) ?? namedHeroPortrait(heroId, heroClass)
  );
}
