/**
 * Building the initial game state from a generated (or fixture) map.
 *
 * Map object conventions read here (on top of the map contract):
 * - town: `data.owner` is a player index or null. An owned town gets its
 *   player's faction tree and start buildings. A neutral town whose
 *   `data.faction` has a town tree is a neutral faction town, garrisoned by
 *   `data.garrison` (`[{ creature, count }]`) or the tree's default. Any
 *   other neutral town is the **Warlord's Hold**: no tree, garrisoned by
 *   HOLD_GARRISON. `data.hold` (map generator v2) says which outright:
 *   `true` is the Hold whatever its faction, `false` a neutral town (its
 *   `data.start` marks an open player start). Optional `data.name` (string)
 *   names the town.
 *   An owned town with `data.home` keeps its own `data.faction` and starts
 *   with a hero of that faction standing in it (bead bzc.289).
 * - hero-start: the start hero of `data.player`; it stands in the gate of
 *   the player's town beside it ({@link startCell}, bead bzc.321.11).
 * - monster: `data.creature` must be a creature id from src/data (any
 *   creature); `data.count` >= 1. A stated guard (`data.roll`, and
 *   `data.guardRoll` or `data.garrisonRoll` of banks and towns; bead
 *   bzc.184, map/guard-roll.ts) is rolled here from the game's seed.
 * - mine: `data.resource`.
 * - pickup: `{ resource, amount }`, or a treasure chest with
 *   `data.chest === true` (no resource needed).
 *
 * With `options.players` the map is first given exactly that many starts
 * ({@link prepareStarts}); without it, the map's own starts decide the
 * players (player 0 human, the rest AI). A player's index is its seat: its
 * colour and its start on the map. The human may hold any seat (bead
 * bzc.292). A player that `options.players` does not give a faction plays
 * the one its town on the map names (bead bzc.172), else
 * {@link DEFAULT_FACTION} (the Realm); "random" is drawn from the seed
 * ({@link resolveFactions}).
 */
import { getCreature, isCreatureId } from "../../data/creatures.ts";
import { DEFAULT_FACTION } from "../../data/defaults.ts";
import { STARTING_RESOURCES, RESOURCE_IDS } from "../../data/economy.ts";
import { playableFactions, townTree } from "../../data/factions.ts";
import { KEYSTONE_ITEM } from "../../data/factionTowns.ts";
import { HOLD_GARRISON, HOLD_NAME } from "../../data/neutrals.ts";
import { findHeroDef, playerColour, rosterFor } from "../../data/players.ts";
import type { CreatureId, FactionId, ResourceId } from "../../data/types.ts";
import { sizeFirstFights } from "../map/first-fight-size.ts";
import { rollGuards } from "../map/guard-roll.ts";
import type { GameMap, MapObject } from "../map/types.ts";
import { createRng, deriveSeed } from "../rng.ts";
import { HARBOUR_SHIPYARD } from "../../data/naval.ts";
import { fixDailyMaxima, isNavalMap, settleNavalState } from "./naval.ts";
import { giveArtifact } from "./artifacts.ts";
import { drawFromPool, newHeroState, refreshTaverns } from "./players.ts";
import { builtStock } from "./progression.ts";
import { mineResourceOf } from "./site-state.ts";
import { isHomeTown, prepareStarts, startCell } from "./starts.ts";
import { addToArmy, emptyArmy, revealAll } from "./state.ts";
import type {
  GameState,
  HeroState,
  MonsterState,
  PlayerKind,
  PlayerState,
  TownState,
} from "./types.ts";

export type PickupInfo =
  | { type: "resource"; resource: ResourceId; amount: number }
  | { type: "chest" };

/** One player of a new game, by index: its seat (RULES_V2 5.1). */
export interface PlayerSetup {
  kind: PlayerKind;
  faction: FactionId;
}

/** A seat as the setup screen gives it: its faction may still be drawn. */
export interface SeatSetup {
  kind: PlayerKind;
  faction: FactionId | "random";
}

export interface NewGameOptions {
  /** Feeds battle, tavern and hero seeds (default: the map's seed). */
  seed?: number;
  /** One to four players; see the module comment. */
  players?: readonly SeatSetup[];
}

/**
 * The players with every "random" faction drawn from the game's seed, in
 * seat order: one that no other player has, while any is left.
 */
