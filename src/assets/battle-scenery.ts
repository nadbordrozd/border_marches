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

const jungle = (file: string, w: number, h: number): ImageAsset =>
  art("jungle", file, w, h);

/** The jungle, the Lost World's home (set battle-jungle, bead bzc.225). */
const JUNGLE_OWN = {
  horizon: [
    jungle("horizon-a", 512, 84),
    jungle("horizon-b", 512, 61),
    jungle("horizon-c", 425, 70),
    jungle("horizon-d", 200, 23),
  ],
  clouds: [jungle("cloud-a", 127, 52)],
  obstacles: [
    jungle("palm", 51, 65),
    jungle("cycad", 52, 67),
    jungle("tree-fern", 55, 57),
    jungle("jungle-tree", 54, 69),
    jungle("fern", 56, 49),
    jungle("mossy-boulders", 56, 52),
    jungle("mushrooms", 52, 52),
    jungle("vine-stump", 53, 52),
    jungle("elephant-ear", 56, 52),
  ],
  decals: [
    jungle("orchids-pink", 24, 22),
    jungle("orchids-white", 23, 22),
    jungle("jungle-flowers", 23, 22),
    jungle("leaves-yellow", 23, 22),
    jungle("leaves", 23, 22),
    jungle("fern-fronds", 23, 22),
    jungle("mud", 26, 21),
    jungle("mossy-pebbles", 25, 18),
    jungle("footprint", 20, 22),
    jungle("root", 23, 18),
    jungle("puddle", 26, 21),
    jungle("stones", 21, 19),
    jungle("tracks", 25, 21),
  ],
  patches: [
    jungle("mud-a", 60, 43),
    jungle("mud-b", 60, 42),
    jungle("mud-c", 60, 44),
    jungle("mud-d", 60, 40),
  ],
  edgesOwn: [
    jungle("edge-gnarled-tree", 54, 66),
    jungle("edge-cycad", 52, 63),
    jungle("edge-fern", 56, 51),
    jungle("edge-crag", 56, 52),
    jungle("edge-elephant-ear", 54, 46),
  ],
} as const;

const swamp = (file: string, w: number, h: number): ImageAsset =>
  art("swamp", file, w, h);

/** The swamp (set battle-swamp, bead bzc.225; its own obstacles at last). */
const SWAMP_OWN = {
  horizon: [
    swamp("horizon-a", 512, 62),
    swamp("horizon-b", 342, 75),
    swamp("horizon-c", 512, 59),
  ],
  clouds: [swamp("cloud-a", 107, 55)],
  obstacles: [
    swamp("cypress", 54, 66),
    swamp("willow", 52, 65),
    swamp("snag", 49, 66),
    swamp("mangrove", 54, 63),
    swamp("reeds", 52, 56),
    swamp("hummocks", 56, 44),
    swamp("cypress-stump", 54, 56),
    swamp("log", 56, 40),
    swamp("mossy-rock", 56, 50),
  ],
  decals: [
    swamp("puddle-a", 25, 21),
    swamp("puddle-b", 26, 20),
    swamp("lily-pads-flower", 26, 26),
    swamp("lily-pads", 26, 26),
    swamp("duckweed", 18, 20),
    swamp("bog-cotton", 24, 19),
    swamp("reed-blades", 23, 21),
    swamp("peat", 18, 18),
    swamp("mossy-pebbles", 22, 20),
    swamp("root", 22, 11),
    swamp("crack", 18, 17),
    swamp("moss", 22, 17),
  ],
  patches: [
    swamp("mud-a", 68, 37),
    swamp("mud-b", 48, 46),
    swamp("mud-c", 65, 42),
    swamp("mud-d", 60, 42),
  ],
  edgesOwn: [
    swamp("edge-cypress", 53, 65),
    swamp("edge-reeds", 52, 54),
    swamp("edge-hummock", 56, 47),
    swamp("edge-log", 56, 52),
  ],
} as const;

const steppe = (file: string, w: number, h: number): ImageAsset =>
  art("steppe", file, w, h);

