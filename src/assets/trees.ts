/**
 * The small single trees of the forest canopy (bead border_marches-xaj.26,
 * docs/art/classes/trees.md): studio set `trees` and the ground sets,
 * generated at native display size, cropped to their opaque box plus 1 px,
 * never scaled or mirrored. Bead bzc.165 redrew every family at about 1.5x
 * (`x15-*` recipes, styled on the first takes): about 0.4-0.75 cell wide
 * and 36-64 px tall. `src/render/map/canopy.ts` crowds them into woods;
 * lone ones dot open ground (doodads.ts).
 */
import { GROUND_FAMILY } from "./ground-family";
import type { ArtGround } from "./ground-family";
import type { GroundTerrain, ImageAsset } from "./manifest";

export interface TreeAsset extends ImageAsset {
  readonly category: "tree";
  /** The art family whose woods use it (ground-family.ts). */
  readonly terrain: ArtGround;
  /** conifer, broadleaf, autumn, palm, ... */
  readonly species: string;
  readonly index: number;
}

/** [terrain, species, index, w, h] of every tree (file <species>-<index>.png). */
const TREE_ROWS: readonly (readonly [
  ArtGround,
  string,
  number,
  number,
  number,
])[] = [
  ["steppe", "oak", 1, 56, 53],
  ["steppe", "oak", 2, 60, 53],
  ["steppe", "oak", 3, 58, 53],
  ["steppe", "oak", 4, 56, 54],
  ["steppe", "oak", 5, 59, 53],
  ["steppe", "oak", 6, 54, 57],
  ["steppe", "oak", 7, 52, 57],
  ["steppe", "oak", 8, 59, 53],
  ["steppe", "birch", 1, 51, 58],
  ["steppe", "birch", 2, 53, 58],
  ["steppe", "birch", 3, 44, 59],
  ["steppe", "bent", 1, 53, 55],
  ["steppe", "bent", 2, 54, 55],
  ["steppe", "bent", 3, 54, 55],
  ["steppe", "bent", 4, 55, 56],
  ["grass", "broadleaf", 1, 58, 55],
  ["grass", "broadleaf", 2, 52, 55],
  ["grass", "broadleaf", 3, 45, 61],
  ["grass", "broadleaf", 4, 38, 58],
  ["grass", "broadleaf", 5, 36, 58],
  ["grass", "broadleaf", 6, 46, 59],
  ["grass", "broadleaf", 7, 46, 59],
  ["grass", "broadleaf", 8, 44, 59],
  ["grass", "broadleaf", 9, 52, 59],
  ["grass", "broadleaf", 10, 52, 60],
  ["grass", "broadleaf", 11, 58, 57],
  ["grass", "broadleaf", 12, 57, 56],
  ["grass", "autumn", 1, 55, 50],
  ["grass", "autumn", 2, 56, 50],
  ["grass", "autumn", 3, 56, 50],
  ["grass", "autumn", 4, 54, 48],
  ["grass", "autumn", 5, 56, 51],
  ["grass", "autumn", 6, 56, 51],
  ["grass", "autumn", 7, 56, 53],
  ["grass", "autumn", 8, 55, 51],
  ["grass", "autumn", 9, 45, 51],
  ["grass", "autumn", 10, 46, 51],
  ["grass", "autumn", 11, 46, 53],
  ["grass", "autumn", 12, 40, 54],
  ["grass", "autumn", 13, 56, 53],
  ["grass", "autumn", 14, 56, 53],
  ["grass", "autumn", 15, 56, 53],
  ["grass", "autumn", 16, 56, 53],
  ["grass", "autumn", 17, 31, 50],
  ["grass", "autumn", 18, 35, 50],
  ["grass", "autumn", 19, 33, 50],
  ["grass", "autumn", 20, 35, 47],
  // Bead bzc.198: the badlands woods are dry dead trees (set
  // `badlands-snags`); the junipers, pinyons, mesquites and gnarled trees
  // of beads xaj.27 and bzc.165 are retired.
  ["badlands", "deadwood", 1, 44, 55],
  ["badlands", "deadwood", 2, 61, 49],
  ["badlands", "deadwood", 3, 41, 51],
  ["badlands", "deadwood", 4, 57, 48],
  ["badlands", "deadwood", 5, 47, 48],
  ["badlands", "deadwood", 6, 36, 53],
  ["badlands", "deadwood", 7, 60, 50],
  ["badlands", "snag", 1, 31, 49],
  ["badlands", "snag", 2, 48, 54],
  ["badlands", "snag", 3, 40, 56],
  ["badlands", "deadbrush", 1, 34, 37],
  ["jungle", "palm", 1, 30, 47],
  ["jungle", "palm", 2, 33, 47],
  ["jungle", "palm", 3, 35, 47],
  ["jungle", "palm", 4, 33, 47],
  ["jungle", "palm", 5, 36, 47],
  ["jungle", "palm", 6, 37, 50],
  ["jungle", "palm", 7, 36, 48],
  ["jungle", "palm", 8, 37, 52],
  ["jungle", "broadleaf", 1, 56, 59],
  ["jungle", "broadleaf", 2, 55, 59],
  ["jungle", "broadleaf", 3, 55, 59],
  ["jungle", "broadleaf", 4, 55, 59],
  ["jungle", "broadleaf", 5, 46, 62],
  ["jungle", "broadleaf", 6, 44, 62],
  ["jungle", "broadleaf", 7, 45, 62],
  ["jungle", "broadleaf", 8, 52, 61],
  ["jungle", "broadleaf", 9, 61, 47],
  ["jungle", "broadleaf", 10, 61, 47],
  ["jungle", "broadleaf", 11, 61, 47],
  ["jungle", "broadleaf", 12, 61, 48],
  ["jungle", "banana", 1, 60, 58],
  ["jungle", "banana", 2, 59, 60],
  ["jungle", "banana", 3, 58, 59],
  ["jungle", "banana", 4, 55, 57],
  ["grass", "conifer", 1, 28, 50],
  ["grass", "conifer", 2, 30, 56],
  ["grass", "conifer", 3, 32, 58],
  ["grass", "conifer", 4, 31, 56],
  ["grass", "conifer", 5, 34, 57],
  ["grass", "conifer", 6, 30, 52],
  ["grass", "conifer", 7, 38, 57],
  ["grass", "conifer", 8, 33, 53],
  ["grass", "conifer", 9, 30, 55],
  ["grass", "conifer", 10, 27, 51],
  ["grass", "conifer", 11, 32, 51],
  ["grass", "conifer", 12, 32, 50],
  ["grass", "conifer", 13, 34, 55],
  ["grass", "conifer", 14, 32, 54],
  ["grass", "conifer", 15, 34, 51],
  ["grass", "conifer", 16, 34, 52],
  ["wasteland", "pine", 1, 40, 61],
  ["wasteland", "pine", 2, 39, 63],
  ["wasteland", "pine", 3, 38, 60],
  ["wasteland", "pine", 4, 38, 62],
  ["wasteland", "deadoak", 1, 47, 63],
  ["wasteland", "deadoak", 2, 57, 59],
  ["wasteland", "deadoak", 3, 54, 58],
  ["wasteland", "deadoak", 4, 59, 62],
  ["wasteland", "snag", 1, 42, 53],
  ["wasteland", "snag", 2, 40, 46],
  ["wasteland", "snag", 3, 32, 52],
  ["wasteland", "snag", 4, 31, 50],
  ["wasteland", "snag", 5, 44, 59],
  ["wasteland", "snag", 6, 35, 60],
  ["wasteland", "snag", 7, 30, 54],
  ["wasteland", "snag", 8, 41, 53],
  ["wasteland", "leafy", 1, 54, 60],
  ["wasteland", "leafy", 2, 60, 60],
  ["wasteland", "leafy", 3, 42, 57],
  ["wasteland", "leafy", 4, 56, 58],
  ["wasteland", "leafy", 5, 56, 57],
  ["wasteland", "leafy", 6, 54, 63],
  // Snowy woods (bead bzc.87, set winter-trees).
  ["snow", "spruce", 1, 26, 51],
  ["snow", "spruce", 2, 26, 55],
  ["snow", "spruce", 3, 30, 51],
  ["snow", "spruce", 4, 32, 51],
  ["snow", "spruce", 5, 34, 52],
  ["snow", "spruce", 6, 36, 50],
  ["snow", "spruce", 7, 36, 53],
  ["snow", "spruce", 8, 36, 47],
  ["snow", "spruce", 9, 38, 46],
  ["snow", "spruce", 10, 37, 46],
  ["snow", "spruce", 11, 40, 50],
  ["snow", "spruce", 12, 32, 51],
  ["snow", "spruce", 13, 36, 49],
  ["snow", "spruce", 14, 36, 49],
  ["snow", "spruce", 15, 34, 49],
  ["snow", "fir", 1, 36, 47],
  ["snow", "fir", 2, 30, 52],
  ["snow", "fir", 3, 28, 51],
  ["snow", "fir", 4, 30, 49],
  ["snow", "birch", 1, 28, 52],
  ["snow", "birch", 2, 28, 52],
  ["snow", "birch", 3, 30, 52],
  ["snow", "larch", 1, 35, 51],
  ["snow", "larch", 2, 35, 51],
  ["snow", "larch", 3, 34, 51],
  ["snow", "larch", 4, 34, 51],
  ["snow", "larch", 5, 45, 48],
  ["snow", "larch", 6, 44, 48],
  ["snow", "larch", 7, 45, 48],
  ["snow", "larch", 8, 44, 48],
  // Desert groves (bead bzc.88, set desert-trees): palms and cacti.
  ["sand", "palm", 1, 46, 58],
  ["sand", "palm", 2, 46, 61],
  ["sand", "palm", 3, 46, 58],
  ["sand", "palm", 4, 46, 61],
  ["sand", "palm", 5, 50, 56],
  ["sand", "palm", 6, 52, 54],
  ["sand", "palm", 7, 52, 55],
  ["sand", "palm", 8, 52, 57],
  ["sand", "palm", 9, 36, 59],
  ["sand", "palm", 10, 44, 55],
  ["sand", "palm", 11, 42, 56],
  ["sand", "palm", 12, 37, 53],
  ["sand", "palm", 13, 60, 61],
  ["sand", "palm", 14, 60, 61],
  ["sand", "saguaro", 1, 46, 59],
  ["sand", "saguaro", 2, 44, 58],
  ["sand", "saguaro", 3, 46, 58],
  ["sand", "saguaro", 4, 48, 58],
  ["sand", "pear", 1, 56, 56],
  ["sand", "pear", 2, 58, 52],
  ["sand", "pear", 3, 56, 56],
  ["sand", "pear", 4, 56, 51],
  ["sand", "column", 1, 51, 59],
  ["sand", "column", 2, 44, 54],
  ["sand", "column", 3, 46, 56],
  ["sand", "column", 4, 45, 54],
  ["sand", "barrel", 1, 37, 36],
  ["sand", "barrel", 2, 39, 38],
  ["sand", "barrel", 3, 38, 38],
  ["sand", "barrel", 4, 39, 35],
  // Candy groves (bead bzc.115, set candy-trees).
  ["frosting", "lollipop", 1, 34, 59],
  ["frosting", "lollipop", 2, 33, 59],
  ["frosting", "lollipop", 3, 33, 59],
  ["frosting", "lollipop", 4, 34, 60],
  ["frosting", "lollipop", 5, 35, 61],
  ["frosting", "lollipop", 6, 45, 60],
  ["frosting", "lollipop", 7, 34, 61],
  ["frosting", "lollipop", 8, 34, 61],
  ["frosting", "gumdrop", 1, 42, 44],
  ["frosting", "gumdrop", 2, 46, 38],
  ["frosting", "gumdrop", 3, 42, 35],
  ["frosting", "frosted", 1, 34, 46],
  ["frosting", "frosted", 2, 40, 45],
  ["frosting", "frosted", 3, 30, 46],
  ["frosting", "frosted", 4, 32, 46],
  ["frosting", "frosted", 5, 38, 46],
  ["frosting", "frosted", 6, 32, 48],
  ["frosting", "frosted", 7, 40, 50],
  ["frosting", "frosted", 8, 40, 46],
  ["frosting", "cotton", 1, 50, 61],
  ["frosting", "cotton", 2, 51, 62],
  ["frosting", "cotton", 3, 49, 64],
  ["frosting", "cotton", 4, 50, 64],
  ["frosting", "cotton", 5, 49, 64],
  ["frosting", "cotton", 6, 48, 64],
  ["frosting", "cotton", 7, 49, 64],
  ["frosting", "cotton", 8, 48, 64],
  ["frosting", "cane", 1, 46, 54],
  // The volcanic plains' woods (bead bzc.125, set volcanic-trees), kept in the
  // wasteland family's folder; only the volcanic woods draw them.
  ["wasteland", "charred", 1, 40, 55],
  ["wasteland", "charred", 2, 46, 53],
  ["wasteland", "charred", 3, 42, 50],
  ["wasteland", "charred", 4, 42, 50],
  ["wasteland", "charred", 5, 41, 55],
  ["wasteland", "charred", 6, 40, 51],
  ["wasteland", "charred", 7, 38, 46],
  ["wasteland", "ashen", 1, 38, 55],
  ["wasteland", "ashen", 2, 38, 49],
  ["wasteland", "ashen", 3, 31, 48],
  ["wasteland", "ashen", 4, 45, 47],
  ["wasteland", "ashen", 5, 32, 54],
  ["wasteland", "cindersnag", 1, 37, 43],
  ["wasteland", "cindersnag", 2, 37, 48],
  ["wasteland", "cindersnag", 3, 37, 43],
  ["wasteland", "cindersnag", 4, 38, 46],
  ["wasteland", "emberleaf", 1, 41, 44],
  ["wasteland", "emberleaf", 2, 42, 44],
  ["wasteland", "emberleaf", 3, 41, 44],
  ["wasteland", "emberleaf", 4, 42, 44],
  ["wasteland", "emberleaf", 5, 35, 49],
  ["wasteland", "emberleaf", 6, 32, 49],
  ["wasteland", "emberleaf", 7, 34, 49],
  ["wasteland", "emberleaf", 8, 33, 49],
  // Swamp groves (bead bzc.126, set swamp-trees).
  ["swamp", "willow", 1, 45, 43],
  ["swamp", "willow", 2, 44, 43],
  ["swamp", "willow", 3, 45, 43],
  ["swamp", "willow", 4, 45, 43],
  ["swamp", "willow", 5, 48, 45],
  ["swamp", "willow", 6, 48, 46],
  ["swamp", "cypress", 1, 40, 62],
  ["swamp", "cypress", 2, 40, 62],
  ["swamp", "cypress", 3, 40, 63],
  ["swamp", "cypress", 4, 39, 60],
  ["swamp", "cypress", 5, 38, 60],
  ["swamp", "cypress", 6, 38, 58],
  ["swamp", "mossoak", 1, 43, 47],
  ["swamp", "mossoak", 2, 41, 47],
  ["swamp", "mossoak", 3, 41, 47],
  ["swamp", "mossoak", 4, 41, 47],
  ["swamp", "mossoak", 5, 45, 55],
  ["swamp", "mossoak", 6, 42, 53],
  ["swamp", "mossoak", 7, 44, 55],
  ["swamp", "mossoak", 8, 41, 53],
  ["swamp", "mangrove", 1, 40, 53],
  ["swamp", "mangrove", 2, 38, 54],
  ["swamp", "bush", 1, 38, 48],
  ["swamp", "bush", 2, 51, 58],
  ["swamp", "bush", 3, 54, 59],
  ["swamp", "bush", 4, 54, 57],
  ["swamp", "bush", 5, 52, 57],
  ["swamp", "bush", 6, 55, 58],
];