export function resolveFactions(
  players: readonly SeatSetup[],
  seed: number,
): PlayerSetup[] {
  const playable = playableFactions().map((f) => f.id);
  const taken = new Set(players.map((p) => p.faction));
  return players.map(({ kind, faction }, seat) => {
    if (faction !== "random") return { kind, faction };
    const free = playable.filter((f) => !taken.has(f));
    const rng = createRng(deriveSeed(seed, "random-faction", seat));
    const drawn = rng.pick(free.length > 0 ? free : playable);
    taken.add(drawn);
    return { kind, faction: drawn };
  });
}

function isResourceId(value: unknown): value is ResourceId {
  return (
    typeof value === "string" &&
    (RESOURCE_IDS as readonly string[]).includes(value)
  );
}

/** What a pickup object gives; throws on malformed data. */
export function pickupInfo(obj: MapObject): PickupInfo {
  if (obj.data["chest"] === true) return { type: "chest" };
  const { resource, amount } = obj.data;
  if (!isResourceId(resource) || typeof amount !== "number" || amount < 0) {
    throw new Error(`pickup ${obj.id}: bad data`);
  }
  return { type: "resource", resource, amount };
}

function townOwner(obj: MapObject): number | null {
  const owner = obj.data["owner"];
  if (owner === null || owner === undefined) return null;
  if (typeof owner !== "number" || !Number.isInteger(owner) || owner < 0) {
    throw new Error(`town ${obj.id}: bad owner`);
  }
  return owner;
}

/**
 * A new town of a faction with its start buildings, stocked dwellings and
 * an empty garrison. Throws when the faction has no town tree.
 */
export function newFactionTown(
  id: string,
  faction: FactionId,
  owner: number | null,
  name: string,
): TownState {
  const tree = townTree(faction);
  if (tree === undefined) throw new Error(`faction ${faction} has no towns`);
  const town: TownState = {
    id,
    owner,
    faction,
    isHold: false,
    name,
    buildings: tree.order.filter((b) => tree.buildings[b]?.startBuilt === true),
    builtToday: false,
    dwellings: {},
    garrison: emptyArmy(),
  };
  for (const b of town.buildings) {
    const creature = tree.buildings[b]?.dwelling;
    if (creature === undefined) continue;
    const g = builtStock(getCreature(creature).growth, false);
    town.dwellings[creature] = { available: g.added, remainder: g.remainder };
  }
  return town;
}

/**
 * An Islands map's start town begins with its Shipyard built (NAVAL 8.4,
 * bead bzc.155): the generator marks it `data.shipyard`. Only on a naval
 * map, and only when the faction's tree has a Shipyard.
 */
function withShipyard(map: GameMap, obj: MapObject, town: TownState): void {
  if (obj.data["shipyard"] !== true || !isNavalMap(map)) return;
  const tree = townTree(town.faction);
  if (tree?.buildings[HARBOUR_SHIPYARD] === undefined) return;
  if (!town.buildings.includes(HARBOUR_SHIPYARD))
    town.buildings.push(HARBOUR_SHIPYARD);
}

/**
 * The militia a player's starting town begins with (RULES_V2 5.5): one
 * week's growth of its tier-1 dwelling plus half a week's growth (rounded
 * down) of its tier-2 dwelling, the faction's own creatures, for the
 * dwellings the town has built. On top of the dwelling stock.
 */
export function startingMilitia(
  town: TownState,
): Array<{ creature: CreatureId; count: number }> {
  const tree = townTree(town.faction);
  if (tree === undefined) return [];
  const out: Array<{ creature: CreatureId; count: number }> = [];
  for (const [tier, share] of [
    [1, 1],
    [2, 0.5],
  ] as const) {
    const creature = town.buildings
      .map((b) => tree.buildings[b]?.dwelling)
      .find((c) => c !== undefined && getCreature(c).tier === tier);
    if (creature === undefined) continue;
    const count = Math.floor(getCreature(creature).growth * share);
    if (count > 0) out.push({ creature, count });
  }
  return out;
}

/** A new Lost World town with its start buildings and stocked dwellings. */
export function newLostWorldTown(
  id: string,
  owner: number | null,
  name: string,
): TownState {
  return newFactionTown(id, "lost-world", owner, name);
}

function newHold(id: string, name: string): TownState {
  const garrison = emptyArmy();
  HOLD_GARRISON.forEach((s, i) => {
    garrison[i] = { creature: s.creature, count: s.count };
  });
  return {
    id,
    owner: null,
    faction: "neutral",
    isHold: true,
    name,
    buildings: [],
    builtToday: false,
    dwellings: {},
    garrison,
  };
}

