/**
 * The Realm's town panorama, painted (bead border_marches-bzc.274): the
 * castle on its crag in the back centre, the town on bare plots joined by
 * dirt roads to the paved square, the harbour on the river's bank at the
 * front right. Plain data, read by src/assets/town-panorama.ts; the land
 * and sprites come from the studio set `art/sets/town-painted-humans`.
 * Positions are panorama pixels: x the sprite's centre, y its bottom row;
 * an add-on's are offsets from its dwelling's slot. `plot` is the earth
 * painted for the slot, measured on the land.
 */
import type { PanoramaLayout, PanoramaStage } from "../town-panorama.ts";

const one = (building: string, sprite = building): PanoramaStage[] => [
  { building, sprite },
];

export const REALM_PANORAMA: PanoramaLayout = {
  faction: "humans",
  size: [784, 356],
  // The hall's own plot, the firs and the evening sky behind (bzc.273).
  landCrop: { x: 159, y: 53, w: 150, h: 105 },
  sprites: {
    palisade: [93, 59],
    keep: [62, 93],
    "royal-castle": [105, 120],
    "round-table": [92, 99],
    "chapel-of-oaths": [61, 103],
    "magic-guild-1": [43, 54],
    "magic-guild-2": [41, 83],
    "magic-guild-3": [51, 105],
    "magic-guild-4": [52, 129],
    "magic-guild-5": [68, 142],
    "village-hall": [79, 86],
    "town-hall": [87, 103],
    "city-hall": [93, 104],
    marketplace: [77, 53],
    "resource-silo": [62, 64],
    tavern: [74, 68],
    "tithe-barn": [67, 64],
    "squires-hall": [102, 98],
    "archery-range": [99, 65],
    butts: [65, 48],
    barracks: [97, 98],
    guardroom: [60, 66],
    friary: [86, 88],
    stables: [99, 93],
    "slayers-lodge": [90, 103],
    tiltyard: [66, 59],
    admiralty: [66, 67],
    shipyard: [67, 67],
    lighthouse: [29, 77],
  },
  slots: [
    {
      id: "castle",
      stages: [
        { building: "fort-1", sprite: "palisade" },
        { building: "fort-2", sprite: "keep" },
        { building: "fort-3", sprite: "royal-castle" },
      ],
      x: 393,
      y: 128,
      plot: [393, 102, 56, 19],
    },
    {
      id: "round-table",
      stages: one("round-table"),
      x: 607,
      y: 164,
      plot: [607, 147, 47, 21],
    },
    {
      id: "chapel",
      stages: one("chapel-of-oaths"),
      x: 530,
      y: 155,
      plot: [530, 142, 28, 13],
    },
    {
      id: "guild",
      stages: [1, 2, 3, 4, 5].map((n) => ({
        building: `magic-guild-${n}`,
        sprite: `magic-guild-${n}`,
      })),
      x: 727,
      y: 179,
      plot: [726, 169, 28, 12],
    },
    {
      id: "hall",
      stages: [
        { building: "village-hall", sprite: "village-hall" },
        { building: "town-hall", sprite: "town-hall" },
        { building: "city-hall", sprite: "city-hall" },
      ],
      x: 234,
      y: 160,
      plot: [234, 142, 51, 20],
    },
    {
      id: "friary",
      stages: one("friary"),
      x: 122,
      y: 157,
      plot: [122, 141, 44, 19],
    },
    {
      id: "marketplace",
      stages: one("marketplace"),
      x: 381,
      y: 252,
      plot: [381, 240, 56, 19],
    },
    {
      id: "tavern",
      stages: one("tavern"),
      x: 166,
      y: 247,
      plot: [166, 235, 38, 17],
    },
    {
      id: "silo",
      stages: one("resource-silo"),
      x: 74,
      y: 240,
      plot: [73, 230, 31, 14],
    },
    {
      id: "slayers-lodge",
      stages: one("slayers-lodge"),
      x: 485,
      y: 240,
      plot: [485, 224, 48, 19],
    },
    {
      id: "stables",
      stages: one("stables"),
      x: 653,
      y: 244,
      plot: [653, 225, 50, 22],
    },
    {
      id: "tiltyard",
      stages: one("tiltyard"),
      addOnTo: "stables",
      x: -85,
      y: 2,
      plot: [568, 235, 33, 13],
    },
    {
      id: "tithe-barn",
      stages: one("tithe-barn"),
      x: 272,
      y: 231,
      plot: [272, 218, 36, 15],
    },
    {
      id: "barracks",
      stages: one("barracks"),
      x: 448,
      y: 330,
      plot: [449, 311, 49, 21],
    },
    {
      id: "guardroom",
      stages: one("guardroom"),
      addOnTo: "barracks",
      x: 82,
      y: 0,
      plot: [533, 320, 26, 12],
    },
    {
      id: "squires-hall",
      stages: one("squires-hall"),
      x: 279,
      y: 328,
      plot: [279, 308, 52, 22],
    },
    {
      id: "archery-range",
      stages: one("archery-range"),
      x: 85,
      y: 322,
      plot: [84, 305, 52, 22],
    },
    {
      id: "butts",
      stages: one("butts"),
      addOnTo: "archery-range",
      x: 87,
      y: 3,
      plot: [172, 313, 34, 14],
    },
    {
      id: "shipyard",
      stages: one("shipyard"),
      coastal: true,
      x: 628,
      y: 334,
    },
    {
      id: "lighthouse",
      stages: one("lighthouse"),
      coastal: true,
      x: 757,
      y: 332,
    },
    {
      id: "admiralty",
      stages: one("admiralty"),
      coastal: true,
      x: 712,
      y: 288,
      plot: [712, 277, 36, 14],
    },
  ],
  // The river, the Tavern's chimney and now and then a few birds.
  life: {
    water: [
      {
        boxes: [[545, 284, 239, 72]],
        body: ["#6f7491", "#4a4e66", "#b2b7c5", "#97969b"],
        glint: ["#e8f1f5", "#b2b7c5"],
        flow: [-1.2, 0.45],
        glints: 26,
        blinks: 90,
      },
    ],
    flock: {
      shape: "bird",
      colour: "#66554e",
      box: [0, 6, 784, 70],
      count: 4,
      speed: 2,
      rest: 180,
    },
    smoke: { tones: ["#f7ecdf", "#b2b7c5", "#97969b"], lean: 9 },
    dust: ["#cb9970", "#a77547"],
    sprites: { tavern: { smoke: [[55, 3, 1]] } },
  },
};
