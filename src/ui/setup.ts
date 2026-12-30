/**
 * What a new game is made from (docs: src/ui/war-table.ts is the screen):
 * the sizes, waters, players and difficulty a player may choose, and the
 * game they make. Pure, without the page; the unit tests and app.ts use it.
 */
import { newGame } from "../core/game/index.ts";
import {
  applyDifficulty,
  isDifficulty,
  type Difficulty,
} from "../core/ai/difficulty.ts";
import type { GameState, SeatSetup } from "../core/game/index.ts";
import { playableFactions } from "../data/factions.ts";
import { MAX_PLAYERS, MIN_PLAYERS } from "../data/players.ts";
import {
  MAP_SIZES,
  WATER_MODES,
  waterModeFor,
  waterModesFor,
} from "../core/map/generate.ts";
import type { MapSize, PlayerCount, WaterMode } from "../core/map/generate.ts";
import {
  buildNamedMap,
  findNamedMap,
  type NamedMapDef,
} from "../core/map/named.ts";
import { randomMap } from "./random-map.ts";
import type { SaveStorage } from "./save.ts";
import {
  applyLocks,
  defaultSeating,
  locksFromAddress,
  readSeats,
  resizeSeating,
  seatingFromAddress,
  seatSetups,
  writeSeats,
  type SeatFaction,
  type Seating,
  type SeatLocks,
} from "./seats.ts";

/**
 * Every map size's name and the players a random map of it takes (bead
 * bzc.147: the Heroes sizes; at most MAX_PLAYERS, which is four). SM is
 * the 48x48 map of The Keepers' Toll, not offered for a random map.
 */
export const MAP_SIZE_INFO: Readonly<
  Record<MapSize, { label: string; players: readonly [number, number] }>
> = {
  S: { label: "Small 36x36", players: [2, 3] },
  SM: { label: "Small+ 48x48", players: [2, 4] },
  M: { label: "Medium 72x72", players: [2, 4] },
  L: { label: "Large 108x108", players: [2, 4] },
  XL: { label: "Extra Large 144x144", players: [2, 4] },
};

/**
 * The sizes the setup screen offers for a random map, smallest first.
 * Extra Large (144x144) is generated (?size=XL in the address) but not
 * offered yet (bead bzc.147, docs/design/MAP_COMPOSITION.md section 9): its
 * save starts at about 2.4 million characters, at the edge of what some
 * browsers keep in localStorage, and a new game takes twice Large's time.
 */
export const SETUP_SIZES: readonly MapSize[] = ["S", "M", "L"];

/** The setup screen's size when the address names none. */
export const DEFAULT_SETUP_SIZE: MapSize = "M";

/**
 * The setup screen's Water (docs/design/NAVAL.md 8.1, bead bzc.155), after
 * Heroes III's water content. Inland Sea and Islands need Medium or larger.
 */
export const WATER_INFO: Readonly<
  Record<WaterMode, { label: string; blurb: string }>
> = {
  none: {
    label: "None",
    blurb: "Dry land: no ships and no sea, only lakes to walk around.",
  },
  coast: {
    label: "Coast",
    blurb:
      "A sea along one or two map edges with its own sites and guards; every zone is still reached on foot.",
  },
  inland: {
    label: "Inland Sea",
    blurb:
      "The lands ring a sea in the middle; every start town has a dock, and the Warlord's Hold is an island in it.",
  },
  islands: {
    label: "Islands",
    blurb:
      "Every zone an island: each start begins with its Shipyard built and a boat at the dock.",
  },
};

/**
 * The Water a new random map has unless the player picks another: None,
 * so a default game is the map it always was (a call of bead bzc.155;
 * NAVAL 8.1 names Coast, which changes every map, so the sea is asked
 * for, not given). The last choice is remembered in the browser.
 */
export const DEFAULT_SETUP_WATER: WaterMode = "none";

/** The browser key of the remembered Water choice. */
export const WATER_SETTING_KEY = "border-marches.water";

/** The remembered Water choice (the default when none or unreadable). */
export function readWaterSetting(storage: SaveStorage | null): WaterMode {
  try {
    const v = storage?.getItem(WATER_SETTING_KEY);
    return WATER_MODES.find((m) => m === v) ?? DEFAULT_SETUP_WATER;
  } catch {
    return DEFAULT_SETUP_WATER;
  }
}

/** Remember the Water choice (nothing when storage is unavailable). */
export function writeWaterSetting(
  storage: SaveStorage | null,
  water: WaterMode,
): void {
  try {
    storage?.setItem(WATER_SETTING_KEY, water);
  } catch {
    // Private windows and full storage: the choice is not kept.
  }
}

