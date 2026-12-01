/**
 * The opaque columns of each mounted hero sprite (public/assets/units/
 * <key>.png, 72 x 88) as [first column, width], measured from the PNGs.
 * The battle places a hero by its opaque side, so the figure ends a fixed
 * gap short of the field (src/render/battle/heroes.ts, bead bzc.224).
 * tests/render/battle/scenery.test.ts re-measures every hero PNG against
 * this table, so a new or re-baked sprite cannot drift from it.
 */
export const HERO_OPAQUE_X: Readonly<
  Record<string, readonly [first: number, width: number]>
> = {
  "dinosaur-chieftain": [1, 69],
  "hero-knight-errant": [8, 52],
  "hero-enchanter": [8, 55],
  "hero-revenant": [6, 59],
  "hero-mortician": [10, 55],
  "hero-warlord": [4, 62],
  "hero-weatherwitch": [4, 62],
  "hero-nutcracker": [13, 46],
  "hero-confectioner": [2, 69],
  "hero-thane": [5, 62],
  "hero-artificer": [8, 56],
  "hero-beastcaller": [4, 61],
};
