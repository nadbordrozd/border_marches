/**
 * The naval battle's art (docs/design/NAVAL.md 10.2, bead bzc.160), keyed
 * by the piece keys of `render/battle/naval.ts` (`NAVAL_PIECE_KEYS`). A key
 * listed here is drawn from its images; a key left out (the water) stays
 * drawn in code, as does any piece whose image fails to load.
 *
 * The props are crops of the accepted takes of studio set `battle-props`;
 * the deck is baked by `tools/art/ground-bake.mjs` from set `grounds-deck`
 * (art/bake/grounds.json, `surfaces.deck`).
 */
import type { ImageAsset } from "./manifest";

const piece = (
  key: string,
  file: string,
  w: number,
  h: number,
): ImageAsset => ({
  key,
  path: `assets/battle/${file}.png`,
  w,
  h,
  category: "battle-piece",
});

export const DECK_TEXTURE = piece("battle-deck", "deck", 259, 259);

/**
 * Where the deck texture's boards start (its columns), and its width last:
 * the renderer shuffles and staggers the boards, so the deck never shows
 * the texture's period.
 */
export const DECK_BOARDS: readonly number[] = [
  0, 30, 61, 93, 123, 153, 184, 215, 259,
];

/**
 * Images per piece key. The reef has two shapes (picked by hex); the deck
 * gun has the attacker's (muzzle east) and the defender's (muzzle west),
 * since a sprite is never mirrored.
 */
export const BATTLE_PIECE_ART = {
  "battle-deck": [DECK_TEXTURE],
  "battle-mast": [piece("battle-mast", "mast", 64, 122)],
  "battle-crate": [piece("battle-crate", "crates", 50, 40)],
  "battle-reef": [
    piece("battle-reef", "reef-a", 48, 38),
    piece("battle-reef-b", "reef-b", 48, 34),
  ],
  "battle-deck-gun": [
    piece("battle-deck-gun", "deck-gun-east", 38, 27),
    piece("battle-deck-gun-west", "deck-gun-west", 43, 30),
  ],
} as const satisfies Record<string, readonly ImageAsset[]>;

/**
 * The naval battle scene (bead bzc.229, docs/design/BATTLE_SCENE.md
 * section 6 (d)): what stands around a sea layout's field, as the
 * terrain rows of `battle-scenery.ts` do for a land field. Crops of the
 * accepted takes of studio set `battle-naval`, in `assets/battle/naval/`.
 */
export interface NavalSceneArt {
  /** The sky's colour bands, top first (hard steps, dithered seams). */
  readonly sky: readonly string[];
  /** The far sea's bands from the horizon down toward the field. */
  readonly sea: readonly string[];
  /** Far islands standing on the sea horizon. */
  readonly horizon: readonly ImageAsset[];
  /** A distant sail on the horizon (at most one per view). */
  readonly sails: readonly ImageAsset[];
  readonly clouds: readonly ImageAsset[];
  /**
   * Bays of the ship's bulwark, each with a post at both ends, tiled
   * along the top of a deck; the first is the plain one, the others
   * are mixed in now and then. All share the same height and posts.
   */
  readonly bulwark: readonly ImageAsset[];
  /** How many columns of a bay's post the next bay overlaps. */
  readonly bulwarkPost: number;
  /** Upright deck clutter standing beside the field (never on a hex). */
  readonly clutter: readonly ImageAsset[];
  /** Flat details lying on the deck (passable). */
  readonly decals: readonly ImageAsset[];
  /** Flat hatch gratings set in the deck (passable). */
  readonly hatches: readonly ImageAsset[];
}

const naval = (file: string, w: number, h: number): ImageAsset => ({
  key: `battle-naval-${file}`,
  path: `assets/battle/naval/${file}.png`,
  w,
  h,
  category: "battle-piece",
});

export const NAVAL_SCENE: NavalSceneArt = {
  sky: ["#6fb4e4", "#7dbde8", "#8cc6ec", "#9dcfef", "#b0d9f2"],
  sea: ["#8bb8d6", "#7aabcd", "#6a9dc3", "#5a8fb8", "#4c82ad"],
  horizon: [naval("islands-a", 118, 23), naval("coast-a", 217, 37)],
  sails: [naval("sail-a", 40, 30)],
  clouds: [
    {
      key: "battle-grass-cloud-a",
      path: "assets/battle/grass/cloud-a.png",
      w: 107,
      h: 48,
      category: "battle-scenery",
    },
  ],
  bulwark: [naval("bulwark", 100, 44)],
  bulwarkPost: 13,
  clutter: [
    naval("barrel", 34, 40),
    naval("barrels", 50, 41),
    naval("barrels-b", 50, 34),
    naval("rope-heap", 50, 41),
    naval("bucket", 36, 45),
    naval("net", 51, 42),
    naval("chest", 44, 39),
    naval("cannonballs", 48, 40),
    naval("sail-roll", 50, 37),
  ],
  decals: [
    naval("rope-coil", 25, 23),
    naval("rope-spiral", 25, 21),
    naval("rope-ring", 27, 25),
    naval("rope-s", 25, 27),
    naval("rope-wave", 28, 20),
    naval("puddle-a", 24, 14),
    naval("puddle-b", 27, 19),
    naval("tar-a", 27, 24),
    naval("tar-b", 21, 17),
    naval("straw-a", 25, 15),
    naval("straw-b", 20, 20),
    naval("ring-bolt", 25, 24),
    naval("pin", 19, 19),
  ],
  hatches: [naval("hatch-a", 41, 40), naval("hatch-b", 42, 40)],
};

/** The naval scene's own files (the grass cloud is listed with its set). */
export const NAVAL_SCENE_ASSETS: readonly ImageAsset[] = [
  ...NAVAL_SCENE.horizon,
  ...NAVAL_SCENE.sails,
  ...NAVAL_SCENE.bulwark,
  ...NAVAL_SCENE.clutter,
  ...NAVAL_SCENE.decals,
  ...NAVAL_SCENE.hatches,
];

export const BATTLE_PIECE_ASSETS: readonly ImageAsset[] = [
  ...Object.values(BATTLE_PIECE_ART).flat(),
  ...NAVAL_SCENE_ASSETS,
];
