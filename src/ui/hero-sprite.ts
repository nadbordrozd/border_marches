/**
 * The adventure map's art for the game (one copy a page, kept across games;
 * bead bzc.284): fetched ahead while the player reads the menu, loaded for a
 * map when a game starts. Heroes draw their class's sprite (heroArt,
 * src/assets/unit-art.ts).
 */
import type { GameMap } from "../core/map/types.ts";
import type { Progress } from "../render/map/asset-files.ts";
import { MapArt } from "../render/map/assets.ts";
import type { MapAssets } from "../render/map/assets.ts";

const art = new MapArt(import.meta.env.BASE_URL);

export function loadGameMapAssets(
  map: GameMap,
  onProgress?: Progress,
): Promise<MapAssets> {
  return art.load(map, onProgress);
}

/** Fetches packed files (packs.ts) ahead of need, in this order. */
export function fetchMapFilesAhead(names: readonly string[]): void {
  art.fetchAhead(names);
}