/** The steppe (set battle-steppe, bead bzc.225). */
const STEPPE_OWN = {
  horizon: [
    steppe("horizon-a", 383, 25),
    steppe("horizon-b", 505, 61),
    steppe("horizon-c", 512, 54),
  ],
  clouds: [steppe("cloud-a", 138, 23), steppe("cloud-b", 136, 29)],
  obstacles: [
    steppe("oak", 62, 62),
    steppe("birches", 51, 65),
    steppe("windswept", 56, 62),
    steppe("wild-pear", 43, 60),
    steppe("thornbush", 54, 52),
    steppe("cairn", 56, 55),
    steppe("boulder", 56, 52),
    steppe("standing-stone", 37, 56),
  ],
  decals: [
    steppe("seed-heads", 24, 24),
    steppe("thistles", 26, 26),
    steppe("yellow-flowers", 23, 23),
    steppe("feather-grass", 25, 23),
    steppe("white-flowers", 22, 21),
    steppe("dry-blades", 24, 21),
    steppe("pebbles-a", 16, 14),
    steppe("pebbles-b", 14, 12),
    steppe("crack", 19, 19),
    steppe("flat-stone", 18, 7),
    steppe("soil", 15, 13),
    steppe("gravel", 17, 15),
  ],
  patches: [
    steppe("dirt-a", 64, 44),
    steppe("dirt-b", 65, 41),
    steppe("dirt-c", 72, 44),
    steppe("dirt-d", 68, 44),
  ],
  edgesOwn: [
    steppe("edge-oak", 56, 65),
    steppe("edge-shrub", 49, 46),
    steppe("edge-thornbush", 55, 49),
    steppe("edge-rock", 56, 51),
    steppe("edge-feather-grass", 53, 57),
  ],
} as const;

const sand = (file: string, w: number, h: number): ImageAsset =>
  art("sand", file, w, h);

/** The desert (set battle-sand, bead bzc.226). */
const SAND_OWN = {
  horizon: [
    sand("horizon-a", 512, 51),
    sand("horizon-b", 512, 51),
    sand("horizon-c", 512, 49),
  ],
  clouds: [sand("cloud-a", 70, 26)],
  obstacles: [
    sand("palm", 58, 66),
    sand("palm-leaning", 58, 66),
    sand("saguaro", 49, 66),
    sand("prickly-pear", 58, 54),
    sand("column-cactus", 44, 66),
    sand("bleached-rocks", 60, 54),
    sand("sandstone-blocks", 58, 57),
    sand("sandstone-spires", 54, 58),
    sand("sandstone-boulders", 60, 52),
  ],
  decals: [
    sand("ripples-a", 23, 12),
    sand("ripples-b", 23, 14),
    sand("bone-a", 18, 12),
    sand("bone-b", 20, 18),
    sand("ribs", 19, 17),
    sand("pebbles-a", 19, 16),
    sand("pebbles-b", 18, 14),
    sand("pebbles-c", 18, 14),
    sand("dry-grass", 18, 16),
    sand("skull", 18, 16),
    sand("pale-stones-a", 20, 16),
    sand("pale-stones-b", 20, 13),
  ],
  patches: [
    sand("trampled-a", 55, 40),
    sand("trampled-b", 63, 43),
    sand("trampled-c", 65, 45),
    sand("trampled-d", 61, 40),
  ],
  edgesOwn: [
    sand("edge-saguaro", 41, 66),
    sand("edge-pear", 60, 53),
    sand("edge-rocks", 60, 35),
  ],
} as const;

const badlands = (file: string, w: number, h: number): ImageAsset =>
  art("badlands", file, w, h);

/**
 * The badlands (set battle-badlands, bead bzc.226): a death-valley field
 * of cracked clay and red dust under red buttes whose tops are seen a little
 * from above, as on the map.
 */
