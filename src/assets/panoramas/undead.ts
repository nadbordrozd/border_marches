/**
 * The Restless's town panorama (bead border_marches-bzc.267): a dusk
 * churchyard valley, the Black Gate on the flat hill in the back centre,
 * the Hall of Ancestors (a crooked cathedral) and the Magic Guild's tower
 * beside it, the dwellings spread over the lawns below, the harbour on the
 * stream at the front right. Plain data, read by
 * src/assets/town-panorama.ts; sprites from the studio set
 * `art/sets/town-panorama-undead`. Positions are panorama pixels
 * (640 x 320): x the sprite's centre, y its bottom row; an add-on's are
 * offsets from its dwelling's slot.
 */
import type { PanoramaLayout, PanoramaStage } from "../town-panorama.ts";

const one = (building: string, sprite = building): PanoramaStage[] => [
  { building, sprite },
];

export const RESTLESS_PANORAMA: PanoramaLayout = {
  faction: "undead",
  // The grass right of the road above the stream (bzc.273).
  landCrop: { x: 325, y: 145, w: 150, h: 105 },
  sprites: {
    "iron-railings": [117, 82],
    "lych-wall": [123, 87],
    "black-gate": [116, 123],
    "hall-of-ancestors": [108, 126],
    "family-crypt": [79, 101],
    "magic-guild-1": [46, 55],
    "magic-guild-2": [46, 94],
    "magic-guild-3": [52, 122],
    "magic-guild-4": [55, 128],
    "magic-guild-5": [55, 156],
    "village-hall": [65, 100],
    "town-hall": [99, 118],
    "city-hall": [127, 127],
    marketplace: [80, 73],
    "resource-silo": [79, 80],
    tavern: [86, 89],
    "essence-still": [62, 76],
    "potters-field": [126, 80],
    "bone-yard": [82, 71],
    "charnel-pit": [115, 113],
    "rot-cellar": [78, 65],
    "wailing-tower": [73, 127],
    "funeral-parlour": [105, 118],
    manor: [116, 124],
    "drawing-room": [63, 74],
    "royal-mausoleum": [108, 124],
    shipyard: [93, 76],
    admiralty: [72, 77],
    lighthouse: [34, 80],
  },
  slots: [
    {
      id: "castle",
      stages: [
        { building: "fort-1", sprite: "iron-railings" },
        { building: "fort-2", sprite: "lych-wall" },
        { building: "fort-3", sprite: "black-gate" },
      ],
      x: 325,
      y: 140,
    },
    {
      id: "hall-of-ancestors",
      stages: one("hall-of-ancestors"),
      x: 190,
      y: 160,
    },
    { id: "family-crypt", stages: one("family-crypt"), x: 482, y: 154 },
    {
      id: "guild",
      stages: [1, 2, 3, 4, 5].map((n) => ({
        building: `magic-guild-${n}`,
        sprite: `magic-guild-${n}`,
      })),
      x: 535,
      y: 182,
    },
    {
      id: "hall",
      stages: [
        { building: "village-hall", sprite: "village-hall" },
        { building: "town-hall", sprite: "town-hall" },
        { building: "city-hall", sprite: "city-hall" },
      ],
      x: 70,
      y: 205,
    },
    {
      id: "royal-mausoleum",
      stages: one("royal-mausoleum"),
      x: 402,
      y: 212,
    },
    { id: "wailing-tower", stages: one("wailing-tower"), x: 598, y: 214 },
    { id: "manor", stages: one("manor"), x: 250, y: 236 },
    {
      id: "drawing-room",
      stages: one("drawing-room"),
      addOnTo: "manor",
      x: -88,
      y: 4,
    },
    {
      id: "funeral-parlour",
      stages: one("funeral-parlour"),
      x: 515,
      y: 256,
    },
    { id: "charnel-pit", stages: one("charnel-pit"), x: 410, y: 268 },
    {
      id: "rot-cellar",
      stages: one("rot-cellar"),
      addOnTo: "charnel-pit",
      x: -82,
      y: 40,
    },
    { id: "marketplace", stages: one("marketplace"), x: 45, y: 270 },
    { id: "essence-still", stages: one("essence-still"), x: 130, y: 262 },
    { id: "resource-silo", stages: one("resource-silo"), x: 332, y: 248 },
    { id: "tavern", stages: one("tavern"), x: 262, y: 318 },
    { id: "potters-field", stages: one("potters-field"), x: 75, y: 318 },
    {
      id: "bone-yard",
      stages: one("bone-yard"),
      addOnTo: "potters-field",
      x: 98,
      y: -2,
    },
    {
      id: "shipyard",
      stages: one("shipyard"),
      coastal: true,
      x: 520,
      y: 320,
    },
    {
      id: "admiralty",
      stages: one("admiralty"),
      coastal: true,
      x: 588,
      y: 316,
    },
    {
      id: "lighthouse",
      stages: one("lighthouse"),
      coastal: true,
      x: 620,
      y: 266,
    },
  ],
};
