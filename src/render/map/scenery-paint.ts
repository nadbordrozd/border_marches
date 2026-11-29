/**
 * The tone of the scenery (scenery.ts, bead bzc.194): it must stay calmer
 * than pickups and never read as a thing to take or a wall. Every scenery
 * image drawn on the map is a copy with its outline softened to a dark tone
 * of its ground and its colours pulled part of the way to the ground's.
 */
import { context2d, createSurface } from "./assets";
import type { Surface } from "./assets";
import type { SceneryLayer } from "../../assets/scenery";

type Rgb = readonly [number, number, number];

/** The mean colour of each ground's texture (art/bake/grounds.json). */
const GROUND_MEAN: Readonly<Record<string, Rgb>> = {
  grass: [139, 185, 94],
  jungle: [101, 162, 90],
  steppe: [204, 184, 111],
  badlands: [176, 110, 56],
  wasteland: [121, 114, 107],
  volcanic: [67, 54, 53],
  snow: [213, 227, 245],
  sand: [228, 185, 98],
  swamp: [79, 80, 45],
  frosting: [125, 75, 51],
};

export const SCENERY_TONE: Readonly<
  Record<
    SceneryLayer,
    {
      /** Share of the way to the pixel's own grey. */
      desaturate: number;
      /** Share of the way to the ground's colour. */
      blend: number;
      /** The outline: the ground's colour times this. */
      line: number;
    }
  >
> = {
  clump: { desaturate: 0.08, blend: 0.22, line: 0.48 },
  patch: { desaturate: 0, blend: 0.08, line: 0.52 },
};

/**
 * Per ground: how much of the blend applies, and a brightness factor. The
 * dark, busy cinder needs no blend and a lift or the pieces sink into it; a
 * blend toward white snow or pale sand would wash the flat pieces away, so
 * they are deepened a little instead.
 */
const GROUND_TONE: Readonly<Record<string, { blend: number; gain: number }>> = {
  volcanic: { blend: 0, gain: 1.14 },
  swamp: { blend: 0.7, gain: 1.04 },
  // The candy pieces keep most of their colour against the chocolate, as
  // the candy trees and decorations round them do.
  frosting: { blend: 0.6, gain: 1 },
  snow: { blend: 0.3, gain: 0.94 },
  sand: { blend: 0.4, gain: 0.95 },
};

/** Pixels darker than this are the outline. */
const OUTLINE_GREY = 46;

/** Tones the RGBA pixels of a scenery image in place. */
export function tonePixels(
  px: Uint8ClampedArray,
  terrain: string,
  layer: SceneryLayer,
): void {
  const ground = GROUND_MEAN[terrain] ?? [128, 128, 128];
  const tone = SCENERY_TONE[layer];
  const own = GROUND_TONE[terrain] ?? { blend: 1, gain: 1 };
  const blend = tone.blend * own.blend;
  for (let o = 0; o < px.length; o += 4) {
    if ((px[o + 3] ?? 0) === 0) continue;
    const grey =
      0.3 * (px[o] ?? 0) + 0.59 * (px[o + 1] ?? 0) + 0.11 * (px[o + 2] ?? 0);
    for (let c = 0; c < 3; c += 1) {
      const base = ground[c] ?? 0;
      if (grey < OUTLINE_GREY) {
        px[o + c] = base * tone.line;
        continue;
      }
      const value = px[o + c] ?? 0;
      const flat = value + (grey - value) * tone.desaturate;
      px[o + c] = (flat + (base - flat) * blend) * own.gain;
    }
  }
}

/** A toned copy of a scenery image. */
export function toneScenery(
  image: CanvasImageSource,
  w: number,
  h: number,
  terrain: string,
  layer: SceneryLayer,
): Surface {
  const surface = createSurface(w, h);
  const ctx = context2d(surface);
  ctx.drawImage(image, 0, 0);
  const data = ctx.getImageData(0, 0, w, h);
  tonePixels(data.data, terrain, layer);
  ctx.putImageData(data, 0, 0);
  return surface;
}