const BADLANDS_OWN = {
  horizon: [
    badlands("horizon-a", 506, 43),
    badlands("horizon-b", 512, 87),
    badlands("horizon-c", 512, 47),
  ],
  obstacles: [
    badlands("juniper", 44, 66),
    badlands("juniper-leaning", 51, 62),
    badlands("snag", 51, 62),
    badlands("termite-mound", 52, 64),
    badlands("dead-bush", 52, 47),
    badlands("banded-rock", 60, 49),
    badlands("red-rocks", 61, 60),
    badlands("hoodoo", 40, 61),
    badlands("red-boulder", 60, 55),
  ],
  decals: [
    badlands("crack-a", 19, 19),
    badlands("crack-b", 20, 13),
    badlands("crack-c", 20, 20),
    badlands("cracks-polygon", 20, 20),
    badlands("cracks-net", 20, 20),
    badlands("pebbles-a", 20, 19),
    badlands("pebbles-b", 20, 20),
    badlands("pebbles-c", 21, 19),
    badlands("dust", 20, 20),
    badlands("twig", 20, 18),
  ],
  patches: [
    badlands("dust-a", 62, 41),
    badlands("dust-b", 66, 31),
    badlands("dust-c", 53, 36),
    badlands("dust-d", 63, 42),
  ],
  edgesOwn: [
    badlands("edge-snag", 52, 54),
    badlands("edge-bush", 51, 50),
    badlands("edge-rocks", 61, 55),
  ],
} as const;

const wasteland = (file: string, w: number, h: number): ImageAsset =>
  art("wasteland", file, w, h);

/**
 * The wasteland (set battle-wasteland, bead bzc.226, which folds in
 * bzc.204's burnt snags and ash rocks): a burnt ridge under a smoky sky,
 * charred trees and scorched rocks, ash and cinders on the ground.
 */
const WASTELAND_OWN = {
  horizon: [
    wasteland("horizon-a", 512, 67),
    wasteland("horizon-b", 512, 51),
    wasteland("horizon-c", 394, 39),
  ],
  clouds: [wasteland("smoke-a", 114, 47)],
  obstacles: [
    wasteland("charred-tree", 52, 60),
    wasteland("dead-oak", 51, 60),
    wasteland("burnt-snag", 41, 61),
    wasteland("charred-stump", 45, 61),
    wasteland("scorched-boulder", 56, 51),
    wasteland("ash-rocks", 56, 52),
    wasteland("charred-logs", 56, 47),
    wasteland("sooty-rock", 50, 53),
  ],
  decals: [
    wasteland("ash-a", 20, 16),
    wasteland("ash-b", 20, 18),
    wasteland("ash-flakes", 20, 18),
    wasteland("cinders-a", 20, 18),
    wasteland("cinders-b", 20, 18),
    wasteland("crack-a", 18, 18),
    wasteland("crack-b", 20, 17),
    wasteland("twigs", 19, 20),
    wasteland("twig", 18, 17),
    wasteland("bone", 15, 16),
    wasteland("pebbles", 19, 18),
    wasteland("ash-embers", 20, 17),
  ],
  patches: [
    wasteland("scorched-a", 62, 36),
    wasteland("scorched-b", 51, 37),
    wasteland("scorched-c", 52, 43),
    wasteland("scorched-d", 52, 40),
  ],
  edgesOwn: [
    wasteland("edge-stump", 47, 57),
    wasteland("edge-broken-stump", 50, 60),
    wasteland("edge-rocks", 56, 51),
  ],
} as const;

const volcanic = (file: string, w: number, h: number): ImageAsset =>
  art("volcanic", file, w, h);

