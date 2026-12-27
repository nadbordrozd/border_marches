/**
 * The Restless's town panorama, painted (bead border_marches-bzc.277): a
 * churchyard valley at night under a huge moon. The Black Gate and the
 * Wailing Tower stand on a broken rock ridge at the right; the Hall of
 * Ancestors and the Family Crypt lie below the moon; a dark river runs from
 * the back left to the front left corner, an arched bridge over it to the
 * Magic Guild's bank, the harbour on its near end. Plain data, read by
 * src/assets/town-panorama.ts; the land and sprites come from the studio set
 * `art/sets/town-painted-undead`. Positions are panorama pixels: x the
 * sprite's centre, y its bottom row; an add-on's are offsets from its
 * dwelling's slot. `plot` is the earth painted for the slot, measured on
 * the land.
 */
import type { PanoramaLayout, PanoramaStage } from "../town-panorama.ts";

const one = (building: string, sprite = building): PanoramaStage[] => [
  { building, sprite },
];

export const RESTLESS_PANORAMA: PanoramaLayout = {
  faction: "undead",
  size: [784, 336],
  // The cathedral's plot, the firs and the night sky behind (bzc.273).
  landCrop: { x: 214, y: 49, w: 150, h: 105 },
  sprites: {
    "iron-railings": [96, 67],
    "lych-wall": [101, 71],
    "black-gate": [95, 101],
    "hall-of-ancestors": [89, 107],
    "family-crypt": [65, 83],
    "magic-guild-1": [38, 45],
    "magic-guild-2": [38, 77],
    "magic-guild-3": [43, 100],
    "magic-guild-4": [45, 105],
    "magic-guild-5": [45, 128],
    "village-hall": [53, 82],
    "town-hall": [81, 109],
    "city-hall": [104, 117],
    marketplace: [66, 60],
    "resource-silo": [65, 65],
    tavern: [71, 73],
    "essence-still": [51, 62],
    "potters-field": [103, 66],
    "bone-yard": [67, 58],
    "charnel-pit": [94, 93],
    "rot-cellar": [64, 53],
    "wailing-tower": [60, 112],
    "funeral-parlour": [86, 97],
    manor: [95, 102],
    "drawing-room": [52, 61],
    "royal-mausoleum": [89, 102],
    shipyard: [76, 62],
    admiralty: [59, 63],
    lighthouse: [32, 75],
  },
  slots: [
    {
      id: "castle",
      stages: [
        { building: "fort-1", sprite: "iron-railings" },
        { building: "fort-2", sprite: "lych-wall" },
        { building: "fort-3", sprite: "black-gate" },
      ],
      x: 560,
      y: 141,
      plot: [560, 125, 52, 20],
    },
    {
      id: "wailing-tower",
      stages: one("wailing-tower"),
      x: 713,
      y: 146,
      plot: [713, 136, 32, 11],
    },
    {
      id: "hall-of-ancestors",
      stages: one("hall-of-ancestors"),
      x: 289,
      y: 154,
      plot: [289, 139, 48, 18],
    },
    {
      id: "family-crypt",
      stages: one("family-crypt"),
      x: 379,
      y: 151,
      plot: [379, 141, 37, 13],
    },
    {
      id: "guild",
      stages: [1, 2, 3, 4, 5].map((n) => ({
        building: `magic-guild-${n}`,
        sprite: `magic-guild-${n}`,
      })),
      x: 63,
      y: 175,
      plot: [63, 168, 25, 10],
    },
    {
      id: "resource-silo",
      stages: one("resource-silo"),
      x: 59,
      y: 244,
      plot: [57, 234, 36, 14],
    },
    {
      id: "hall",
      stages: [
        { building: "village-hall", sprite: "village-hall" },
        { building: "town-hall", sprite: "town-hall" },
        { building: "city-hall", sprite: "city-hall" },
      ],
      x: 243,
      y: 236,
      plot: [243, 220, 54, 21],
    },
    {
      id: "essence-still",
      stages: one("essence-still"),
      x: 326,
      y: 246,
      plot: [326, 239, 28, 9],
    },
    {
      id: "marketplace",
      stages: one("marketplace"),
      x: 397,
      y: 254,
      plot: [397, 241, 54, 17],
    },
    {
      id: "royal-mausoleum",
      stages: one("royal-mausoleum"),
      x: 510,
      y: 234,
      plot: [510, 220, 48, 18],
    },
    {
      id: "manor",
      stages: one("manor"),
      x: 656,
      y: 239,
      plot: [656, 223, 50, 20],
    },
    {
      id: "drawing-room",
      stages: one("drawing-room"),
      addOnTo: "manor",
      x: 90,
      y: 2,
      plot: [746, 232, 27, 11],
    },
    {
      id: "potters-field",
      stages: one("potters-field"),
      x: 267,
      y: 314,
      plot: [267, 299, 53, 20],
    },
    {
      id: "bone-yard",
      stages: one("bone-yard"),
      addOnTo: "potters-field",
      x: 90,
      y: 0,
      plot: [357, 305, 35, 13],
    },
    {
      id: "funeral-parlour",
      stages: one("funeral-parlour"),
      x: 471,
      y: 315,
      plot: [471, 301, 46, 19],
    },
    {
      id: "charnel-pit",
      stages: one("charnel-pit"),
      x: 571,
      y: 315,
      plot: [571, 300, 50, 20],
    },
    {
      id: "rot-cellar",
      stages: one("rot-cellar"),
      addOnTo: "charnel-pit",
      x: 85,
      y: -1,
      plot: [656, 304, 35, 13],
    },
    {
      id: "tavern",
      stages: one("tavern"),
      x: 736,
      y: 314,
      plot: [738, 304, 37, 14],
    },
    {
      id: "admiralty",
      stages: one("admiralty"),
      coastal: true,
      x: 193,
      y: 279,
      plot: [193, 270, 29, 12],
    },
    { id: "shipyard", stages: one("shipyard"), coastal: true, x: 147, y: 316 },
    {
      id: "lighthouse",
      stages: one("lighthouse"),
      coastal: true,
      x: 38,
      y: 312,
    },
  ],
};
