/**
 * The Candy Kingdom's town panorama (bead border_marches-bzc.269): a mint
 * frosting meadow under a pink sky, the fort on the flat hill in the back
 * centre, the cake halls and sweet shops spread over the meadow, the
 * harbour on the syrup stream's bank at the front right. Plain data, read
 * by src/assets/town-panorama.ts; sprites from the studio set
 * `art/sets/town-panorama-candy`. Positions are panorama pixels
 * (640 x 320): x the sprite's centre, y its bottom row; an add-on's are
 * offsets from its dwelling's slot.
 */
import type { PanoramaLayout, PanoramaStage } from "../town-panorama.ts";

const one = (building: string, sprite = building): PanoramaStage[] => [
  { building, sprite },
];

export const CANDY_PANORAMA: PanoramaLayout = {
  faction: "candy",
  // The mint lawn left of the road, candy canes beside (bzc.273).
  landCrop: { x: 85, y: 187, w: 150, h: 105 },
  sprites: {
    "candy-cane-fence": [124, 98],
    "gingerbread-wall": [124, 115],
    "sugar-glass-keep": [124, 127],
    "the-four-oclock": [70, 127],
    "magic-guild-1": [48, 74],
    "magic-guild-2": [58, 100],
    "magic-guild-3": [62, 128],
    "magic-guild-4": [64, 156],
    "village-hall": [91, 99],
    "town-hall": [113, 117],
    "city-hall": [124, 123],
    marketplace: [77, 74],
    "resource-silo": [72, 76],
    tavern: [84, 90],
    bakery: [69, 86],
    larder: [79, 76],
    "gingerbread-house": [113, 117],
    "bread-oven": [79, 84],
    "mint-range": [119, 117],
    "mint-press": [58, 80],
    "taffy-ranch": [124, 120],
    "pulling-hooks": [76, 77],
    "sugarplum-bower": [116, 119],
    "gummy-den": [120, 110],
    "rock-candy-grotto": [118, 125],
    shipyard: [74, 67],
    admiralty: [74, 83],
    lighthouse: [38, 80],
  },
  slots: [
    {
      id: "fort",
      stages: [
        { building: "fort-1", sprite: "candy-cane-fence" },
        { building: "fort-2", sprite: "gingerbread-wall" },
        { building: "fort-3", sprite: "sugar-glass-keep" },
      ],
      x: 320,
      y: 150,
    },
    {
      id: "four-oclock",
      stages: one("the-four-oclock"),
      x: 210,
      y: 158,
    },
    {
      id: "guild",
      stages: [1, 2, 3, 4].map((n) => ({
        building: `magic-guild-${n}`,
        sprite: `magic-guild-${n}`,
      })),
      x: 430,
      y: 164,
    },
    {
      id: "rock-candy-grotto",
      stages: one("rock-candy-grotto"),
      x: 522,
      y: 186,
    },
    {
      id: "hall",
      stages: [
        { building: "village-hall", sprite: "village-hall" },
        { building: "town-hall", sprite: "town-hall" },
        { building: "city-hall", sprite: "city-hall" },
      ],
      x: 72,
      y: 206,
    },
    {
      id: "larder",
      stages: one("larder"),
      x: 148,
      y: 180,
    },
    {
      id: "marketplace",
      stages: one("marketplace"),
      x: 276,
      y: 196,
    },
    {
      id: "bakery",
      stages: one("bakery"),
      x: 248,
      y: 238,
    },
    {
      id: "silo",
      stages: one("resource-silo"),
      x: 420,
      y: 214,
    },
    {
      id: "sugarplum-bower",
      stages: one("sugarplum-bower"),
      x: 584,
      y: 240,
    },
    {
      id: "tavern",
      stages: one("tavern"),
      x: 354,
      y: 206,
    },
    {
      id: "taffy-ranch",
      stages: one("taffy-ranch"),
      x: 172,
      y: 282,
    },
    {
      id: "pulling-hooks",
      stages: one("pulling-hooks"),
      addOnTo: "taffy-ranch",
      x: 84,
      y: 6,
    },
    {
      id: "mint-range",
      stages: one("mint-range"),
      x: 446,
      y: 282,
    },
    {
      id: "mint-press",
      stages: one("mint-press"),
      addOnTo: "mint-range",
      x: 80,
      y: 6,
    },
    {
      id: "gingerbread-house",
      stages: one("gingerbread-house"),
      x: 60,
      y: 318,
    },
    {
      id: "bread-oven",
      stages: one("bread-oven"),
      addOnTo: "gingerbread-house",
      x: 88,
      y: 2,
    },
    {
      id: "gummy-den",
      stages: one("gummy-den"),
      x: 326,
      y: 318,
    },
    {
      id: "shipyard",
      stages: one("shipyard"),
      coastal: true,
      x: 486,
      y: 320,
    },
    {
      id: "admiralty",
      stages: one("admiralty"),
      coastal: true,
      x: 566,
      y: 316,
    },
    {
      id: "lighthouse",
      stages: one("lighthouse"),
      coastal: true,
      x: 622,
      y: 298,
    },
  ],
};