export const TREE_ASSETS: readonly TreeAsset[] = TREE_ROWS.map(
  ([terrain, species, index, w, h]) => ({
    key: `tree-${terrain}-${species}-${index}`,
    path: `assets/terrain/trees/${terrain}/${species}-${index}.png`,
    w,
    h,
    category: "tree",
    terrain,
    species,
    index,
  }),
);

/**
 * How common each species is in the woods of each ground (relative). The
 * canopy also gathers each species into loose patches.
 */
const OWN_SPECIES_WEIGHTS: Readonly<
  Record<ArtGround, Readonly<Record<string, number>>>
> = {
  grass: { conifer: 5, broadleaf: 3, autumn: 5 },
  jungle: { broadleaf: 3, palm: 2.4, banana: 1 },
  steppe: { oak: 3.4, birch: 0.7, bent: 1 },
  // Badlands (bead bzc.198): bare grey-brown dead trees, broken snags
  // between them and a few dead shrubs.
  badlands: { deadwood: 4, snag: 1.6, deadbrush: 0.7 },
  wasteland: { deadoak: 3, leafy: 1.6, pine: 2, snag: 0.6 },
  // Snow (bead bzc.87): snow-laden spruces with darker firs to break up the
  // white, a few birches, golden larches in drifts.
  snow: { spruce: 5, fir: 2.4, birch: 0.9, larch: 2 },
  sand: { palm: 3.4, saguaro: 1.4, column: 0.8, pear: 0.8, barrel: 0.5 },
  // Frosting (bead bzc.115): frosted and cotton-candy crowns are the calm
  // base, lollipops and gumdrop bushes among them, candy canes in drifts.
  frosting: { frosted: 4, cotton: 3.4, lollipop: 2, gumdrop: 1, cane: 1.4 },
  // Swamp (bead bzc.126): dark mossy cypresses and oaks are the calm base,
  // mangroves and mossy bushes among them, pale willows in drifts.
  swamp: { cypress: 4, mossoak: 3, mangrove: 2.2, bush: 1, willow: 1.6 },
};

