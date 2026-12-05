/**
 * Loads the images the adventure map draws (from src/assets/manifest.ts)
 * and reads the pixels of the rasters the ground painter samples (the
 * textured grounds and the water tiles).
 */
import {
  GROUND_EDGE_MASK,
  GROUND_OVERLAYS,
  GROUND_TERRAINS,
  GROUND_TEXTURES,
  REGOLITH_REVIEW_TEXTURE,
  HERO_ASSETS,
  MOUNTAIN_PIECES,
  TOWN_3X2_ASSETS,
  DOODAD_ASSETS,
  OBJECT_ASSETS,
  TOWN_ASSETS,
  UNIT_ASSETS,
  WATER_TILES,
  assetUrl,
} from "../../assets/manifest";
import type { GroundTerrain, ImageAsset } from "../../assets/manifest";
import { DECORATION_ASSETS } from "../../assets/decorations";
import { FALLBACK_ICON_ASSETS, iconFor, iconIds } from "../../assets/icons";
import {
  ARTIFACT_CLOTH,
  MAP_OBJECT_ASSETS,
  SHIP_ASSETS,
} from "../../assets/map-objects";
import { OWNER_FLAG } from "../../assets/owner-flag";
import { PEAK_ASSETS } from "../../assets/peaks";
import { REEF_ASSETS } from "../../assets/reefs";
import { SCENERY_ASSETS } from "../../assets/scenery";
import { SEA_SCENERY_IMAGES } from "../../assets/sea-scenery";
import { TREE_ASSETS } from "../../assets/trees";
import { GROUND_CALM, calmTexture } from "./ground";
import type { EdgeMask, GroundCalm, GroundSources, PixelImage } from "./ground";
import { groundReview, scaleContrast } from "./ground-review";
import { glowOverlay } from "./terrain-motion";
import type { GlowOverlay } from "./terrain-motion";

export interface MapAssets {
  /** Every loaded image by manifest key. */
  readonly images: ReadonlyMap<string, CanvasImageSource>;
  readonly ground: GroundSources;
}

export type Surface = HTMLCanvasElement | OffscreenCanvas;

/** A 2D surface of the given size (an OffscreenCanvas where available). */
export function createSurface(width: number, height: number): Surface {
  if (typeof OffscreenCanvas !== "undefined")
    return new OffscreenCanvas(width, height);
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  return canvas;
}

export function context2d(
  surface: Surface,
): CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D {
  const context = surface.getContext("2d", { willReadFrequently: false }) as
    CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D | null;
  if (context === null) throw new Error("map renderer: no 2D context");
  return context;
}

function loadImage(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.decoding = "async";
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error(`map renderer: cannot load ${url}`));
    image.src = url;
  });
}

function readPixels(
  image: CanvasImageSource,
  width: number,
  height: number,
): PixelImage {
  const surface = createSurface(width, height);
  const context = context2d(surface);
  context.drawImage(image, 0, 0);
  return {
    width,
    height,
    data: context.getImageData(0, 0, width, height).data,
  };
}

/** The manifest entries the map draws. */
export function mapAssetList(): ImageAsset[] {
  return [
    // Review only (bead bzc.178): the regolith, loaded when the URL asks.
    ...(groundReview().regolith ? [REGOLITH_REVIEW_TEXTURE] : []),
    ...Object.values(GROUND_TEXTURES),
    ...Object.values(GROUND_OVERLAYS).filter((a) => a !== undefined),
    GROUND_EDGE_MASK,
    ...WATER_TILES,
    ...MOUNTAIN_PIECES,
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

/** Review only (bead bzc.144, G0): the steppe calm of before bead bzc.138. */
const REVIEW_LEGACY_CALM: Readonly<Partial<Record<GroundTerrain, GroundCalm>>> =
  { steppe: { radius: 40, flatten: 0.85, contrast: 0.8, dark: 0.6 } };

/** Loads everything the map draws; `base` is Vite's BASE_URL. */
export async function loadMapAssets(base = "/"): Promise<MapAssets> {
  const list = mapAssetList();
  const loaded = await Promise.all(
    list.map(
      async (asset) =>
        [asset.key, await loadImage(assetUrl(asset, base))] as const,
    ),
  );
  const images = new Map<string, CanvasImageSource>(loaded);
  const get = (asset: ImageAsset): CanvasImageSource => {
    const image = images.get(asset.key);
    if (image === undefined)
      throw new Error(`map renderer: missing ${asset.key}`);
    return image;
  };
  // The ground intensity and the review switches (beads bzc.164 and bzc.144,
  // ground-intensity.ts and ground-review.ts).
  const review = groundReview();
  const textures = Object.fromEntries(
    GROUND_TERRAINS.map((terrain) => {
      const asset = GROUND_TEXTURES[terrain];
      const image = get(
        review.regolith && terrain === "badlands"
          ? REGOLITH_REVIEW_TEXTURE
          : asset,
      );
      // G0 reads the pre-bzc.138 texture files (served by the review pack)
      // at their own size and calms the steppe as it was then.
      const legacy = review.legacy && image instanceof HTMLImageElement;
      const pixels = legacy
        ? readPixels(image, image.naturalWidth, image.naturalHeight)
        : readPixels(image, asset.w, asset.h);
      // Calmer textures where the source is too busy (bead xaj.27).
      const calm = review.legacy
        ? REVIEW_LEGACY_CALM[terrain]
        : GROUND_CALM[terrain];
      const calmed = calm === undefined ? pixels : calmTexture(pixels, calm);
      // The texture contrast at the ground intensity (ground-intensity.ts,
      // bead bzc.164): scaled round the mean once here, never re-baked.
      return [
        terrain,
        review.contrast === 1 ? calmed : scaleContrast(calmed, review.contrast),
      ];
    }),
  ) as Record<GroundTerrain, PixelImage>;
  // The lava glowing in a ground's cracks (beads bzc.83, bzc.177).
  const overlays: Partial<Record<GroundTerrain, GlowOverlay>> = {};
  for (const terrain of GROUND_TERRAINS) {
    const asset = GROUND_OVERLAYS[terrain];
    if (asset !== undefined)
      overlays[terrain] = glowOverlay(readPixels(get(asset), asset.w, asset.h));
  }
  // The border brush (bead bzc.138): one byte per pixel, from its grey.
  const edgePixels = readPixels(
    get(GROUND_EDGE_MASK),
    GROUND_EDGE_MASK.w,
    GROUND_EDGE_MASK.h,
  );
  const edge: EdgeMask = {
    size: GROUND_EDGE_MASK.w,
    values: Uint8Array.from(
      { length: GROUND_EDGE_MASK.w * GROUND_EDGE_MASK.h },
      (_, p) => edgePixels.data[p * 4] ?? 128,
    ),
  };
  const water = (depth: "shallow" | "deep"): PixelImage[] =>
    WATER_TILES.filter((tile) => tile.depth === depth).map((tile) =>
      readPixels(get(tile), tile.w, tile.h),
    );
  return {
    images,
    ground: {
      textures,
      overlays,
      edge,
      water: { shallow: water("shallow"), deep: water("deep") },
    },
  };
}