/** The volcanic plains (set battle-volcanic, bead bzc.227). */
const VOLCANIC_OWN = {
  horizon: [
    volcanic("horizon-a", 453, 76),
    volcanic("horizon-b", 347, 71),
    volcanic("horizon-c", 272, 71),
  ],
  clouds: [volcanic("ash-cloud", 128, 47)],
  obstacles: [
    volcanic("charred", 51, 65),
    volcanic("smoulder", 51, 66),
    volcanic("ashen", 47, 66),
    volcanic("snag", 48, 54),
    volcanic("obsidian", 52, 60),
    volcanic("crag", 54, 62),
    volcanic("lava-boulder", 58, 55),
    volcanic("cinders", 60, 53),
    volcanic("vent", 56, 55),
  ],
  decals: [
    volcanic("crack-a", 22, 26),
    volcanic("crack-b", 16, 27),
    volcanic("crack-c", 20, 27),
    volcanic("crack-d", 22, 26),
    volcanic("embers-a", 22, 19),
    volcanic("embers-b", 22, 19),
    volcanic("obsidian-a", 21, 19),
    volcanic("obsidian-b", 20, 18),
    volcanic("ash-a", 22, 20),
    volcanic("ash-b", 22, 20),
    volcanic("pebbles", 21, 20),
  ],
  patches: [
    volcanic("ash-patch", 62, 38),
    volcanic("crust-a", 63, 45),
    volcanic("lava-pool", 55, 41),
    volcanic("crust-b", 67, 43),
  ],
  edgesOwn: [
    volcanic("edge-charred", 46, 60),
    volcanic("edge-ashen", 49, 64),
    volcanic("edge-crag", 54, 61),
  ],
} as const;

const snow = (file: string, w: number, h: number): ImageAsset =>
  art("snow", file, w, h);

/** The snowfields (set battle-snow, bead bzc.227). */
const SNOW_OWN = {
  horizon: [
    snow("horizon-a", 371, 76),
    snow("horizon-b", 420, 41),
    snow("horizon-c", 362, 71),
  ],
  clouds: [snow("snow-cloud", 121, 44)],
  obstacles: [
    snow("spruce", 56, 69),
    snow("fir", 57, 67),
    snow("birch", 60, 67),
    snow("larch", 50, 70),
    snow("ice-boulder", 60, 52),
    snow("snowdrift", 60, 53),
    snow("granite", 58, 52),
    snow("ice-crystals", 59, 47),
    snow("stump", 60, 53),
  ],
  decals: [
    snow("footprints-a", 11, 28),
    snow("footprints-b", 26, 12),
    snow("ice-crust-a", 22, 19),
    snow("ice-crust-b", 24, 15),
    snow("pebbles-a", 21, 19),
    snow("pebbles-b", 22, 20),
    snow("straw-a", 17, 16),
    snow("straw-b", 19, 13),
    snow("crystals-a", 20, 22),
    snow("crystals-b", 20, 20),
    snow("pebbles-straw", 23, 20),
  ],
  patches: [
    snow("pond-a", 56, 45),
    snow("pond-b", 53, 46),
    snow("trampled", 55, 44),
  ],
  edgesOwn: [
    snow("edge-spruce", 58, 62),
    snow("edge-larch", 48, 70),
    snow("edge-rock", 54, 49),
    snow("edge-drift", 60, 48),
  ],
} as const;

const frosting = (file: string, w: number, h: number): ImageAsset =>
  art("frosting", file, w, h);

