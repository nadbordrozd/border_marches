/**
 * The battle scene's art per ground terrain (bead border_marches-bzc.224,
 * docs/design/BATTLE_SCENE.md, docs/art/classes/battle-scenes.md): the far
 * horizon pieces and clouds of the backdrop band above the field, the
 * sky's colour bands, the terrain's own blocking obstacles (one hex each),
 * the flat ground decals and trodden patches strewn on the field, and the
 * non-blocking scenery standing beside it.
 *
 * One row per terrain in {@link BATTLE_SCENERY}; a terrain without a row
 * keeps the older look (its forest seams and small peaks as obstacles, no
 * backdrop). Follow-up beads add rows and art, never code.
 *
 * Every file here is a crop of an accepted take of a studio set
 * (`battle-<terrain>`), derived by `node tools/art/studio-art.mjs bake`.
 */
import { DECORATIONS } from "./decorations.ts";
import type { GroundTerrain, ImageAsset } from "./manifest.ts";
import { treesOf } from "./trees.ts";

const art = (
  terrain: GroundTerrain,
  file: string,
  w: number,
  h: number,
): ImageAsset => ({
  key: `battle-${terrain}-${file}`,
  path: `assets/battle/${terrain}/${file}.png`,
  w,
  h,
  category: "battle-scenery",
});

/** What one terrain's battle scene is made of. */
export interface BattleSceneryArt {
  /**
   * The sky's colour bands from the top of the view down to the horizon
   * (hard steps with a dithered seam, never a gradient).
   */
  readonly sky: readonly string[];
  /**
   * The far ground under the horizon pieces (a hazed tone of the field's
   * own ground): it shows wherever two pieces leave a gap at their feet.
   */
  readonly far: string;
  /**
   * Far horizon pieces, each standing on its bottom row: laid side by
   * side, overlapping, in a back row (paled toward the sky) and a front row
   * along the horizon line.
   */
  readonly horizon: readonly ImageAsset[];
  /** Clouds floating in the sky band. */
  readonly clouds: readonly ImageAsset[];
  /** Blocking obstacles of one hex, standing on their bottom row. */
  readonly obstacles: readonly ImageAsset[];
  /** Flat decals strewn on the field (flowers, pebbles): passable. */
  readonly decals: readonly ImageAsset[];
  /** Flat trodden patches (dirt, cracks), bigger and fewer than decals. */
  readonly patches: readonly ImageAsset[];
  /**
   * Non-blocking scenery beside the field and along the horizon (bushes,
   * rocks, trees, small details), never on a hex.
   */
  readonly edges: readonly ImageAsset[];
}

const grass = (file: string, w: number, h: number): ImageAsset =>
  art("grass", file, w, h);

/** The grassland (set battle-grass). */
const GRASS_OWN = {
  horizon: [
    grass("horizon-a", 512, 62),
    grass("horizon-b", 443, 75),
    grass("horizon-c", 476, 60),
  ],
  clouds: [grass("cloud-a", 107, 48)],
  obstacles: [
    grass("oak", 56, 65),
    grass("elm", 46, 68),
    grass("birch", 45, 65),
    grass("fir", 54, 66),
    grass("apple", 52, 62),
    grass("bush", 58, 50),
    grass("boulder", 56, 51),
    grass("stump", 56, 51),
    grass("rocks", 56, 50),
  ],
  decals: [
    grass("flowers-pink", 23, 24),
    grass("flowers-violet", 22, 21),
    grass("poppies", 21, 21),
    grass("daisies", 21, 23),
    grass("buttercups", 20, 22),
    grass("cornflowers", 21, 22),
    grass("pebbles-a", 21, 18),
    grass("pebbles-b", 21, 12),
    grass("pebbles-c", 21, 18),
    grass("crack", 20, 12),
    grass("flat-stone", 22, 11),
    grass("gravel", 19, 16),
    grass("soil", 20, 18),
  ],
  patches: [
    grass("dirt-a", 68, 38),
    grass("dirt-b", 70, 43),
    grass("dirt-c", 54, 44),
    grass("dirt-d", 66, 28),
  ],
  edgesOwn: [grass("edge-bush", 58, 50), grass("edge-rocks", 56, 49)],
} as const;

/** The map's passable decorations that suit a ground (static ones only). */
function mapDetails(terrain: GroundTerrain): ImageAsset[] {
  const skip = new Set([
    "butterflies",
    "dragonfly",
    "songbird",
    "crow",
    "cart-wheel",
  ]);
  return DECORATIONS.filter(
    (d) => d.passable && d.terrains.includes(terrain) && !skip.has(d.id),
  ).flatMap((d) => d.looks);
}

export const BATTLE_SCENERY: Readonly<
  Partial<Record<GroundTerrain, BattleSceneryArt>>
> = {
  grass: {
    sky: ["#6fb4e4", "#7dbde8", "#8cc6ec", "#9dcfef", "#b0d9f2"],
    far: "#8fb87a",
    horizon: GRASS_OWN.horizon,
    clouds: GRASS_OWN.clouds,
    obstacles: GRASS_OWN.obstacles,
    decals: GRASS_OWN.decals,
    patches: GRASS_OWN.patches,
    edges: [
      ...GRASS_OWN.edgesOwn,
      ...treesOf("grass", "broadleaf").slice(0, 4),
      ...mapDetails("grass"),
    ],
  },
};

/** The scene row of a terrain, or undefined (the older look). */
export function battleScenery(
  terrain: GroundTerrain,
): BattleSceneryArt | undefined {
  return BATTLE_SCENERY[terrain];
}

/** Every file the battle scenes own (the map art they borrow is listed elsewhere). */
export const BATTLE_SCENERY_ASSETS: readonly ImageAsset[] = [
  ...GRASS_OWN.horizon,
  ...GRASS_OWN.clouds,
  ...GRASS_OWN.obstacles,
  ...GRASS_OWN.decals,
  ...GRASS_OWN.patches,
  ...GRASS_OWN.edgesOwn,
];