function garrisonData(
  obj: MapObject,
): Array<{ creature: CreatureId; count: number }> | null {
  const raw = obj.data["garrison"];
  if (!Array.isArray(raw)) return null;
  return raw.map((s: unknown) => {
    const { creature, count } = (s ?? {}) as Record<string, unknown>;
    if (
      !isCreatureId(creature) ||
      typeof count !== "number" ||
      !Number.isInteger(count) ||
      count < 1
    ) {
      throw new Error(`town ${obj.id}: bad garrison`);
    }
    return { creature, count };
  });
}

/** Player indices a map starts (hero starts and owned towns). */
function mapPlayers(map: GameMap): number[] {
  const ids = new Set<number>();
  for (const obj of map.objects) {
    if (obj.kind === "hero-start") {
      const p = obj.data["player"];
      if (typeof p !== "number" || !Number.isInteger(p)) {
        throw new Error(`hero-start ${obj.id}: bad player`);
      }
      ids.add(p);
    } else if (obj.kind === "town") {
      const owner = townOwner(obj);
      if (owner !== null) ids.add(owner);
    }
  }
  return [...ids].sort((a, b) => a - b);
}

/**
 * The faction the map gives a player: that of its first town with a
 * playable one (a `home` town keeps its own whoever owns it, so it says
 * nothing about its owner). Undefined when the map leaves it open.
 */
function mapFaction(map: GameMap, player: number): FactionId | undefined {
  for (const obj of map.objects) {
    if (obj.kind !== "town" || isHomeTown(obj)) continue;
    if (townOwner(obj) !== player) continue;
    const faction = obj.data["faction"];
    if (typeof faction === "string" && townTree(faction) !== undefined)
      return faction as FactionId;
  }
  return undefined;
}

/**
 * The initial state for a map. `options` may be a seed (the MVP
 * signature). Throws when the map has no hero start for player 0, a
 * faction has no town data, or objects have bad data.
 */
