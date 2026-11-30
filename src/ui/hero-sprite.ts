/**
 * Loads the adventure map's art once (cached across games). Heroes draw
 * their class's sprite (heroArt, src/assets/unit-art.ts).
 */
import { loadMapAssets } from "../render/map/assets.ts";
import type { MapAssets } from "../render/map/assets.ts";

let cached: Promise<MapAssets> | null = null;

export function loadGameMapAssets(): Promise<MapAssets> {
  cached ??= loadMapAssets(import.meta.env.BASE_URL);
  cached.catch(() => {
    cached = null;
  });
  return cached;
}
