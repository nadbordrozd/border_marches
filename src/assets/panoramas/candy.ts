/**
 * The Candy Kingdom's town panorama, painted (bead border_marches-bzc.279):
 * a mint frosting valley in pastel morning light, whipped-cream mountains
 * behind on the left, the fort on a round layer cake right of the middle,
 * the town on biscuit plots joined by biscuit paths to the peppermint
 * square, the harbour by the raspberry syrup river at the front left. Plain
 * data, read by src/assets/town-panorama.ts; the land and sprites come from
 * the studio set `art/sets/town-painted-candy`. Positions are panorama
 * pixels: x the sprite's centre, y its bottom row; an add-on's are offsets
 * from its dwelling's slot. `plot` is the biscuit painted for the slot,
 * measured on the land.
 */
import type { PanoramaLayout, PanoramaStage } from "../town-panorama.ts";

const one = (building: string, sprite = building): PanoramaStage[] => [
  { building, sprite },
];

export const CANDY_PANORAMA: PanoramaLayout = {
  faction: "candy",
  size: [784, 336],
  // The hall's own plot, candyfloss trees and the cream mountains behind (bzc.273).
  landCrop: { x: 208, y: 53, w: 150, h: 105 },
  sprites: {
    "candy-cane-fence": [102, 80],
    "gingerbread-wall": [102, 94],
    "sugar-glass-keep": [102, 104],
    "the-four-oclock": [57, 104],
    "magic-guild-1": [39, 61],
    "magic-guild-2": [48, 82],
    "magic-guild-3": [51, 105],
    "magic-guild-4": [52, 128],
    "village-hall": [75, 81],
    "town-hall": [93, 96],
    "city-hall": [102, 101],
    marketplace: [63, 61],
    "resource-silo": [59, 62],
    tavern: [69, 66],
    bakery: [57, 71],
    larder: [65, 62],
    "gingerbread-house": [93, 96],
    "bread-oven": [65, 69],
    "mint-range": [98, 96],
    "mint-press": [48, 66],
    "taffy-ranch": [102, 98],
    "pulling-hooks": [62, 63],
    "sugarplum-bower": [95, 98],
    "gummy-den": [98, 90],
    "rock-candy-grotto": [97, 103],
    shipyard: [61, 55],
    admiralty: [61, 68],
    lighthouse: [31, 69],
  },
  slots: [
    {
      id: "fort",
      stages: [
        { building: "fort-1", sprite: "candy-cane-fence" },
        { building: "fort-2", sprite: "gingerbread-wall" },
        { building: "fort-3", sprite: "sugar-glass-keep" },
      ],
      x: 508,
      y: 143,
      plot: [508, 123, 56, 13],
    },
    {
      id: "four-oclock",
      stages: one("the-four-oclock"),
      x: 374,
      y: 159,
      plot: [374, 148, 29, 12],
    },
    {
      id: "guild",
      stages: [1, 2, 3, 4].map((n) => ({
        building: `magic-guild-${n}`,
        sprite: `magic-guild-${n}`,
      })),
      x: 181,
      y: 151,
      plot: [181, 141, 30, 12],
    },
    {
      id: "rock-candy-grotto",
      stages: one("rock-candy-grotto"),
      x: 85,
      y: 158,
      plot: [85, 140, 54, 22],
    },
    {
      id: "hall",
      stages: [
        { building: "village-hall", sprite: "village-hall" },
        { building: "town-hall", sprite: "town-hall" },
        { building: "city-hall", sprite: "city-hall" },
      ],
      x: 283,
      y: 158,
      plot: [283, 139, 55, 21],
    },
    {
      id: "larder",
      stages: one("larder"),
      x: 548,
      y: 228,
      plot: [548, 216, 36, 13],
    },
    {
      id: "marketplace",
      stages: one("marketplace"),
      x: 412,
      y: 248,
      plot: [412, 237, 56, 19],
    },
    {
      id: "bakery",
      stages: one("bakery"),
      x: 329,
      y: 224,
      plot: [329, 213, 29, 11],
    },
    {
      id: "silo",
      stages: one("resource-silo"),
      x: 623,
      y: 227,
      plot: [623, 216, 33, 13],
    },
    {
      id: "sugarplum-bower",
      stages: one("sugarplum-bower"),
      x: 680,
      y: 161,
      plot: [680, 142, 53, 21],
    },
    {
      id: "tavern",
      stages: one("tavern"),
      x: 250,
      y: 225,
      plot: [250, 212, 42, 14],
    },
    {
      id: "taffy-ranch",
      stages: one("taffy-ranch"),
      x: 84,
      y: 238,
      plot: [84, 218, 55, 22],
    },
    {
      id: "pulling-hooks",
      stages: one("pulling-hooks"),
      addOnTo: "taffy-ranch",
      x: 84,
      y: 2,
      plot: [168, 228, 31, 12],
    },
    {
      id: "mint-range",
      stages: one("mint-range"),
      x: 601,
      y: 309,
      plot: [601, 293, 53, 22],
    },
    {
      id: "mint-press",
      stages: one("mint-press"),
      addOnTo: "mint-range",
      x: 87,
      y: 3,
      plot: [688, 304, 32, 11],
    },
    {
      id: "gingerbread-house",
      stages: one("gingerbread-house"),
      x: 301,
      y: 309,
      plot: [301, 295, 51, 20],
    },
    {
      id: "bread-oven",
      stages: one("bread-oven"),
      addOnTo: "gingerbread-house",
      x: 87,
      y: 2,
      plot: [388, 302, 34, 13],
    },
    {
      id: "gummy-den",
      stages: one("gummy-den"),
      x: 712,
      y: 241,
      plot: [714, 222, 54, 21],
    },
    {
      id: "shipyard",
      stages: one("shipyard"),
      coastal: true,
      x: 128,
      y: 288,
    },
    {
      id: "admiralty",
      stages: one("admiralty"),
      coastal: true,
      x: 213,
      y: 296,
      plot: [213, 284, 35, 13],
    },
    {
      id: "lighthouse",
      stages: one("lighthouse"),
      coastal: true,
      x: 40,
      y: 311,
    },
  ],
};