/** The species mix of each ground's woods: its art family's. */
export const TREE_SPECIES_WEIGHTS: Readonly<
  Record<GroundTerrain, Readonly<Record<string, number>>>
> = {
  ...OWN_SPECIES_WEIGHTS,
  // Bead bzc.125: the lava grows its own dead woods (charred trees most,
  // ash-grey ones between, a few ember snags and ember-leaved trees), from
  // the wasteland family's folder; the wasteland itself never draws them.
  volcanic: { ashen: 4, emberleaf: 2.2, cindersnag: 1.4, charred: 1.4 },
};

/**
 * Clumped species (bead xaj.27, after the Heroes II reference): they grow
 * only in drifts, where a slow noise over the map rises past the level
 * given here (canopy.ts `TreeSpecies.drift`), so the autumn trees of the
 * grass woods come in patches on a calm green base instead of confetti.
 */
export const TREE_SPECIES_DRIFT: Readonly<
  Partial<Record<GroundTerrain, Readonly<Record<string, number>>>>
> = {
  grass: { autumn: 0.57 },
  snow: { larch: 0.6 },
  frosting: { cane: 0.6 },
  swamp: { willow: 0.6 },
};

/** The trees of one ground and species. */
export function treesOf(
  terrain: GroundTerrain,
  species?: string,
): readonly TreeAsset[] {
  const family = GROUND_FAMILY[terrain];
  return TREE_ASSETS.filter(
    (tree) =>
      tree.terrain === family &&
      (species === undefined || tree.species === species),
  );
}