/** The Water a random map of this size really gets for a choice. */
export function waterFor(size: MapSize, water: WaterMode): WaterMode {
  return waterModeFor(size, water);
}

/** Players a random map of this size takes: `players` within its range. */
export function playersFor(size: MapSize, players: number): PlayerCount {
  const [least, most] = MAP_SIZE_INFO[size].players;
  return Math.min(
    MAX_PLAYERS,
    most,
    Math.max(MIN_PLAYERS, least, Math.round(players) || least),
  ) as PlayerCount;
}

export function randomSeed(): number {
  return Math.floor(Math.random() * 1_000_000);
}

export interface GameSetup {
  seed: number;
  size: MapSize;
  /** Two to four. */
  players: number;
  /** The human's faction, or Random, drawn from the seed. */
  faction: SeatFaction;
  /** The human's seat: its colour and its start on the map (default 0). */
  seat?: number;
  /**
   * Every seat's faction, the human's included (then `faction` is not
   * read); without it the computers take the map's own factions, or those
   * after the human's in turn.
   */
  factions?: readonly SeatFaction[];
  /**
   * A named map's id (src/data/named-maps.ts): the map, its size and its
   * player count come from it, and size and players are ignored; the seed
   * draws the new game's guards and chance.
   */
  map?: string;
  /**
   * Water (bead bzc.155; default None): None, Coast, Inland Sea or Islands.
   * A size too small for the choice makes Coast.
   */
  water?: WaterMode;
  /**
   * The computer players' difficulty (bead bzc.23; default normal): kept
   * in the state; Hard also gives them a small head start.
   */
  difficulty?: Difficulty;
}

/** The seats of a new game: a named map's own number, and its locks. */
export function setupSeating(setup: GameSetup): Seating {
  const named = setup.map === undefined ? undefined : findNamedMap(setup.map);
  const own = named?.factions ?? setup.players;
  const count = typeof own === "number" ? own : own.length;
  const seat = setup.seat ?? 0;
  const seating =
    setup.factions === undefined
      ? defaultSeating(own, seat, setup.faction)
      : resizeSeating({ human: seat, factions: setup.factions }, count);
  return applyLocks(seating, named?.locks ?? []);
}

/**
 * The players of a new game, by seat: the human in its own, a computer
 * player in every other. On a demo map (bead bzc.289) the human is alone.
 */
export function playerSetups(setup: GameSetup): SeatSetup[] {
  const named = setup.map === undefined ? undefined : findNamedMap(setup.map);
  if (named?.demo !== undefined)
    return [{ kind: "human", faction: setup.faction }];
  return seatSetups(setupSeating(setup));
}

/**
 * Generates a map with one start per player (every start active, so each
 * has its town and hero; bead bzc.3) and the initial state for a new game.
 * A named map is built from its seed and edits instead (bead bzc.18).
 */
export function createGame(setup: GameSetup): GameState {
  return applyDifficulty(createMapGame(setup), setup.difficulty ?? "normal");
}

function createMapGame(setup: GameSetup): GameState {
  if (setup.map !== undefined) {
    const def = findNamedMap(setup.map);
    if (def === undefined) throw new Error(`no map called ${setup.map}`);
    // The setup's seed draws this game's guards (bead bzc.184), battles
    // and taverns; the map itself is the definition's.
    return newGame(buildNamedMap(def), {
      seed: setup.seed,
      players: playerSetups(setup),
    });
  }
  const players = playersFor(setup.size, setup.players);
  const water = waterFor(setup.size, setup.water ?? DEFAULT_SETUP_WATER);
  const map = randomMap({ seed: setup.seed, size: setup.size, players, water });
  return newGame(map, { players: playerSetups(setup) });
}

/**
 * The setup rows that only a random map uses: a named map brings its own
 * size, players and seed, so those rows hide when one is chosen.
 */
export function randomMapRows(mapId: string | null): {
  size: boolean;
  players: boolean;
  seed: boolean;
  water: boolean;
} {
  const random = mapId === null || findNamedMap(mapId) === undefined;
  return { size: random, players: random, seed: random, water: random };
}

/** The line under a named map's name in the setup list. */
export function namedMapHint(def: NamedMapDef): string {
  return def.demo === undefined
    ? `${def.players} players, ${MAP_SIZE_INFO[def.size].label}`
    : "Demo: a town of every faction, no rivals";
}

/**
 * Everything chosen for a new game: first what the address says, then what
 * the browser remembers, then the defaults. The war table shows it and
 * changes it; `?autostart=1` plays it as it is.
 *
 * Every map keeps its own seats once it was looked at; a map looked at for
 * the first time has its own factions, with the human's seat and faction
 * carried over. The random map keeps all four seats and shows as many as
 * it has players, so a seat that goes and comes back keeps its faction.
 */
