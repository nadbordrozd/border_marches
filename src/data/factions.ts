/**
 * Factions and their towns: the registry the new-game setup, the town rules
 * and the hero pool read (RULES_V2 5.1, 5.5).
 *
 * Each faction supplies a {@link TownTreeDef} (its buildings in display
 * order, start buildings, dwellings, halls and fort levels), its hero
 * classes, town names, birthright and magic leanings. The v0.2 factions
 * are the Realm (humans), the Restless (undead) and the Goblin Horde
 * (goblins), joined by the Candy Kingdom (candy, FACTION_CANDY.md) and the
 * Deepforge (dwarves, FACTION_DWARVES.md); the Lost World
 * (FACTION_LOST_WORLD.md) has its data and rules but is not playable until
 * its integration bead.
 */
import {
  BIG_ROCK_TREE,
  CHURCHYARD_TREE,
  CONFECTIONERY_TREE,
  REALM_TREE,
  STEAMWORKS_TREE,
  WARCAMP_TREE,
} from "./factionTowns.ts";
import type { School } from "../core/battle/types.ts";
import type {
  BuildingDef,
  BuildingId,
  CreatureId,
  FactionId,
} from "./types.ts";

/** A faction's town: the building tree and what a neutral town holds. */
export interface TownTreeDef {
  /** Every building of the tree, keyed by id. */
  buildings: Readonly<Record<BuildingId, BuildingDef>>;
  /** Display order (halls, fort, economy, dwellings by tier). */
  order: readonly BuildingId[];
  /** Garrison of a neutral town of this faction (RULES_V2 5.5). */
  neutralGarrison: ReadonlyArray<{ creature: CreatureId; count: number }>;
  /** Names given to towns of this faction, in order of use. */
  townNames: readonly string[];
  /** Town art family in the asset manifest (TOWN_ASSETS faction). */
  art: string;
}

/**
 * A faction's birthright (RULES_V2 3.8): an ability every native stack
 * gains at deployment, and/or a battle-start effect run for its army.
 */
export interface BirthrightDef {
  name: string;
  text: string;
  ability?: string;
  startRule?: string;
}

export interface FactionDef {
  id: FactionId;
  name: string;
  /** One line for the setup screen. */
  blurb: string;
  /** False for factions that cannot be picked in setup. */
  available: boolean;
  /** Hero class ids (src/data/hero.ts); the first is the default. */
  heroClasses: readonly string[];
  town: TownTreeDef | null;
  /** Flag colour of the faction (the faction document). */
  colour?: string;
  birthright?: BirthrightDef;
  /** Magic school weights 0..4 (RULES_V2 2.9) and the guild cap. */
  schools?: Readonly<Record<School, number>>;
  guildCap?: number;
}

export const LOST_WORLD_TOWN: TownTreeDef = {
  ...BIG_ROCK_TREE,
  neutralGarrison: [
    { creature: "caveman", count: 20 },
    { creature: "spitter", count: 7 },
  ],
  townNames: ["Stonejaw", "Ashfern", "Tuskridge", "Emberfen", "Bonehollow"],
  art: "dinosaur",
};

export const REALM_TOWN: TownTreeDef = {
  ...REALM_TREE,
  neutralGarrison: [
    { creature: "squire", count: 16 },
    { creature: "longbowman", count: 7 },
  ],
  townNames: ["Oathmere", "Kingsbridge", "Lancefold", "Brightwater", "Tilting"],
  // The MVP camp family, a fallback only: v0.2 towns draw townArt (bzc.15).
  art: "dinosaur",
};

export const CHURCHYARD_TOWN: TownTreeDef = {
  ...CHURCHYARD_TREE,
  neutralGarrison: [
    { creature: "skeleton", count: 21 },
    { creature: "ghoul", count: 7 },
  ],
  townNames: [
    "Lychgate",
    "Mourning Hill",
    "Yewdown",
    "Saint Elsewhere",
    "Gloam",
  ],
  // The MVP camp family, a fallback only: v0.2 towns draw townArt (bzc.15).
  art: "goblin",
};

export const WARCAMP_TOWN: TownTreeDef = {
  ...WARCAMP_TREE,
  neutralGarrison: [
    { creature: "goblin", count: 28 },
    { creature: "bomb-chucker", count: 7 },
  ],
  townNames: ["Grabbit", "Snotgully", "Boomtown", "Krak's Heap", "Muckmire"],
  art: "goblin",
};

export const CONFECTIONERY_TOWN: TownTreeDef = {
  ...CONFECTIONERY_TREE,
  neutralGarrison: [
    { creature: "gingerbread-man", count: 20 },
    { creature: "peppermint-archer", count: 7 },
  ],
  townNames: [
    "Sugarloaf",
    "Toffee Hollow",
    "Marzipan Mews",
    "Fudgecombe",
    "Gumdrop Green",
  ],
  // The MVP camp family, a fallback only: Candy towns draw townArt (bzc.114).
  art: "dinosaur",
};

export const STEAMWORKS_TOWN: TownTreeDef = {
  ...STEAMWORKS_TREE,
  neutralGarrison: [
    { creature: "tinker", count: 19 },
    { creature: "rivet-gunner", count: 7 },
  ],
  townNames: [
    "Kettlehold",
    "Cogsdeep",
    "Brassbottom",
    "Rivetrock",
    "Old Smokestack",
  ],
  // The MVP camp family, a fallback only: Deepforge towns draw townArt
  // (bzc.133).
  art: "dinosaur",
};

