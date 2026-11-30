/**
 * Upgrading saved states to the current shape (save v4).
 *
 * - v1 (the one-player MVP) -> v2: one Chieftain, the player's towns and
 *   the Warlord's Hold become a one-player multi-player game whose goal is
 *   still the Hold (the "capture-towns" scenario), with the hero named
 *   from the roster and the taverns drawn.
 * - v2 -> v3 (heroes v2, RULES_V2 3 and 4): every hero gains Power and
 *   Lore from its class, full mana, its starting skills and pages, empty
 *   worn slots and scroll case; its old opaque artifact ids that name a
 *   known artifact go to the backpack (others are dropped). Level and XP
 *   are kept; a hero whose XP passes more levels on the new curve gains
 *   them with its next XP.
 * - v3 -> v4 (map objects, bead bzc.13): the state gains `sites` (map
 *   object memory, empty) and every hero `buffs` (none) and `stablesUntil`
 *   (0). The saved map's objects are kept as they are.
 *
 * Fix-ups every version gets on load, in place: renamed Drill flags
 * ({@link renameDrillFlags}) and the Lost World's rebuild
 * ({@link migrateLostWorld}).
 *
 * Pure: the input is not modified.
 */
import { findArtifact } from "../../data/artifacts.ts";
import { getHeroClass } from "../../data/classes.ts";
import { townTree } from "../../data/factions.ts";
import {
  findHeroDef,
  HERO_ROSTER,
  playerColour,
  RETIRED_HERO_IDS,
  rosterFor,
} from "../../data/players.ts";
import { emptyWorn } from "./artifacts.ts";
import { maxMana, movementPoints } from "./effects.ts";
import {
  drawFromPool,
  refreshTaverns,
  startingPages,
  startingSkills,
} from "./players.ts";
import { createRng, deriveSeed } from "../rng.ts";
import type { GameState, HeroState, PlayerState } from "./types.ts";

/** A v2 hero as saved (fields v3 added are missing). */
export type V2Hero = Omit<
  HeroState,
  | "power"
  | "lore"
  | "mana"
  | "levelUpStep"
  | "redraw"
  | "skills"
  | "feats"
  | "pages"
  | "scrolls"
  | "worn"
  | "backpack"
  | "nextBattle"
  | "mpDebt"
> & { artifacts?: string[] };

/** A v2 state as saved. */
export type V2State = Omit<GameState, "heroes"> & { heroes: V2Hero[] };

/** A v1 state as saved by the MVP (only the fields this reads). */
interface V1State extends Omit<
  GameState,
  "currentPlayer" | "players" | "heroes" | "pool" | "scenario"
> {
  players: Array<Pick<PlayerState, "id" | "resources" | "explored">>;
  heroes: Array<Omit<V2Hero, "defId" | "name" | "artifacts">>;
}

/** The v3 hero for a v2 hero. */
export function upgradeV2Hero(h: V2Hero): HeroState {
  const def = findHeroDef(h.defId) ?? {
    id: h.defId,
    name: h.name,
    heroClass: h.heroClass,
    faction: getHeroClass(h.heroClass).faction,
  };
  const cls = getHeroClass(h.heroClass);
  const { artifacts, ...rest } = h;
  const hero: HeroState = {
    ...rest,
    army: h.army.map((s) => (s === null ? null : { ...s })),
    power: cls.stats.power,
    lore: cls.stats.lore,
    mana: 0,
    levelUpStep: "skill",
    redraw: false,
    skills: startingSkills(def),
    feats: [],
    pages: startingPages(def),
    scrolls: [],
    worn: emptyWorn(),
    backpack: (artifacts ?? []).filter((id) => findArtifact(id) !== undefined),
    nextBattle: [],
    mpDebt: 0,
    buffs: [],
    stablesUntil: 0,
  };
  hero.mana = maxMana(hero);
  hero.maxMp = movementPoints(hero);
  return hero;
}

/** A v3 state as saved (no map object memory, no site buffs). */
export type V3State = Omit<GameState, "heroes" | "sites"> & {
  heroes: Array<Omit<HeroState, "buffs" | "stablesUntil">>;
  sites?: GameState["sites"];
};

/** The v4 state for a v3 state. */
export function upgradeV3State(v3: V3State): GameState {
  return {
    ...v3,
    sites: v3.sites ?? {},
    heroes: v3.heroes.map((h) => ({
      ...h,
      buffs: (h as Partial<HeroState>).buffs ?? [],
      stablesUntil: (h as Partial<HeroState>).stablesUntil ?? 0,
    })),
  };
}

/** The current state for a v2 state. */
export function upgradeV2State(v2: V2State): GameState {
  return upgradeV3State({ ...v2, heroes: v2.heroes.map(upgradeV2Hero) });
}

