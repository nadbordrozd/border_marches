/**
 * Loads the images the adventure map draws (from src/assets/manifest.ts, as
 * the packed files of packs.ts) and reads the pixels of the rasters the
 * ground painter samples (the textured grounds and the water tiles).
 */
import {
  GROUND_OVERLAYS,
  GROUND_TERRAINS,
  GROUND_TEXTURES,
  REGOLITH_REVIEW_TEXTURE,
  WATER_TILES,
} from "../../assets/manifest";
import type { GroundTerrain } from "../../assets/manifest";
import { AssetFiles, packedFile } from "./asset-files";
import type { Progress } from "./asset-files";
import { GROUND_CALM, calmTexture } from "./ground";
import type { EdgeMask, GroundCalm, GroundSources, PixelImage } from "./ground";
import { groundReview, scaleContrast } from "./ground-review";
import { filesForMap } from "./packs";
import type { DrawnMap } from "./packs";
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

/** Review only (bead bzc.144, G0): the steppe calm of before bead bzc.138. */
const REVIEW_LEGACY_CALM: Readonly<Partial<Record<GroundTerrain, GroundCalm>>> =
  { steppe: { radius: 40, flatten: 0.85, contrast: 0.8, dark: 0.6 } };

const TEXTURE_TERRAIN: ReadonlyMap<string, GroundTerrain> = new Map(
  GROUND_TERRAINS.map((terrain) => [GROUND_TEXTURES[terrain].key, terrain]),
);
const OVERLAY_TERRAIN: ReadonlyMap<string, GroundTerrain> = new Map(
  GROUND_TERRAINS.flatMap((terrain) => {
    const overlay = GROUND_OVERLAYS[terrain];
    return overlay === undefined ? [] : [[overlay.key, terrain] as const];
  }),
);

/**
 * The map's art on one page (bead bzc.284): what each map needs is loaded
 * as packed files (packs.ts, asset-files.ts) and kept for the next game.
 */
export class MapArt {
  private readonly files: AssetFiles;
  private readonly opened = new Set<string>();
  private readonly images = new Map<string, CanvasImageSource>();
  private readonly textures: Partial<Record<GroundTerrain, PixelImage>> = {};
  private readonly overlays: Partial<Record<GroundTerrain, GlowOverlay>> = {};
  private edge: EdgeMask | undefined;

  /** `base` is Vite's BASE_URL. */
  constructor(private readonly base = "/") {
    this.files = new AssetFiles(base);
  }

  /** Fetches packed files ahead of need, a few at a time, in this order. */
  fetchAhead(names: readonly string[]): void {
    this.files.fetchAhead(names);
  }

  /**
   * Loads what the view needs to draw `map`, telling `onProgress` the bytes
   * that are here. Rejects with a FilesFailedError; calling it again asks
   * only for what is missing.
   */
  async load(map: DrawnMap, onProgress?: Progress): Promise<MapAssets> {
    const names = filesForMap(map);
    const blobs = await this.files.load(names, onProgress);
    for (const [name, blob] of blobs) {
      if (this.opened.has(name)) continue;
      await this.open(name, blob);
      this.opened.add(name);
    }
    const water = (depth: "shallow" | "deep"): PixelImage[] =>
      WATER_TILES.filter((tile) => tile.depth === depth).map((tile) => {
        const image = this.images.get(tile.key);
        if (image === undefined)
          throw new Error(`map renderer: missing ${tile.key}`);
        return readPixels(image, tile.w, tile.h);
      });
    return {
      images: this.images,
      ground: {
        textures: this.textures,
        overlays: this.overlays,
        ...(this.edge === undefined ? {} : { edge: this.edge }),
        water: { shallow: water("shallow"), deep: water("deep") },
      },
    };
  }

  /** Decodes a file: a sheet into its sprites, a texture into pixels. */
  private async open(name: string, blob: Blob): Promise<void> {
    // Unmultiplied: an overlay's see-through colours keep their last bit.
    const bitmap = await createImageBitmap(blob, { premultiplyAlpha: "none" });
    const { sprites } = packedFile(name);
    if (sprites !== undefined) {
      const cut = await Promise.all(
        Object.entries(sprites).map(
          async ([key, box]) =>
            [key, await createImageBitmap(bitmap, ...box)] as const,
        ),
      );
      for (const [key, image] of cut) this.images.set(key, image);
    } else {
      const png = reviewPng(name);
      const pixels =
        png === null
          ? readPixels(bitmap, bitmap.width, bitmap.height)
          : await pngPixels(`${this.base}${png}`);
      const ground = TEXTURE_TERRAIN.get(name);
      const over = OVERLAY_TERRAIN.get(name);
      if (ground !== undefined)
        this.textures[ground] = groundTexture(ground, pixels);
      else if (over !== undefined) this.overlays[over] = glowOverlay(pixels);
      else this.edge = edgeMask(pixels);
    }
    bitmap.close();
  }
}

/**
 * The PNG that a review (ground-review.ts) reads in place of a packed
 * texture, or null: the regolith for the badlands, or the texture's own PNG
 * (the review pack serves other files at those addresses).
 */
function reviewPng(name: string): string | null {
  const review = groundReview();
  if (review.regolith && name === GROUND_TEXTURES.badlands.key)
    return REGOLITH_REVIEW_TEXTURE.path;
  return review.png ? (packedFile(name).source ?? null) : null;
}

async function pngPixels(url: string): Promise<PixelImage> {
  const image = await loadImage(url);
  return readPixels(image, image.naturalWidth, image.naturalHeight);
}

/**
 * A ground's texture as the painter samples it: calmer where the source is
 * too busy (bead xaj.27; G0 calms the steppe as it was then) and with its
 * contrast at the ground intensity (ground-intensity.ts, bead bzc.164),
 * scaled round the mean once here, never re-baked.
 */
function groundTexture(terrain: GroundTerrain, pixels: PixelImage): PixelImage {
  const review = groundReview();
  const calm = review.legacy
    ? REVIEW_LEGACY_CALM[terrain]
    : GROUND_CALM[terrain];
  const calmed = calm === undefined ? pixels : calmTexture(pixels, calm);
  return review.contrast === 1
    ? calmed
    : scaleContrast(calmed, review.contrast);
}

/** The border brush (bead bzc.138): one byte per pixel, from its grey. */
function edgeMask({ width, height, data }: PixelImage): EdgeMask {
  return {
    size: width,
    values: Uint8Array.from(
      { length: width * height },
      (_, p) => data[p * 4] ?? 128,
    ),
  };
}
