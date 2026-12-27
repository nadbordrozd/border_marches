/**
 * The adventure map's heroes turned to the eight ways they ride (bead
 * border_marches-bzc.290, set hero-turns, docs/art/classes/hero-turns.md).
 * The sprite of HERO_ASSETS is the one that looks south-east; it alone is
 * used by the battle, the gallery and the town screens. The other seven lie
 * beside it as public/assets/units/turned/<key>-<facing>.png, on the same
 * 72 x 88 canvas.
 */
import type { UnitAsset } from "./manifest";

/** The eight facings by path-markers.ts stepDirection: 0 east, 2 south. */
export const FACINGS = [
  "east",
  "south-east",
  "south",
  "south-west",
  "west",
  "north-west",
  "north",
  "north-east",
] as const;

export type Facing = (typeof FACINGS)[number];

/** The way every hero and ship looks until it has moved. */
export const DEFAULT_FACING = "south-east" satisfies Facing;

export type Turned = Exclude<Facing, typeof DEFAULT_FACING>;

/** [contactY, footLeft, footRight, baseLeft, baseRight] (UnitFeet). */
type Feet = readonly [number, number, number, number, number];

/**
 * The feet of every turned hero, measured by
 * `node art/review/hero-turns.mjs measure`;
 * tests/assets/hero-turns.test.ts re-measures every PNG.
 */
const TURNED_FEET: Readonly<Record<string, Readonly<Record<Turned, Feet>>>> = {
  "dinosaur-chieftain": {
    east: [83, 22, 54, 15, 59],
    "north-east": [86, 33, 45, 8, 59],
    north: [83, 17, 54, 17, 56],
    "north-west": [83, 16, 53, 10, 61],
    west: [86, 25, 38, 14, 56],
    "south-west": [86, 25, 37, 9, 52],
    south: [85, 20, 53, 17, 53],
  },
  "hero-artificer": {
    east: [85, 34, 44, 15, 51],
    "north-east": [83, 16, 52, 16, 52],
    north: [84, 24, 51, 21, 54],
    "north-west": [84, 16, 51, 16, 52],
    west: [85, 22, 32, 22, 57],
    "south-west": [85, 30, 39, 18, 56],
    south: [84, 18, 52, 18, 52],
  },
  "hero-beastcaller": {
    east: [79, 22, 52, 4, 52],
    "north-east": [79, 29, 54, 6, 55],
    north: [78, 19, 49, 19, 49],
    "north-west": [79, 28, 51, 20, 60],
    west: [79, 16, 52, 8, 60],
    "south-west": [79, 17, 53, 8, 60],
    south: [79, 24, 50, 24, 50],
  },
  "hero-confectioner": {
    east: [84, 13, 51, 8, 61],
    "north-east": [86, 24, 34, 10, 57],
    north: [85, 21, 51, 19, 54],
    "north-west": [86, 29, 56, 15, 58],
    west: [85, 41, 51, 12, 62],
    "south-west": [85, 23, 33, 11, 61],
    south: [85, 20, 44, 16, 57],
  },
  "hero-enchanter": {
    east: [81, 19, 53, 7, 55],
    "north-east": [82, 21, 32, 11, 57],
    north: [82, 25, 45, 25, 46],
    "north-west": [81, 35, 51, 18, 57],
    west: [81, 19, 51, 16, 64],
    "south-west": [82, 23, 53, 14, 59],
    south: [81, 23, 41, 22, 46],
  },
  "hero-knight-errant": {
    east: [79, 19, 49, 10, 49],
    "north-east": [82, 21, 33, 14, 52],
    north: [82, 25, 44, 25, 47],
    "north-west": [82, 38, 51, 21, 57],
    west: [80, 21, 53, 21, 61],
    "south-west": [81, 21, 34, 21, 59],
    south: [79, 24, 39, 24, 51],
  },
  "hero-mortician": {
    east: [84, 20, 45, 9, 65],
    "north-east": [85, 23, 47, 12, 47],
    north: [85, 26, 43, 25, 46],
    "north-west": [86, 32, 48, 25, 48],
    west: [85, 24, 48, 24, 59],
    "south-west": [86, 27, 38, 10, 53],
    south: [85, 25, 43, 23, 46],
  },
  "hero-nutcracker": {
    east: [83, 21, 54, 12, 60],
    "north-east": [83, 18, 50, 15, 59],
    north: [85, 25, 52, 22, 52],
    "north-west": [84, 28, 48, 15, 59],
    west: [83, 22, 54, 13, 57],
    "south-west": [86, 24, 42, 11, 54],
    south: [85, 23, 49, 23, 49],
  },
  "hero-revenant": {
    east: [85, 18, 54, 9, 56],
    "north-east": [87, 25, 32, 12, 56],
    north: [86, 23, 45, 22, 49],
    "north-west": [87, 31, 53, 20, 53],
    west: [85, 17, 51, 16, 61],
    "south-west": [87, 22, 30, 15, 57],
    south: [86, 24, 44, 22, 47],
  },
  "hero-thane": {
    east: [82, 15, 52, 15, 56],
    "north-east": [83, 27, 36, 17, 57],
    north: [84, 25, 51, 24, 52],
    "north-west": [83, 35, 44, 18, 56],
    west: [83, 40, 49, 16, 58],
    "south-west": [82, 23, 32, 9, 57],
    south: [84, 21, 42, 17, 54],
  },
  "hero-warlord": {
    east: [85, 17, 55, 15, 70],
    "north-east": [86, 14, 55, 12, 65],
    north: [86, 18, 51, 18, 51],
    "north-west": [86, 19, 54, 11, 54],
    west: [85, 19, 57, 3, 59],
    "south-west": [86, 14, 55, 4, 57],
    south: [86, 19, 48, 19, 48],
  },
  "hero-weatherwitch": {
    east: [81, 19, 52, 17, 63],
    "north-east": [83, 19, 31, 16, 53],
    north: [83, 22, 41, 21, 47],
    "north-west": [83, 34, 52, 22, 53],
    west: [83, 40, 49, 19, 56],
    "south-west": [84, 20, 33, 14, 52],
    south: [83, 28, 44, 25, 47],
  },
};

/** The key of a hero sprite that looks `facing`. */
export function turnedKey(heroKey: string, facing: Facing): string {
  return facing === DEFAULT_FACING ? heroKey : `${heroKey}-${facing}`;
}

/**
 * The turned sprites of these heroes. Each is placed so that its feet meet
 * the ground on the same line as its south-east sprite's: a hero that turns
 * neither hops nor sinks.
 */
export function turnedHeroes(heroes: readonly UnitAsset[]): UnitAsset[] {
  return heroes.flatMap((hero) =>
    Object.entries(TURNED_FEET[hero.key] ?? {}).map(([facing, f]) => {
      const key = turnedKey(hero.key, facing as Facing);
      const [contactY, footLeft, footRight, baseLeft, baseRight] = f;
      return {
        ...hero,
        key,
        path: `assets/units/turned/${key}.png`,
        anchor: {
          x: hero.anchor.x,
          y: hero.anchor.y + contactY - hero.feet.contactY,
        },
        feet: { contactY, footLeft, footRight, baseLeft, baseRight },
      };
    }),
  );
}