export function newGame(
  sourceMap: GameMap,
  options: number | NewGameOptions = {},
): GameState {
  const opts: NewGameOptions =
    typeof options === "number" ? { seed: options } : options;
  const seed = (opts.seed ?? sourceMap.seed) >>> 0;
  // Stated guards (a named map's, bead bzc.184) take their creatures from
  // this game's seed.
  const rolled = rollGuards(
    opts.players === undefined
      ? sourceMap
      : prepareStarts(sourceMap, opts.players.length),
    seed,
  );
  const ids = mapPlayers(rolled);
  const given =
    opts.players === undefined
      ? undefined
      : resolveFactions(opts.players, seed);
  const setups = new Map<number, PlayerSetup>();
  ids.forEach((id) => {
    setups.set(id, {
      kind: id === 0 ? "human" : "ai",
      faction: mapFaction(rolled, id) ?? DEFAULT_FACTION,
      ...given?.[id],
    });
  });
  for (const [id, setup] of setups) {
    if (townTree(setup.faction) === undefined) {
      throw new Error(`player ${id}: faction ${setup.faction} is not playable`);
    }
  }

  // Every seat's faction is known now, a drawn one too: each start's first
  // fights take the size its own army pays about a tenth for (bzc.325.5).
  const map = sizeFirstFights(rolled, (townId) => {
    const town = rolled.objects.find((o) => o.id === townId);
    const owner = town === undefined ? null : townOwner(town);
    return owner === null ? undefined : setups.get(owner)?.faction;
  });

  const players: PlayerState[] = ids.map((id) => {
    const setup = setups.get(id) as PlayerSetup;
    return {
      id,
      kind: setup.kind,
      faction: setup.faction,
      colour: playerColour(id).id,
      resources: {
        ...(id === 0 && map.demo !== undefined
          ? map.demo.treasury
          : STARTING_RESOURCES),
      },
      // A demo map lies open: nothing to explore.
      explored: new Array<boolean>(map.width * map.height).fill(
        id === 0 && map.demo !== undefined,
      ),
      eliminated: false,
      townlessDays: 0,
      tavern: { offer: [], retreated: [] },
      drills: [],
    };
  });
  const state: GameState = {
    map,
    seed,
    day: 1,
    status: "playing",
    currentPlayer: ids[0] ?? 0,
    players,
    heroes: [],
    pool: rosterFor(players.map((p) => p.faction)),
    scenario: null,
    towns: {},
    mines: {},
    collected: [],
    monsters: {},
    pendingBattle: null,
    battles: 0,
    sites: {},
  };

  const heroes: HeroState[] = [];
  const startHero = (
    id: string,
    player: number,
    faction: FactionId,
    at: { readonly x: number; readonly y: number },
    ...labels: string[]
  ): HeroState => {
    const rng = createRng(deriveSeed(seed, "start-hero", player, ...labels));
    const defId = drawFromPool(state, rng, faction);
    const def = defId === null ? undefined : findHeroDef(defId);
    if (def === undefined) throw new Error("the hero roster is empty");
    const hero = newHeroState(id, def, player, at.x, at.y);
    heroes.push(hero);
    return hero;
  };
  const namesUsed = new Map<string, number>();
  const townName = (faction: FactionId, obj: MapObject): string => {
    if (typeof obj.data["name"] === "string") return obj.data["name"];
    const names = townTree(faction)?.townNames ?? ["Town"];
    const n = namesUsed.get(faction) ?? 0;
    namesUsed.set(faction, n + 1);
    const base = names[n % names.length] ?? "Town";
    return n < names.length
      ? base
      : `${base} ${Math.floor(n / names.length) + 1}`;
  };

  for (const obj of map.objects) {
    switch (obj.kind) {
      case "hero-start": {
        const player = obj.data["player"] as number;
        const setup = setups.get(player) as PlayerSetup;
        startHero(
          `hero-${player}`,
          player,
          setup.faction,
          startCell(map.objects, obj),
        );
        break;
      }
      case "town": {
        const owner = townOwner(obj);
        const faction = obj.data["faction"];
        if (owner !== null) {
          const home = isHomeTown(obj);
          const f = home
            ? (faction as FactionId)
            : (setups.get(owner) as PlayerSetup).faction;
          const town = newFactionTown(obj.id, f, owner, townName(f, obj));
          withShipyard(map, obj, town);
          // A player's starting town begins with a militia (RULES_V2 5.5).
          for (const s of startingMilitia(town)) {
            addToArmy(town.garrison, s.creature, s.count);
          }
          state.towns[obj.id] = town;
          if (home) {
            const hero = startHero(`hero-${obj.id}`, owner, f, obj, obj.id);
            // A demo's towns can raise their Keystone building too.
            if (map.demo !== undefined) giveArtifact(hero, KEYSTONE_ITEM);
          }
        } else if (
          obj.data["hold"] !== true &&
          typeof faction === "string" &&
          townTree(faction) !== undefined
        ) {
          const f = faction as FactionId;
          const town = newFactionTown(obj.id, f, null, townName(f, obj));
          withShipyard(map, obj, town);
          const garrison = garrisonData(obj) ?? townTree(f)?.neutralGarrison;
          for (const s of garrison ?? []) {
            addToArmy(town.garrison, s.creature, s.count);
          }
          state.towns[obj.id] = town;
        } else {
          state.towns[obj.id] = newHold(
            obj.id,
            typeof obj.data["name"] === "string" ? obj.data["name"] : HOLD_NAME,
          );
        }
        break;
      }
      case "mine": {
        // A sea producer names its resource by its type (bead bzc.151).
        const resource = mineResourceOf(obj);
        if (resource === undefined || !isResourceId(resource)) {
          throw new Error(`mine ${obj.id}: bad resource`);
        }
        state.mines[obj.id] = { id: obj.id, resource, owner: null };
        break;
      }
      case "monster": {
        const { creature, count } = obj.data;
        if (!isCreatureId(creature)) {
          throw new Error(
            `monster ${obj.id}: unknown creature "${String(creature)}"`,
          );
        }
        if (
          typeof count !== "number" ||
          !Number.isInteger(count) ||
          count < 1
        ) {
          throw new Error(`monster ${obj.id}: bad count`);
        }
        const m: MonsterState = {
          id: obj.id,
          creature,
          count,
          x: obj.x,
          y: obj.y,
        };
        state.monsters[obj.id] = m;
        break;
      }
      case "pickup":
        pickupInfo(obj);
        break;
    }
  }
  if (!heroes.some((h) => h.owner === 0)) {
    throw new Error("map has no hero start for player 0");
  }
  // By player; among a player's home heroes its own faction's comes first
  // (the game opens on the first hero).
  const stranger = (h: HeroState): number =>
    findHeroDef(h.defId)?.faction === setups.get(h.owner)?.faction ? 0 : 1;
  state.heroes = heroes.sort(
    (a, b) => a.owner - b.owner || stranger(a) - stranger(b),
  );

  const holds = Object.values(state.towns).filter((t) => t.isHold);
  if (map.demo === undefined && players.length === 1 && holds.length > 0) {
    state.scenario = { kind: "capture-towns", townIds: holds.map((t) => t.id) };
  }
  // Naval maps (bead bzc.149): moored boats become ships; sea maxima.
  settleNavalState(state);
  for (const hero of state.heroes) fixDailyMaxima(state, hero);
  refreshTaverns(state);
  revealAll(state);
  return state;
}
