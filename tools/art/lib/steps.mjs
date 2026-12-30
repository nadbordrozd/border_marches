// The derivation steps of a recipe output (docs/art/PIPELINE.md): each takes
// a raster and its step and returns a new raster. Shared by studio-art.mjs
// (bake, validate) and town-painted.mjs (outputs).
import { gild, hollow } from "./frames.mjs";
import { alphaBounds, applyEdits, crop, downscale, flipX, keyColour, pad, plate, scaleNearest, stretchRows } from "./png.mjs";
import { workEarth } from "./town-earth.mjs";
import { lampGlow } from "./town-lamps.mjs";
import { skyAbove, thinMist } from "./town-night.mjs";

export const STEPS = {
  crop: (r, s) => crop(r, s.x, s.y, s.width, s.height),
  scale: (r, s) => scaleNearest(r, s.factor),
  downscale: (r, s) => downscale(r, s.factor),
  edits: (r, s) => applyEdits(r, s.pixels ?? []),
  plate: (r, s) => plate(r, s.size, s.scale ?? 1, s.background),
  pad: (r, s) => pad(r, s.width, s.height, s.anchor),
  flipX: (r) => flipX(r),
  stretchRows: (r, s) => stretchRows(r, s),
  earth: (r, s) => workEarth(r, s),
  lampGlow: (r, s) => lampGlow(r, s),
  skyAbove: (r, s) => skyAbove(r, s),
  thinMist: (r, s) => thinMist(r, s),
  key: (r, s) => keyColour(r, s),
  hollow: (r, s) => hollow(r, s),
  gild: (r, s) => gild(r, s),
  trim: (r) => {
    const b = alphaBounds(r);
    if (b === null) throw new Error("trim: nothing opaque is left");
    return crop(r, b.x, b.y, b.width, b.height);
  },
};

export function derive(raster, steps = []) {
  let out = raster;
  for (const step of steps) {
    const fn = STEPS[step.op];
    if (fn === undefined) throw new Error(`unknown step ${step.op} (known: ${Object.keys(STEPS).join(", ")})`);
    out = fn(out, step);
  }
  return out;
}