export class NewGameChoices {
  /** A named map's id, or null for a random map. */
  mapId: string | null;
  size: MapSize;
  difficulty: Difficulty;
  /** The seed as typed: no number means a new one every game. */
  seedText: string;
  private count: PlayerCount;
  private wanted: WaterMode;
  private readonly seatings = new Map<string | null, Seating>();
  private readonly addressLocks: SeatLocks;

  constructor(
    params: URLSearchParams,
    private readonly storage: SaveStorage | null,
  ) {
    this.mapId = findNamedMap(params.get("map") ?? "")?.id ?? null;
    const size = (params.get("size") ?? "").toUpperCase();
    this.size = MAP_SIZES.find((m) => m === size) ?? DEFAULT_SETUP_SIZE;
    this.count = playersFor(this.size, Number(params.get("players") ?? 2) || 2);
    this.wanted =
      WATER_MODES.find((m) => m === params.get("water")) ??
      readWaterSetting(storage);
    const level = params.get("difficulty");
    this.difficulty = isDifficulty(level) ? level : "normal";
    const seed = params.get("seed");
    this.seedText =
      seed !== null && /^\d+$/.test(seed) ? seed : String(randomSeed());
    this.addressLocks = locksFromAddress(params.get("locks"));

    const kept = readSeats(storage);
    const faction =
      playableFactions().find((f) => f.id === params.get("faction"))?.id ??
      (params.get("faction") === "random" ? "random" : undefined);
    const first =
      faction === undefined && kept !== null
        ? this.mapId === null
          ? kept
          : this.fresh(this.mapId, kept)
        : defaultSeating(
            this.map?.factions ?? MAX_PLAYERS,
            Number(params.get("seat") ?? kept?.human ?? 0) || 0,
            faction ?? "humans",
          );
    this.seatings.set(this.mapId, seatingFromAddress(first, params));
  }

  /** The named map chosen, if one is. */
  get map(): NamedMapDef | undefined {
    return this.mapId === null ? undefined : findNamedMap(this.mapId);
  }

  get players(): number {
    return this.map?.factions.length ?? this.count;
  }

  get water(): WaterMode {
    return waterFor(this.size, this.wanted);
  }

  get locks(): SeatLocks {
    return this.addressLocks.length > 0
      ? this.addressLocks
      : (this.map?.locks ?? []);
  }

  /** The seed typed, or null when it is no number. */
  get seed(): number | null {
    const raw = this.seedText.trim();
    return /^\d+$/.test(raw) ? Number(raw) >>> 0 : null;
  }

  /** The seats as they show: the map's number of them, with its locks. */
  get seating(): Seating {
    const all = this.seatings.get(this.mapId);
    if (all === undefined) throw new Error("the map has no seats yet");
    return applyLocks(resizeSeating(all, this.players), this.locks);
  }

  setMap(id: string | null): void {
    const before = this.seatings.get(this.mapId);
    this.mapId = id;
    if (!this.seatings.has(id))
      this.seatings.set(
        id,
        this.fresh(id, before ?? { human: 0, factions: ["humans"] }),
      );
  }

  /** A size takes its own range of players (Small: two or three). */
  setSize(size: MapSize): void {
    this.size = size;
    this.count = playersFor(size, this.count);
  }

  setPlayers(players: number): void {
    this.count = playersFor(this.size, players);
  }

  /** Remembered; false when a map of this size cannot have it. */
  setWater(water: WaterMode): boolean {
    if (!waterModesFor(this.size).includes(water)) return false;
    this.wanted = water;
    writeWaterSetting(this.storage, water);
    return true;
  }

  setSeating(next: Seating): void {
    const rest = this.seatings
      .get(this.mapId)
      ?.factions.slice(next.factions.length);
    const all = {
      human: next.human,
      factions: [...next.factions, ...(rest ?? [])],
    };
    this.seatings.set(this.mapId, all);
    writeSeats(this.storage, all);
  }

  /** The game these choices make. */
  setup(): GameSetup {
    const { human, factions } = this.seating;
    return {
      seed: this.seed ?? randomSeed(),
      size: this.size,
      players: this.count,
      faction: factions[human] ?? "humans",
      seat: human,
      factions,
      difficulty: this.difficulty,
      water: this.wanted,
      ...(this.mapId !== null ? { map: this.mapId } : {}),
    };
  }

  private fresh(id: string | null, from: Seating): Seating {
    return defaultSeating(
      (id === null ? undefined : findNamedMap(id))?.factions ?? MAX_PLAYERS,
      from.human,
      from.factions[from.human] ?? "humans",
    );
  }
}
