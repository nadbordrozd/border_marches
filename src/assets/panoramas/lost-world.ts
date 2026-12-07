/**
 * The Lost World's town panorama (bead border_marches-bzc.271): a sunny
 * jungle valley under a turquoise and orange sky with the plateau and a
 * smoking volcano on the horizon, the fort on the flat grey rock in the
 * back centre, the huts, pens and nests spread over the grass, the harbour
 * on the turquoise stream at the front right. Plain data, read by
 * src/assets/town-panorama.ts; sprites from the studio set
 * `art/sets/town-panorama-lost-world`. Positions are panorama pixels
 * (640 x 320): x the sprite's centre, y its bottom row; an add-on's are
 * offsets from its dwelling's slot.
 */
import type { PanoramaLayout, PanoramaStage } from "../town-panorama.ts";

const one = (building: string, sprite = building): PanoramaStage[] => [
  { building, sprite },
];

export const LOST_WORLD_PANORAMA: PanoramaLayout = {
  faction: "lost-world",
  // The lawn between the mud patches, the plateau behind (bzc.273).
  landCrop: { x: 255, y: 187, w: 150, h: 105 },
  sprites: {
    "log-palisade": [128, 90],
    "boulder-wall": [128, 93],
    "thunder-rock": [128, 126],
    "village-hall": [99, 84],
    "town-hall": [119, 92],
    "city-hall": [108, 126],
    "magic-guild-1": [64, 53],
    "magic-guild-2": [64, 82],
    "magic-guild-3": [64, 106],
    "magic-guild-4": [64, 128],
    cave: [125, 111],
    "spitter-nest": [122, 97],
    "raptor-pen": [128, 127],
    "spirit-lodge": [121, 125],
    "horn-grounds": [123, 122],
    "tyrants-lair": [125, 122],
    marketplace: [79, 78],
    "resource-silo": [64, 78],
    tavern: [96, 96],
    "stamping-ground": [96, 82],
    "bola-pit": [68, 75],
    "acid-pool": [71, 61],
    "fern-thicket": [83, 77],
    "amber-pit": [78, 73],
    "the-hot-springs": [127, 128],
    shipyard: [78, 65],
    lighthouse: [59, 77],
    admiralty: [78, 74],
  },
  slots: [
    {
      id: "fort",
      stages: [
        { building: "fort-1", sprite: "log-palisade" },
        { building: "fort-2", sprite: "boulder-wall" },
        { building: "fort-3", sprite: "thunder-rock" },
      ],
      x: 330,
      y: 148,
    },
    { id: "amber-pit", stages: one("amber-pit"), x: 128, y: 150 },
    { id: "hot-springs", stages: one("the-hot-springs"), x: 205, y: 176 },
    {
      id: "guild",
      stages: [1, 2, 3, 4].map((n) => ({
        building: `magic-guild-${n}`,
        sprite: `magic-guild-${n}`,
      })),
      x: 462,
      y: 166,
    },
    { id: "silo", stages: one("resource-silo"), x: 408, y: 178 },
    { id: "tyrants-lair", stages: one("tyrants-lair"), x: 576, y: 178 },
    { id: "stamping-ground", stages: one("stamping-ground"), x: 290, y: 204 },
    {
      id: "hall",
      stages: [
        { building: "village-hall", sprite: "village-hall" },
        { building: "town-hall", sprite: "town-hall" },
        { building: "city-hall", sprite: "city-hall" },
      ],
      x: 64,
      y: 232,
    },
    { id: "marketplace", stages: one("marketplace"), x: 362, y: 230 },
    { id: "spirit-lodge", stages: one("spirit-lodge"), x: 455, y: 254 },
    { id: "horn-grounds", stages: one("horn-grounds"), x: 556, y: 252 },
    { id: "raptor-pen", stages: one("raptor-pen"), x: 186, y: 262 },
    {
      id: "fern-thicket",
      stages: one("fern-thicket"),
      addOnTo: "raptor-pen",
      x: 92,
      y: -6,
    },
    { id: "cave", stages: one("cave"), x: 62, y: 318 },
    {
      id: "bola-pit",
      stages: one("bola-pit"),
      addOnTo: "cave",
      x: 96,
      y: 0,
    },
    { id: "spitter-nest", stages: one("spitter-nest"), x: 262, y: 318 },
    {
      id: "acid-pool",
      stages: one("acid-pool"),
      addOnTo: "spitter-nest",
      x: 92,
      y: 0,
    },
    { id: "tavern", stages: one("tavern"), x: 396, y: 300 },
    {
      id: "shipyard",
      stages: one("shipyard"),
      coastal: true,
      x: 468,
      y: 320,
    },
    {
      id: "admiralty",
      stages: one("admiralty"),
      coastal: true,
      x: 560,
      y: 320,
    },
    {
      id: "lighthouse",
      stages: one("lighthouse"),
      coastal: true,
      x: 616,
      y: 308,
    },
  ],
};
