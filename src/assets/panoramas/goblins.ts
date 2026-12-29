/**
 * The Horde's town panorama, painted (bead border_marches-bzc.278): a war
 * camp in a red mesa canyon at burning sunset. The fort stands on the upper
 * step of the great mesa right of the middle and the Great Flinger on its
 * lower step; the camp's bare plots spread over the cracked red plain round
 * a ring of broken stone, the harbour on the muddy creek at the front left.
 * Plain data, read by src/assets/town-panorama.ts; the land and sprites
 * come from the studio set `art/sets/town-painted-goblins`. Positions are
 * panorama pixels: x the sprite's centre, y its bottom row; an add-on's are
 * offsets from its dwelling's slot. `plot` is the earth painted for the
 * slot, measured on the land.
 */
import type { PanoramaLayout, PanoramaStage } from "../town-panorama.ts";

const one = (building: string, sprite = building): PanoramaStage[] => [
  { building, sprite },
];

export const HORDE_PANORAMA: PanoramaLayout = {
  faction: "goblins",
  size: [770, 340],
  // The hall's own plot, the setting sun behind it (bzc.273).
  landCrop: { x: 15, y: 62, w: 150, h: 105 },
  sprites: {
    stakes: [84, 44],
    "scrap-wall": [100, 56],
    "skull-tower": [105, 105],
    "village-hall": [72, 71],
    "town-hall": [87, 86],
    "city-hall": [100, 100],
    "magic-guild-1": [34, 50],
    "magic-guild-2": [48, 93],
    "magic-guild-3": [48, 105],
    "magic-guild-4": [52, 125],
    "magic-guild-5": [84, 150],
    marketplace: [67, 50],
    "resource-silo": [60, 65],
    tavern: [67, 66],
    "loot-pile": [79, 65],
    "goblin-holes": [103, 89],
    "powder-shed": [102, 93],
    "wolf-kennels": [103, 81],
    "hex-hut": [78, 95],
    "ogre-pit": [100, 93],
    "boss-tent": [103, 98],
    "mosh-pit": [66, 51],
    "pitch-vats": [66, 48],
    "racing-track": [63, 46],
    "launch-ramp": [62, 63],
    "great-flinger": [101, 102],
    shipyard: [64, 57],
    lighthouse: [38, 74],
    admiralty: [59, 60],
  },
  slots: [
    {
      id: "fort",
      stages: [
        { building: "fort-1", sprite: "stakes" },
        { building: "fort-2", sprite: "scrap-wall" },
        { building: "fort-3", sprite: "skull-tower" },
      ],
      x: 518,
      y: 146,
      plot: [517, 131, 57, 22],
    },
    {
      id: "great-flinger",
      stages: one("great-flinger"),
      x: 377,
      y: 176,
      plot: [377, 161, 54, 21],
    },
    {
      id: "hall",
      stages: [
        { building: "village-hall", sprite: "village-hall" },
        { building: "town-hall", sprite: "town-hall" },
        { building: "city-hall", sprite: "city-hall" },
      ],
      x: 88,
      y: 165,
      plot: [88, 151, 53, 20],
    },
    {
      id: "guild",
      stages: [1, 2, 3, 4, 5].map((n) => ({
        building: `magic-guild-${n}`,
        sprite: `magic-guild-${n}`,
      })),
      x: 176,
      y: 162,
      plot: [176, 154, 28, 11],
    },
    {
      id: "hex-hut",
      stages: one("hex-hut"),
      x: 249,
      y: 168,
      badge: [6, 79],
      plot: [248, 157, 40, 15],
    },
    {
      id: "launch-ramp",
      stages: one("launch-ramp"),
      x: 688,
      y: 162,
      plot: [688, 153, 33, 13],
    },
    {
      id: "silo",
      stages: one("resource-silo"),
      x: 131,
      y: 240,
      plot: [131, 231, 32, 13],
    },
    {
      id: "tavern",
      stages: one("tavern"),
      x: 210,
      y: 248,
      plot: [210, 239, 35, 13],
    },
    {
      id: "loot-pile",
      stages: one("loot-pile"),
      x: 296,
      y: 240,
      plot: [296, 229, 41, 16],
    },
    {
      id: "marketplace",
      stages: one("marketplace"),
      x: 393,
      y: 255,
      plot: [393, 243, 38, 14],
    },
    {
      id: "ogre-pit",
      stages: one("ogre-pit"),
      x: 490,
      y: 248,
      badge: [-31, 27],
      plot: [490, 233, 52, 20],
    },
    {
      id: "wolf-kennels",
      stages: one("wolf-kennels"),
      x: 689,
      y: 246,
      plot: [689, 231, 54, 20],
    },
    {
      id: "racing-track",
      stages: one("racing-track"),
      addOnTo: "wolf-kennels",
      x: -95,
      y: 3,
      plot: [594, 241, 33, 12],
    },
    {
      id: "powder-shed",
      stages: one("powder-shed"),
      x: 322,
      y: 316,
      plot: [322, 306, 54, 21],
    },
    {
      id: "pitch-vats",
      stages: one("pitch-vats"),
      addOnTo: "powder-shed",
      x: -86,
      y: -1,
      plot: [236, 308, 34, 13],
    },
    {
      id: "goblin-holes",
      stages: one("goblin-holes"),
      x: 541,
      y: 316,
      badge: [2, 39],
      plot: [540, 306, 53, 21],
    },
    {
      id: "mosh-pit",
      stages: one("mosh-pit"),
      addOnTo: "goblin-holes",
      x: -89,
      y: 0,
      plot: [452, 309, 33, 13],
    },
    {
      id: "boss-tent",
      stages: one("boss-tent"),
      x: 677,
      y: 316,
      badge: [-29, 56],
      plot: [677, 307, 52, 21],
    },
    {
      id: "shipyard",
      stages: one("shipyard"),
      coastal: true,
      x: 142,
      y: 315,
      plot: [160, 310, 32, 12],
    },
    {
      id: "lighthouse",
      stages: one("lighthouse"),
      coastal: true,
      x: 32,
      y: 316,
    },
    {
      id: "admiralty",
      stages: one("admiralty"),
      coastal: true,
      x: 60,
      y: 247,
      plot: [60, 239, 32, 12],
    },
  ],
  // Fires, stovepipe smoke and the evening light on the creek.
  life: {
    water: [
      {
        boxes: [
          [0, 266, 66, 50],
          [40, 280, 95, 60],
        ],
        body: ["#a3813e", "#e7934d"],
        glint: ["#f5e2cc", "#e7934d"],
        flow: [0.6, 0.3],
        glints: 9,
        blinks: 30,
      },
    ],
    smoke: { tones: ["#c8aa81", "#967e68", "#716055"], lean: 8 },
    dust: ["#d8964f", "#c88148"],
    sprites: {
      tavern: { smoke: [[55, 6, 1]] },
      "powder-shed": { smoke: [[86, 1, 1]], glows: [[57, 62, 9, 9]] },
      lighthouse: { flames: [[9, 0, 18, 18]] },
      "pitch-vats": {
        glows: [
          [11, 19, 23, 17],
          [33, 27, 22, 17],
        ],
      },
      "hex-hut": { flames: [[12, 29, 9, 13]] },
    },
  },
};
