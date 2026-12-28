/**
 * Players, the tavern and the named-hero roster (RULES_V2 5.1, 5.4, 5.9).
 *
 * The roster is the named heroes of every faction (four per class,
 * src/data/classes.ts). Every faction is playable since the Lost World's
 * integration bead (bzc.217); a faction that is not would add its heroes
 * to a game's pool only when a player plays it.
 */
import { NAMED_HEROES } from "./classes.ts";
import { findFaction } from "./factions.ts";
import type { Specialty } from "./classes.ts";
import type { FactionId } from "./types.ts";

export const MIN_PLAYERS = 2;
export const MAX_PLAYERS = 4;
/** Heroes a player may have on the map (RULES_V2 5.1). */
export const MAX_HEROES = 8;
/** Tavern hire price in gold (RULES_V2 5.4). */
export const HIRE_COST = 2500;
/** Heroes on each player's tavern offer. */
export const TAVERN_OFFER_SIZE = 2;
/** Weekly refreshes a retreated hero stays on its owner's offer. */
export const RETREAT_OFFER_REFRESHES = 2;
/** Days without a town that eliminate a player (RULES_V2 5.9). */
export const TOWNLESS_DAYS_LIMIT = 7;

export interface PlayerColourDef {
  id: string;
  name: string;
  /** Flag colour on the map and in the interface. */
  hex: string;
}

/** Player colours by player index. */
export const PLAYER_COLOURS: readonly PlayerColourDef[] = [
  { id: "red", name: "Red", hex: "#d8402f" },
  { id: "blue", name: "Blue", hex: "#3a6fd8" },
  { id: "green", name: "Green", hex: "#3fa34a" },
  { id: "purple", name: "Purple", hex: "#9a4fc9" },
];

export function playerColour(index: number): PlayerColourDef {
  return (
    PLAYER_COLOURS[index % PLAYER_COLOURS.length] ??
    (PLAYER_COLOURS[0] as PlayerColourDef)
  );
}

/** A named hero that can be on the map or in the pool. */
export interface HeroDef {
  id: string;
  name: string;
  /** Hero class id (src/data/hero.ts). */
  heroClass: string;
  faction: FactionId;
  /** One specialty of RULES_V2 3.7 (src/data/classes.ts). */
  specialty?: Specialty;
  /** The specialty's own name and the hero's story (src/data/hero-lore.ts). */
  special?: string;
  bio?: string;
}

/** Every named hero (four per class, src/data/classes.ts). */
export const HERO_ROSTER: readonly HeroDef[] = [...NAMED_HEROES];

/**
 * The eight MVP stand-in Chieftains that retired with the Lost World's
 * named heroes (FACTION_LOST_WORLD 8); old saves still name them
 * (core/game/migrate.ts).
 */
export const RETIRED_HERO_IDS: readonly string[] = [
  "tharn",
  "bresha",
  "kael",
  "rurik",
  "hagg",
  "brak",
  "senn",
  "varga",
];

/**
 * The pool of a new game: every hero of a playable faction, and those of
 * a faction that is not only when a player plays it.
 */
export function rosterFor(factions: readonly FactionId[]): string[] {
  return HERO_ROSTER.filter(
    (h) =>
      findFaction(h.faction)?.available === true ||
      factions.includes(h.faction),
  ).map((h) => h.id);
}

export function findHeroDef(id: string): HeroDef | undefined {
  return HERO_ROSTER.find((h) => h.id === id);
}