/** The Candy Kingdom's chocolate country (set battle-frosting, bead bzc.227). */
const FROSTING_OWN = {
  horizon: [
    frosting("horizon-a", 388, 65),
    frosting("horizon-b", 412, 74),
    frosting("horizon-c", 357, 41),
  ],
  clouds: [frosting("candy-cloud", 84, 36)],
  obstacles: [
    frosting("lollipop", 52, 74),
    frosting("candy-cane", 40, 71),
    frosting("cotton-candy", 53, 75),
    frosting("frosted-tree", 53, 68),
    frosting("gumdrops", 60, 56),
    frosting("chocolate-rock", 58, 58),
    frosting("rock-candy", 56, 55),
    frosting("marshmallows", 54, 54),
    frosting("peppermint", 52, 51),
  ],
  decals: [
    frosting("sprinkles-a", 22, 25),
    frosting("sprinkles-b", 25, 25),
    frosting("sprinkles-c", 23, 22),
    frosting("sprinkles-d", 22, 22),
    frosting("candy-dots-a", 24, 26),
    frosting("candy-dots-b", 26, 28),
    frosting("crumbs-a", 19, 17),
    frosting("crumbs-b", 21, 22),
    frosting("choc-chips", 18, 18),
    frosting("sugar", 15, 14),
  ],
  patches: [
    frosting("melted-chocolate", 65, 40),
    frosting("cream-spill", 59, 39),
    frosting("biscuit-crumbs", 54, 34),
    frosting("pink-icing", 64, 37),
  ],
  edgesOwn: [
    frosting("edge-lollipop", 43, 65),
    frosting("edge-peppermint", 47, 65),
    frosting("edge-gumdrop-tree", 53, 67),
    frosting("edge-iced-boulder", 56, 51),
  ],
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
  jungle: {
    sky: ["#5aa6d6", "#6aafd9", "#7dbadc", "#92c6df", "#acd4e0"],
    far: "#7fae88",
    horizon: JUNGLE_OWN.horizon,
    clouds: JUNGLE_OWN.clouds,
    obstacles: JUNGLE_OWN.obstacles,
    decals: JUNGLE_OWN.decals,
    patches: JUNGLE_OWN.patches,
    edges: [
      ...JUNGLE_OWN.edgesOwn,
      ...treesOf("jungle", "banana").slice(0, 2),
      ...treesOf("jungle", "palm").slice(0, 2),
      ...mapDetails("jungle"),
    ],
  },
  swamp: {
    sky: ["#8ea3a6", "#99acac", "#a5b5b1", "#b1beb6", "#bdc7bb"],
    far: "#7a7e62",
    horizon: SWAMP_OWN.horizon,
    clouds: SWAMP_OWN.clouds,
    obstacles: SWAMP_OWN.obstacles,
    decals: SWAMP_OWN.decals,
    patches: SWAMP_OWN.patches,
    edges: [
      ...SWAMP_OWN.edgesOwn,
      ...treesOf("swamp", "willow").slice(0, 2),
      ...treesOf("swamp", "mossoak").slice(0, 2),
      ...mapDetails("swamp"),
    ],
  },
  steppe: {
    sky: ["#64ace0", "#76b7e4", "#8ac3e8", "#a2d0ea", "#c2dfe8"],
    far: "#c4b886",
    horizon: STEPPE_OWN.horizon,
    clouds: STEPPE_OWN.clouds,
    obstacles: STEPPE_OWN.obstacles,
    decals: STEPPE_OWN.decals,
    patches: STEPPE_OWN.patches,
    edges: [
      ...STEPPE_OWN.edgesOwn,
      ...treesOf("steppe", "oak").slice(0, 2),
      ...treesOf("steppe", "birch").slice(0, 2),
      ...mapDetails("steppe"),
    ],
  },
  sand: {
    sky: ["#5ea8dc", "#70b2e0", "#84bde3", "#9ac8e4", "#b8d6e0"],
    far: "#dcc28e",
    horizon: SAND_OWN.horizon,
    clouds: SAND_OWN.clouds,
    obstacles: SAND_OWN.obstacles,
    decals: SAND_OWN.decals,
    patches: SAND_OWN.patches,
    edges: [
      ...SAND_OWN.edgesOwn,
      ...treesOf("sand", "palm").slice(0, 3),
      ...treesOf("sand", "barrel").slice(0, 2),
      ...mapDetails("sand"),
    ],
  },
  badlands: {
    // A bleached hot sky; the haze at the horizon is warm dust.
    sky: ["#6aa3cf", "#7daed3", "#92bad6", "#aac4d4", "#cdcbc2"],
    far: "#c49268",
    horizon: BADLANDS_OWN.horizon,
    // One thin wisp of the desert's cloud: the sky stays nearly clear.
    clouds: SAND_OWN.clouds,
    obstacles: BADLANDS_OWN.obstacles,
    decals: BADLANDS_OWN.decals,
    patches: BADLANDS_OWN.patches,
    edges: [
      ...BADLANDS_OWN.edgesOwn,
      ...treesOf("badlands", "deadwood").slice(0, 3),
      ...treesOf("badlands", "deadbrush"),
      ...mapDetails("badlands"),
    ],
  },
  wasteland: {
    // An overcast, smoky sky over the burnt ground.
    sky: ["#7c7f85", "#888a8d", "#959592", "#a29f99", "#b0aaa0"],
    far: "#767069",
    horizon: WASTELAND_OWN.horizon,
    clouds: WASTELAND_OWN.clouds,
    obstacles: WASTELAND_OWN.obstacles,
    decals: WASTELAND_OWN.decals,
    patches: WASTELAND_OWN.patches,
    edges: [
      ...WASTELAND_OWN.edgesOwn,
      ...treesOf("wasteland", "snag").slice(0, 3),
      ...treesOf("wasteland", "deadoak").slice(0, 2),
      ...mapDetails("wasteland"),
    ],
  },
  // A red-dark sky over black cones (the Heroes II volcanic mood).
  volcanic: {
    sky: ["#2a1216", "#3e161a", "#5a1c1c", "#78261e", "#963622"],
    far: "#4a302c",
    horizon: VOLCANIC_OWN.horizon,
    clouds: VOLCANIC_OWN.clouds,
    obstacles: VOLCANIC_OWN.obstacles,
    decals: VOLCANIC_OWN.decals,
    patches: VOLCANIC_OWN.patches,
    edges: [
      ...VOLCANIC_OWN.edgesOwn,
      ...treesOf("volcanic", "charred").slice(0, 3),
      ...treesOf("volcanic", "ashen").slice(0, 2),
      ...mapDetails("volcanic"),
    ],
  },
  // A clear wintry sky over white alpine peaks.
  snow: {
    sky: ["#7fa6cc", "#8cb0d4", "#9bbcdb", "#abc8e2", "#bdd4e8"],
    far: "#c4d2e2",
    horizon: SNOW_OWN.horizon,
    clouds: SNOW_OWN.clouds,
    obstacles: SNOW_OWN.obstacles,
    decals: SNOW_OWN.decals,
    patches: SNOW_OWN.patches,
    edges: [
      ...SNOW_OWN.edgesOwn,
      ...treesOf("snow", "spruce").slice(0, 3),
      ...treesOf("snow", "fir").slice(0, 1),
      ...mapDetails("snow"),
    ],
  },
  // A pastel candy sky, lilac fading to pink, over iced chocolate hills.
  frosting: {
    sky: ["#a890d8", "#b89ade", "#caa6e2", "#dab4e4", "#e8c4e4"],
    far: "#9a6e5e",
    horizon: FROSTING_OWN.horizon,
    clouds: FROSTING_OWN.clouds,
    obstacles: FROSTING_OWN.obstacles,
    decals: FROSTING_OWN.decals,
    patches: FROSTING_OWN.patches,
    edges: [
      ...FROSTING_OWN.edgesOwn,
      ...treesOf("frosting", "cotton").slice(0, 2),
      ...treesOf("frosting", "frosted").slice(0, 2),
      ...treesOf("frosting", "lollipop").slice(0, 1),
      ...mapDetails("frosting"),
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
  ...[JUNGLE_OWN, SWAMP_OWN, STEPPE_OWN].flatMap((own) => [
    ...own.horizon,
    ...own.clouds,
    ...own.obstacles,
    ...own.decals,
    ...own.patches,
    ...own.edgesOwn,
  ]),
  ...Object.values(SAND_OWN).flat(),
  ...Object.values(BADLANDS_OWN).flat(),
  ...Object.values(WASTELAND_OWN).flat(),
  ...VOLCANIC_OWN.horizon,
  ...VOLCANIC_OWN.clouds,
  ...VOLCANIC_OWN.obstacles,
  ...VOLCANIC_OWN.decals,
  ...VOLCANIC_OWN.patches,
  ...VOLCANIC_OWN.edgesOwn,
  ...SNOW_OWN.horizon,
  ...SNOW_OWN.clouds,
  ...SNOW_OWN.obstacles,
  ...SNOW_OWN.decals,
  ...SNOW_OWN.patches,
  ...SNOW_OWN.edgesOwn,
  ...FROSTING_OWN.horizon,
  ...FROSTING_OWN.clouds,
  ...FROSTING_OWN.obstacles,
  ...FROSTING_OWN.decals,
  ...FROSTING_OWN.patches,
  ...FROSTING_OWN.edgesOwn,
];
