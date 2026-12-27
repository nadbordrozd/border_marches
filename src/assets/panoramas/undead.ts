/**
 * The Restless's town panorama, painted (beads border_marches-bzc.277
 * and bzc.282): a churchyard valley at night under a huge moon. The Black
 * Gate and the Wailing Tower stand on a high craggy cliff at the right; the
 * Hall of Ancestors and the Family Crypt lie below the moon; a dark river runs from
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
  size: [784, 358],
  // Night: deep violet.
  shadow: [14, 10, 42],
  // The cathedral's plot, the firs and the night sky behind (bzc.273).
  landCrop: { x: 213, y: 71, w: 150, h: 105 },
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
      x: 578,
      y: 112,
      plot: [578, 95, 52, 19],
    },
    {
      id: "wailing-tower",
      stages: one("wailing-tower"),
      x: 719,
      y: 122,
      badge: [3, 30],
      plot: [723, 111, 52, 17],
    },
    {
      id: "hall-of-ancestors",
      stages: one("hall-of-ancestors"),
      x: 288,
      y: 175,
      plot: [288, 159, 48, 19],
    },
    {
      id: "family-crypt",
      stages: one("family-crypt"),
      x: 380,
      y: 173,
      plot: [380, 161, 37, 14],
    },
    {
      id: "guild",
      stages: [1, 2, 3, 4, 5].map((n) => ({
        building: `magic-guild-${n}`,
        sprite: `magic-guild-${n}`,
      })),
      x: 58,
      y: 196,
      plot: [57, 188, 24, 9],
    },
    {
      id: "resource-silo",
      stages: one("resource-silo"),
      x: 55,
      y: 265,
      plot: [53, 255, 38, 13],
    },
    {
      id: "hall",
      stages: [
        { building: "village-hall", sprite: "village-hall" },
        { building: "town-hall", sprite: "town-hall" },
        { building: "city-hall", sprite: "city-hall" },
      ],
      x: 242,
      y: 257,
      plot: [242, 241, 54, 21],
    },
    {
      id: "essence-still",
      stages: one("essence-still"),
      x: 324,
      y: 268,
      plot: [322, 260, 30, 9],
    },
    {
      id: "marketplace",
      stages: one("marketplace"),
      x: 397,
      y: 276,
      plot: [397, 261, 54, 18],
    },
    {
      id: "royal-mausoleum",
      stages: one("royal-mausoleum"),
      x: 509,
      y: 255,
      plot: [509, 241, 48, 18],
    },
    {
      id: "manor",
      stages: one("manor"),
      x: 658,
      y: 260,
      plot: [658, 244, 51, 19],
    },
    {
      id: "drawing-room",
      stages: one("drawing-room"),
      addOnTo: "manor",
      x: 88,
      y: 2,
      plot: [744, 250, 22, 9],
    },
    {
      id: "potters-field",
      stages: one("potters-field"),
      x: 265,
      y: 331,
      badge: [33, 33],
      plot: [265, 322, 52, 20],
    },
    {
      id: "bone-yard",
      stages: one("bone-yard"),
      addOnTo: "potters-field",
      x: 91,
      y: 0,
      plot: [356, 326, 36, 13],
    },
    {
      id: "funeral-parlour",
      stages: one("funeral-parlour"),
      x: 470,
      y: 331,
      plot: [470, 324, 46, 19],
    },
    {
      id: "charnel-pit",
      stages: one("charnel-pit"),
      x: 572,
      y: 331,
      badge: [-20, 73],
      plot: [572, 323, 50, 20],
    },
    {
      id: "rot-cellar",
      stages: one("rot-cellar"),
      addOnTo: "charnel-pit",
      x: 85,
      y: -1,
      plot: [657, 325, 34, 12],
    },
    {
      id: "tavern",
      stages: one("tavern"),
      x: 735,
      y: 331,
      plot: [739, 326, 37, 14],
    },
    {
      id: "admiralty",
      stages: one("admiralty"),
      coastal: true,
      x: 191,
      y: 300,
      plot: [191, 291, 29, 12],
    },
    {
      id: "shipyard",
      stages: one("shipyard"),
      coastal: true,
      x: 147,
      y: 332,
      plot: [158, 328, 32, 11],
    },
    {
      id: "lighthouse",
      stages: one("lighthouse"),
      coastal: true,
      x: 37,
      y: 328,
    },
  ],
  // The moonlit river, mist in the hollows and now and then a few bats.
  life: {
    water: [
      {
        boxes: [
          [115, 124, 110, 122],
          [50, 272, 110, 86],
        ],
        body: ["#26326b", "#9690b1", "#7c7ba5", "#b4b5d7"],
        glint: ["#f4f0dc", "#9690b1"],
        flow: [-0.15, 0.2],
        glints: 20,
        blinks: 60,
      },
    ],
    mist: {
      colour: "#9690b1",
      banks: [
        [84, 158, 46, 8],
        [208, 196, 30, 6],
        [430, 143, 34, 6],
        [398, 188, 32, 6],
      ],
    },
    flock: {
      shape: "bat",
      colour: "#140c2b",
      box: [0, 8, 784, 80],
      count: 5,
      speed: 3,
      rest: 200,
    },
    dust: ["#7f6d79", "#6e5c6a"],
    sprites: {},
  },
};
