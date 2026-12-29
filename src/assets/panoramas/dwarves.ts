/**
 * The Deepforge's town panorama, painted (bead border_marches-bzc.280): a
 * forge town in the snow at blue dusk, the Gun Keep and the mine on a long
 * icicle-hung rock terrace at the right, the Great Boiler, the hall and the
 * coil guild under the peaks at the left, the harbour on the shore of a
 * frozen lake at the front left. Plain data, read by
 * src/assets/town-panorama.ts; the land and sprites come from the studio set
 * `art/sets/town-painted-dwarves`. Positions are panorama pixels: x the
 * sprite's centre, y its bottom row; an add-on's are offsets from its
 * dwelling's slot. `plot` is the earth painted for the slot, measured on the
 * land.
 */
import type { PanoramaLayout, PanoramaStage } from "../town-panorama.ts";

const one = (building: string, sprite = building): PanoramaStage[] => [
  { building, sprite },
];

export const DEEPFORGE_PANORAMA: PanoramaLayout = {
  faction: "dwarves",
  size: [784, 354],
  // Snow at dusk: deep blue.
  shadow: [22, 36, 92],
  // The hall's own plot, the pines and the evening glow behind (bzc.273).
  landCrop: { x: 146, y: 83, w: 150, h: 105 },
  sprites: {
    "riveted-palisade": [118, 52],
    "ironbound-wall": [119, 68],
    "gun-keep": [120, 120],
    "village-hall": [61, 66],
    "town-hall": [83, 92],
    "city-hall": [102, 103],
    "magic-guild-1": [43, 55],
    "magic-guild-2": [51, 91],
    "magic-guild-3": [52, 117],
    "magic-guild-4": [46, 147],
    "magic-guild-5": [78, 160],
    marketplace: [66, 51],
    "resource-silo": [51, 61],
    tavern: [61, 66],
    "tinkers-workshop": [105, 102],
    "rivet-range": [104, 100],
    "gyro-hangar": [98, 103],
    "mortar-yard": [102, 79],
    "boiler-works": [103, 101],
    "great-foundry": [98, 103],
    "scrap-heap": [59, 54],
    "rivet-forge": [57, 58],
    "powder-magazine": [65, 60],
    "deep-shaft": [66, 68],
    "repair-yard": [67, 66],
    "the-great-boiler": [89, 103],
    shipyard: [67, 64],
    lighthouse: [34, 75],
    admiralty: [61, 61],
  },
  slots: [
    {
      id: "deep-shaft",
      stages: one("deep-shaft"),
      x: 722,
      y: 161,
      plot: [724, 148, 31, 13],
    },
    {
      id: "fort",
      stages: [
        { building: "fort-1", sprite: "riveted-palisade" },
        { building: "fort-2", sprite: "ironbound-wall" },
        { building: "fort-3", sprite: "gun-keep" },
      ],
      x: 599,
      y: 165,
      plot: [600, 140, 62, 24],
    },
    {
      id: "great-boiler",
      stages: one("the-great-boiler"),
      x: 92,
      y: 177,
      plot: [92, 158, 47, 18],
    },
    {
      id: "hall",
      stages: [
        { building: "village-hall", sprite: "village-hall" },
        { building: "town-hall", sprite: "town-hall" },
        { building: "city-hall", sprite: "city-hall" },
      ],
      x: 220,
      y: 182,
      plot: [220, 161, 55, 21],
    },
    {
      id: "guild",
      stages: [1, 2, 3, 4, 5].map((n) => ({
        building: `magic-guild-${n}`,
        sprite: `magic-guild-${n}`,
      })),
      x: 331,
      y: 188,
      plot: [331, 177, 25, 10],
    },
    {
      id: "silo",
      stages: one("resource-silo"),
      x: 68,
      y: 247,
      plot: [67, 234, 33, 12],
    },
    {
      id: "tavern",
      stages: one("tavern"),
      x: 140,
      y: 253,
      plot: [139, 239, 31, 13],
    },
    {
      id: "mortar-yard",
      stages: one("mortar-yard"),
      x: 493,
      y: 258,
      badge: [-6, 15],
      plot: [495, 242, 55, 22],
    },
    {
      id: "powder-magazine",
      stages: one("powder-magazine"),
      addOnTo: "mortar-yard",
      x: 96,
      y: -7,
      plot: [591, 248, 38, 13],
    },
    {
      id: "boiler-works",
      stages: one("boiler-works"),
      x: 374,
      y: 263,
      plot: [375, 243, 57, 23],
    },
    {
      id: "gyro-hangar",
      stages: one("gyro-hangar"),
      x: 705,
      y: 263,
      plot: [707, 243, 51, 21],
    },
    {
      id: "marketplace",
      stages: one("marketplace"),
      x: 244,
      y: 269,
      plot: [244, 252, 53, 16],
    },
    {
      id: "lighthouse",
      stages: one("lighthouse"),
      coastal: true,
      x: 33,
      y: 288,
    },
    {
      id: "admiralty",
      stages: one("admiralty"),
      coastal: true,
      x: 117,
      y: 305,
      plot: [117, 292, 34, 14],
    },
    { id: "shipyard", stages: one("shipyard"), coastal: true, x: 166, y: 332 },
    {
      id: "rivet-forge",
      stages: one("rivet-forge"),
      addOnTo: "rivet-range",
      x: -90,
      y: -2,
      plot: [233, 325, 32, 12],
    },
    {
      id: "repair-yard",
      stages: one("repair-yard"),
      x: 737,
      y: 331,
      plot: [741, 324, 34, 14],
    },
    {
      id: "scrap-heap",
      stages: one("scrap-heap"),
      addOnTo: "tinkers-workshop",
      x: -92,
      y: -3,
      plot: [454, 324, 32, 11],
    },
    {
      id: "rivet-range",
      stages: one("rivet-range"),
      x: 325,
      y: 332,
      badge: [-4, 88],
      plot: [323, 320, 56, 23],
    },
    {
      id: "tinkers-workshop",
      stages: one("tinkers-workshop"),
      x: 546,
      y: 334,
      badge: [-16, 27],
      plot: [543, 322, 54, 21],
    },
    {
      id: "great-foundry",
      stages: one("great-foundry"),
      x: 651,
      y: 334,
      plot: [652, 323, 53, 20],
    },
  ],
  // Steam from the stacks, lit furnaces and the hovering Gyrocopter.
  life: {
    smoke: { tones: ["#eaedea", "#c3d6d8", "#a8afb2"], lean: 10 },
    dust: ["#c3d6d8", "#a8afb2"],
    sprites: {
      tavern: { smoke: [[45, 9, 1]], stillSmoke: [[43, 0, 13, 7]] },
      "town-hall": {
        smoke: [[67, 9, 1]],
        glows: [[23, 56, 13, 17]],
      },
      "city-hall": {
        smoke: [[67, 8, 1]],
        stillSmoke: [
          [34, 3, 11, 7],
          [66, 0, 11, 6],
        ],
      },
      "boiler-works": { smoke: [[72, 11, 1.7]], stillSmoke: [[62, 0, 38, 11]] },
      "the-great-boiler": {
        smoke: [[47, 5, 1.4]],
        stillSmoke: [[57, 0, 22, 10]],
        glows: [[54, 70, 18, 20]],
      },
      "rivet-forge": {
        smoke: [[34, 10, 1]],
        stillSmoke: [[31, 0, 13, 8]],
        glows: [[21, 33, 12, 11]],
      },
      "great-foundry": {
        smoke: [[34, 1, 1.3]],
        glows: [
          [4, 62, 16, 31],
          [11, 27, 8, 11],
          [31, 27, 8, 13],
          [8, 45, 8, 10],
          [31, 47, 9, 12],
          [45, 47, 8, 11],
          [55, 46, 7, 11],
          [30, 73, 12, 8],
        ],
      },
      "gyro-hangar": {
        floats: [43, 0, 55, 38],
        rotors: [
          [43, 4, 24, 11],
          [67, 0, 30, 9],
        ],
      },
    },
  },
};
