/**
 * Sea scenery art (bead border_marches-bzc.201, studio set sea-objects,
 * recipe sea-bits-a; docs/art/classes/decorations.md "Sea scenery"): small
 * non-interactive things the renderer strews over open water
 * (src/render/map/sea-scenery.ts) so the sea looks less empty. Each is an
 * accepted take cropped to its opaque box. The small rocks are the reef
 * stubs (src/assets/reefs.ts), drawn with a foam collar.
 */
import type { ImageAsset } from "./manifest";
import { REEF_ASSETS } from "./reefs";

/**
 * How a piece meets the water (src/render/map/sea-paint.ts): afloat with
 * `depth` rows under the surface, a rock in a foam collar, or a weed lying
 * just under the surface.
 */
export type SeaSceneryMode = "sink" | "collar" | "under";

export interface SeaSceneryAsset extends ImageAsset {
  readonly name: string;
  readonly mode: SeaSceneryMode;
  /** Sink: rows above its bottom under the water. */
  readonly depth: number;
  /** How often it is picked against the others. */
  readonly weight: number;
}

/**
 * [name, w, h, mode, depth, weight] of every drawn piece. The planks and
 * barrels (files plank, planks, barrel, sunk-barrel) are no longer strewn
 * (bead bzc.242): they looked like loot, and floating loot is a Flotsam
 * pickup now.
 */
const ROWS: readonly (readonly [
  string,
  number,
  number,
  SeaSceneryMode,
  number,
  number,
])[] = [
  ["gull", 46, 36, "sink", 4, 0.7],
  ["gull-left", 45, 32, "sink", 4, 0.7],
  ["kelp", 37, 38, "under", 0, 1],
  ["kelp-tangle", 49, 44, "under", 0, 1],
];

export const SEA_SCENERY_ASSETS: readonly SeaSceneryAsset[] = [
  ...ROWS.map(([name, w, h, mode, depth, weight]) => ({
    key: `sea-scenery-${name}`,
    path: `assets/terrain/scenery/sea/${name}.png`,
    w,
    h,
    category: "scenery" as const,
    name,
    mode,
    depth,
    weight,
  })),
  // The small reef rocks, a little foam round each.
  ...REEF_ASSETS.filter((a) => a.kind === "stub").map((a) => ({
    ...a,
    name: a.key,
    mode: "collar" as const,
    depth: 0,
    weight: 0.45,
  })),
];

/** The new images (the reef stubs are loaded with the reefs). */
export const SEA_SCENERY_IMAGES: readonly ImageAsset[] =
  SEA_SCENERY_ASSETS.filter((a) => a.key.startsWith("sea-scenery-"));