/** The v2 state for a v1 one-player state. Throws on several players. */
function upgradeV1ToV2(v1: V1State): V2State {
  if (v1.players.length !== 1) {
    throw new Error("a v1 save holds exactly one player");
  }
  const state: V2State = {
    ...v1,
    currentPlayer: v1.players[0]?.id ?? 0,
    players: v1.players.map((p) => ({
      id: p.id,
      kind: "human",
      faction: "lost-world",
      colour: playerColour(p.id).id,
      resources: { ...p.resources },
      explored: [...p.explored],
      eliminated: false,
      townlessDays: 0,
      tavern: { offer: [], retreated: [] },
    })),
    heroes: [],
    // A v1 player plays the Lost World: the pool of a Lost World game.
    pool: rosterFor(["lost-world"]),
    scenario: null,
    towns: Object.fromEntries(
      Object.entries(v1.towns).map(([id, t]) => [id, { ...t }]),
    ),
  };
  for (const hero of v1.heroes) {
    const rng = createRng(deriveSeed(v1.seed, "start-hero", hero.owner));
    const defId = drawFromPool(
      state as unknown as GameState,
      rng,
      "lost-world",
    );
    const def = HERO_ROSTER.find((h) => h.id === defId);
    state.heroes.push({
      ...hero,
      army: hero.army.map((s) => (s === null ? null : { ...s })),
      defId: def?.id ?? "chieftain",
      name: def?.name ?? "Chieftain",
      artifacts: [],
    });
  }
  const holds = Object.values(state.towns).filter((t) => t.isHold);
  if (holds.length > 0) {
    state.scenario = { kind: "capture-towns", townIds: holds.map((t) => t.id) };
  }
  return state;
}

/** The current (v3) state for a v1 one-player state. */
export function upgradeV1State(v1: V1State): GameState {
  const state = upgradeV2State(upgradeV1ToV2(v1));
  refreshTaverns(state);
  return state;
}

/**
 * Drill flags whose town building now teaches another Drill (CREATURES_V3
 * plan items 5 to 9). The building keeps its id, so a player who built it
 * holds the old flag.
 */
export const RENAMED_DRILL_FLAGS: Readonly<Record<string, string>> = {
  "longbowman:pin-down": "longbowman:double-shot",
  "skeleton:spare-parts": "skeleton:well-stitched",
  "vampire:mesmerise": "vampire:charm",
  "goblin:mob": "goblin:sharp-sticks",
  "taffy-wrangler:long-pull": "taffy-wrangler:tight-knot",
  "tinker:salvage": "tinker:full-toolbox",
  "mortar:incendiary-shells": "mortar:armour-piercing",
};

/** Gives every player the new Drill for each old flag it holds, in place. */
export function renameDrillFlags(state: GameState): void {
  for (const player of state.players) {
    if (player.drills === undefined) continue;
    player.drills = [
      ...new Set(player.drills.map((f) => RENAMED_DRILL_FLAGS[f] ?? f)),
    ];
  }
}

/** The MVP Lost World buildings the Big Rock renamed (FACTION_LOST_WORLD 9). */
export const RENAMED_LOST_WORLD_BUILDINGS: Readonly<Record<string, string>> = {
  palisade: "fort-1",
};

/**
 * The Lost World's rebuild (FACTION_LOST_WORLD 9 and 8, bead bzc.212), in
 * place:
 *
 * - MVP towns: the Palisade becomes the Log Palisade (Fort 1); the
 *   Stockade retires and its building is dropped (the Hot Springs is the
 *   tree's growth building now). Buildings the Big Rock does not have are
 *   dropped; the rest keep the tree's order.
 * - Retired stand-in heroes (`tharn`, `bresha`, ...): they leave the pool
 *   and the tavern offers. One on the map (or waiting after a retreat)
 *   becomes the first Lost World named hero of its class that no hero of
 *   the game holds, taking that hero's name; with none free it keeps its
 *   id and name, without a specialty, and never returns to the pool.
 */
export function migrateLostWorld(state: GameState): void {
  const tree = townTree("lost-world");
  if (tree !== undefined) {
    for (const town of Object.values(state.towns)) {
      if (town.faction !== "lost-world") continue;
      const renamed = new Set(
        town.buildings.map((b) => RENAMED_LOST_WORLD_BUILDINGS[b] ?? b),
      );
      town.buildings = tree.order.filter((b) => renamed.has(b));
    }
  }
  const retired = new Set(RETIRED_HERO_IDS);
  state.pool = state.pool.filter((id) => !retired.has(id));
  for (const p of state.players)
    p.tavern.offer = p.tavern.offer.map((id) =>
      id !== null && retired.has(id) ? null : id,
    );
  for (const hero of state.heroes) {
    if (!retired.has(hero.defId)) continue;
    const held = new Set([
      ...state.heroes.map((h) => h.defId),
      ...state.players.flatMap((p) => p.tavern.offer),
    ]);
    const free = HERO_ROSTER.find(
      (d) =>
        d.faction === "lost-world" &&
        d.heroClass === hero.heroClass &&
        !held.has(d.id),
    );
    if (free === undefined) continue;
    hero.defId = free.id;
    hero.name = free.name;
    state.pool = state.pool.filter((id) => id !== free.id);
  }
}
