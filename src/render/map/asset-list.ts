/** The images the adventure map draws, from the asset tables. */
import {
  DOODAD_ASSETS,
  GROUND_EDGE_MASK,
  GROUND_OVERLAYS,
  GROUND_TEXTURES,
  HERO_ASSETS,
  HERO_TURN_ASSETS,
  OBJECT_ASSETS,
  TOWN_3X2_ASSETS,
  TOWN_ASSETS,
  UNIT_ASSETS,
  WATER_TILES,
} from "../../assets/manifest";
import type { ImageAsset } from "../../assets/manifest";
import { DECORATION_ASSETS } from "../../assets/decorations";
import { FALLBACK_ICON_ASSETS, iconFor, iconIds } from "../../assets/icons";
import {
  ARTIFACT_CLOTH,
  MAP_OBJECT_ASSETS,
  SHIP_ASSETS,
  SHIP_TURN_ASSETS,
} from "../../assets/map-objects";
import { OWNER_FLAG } from "../../assets/owner-flag";
import { PEAK_ASSETS } from "../../assets/peaks";
import { REEF_ASSETS } from "../../assets/reefs";
import { SCENERY_ASSETS } from "../../assets/scenery";
import { SEA_SCENERY_IMAGES } from "../../assets/sea-scenery";
import { TREE_ASSETS } from "../../assets/trees";

/** The sprites the map draws (the water's tiles among them). */
export function mapSpriteList(): ImageAsset[] {
  return [
    ...WATER_TILES,
    ...TOWN_3X2_ASSETS,
    ...DOODAD_ASSETS,
    ...SCENERY_ASSETS,
    // Sea scenery (bzc.201): small things afloat on open water.
    ...SEA_SCENERY_IMAGES,
    ...DECORATION_ASSETS,
    ...TREE_ASSETS,
    ...PEAK_ASSETS,
    // The reef rocks of the naval maps (bzc.176).
    ...REEF_ASSETS,
    ...TOWN_ASSETS,
    ...UNIT_ASSETS,
    ...HERO_ASSETS,
    // The heroes and ships turned to the way they go (bead bzc.290).
    ...HERO_TURN_ASSETS,
    ...SHIP_TURN_ASSETS,
    ...OBJECT_ASSETS,
    ...MAP_OBJECT_ASSETS,
    // Loose artifacts are drawn as their own icon on a cloth (bzc.105).
    ARTIFACT_CLOTH,
    // Ships (bzc.158): the sailing and pirate looks; the moored one is the
    // Moored Boat's object art above.
    ...SHIP_ASSETS,
    // The owner flag, recoloured per player when drawn (bead bzc.146).
    OWNER_FLAG,
    // Each artifact's own icon as the map draws it: its 64 px redraw (beads
    // bzc.233, bzc.236), and the 32 px fallback for an unknown id.
    ...iconIds("artifact").map((id) => iconFor("artifact", id).asset),
    FALLBACK_ICON_ASSETS.artifact,
  ];
}

/** Every image the map draws: its sprites and the ground textures. */
export function mapAssetList(): ImageAsset[] {
  return [
    ...Object.values(GROUND_TEXTURES),
    ...Object.values(GROUND_OVERLAYS).filter((a) => a !== undefined),
    GROUND_EDGE_MASK,
    ...mapSpriteList(),
  ];
}
