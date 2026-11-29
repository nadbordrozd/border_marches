/**
 * Scenery art (bead border_marches-bzc.194, studio set map-scenery): larger
 * non-blocking pieces the renderer strews over open ground (placed by
 * src/render/map/scenery.ts, docs/art/classes/decorations.md "Scenery").
 * Each is an accepted take cropped to its opaque box plus 1 px. A `clump`
 * stands on its bottom row; a `patch` lies flat on the ground. Every land
 * ground has its own, the Candy Kingdom's chocolate (`frosting`) since bead
 * bzc.193.
 */
import type { ImageAsset } from "./manifest";
import type { Terrain } from "../core/map/types";

export type SceneryLayer = "clump" | "patch";

export type SceneryTerrain = Exclude<Terrain, "water">;

export interface SceneryAsset extends ImageAsset {
  readonly category: "scenery";
  readonly terrain: SceneryTerrain;
  readonly layer: SceneryLayer;
  /** Kebab-case, unique on its ground. */
  readonly name: string;
  /** How often it is picked against the others of its ground and layer. */
  readonly weight: number;
}

/** [name, layer, w, h, weight] of every piece, by ground. */
type Row = readonly [string, SceneryLayer, number, number, number];

// prettier-ignore
const ROWS: Readonly<Record<SceneryTerrain, readonly Row[]>> = {
  grass: [
    ["bush", "clump", 52, 45, 1.2],
    ["tall-grass", "clump", 50, 52, 1.2],
    ["mossy-rocks", "clump", 59, 38, 0.6],
    ["old-stump", "clump", 56, 41, 0.25],
    ["fallen-branch", "clump", 56, 41, 0.25],
    ["blossom-bush", "clump", 57, 47, 0.9],
    ["ferns", "clump", 60, 40, 1],
    ["lupins", "clump", 54, 60, 0.4],
    ["daisies", "patch", 96, 28, 1.4],
    ["grass-tufts", "patch", 95, 29, 1.2],
    ["puddle", "patch", 94, 30, 0.2],
    ["pebbles", "patch", 94, 26, 0.8],
    ["pink-flowers", "patch", 115, 32, 1.1],
    ["poppies", "patch", 115, 34, 1],
    ["stepping-stones", "patch", 117, 30, 0.6],
    ["twigs", "patch", 120, 31, 0.6],
  ],
  jungle: [
    ["broad-leaves", "clump", 62, 42, 1],
    ["big-leaves", "clump", 60, 50, 1],
    ["curly-ferns", "clump", 53, 53, 1],
    ["mossy-log", "clump", 57, 47, 0.25],
    ["red-blossoms", "clump", 56, 44, 0.8],
    ["creepers", "patch", 128, 37, 1.3],
    ["flowers", "patch", 114, 32, 1.2],
    ["lily-puddle", "patch", 96, 29, 0.2],
    ["leaf-litter", "patch", 123, 28, 0.8],
  ],
  steppe: [
    ["golden-grass", "clump", 56, 53, 1.3],
    ["dry-tussock", "clump", 62, 38, 1],
    ["sage-pair", "clump", 62, 37, 0.7],
    ["sage-bush", "clump", 60, 43, 1],
    ["tan-rocks", "clump", 60, 43, 0.5],
    ["bleached-log", "clump", 60, 34, 0.25],
    ["olive-tufts", "patch", 109, 29, 1.4],
    ["flowers", "patch", 107, 27, 1.1],
    ["pebbles", "patch", 110, 21, 0.8],
    ["cracked-earth", "patch", 111, 31, 0.5],
  ],
  badlands: [
    ["red-rocks", "clump", 58, 44, 0.5],
    ["red-boulders", "clump", 57, 47, 0.4],
    ["thorn-bush", "clump", 57, 44, 1],
    ["prickly-pear", "clump", 60, 45, 0.8],
    ["dead-branch", "clump", 59, 44, 0.6],
    ["pebbles", "patch", 106, 30, 1.2],
    ["dry-tufts", "patch", 103, 34, 1.4],
    ["clay-slabs", "patch", 86, 28, 0.8],
    ["bones", "patch", 85, 33, 0.5],
  ],
  wasteland: [
    ["dead-bush", "clump", 56, 45, 1],
    ["bare-twigs", "clump", 50, 46, 0.8],
    ["grey-rocks", "clump", 58, 40, 0.6],
    ["dead-stump", "clump", 56, 60, 0.6],
    ["dead-branch", "clump", 57, 54, 0.7],
    ["dead-tufts", "patch", 78, 35, 1.3],
    ["murk-puddle", "patch", 55, 27, 0.2],
    ["bones", "patch", 76, 29, 0.7],
    ["rubble", "patch", 78, 27, 1],
  ],
  volcanic: [
    ["basalt-rocks", "clump", 60, 47, 0.6],
    ["basalt-heap", "clump", 60, 37, 0.6],
    ["burnt-bush", "clump", 62, 43, 0.9],
    ["ember-bush", "clump", 49, 42, 0.7],
    ["black-bush", "clump", 50, 45, 0.6],
    ["basalt-pair", "clump", 51, 33, 0.4],
    ["charred-stump", "clump", 45, 47, 0.6],
    ["cinders", "patch", 112, 25, 1.2],
    ["charred-bones", "patch", 96, 24, 0.6],
    ["burnt-grass", "patch", 91, 28, 1.2],
  ],
  snow: [
    ["snowy-bush", "clump", 60, 40, 1],
    ["snowy-shrub", "clump", 61, 44, 1],
    ["snowy-rocks", "clump", 60, 40, 0.6],
    ["straw-grass", "clump", 58, 57, 1],
    ["snowy-log", "clump", 62, 42, 0.25],
    ["drifts", "patch", 90, 31, 1.3],
    ["ice-puddle", "patch", 86, 39, 0.2],
    ["dry-tufts", "patch", 88, 39, 1.2],
    ["pebbles", "patch", 87, 31, 0.8],
  ],
  sand: [
    ["dry-scrub", "clump", 60, 39, 1],
    ["flat-scrub", "clump", 60, 35, 0.8],
    ["sand-rocks", "clump", 57, 40, 0.5],
    ["cacti", "clump", 55, 36, 0.8],
    ["aloe", "clump", 51, 39, 0.8],
    ["driftwood", "clump", 51, 39, 0.5],
    ["ripples", "patch", 86, 33, 1.5],
    ["pebbles", "patch", 81, 37, 1],
    ["dry-tufts", "patch", 85, 48, 1],
    ["bones", "patch", 72, 40, 0.5],
  ],
  swamp: [
    ["cattails", "clump", 48, 61, 1],
    ["reeds", "clump", 49, 54, 0.8],
    ["low-sedge", "clump", 56, 41, 0.8],
    ["sedge", "clump", 54, 38, 1],
    ["rotten-log", "clump", 56, 34, 0.25],
    ["blue-bush", "clump", 54, 42, 0.8],
    ["duckweed-pool", "patch", 94, 32, 0.2],
    ["moss", "patch", 90, 31, 1],
    ["lily-pool", "patch", 52, 28, 0.2],
    ["marsh-grass", "patch", 85, 33, 1.3],
  ],
  frosting: [
    ["mint-bush", "clump", 57, 39, 1.1],
    ["mint-shrub", "clump", 57, 40, 0.8],
    ["truffle-rocks", "clump", 58, 42, 0.35],
    ["truffle-pair", "clump", 58, 40, 0.3],
    ["floss-grass", "clump", 55, 52, 1],
    ["floss-tuft", "clump", 55, 52, 0.8],
    ["wafer-log", "clump", 49, 45, 0.25],
    ["sugar-flowers", "patch", 94, 29, 1.3],
    ["mint-tufts", "patch", 92, 28, 1.3],
    ["caramel-puddle", "patch", 58, 22, 0.2],
    ["biscuit-crumbs", "patch", 94, 28, 0.45],
    ["cream-puddle", "patch", 122, 29, 0.15],
    ["pink-tufts", "patch", 125, 34, 0.9],
    ["marshmallow-bits", "patch", 122, 25, 0.4],
  ],
};

export const SCENERY_ASSETS: readonly SceneryAsset[] = (
  Object.entries(ROWS) as [SceneryTerrain, readonly Row[]][]
).flatMap(([terrain, rows]) =>
  rows.map(([name, layer, w, h, weight]): SceneryAsset => ({
    key: `scenery-${terrain}-${name}`,
    path: `assets/terrain/scenery/${terrain}/${name}.png`,
    w,
    h,
    category: "scenery",
    terrain,
    layer,
    name,
    weight,
  })),
);
