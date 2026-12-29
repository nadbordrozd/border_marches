/**
 * The random map a new game's choices make, and its picture with the start
 * towns for the setup screen (bead border_marches-bzc.300). Pure, without
 * the page: the picture is made in a worker (random-map.worker.ts), so the
 * menu's clicks never wait for it.
 */
import { newGame } from "../core/game/index.ts";
import { generateMap } from "../core/map/generate.ts";
import type { MapSize, PlayerCount, WaterMode } from "../core/map/generate.ts";
import type { GameMap } from "../core/map/types.ts";
import { minimapPixels } from "./minimap.ts";
import { startsOf } from "./named-setup.ts";
import type { PosterPixels, PosterStarts } from "./named-setup.ts";

/** What decides a random map: the setup's own rows and its seed. */
export interface RandomMapChoice {
  readonly seed: number;
  readonly size: MapSize;
  readonly players: PlayerCount;
  readonly water: WaterMode;
}

/** The map of a new game: every start active, so each has its town. */
export function randomMap(c: RandomMapChoice): GameMap {
  return generateMap(c.seed, {
    size: c.size,
    players: c.players,
    activePlayers: c.players,
    ...(c.water !== "none" ? { water: c.water } : {}),
  });
}

export interface RandomMapPicture extends PosterPixels {
  readonly starts: PosterStarts;
}

/** The whole map from above, unfogged, and each seat's start town. */
export function randomMapPicture(c: RandomMapChoice): RandomMapPicture {
  const state = newGame(randomMap(c), {
    players: Array.from({ length: c.players }, () => ({
      kind: "ai" as const,
      faction: "humans" as const,
    })),
  });
  return {
    width: state.map.width,
    height: state.map.height,
    pixels: minimapPixels(state, -1),
    starts: startsOf(state),
  };
}
