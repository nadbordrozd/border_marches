/**
 * The Lost World's town panorama, painted (bead border_marches-bzc.281): a
 * steaming jungle basin at humid sunrise. A smoking volcano stands over the
 * mist at the left, the fort on a vine-hung cliff at the right; a waterfall
 * leaps off the cliff and its turquoise river runs to the front left, so
 * the camp lies on two banks, the harbour on both sides of the water. Plain
 * data, read by src/assets/town-panorama.ts; the land and sprites come from
 * the studio set `art/sets/town-painted-lost-world`. Positions are panorama
 * pixels: x the sprite's centre, y its bottom row; an add-on's are offsets
 * from its dwelling's slot. `plot` is the earth painted for the slot,
 * measured on the land.
 */
import type { PanoramaLayout, PanoramaStage } from "../town-panorama.ts";

const one = (building: string, sprite = building): PanoramaStage[] => [
  { building, sprite },
];

export const LOST_WORLD_PANORAMA: PanoramaLayout = {
  faction: "lost-world",
  size: [784, 350],
  // The lair's plot, the misty jungle and the volcano's slope behind (bzc.273).
  landCrop: { x: 150, y: 62, w: 150, h: 105 },
  sprites: {
    "log-palisade": [107, 75],
    "boulder-wall": [105, 77],
    "thunder-rock": [105, 104],
    "magic-guild-1": [52, 43],
    "magic-guild-2": [52, 67],
    "magic-guild-3": [52, 87],
    "magic-guild-4": [52, 105],
    "magic-guild-5": [86, 140],
    "village-hall": [81, 69],
    "town-hall": [98, 75],
    "city-hall": [89, 103],
    marketplace: [65, 64],
    "resource-silo": [52, 64],
    tavern: [86, 79],
    "amber-pit": [64, 60],
    "stamping-ground": [79, 67],
    "the-hot-springs": [104, 105],
    cave: [103, 91],
    "bola-pit": [56, 61],
    "spitter-nest": [100, 80],
    "acid-pool": [58, 50],
    "raptor-pen": [105, 104],
    "fern-thicket": [68, 63],
    "spirit-lodge": [99, 103],
    "horn-grounds": [101, 100],
    "tyrants-lair": [103, 100],
    shipyard: [64, 53],
    admiralty: [64, 61],
    lighthouse: [48, 63],
  },
  slots: [
    {
      id: "fort",
      stages: [
        { building: "fort-1", sprite: "log-palisade" },
        { building: "fort-2", sprite: "boulder-wall" },
        { building: "fort-3", sprite: "thunder-rock" },
      ],
      x: 564,
      y: 128,
      plot: [564, 118, 57, 14],
    },
    {
      id: "hall",
      stages: [
        { building: "village-hall", sprite: "village-hall" },
        { building: "town-hall", sprite: "town-hall" },
        { building: "city-hall", sprite: "city-hall" },
      ],
      x: 95,
      y: 171,
      plot: [99, 161, 49, 18],
    },
    {
      id: "tyrants-lair",
      stages: one("tyrants-lair"),
      x: 197,
      y: 168,
      badge: [31, 81],
      plot: [197, 155, 50, 17],
    },
    {
      id: "amber-pit",
      stages: one("amber-pit"),
      x: 279,
      y: 166,
      plot: [279, 156, 33, 13],
    },
    {
      id: "guild",
      stages: [1, 2, 3, 4, 5].map((n) => ({
        building: `magic-guild-${n}`,
        sprite: `magic-guild-${n}`,
      })),
      x: 401,
      y: 175,
      plot: [401, 166, 29, 11],
    },
    {
      id: "hot-springs",
      stages: one("the-hot-springs"),
      x: 699,
      y: 185,
      plot: [699, 174, 52, 20],
    },
    {
      id: "marketplace",
      stages: one("marketplace"),
      x: 270,
      y: 254,
      plot: [270, 243, 47, 17],
    },
    {
      id: "spirit-lodge",
      stages: one("spirit-lodge"),
      x: 353,
      y: 252,
      plot: [353, 237, 49, 20],
    },
    {
      id: "stamping-ground",
      stages: one("stamping-ground"),
      x: 523,
      y: 247,
      plot: [523, 235, 40, 15],
    },
    {
      id: "silo",
      stages: one("resource-silo"),
      x: 610,
      y: 248,
      plot: [610, 239, 27, 12],
    },
    {
      id: "horn-grounds",
      stages: one("horn-grounds"),
      x: 691,
      y: 259,
      badge: [29, 83],
      plot: [691, 251, 51, 21],
    },
    {
      id: "raptor-pen",
      stages: one("raptor-pen"),
      x: 96,
      y: 260,
      badge: [-8, 82],
      plot: [92, 237, 55, 21],
    },
    {
      id: "fern-thicket",
      stages: one("fern-thicket"),
      addOnTo: "raptor-pen",
      x: 82,
      y: -8,
      plot: [178, 242, 32, 14],
    },
    {
      id: "cave",
      stages: one("cave"),
      x: 90,
      y: 325,
      plot: [90, 310, 51, 20],
    },
    {
      id: "bola-pit",
      stages: one("bola-pit"),
      addOnTo: "cave",
      x: 82,
      y: 1,
      plot: [172, 320, 28, 12],
    },
    {
      id: "spitter-nest",
      stages: one("spitter-nest"),
      x: 482,
      y: 326,
      badge: [-1, 15],
      plot: [482, 312, 51, 20],
    },
    {
      id: "acid-pool",
      stages: one("acid-pool"),
      addOnTo: "spitter-nest",
      x: 86,
      y: 0,
      plot: [568, 319, 28, 12],
    },
    {
      id: "tavern",
      stages: one("tavern"),
      x: 677,
      y: 326,
      plot: [674, 316, 45, 17],
    },
    {
      id: "shipyard",
      stages: one("shipyard"),
      coastal: true,
      x: 351,
      y: 325,
      plot: [351, 321, 32, 12],
    },
    {
      id: "admiralty",
      stages: one("admiralty"),
      coastal: true,
      x: 234,
      y: 304,
      plot: [234, 294, 33, 13],
    },
    {
      id: "lighthouse",
      stages: one("lighthouse"),
      coastal: true,
      x: 412,
      y: 326,
      plot: [412, 321, 22, 10],
    },
  ],
  // The waterfall and river, the smoking volcano, and fires.
  life: {
    water: [
      {
        boxes: [
          [250, 200, 215, 150],
          [446, 184, 40, 20],
        ],
        body: ["#14c19a", "#0fa090", "#087f7c"],
        glint: ["#c5f4e7", "#14c19a"],
        flow: [-0.8, 0.5],
        glints: 18,
        blinks: 70,
      },
      {
        boxes: [[458, 116, 28, 72]],
        body: ["#0fa090", "#14c19a"],
        glint: ["#c5f4e7", "#087f7c"],
        flow: [0, 3],
        glints: 26,
        blinks: 0,
        falls: true,
      },
    ],
    plume: {
      box: [300, 0, 120, 54],
      tones: ["#ac96ab", "#cba3ac", "#eeb2af", "#fac2a1"],
      path: [
        [317, 55],
        [317, 38],
        [315, 28],
        [330, 13],
        [352, 4],
        [400, -6],
      ],
    },
    smoke: { tones: ["#efe0f3", "#efe0f3", "#c3c1d8"], lean: 6 },
    dust: ["#ac7750", "#8a5c43"],
    sprites: {
      lighthouse: { flames: [[12, 0, 24, 23]] },
      cave: { flames: [[46, 50, 24, 25]] },
      tavern: { flames: [[7, 64, 16, 11]] },
      "the-hot-springs": {
        smoke: [[54, 33, 2]],
        stillSmoke: [[38, 0, 34, 30]],
      },
    },
  },
};