export const FACTIONS: readonly FactionDef[] = [
  {
    id: "humans",
    name: "The Realm",
    blurb:
      "Storybook chivalry: stand shoulder to shoulder behind the Shield Wall; knights charge, longbows cover.",
    available: true,
    heroClasses: ["knight-errant", "enchanter"],
    town: REALM_TOWN,
    colour: "#2f6fd0",
    birthright: {
      name: "Shield Wall",
      text: "+3 Defense for each Realm stack next to it (at most +6).",
      ability: "shield-wall",
    },
    schools: { bloom: 3, accord: 4, clock: 2, hush: 0, storm: 1 },
    guildCap: 4,
  },
  {
    id: "undead",
    name: "The Restless",
    blurb:
      "Graveyard comedy: once a battle a wiped-out stack gets up again, and what rose stays yours.",
    available: true,
    heroClasses: ["revenant", "mortician"],
    town: CHURCHYARD_TOWN,
    colour: "#7a4fb5",
    birthright: {
      name: "Rise Again",
      text: "Once a battle, gets up after dying with a third of its health, and stays.",
      ability: "rise-again",
    },
    schools: { bloom: 0, accord: 1, clock: 3, hush: 4, storm: 2 },
    guildCap: 5,
  },
  {
    id: "goblins",
    name: "The Goblin Horde",
    blurb:
      "All pile on: natives hit harder for every goblin beside the target, and most of the bombs miss each other.",
    available: true,
    heroClasses: ["warlord", "weatherwitch"],
    town: WARCAMP_TOWN,
    colour: "#5fa52a",
    birthright: {
      name: "Gang Up",
      text: "+3 Attack for each other goblin stack next to the target (at most +9).",
      ability: "gang-up",
    },
    schools: { bloom: 4, accord: 0, clock: 2, hush: 2, storm: 2 },
    guildCap: 3,
  },
  {
    id: "candy",
    name: "The Candy Kingdom",
    blurb:
      "Come in and stay: every native touch leaves the enemy Stuck, gingerbread runs back home, and the dragon breathes through two at once.",
    available: true,
    heroClasses: ["nutcracker", "confectioner"],
    town: CONFECTIONERY_TOWN,
    colour: "#e2589b",
    birthright: {
      name: "Sticky",
      text: "What it hits in melee cannot walk until the end of the next round.",
      ability: "sticky",
    },
    schools: { bloom: 1, accord: 3, clock: 4, hush: 2, storm: 0 },
    guildCap: 4,
  },
  {
    id: "dwarves",
    name: "The Deepforge",
    blurb:
      "Stand still and let it build: natives stoke when they Defend and strike with the steam, mortars burst among the enemy, tinkers patch the machines.",
    available: true,
    heroClasses: ["thane", "artificer"],
    town: STEAMWORKS_TOWN,
    colour: "#3aa38f",
    birthright: {
      name: "Stoke",
      text: "Defend to build steam: the next blow hits 50% harder per Defend, up to 150%.",
      ability: "stoke",
    },
    schools: { bloom: 1, accord: 0, clock: 2, hush: 3, storm: 4 },
    guildCap: 4,
  },
  {
    id: "lost-world",
    name: "The Lost World",
    blurb:
      "Never stand still: natives hit hardest at the end of a run; cavemen open with spears, spitters blind, raptors pounce, the T-Rex roars.",
    // Playable from the integration bead (FACTION_LOST_WORLD 14, bead 6).
    available: false,
    heroClasses: ["chieftain", "beastcaller"],
    town: LOST_WORLD_TOWN,
    colour: "#fe7500",
    birthright: {
      name: "Running Start",
      text: "+2 Attack for each hex it runs before a melee attack (at most +8).",
      ability: "running-start",
    },
    schools: { bloom: 4, accord: 3, clock: 0, hush: 1, storm: 2 },
    guildCap: 4,
  },
];

/** The faction record, or undefined for "neutral" and unknown ids. */
export function findFaction(id: string): FactionDef | undefined {
  return FACTIONS.find((f) => f.id === id);
}

/** The faction's birthright, if any. */
export function birthrightOf(faction: string): BirthrightDef | undefined {
  return findFaction(faction)?.birthright;
}

/** Factions a player may pick now. */
export function playableFactions(): FactionDef[] {
  return FACTIONS.filter((f) => f.available && f.town !== null);
}

/** The faction's town tree, or undefined when it has none (yet). */
export function townTree(faction: string): TownTreeDef | undefined {
  return findFaction(faction)?.town ?? undefined;
}

/** A building of a faction's tree, or undefined. */
export function buildingDef(
  faction: string,
  building: BuildingId,
): BuildingDef | undefined {
  const tree = townTree(faction);
  if (tree === undefined || !Object.hasOwn(tree.buildings, building)) {
    return undefined;
  }
  return tree.buildings[building];
}

/** Defense bonus of each fort level (RULES_V2 5.5). */
export const FORT_DEFENSE: readonly number[] = [0, 2, 4, 6];

/** Tower Harm at fort level 3: 20 + 10 x dwellings built (RULES_V2 5.5). */
export const TOWER_BASE_HARM = 20;
export const TOWER_HARM_PER_DWELLING = 10;
