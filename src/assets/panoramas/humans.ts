/**
 * The Realm's town panorama (beads border_marches-bzc.265 and bzc.266):
 * the keep on the flat hill in the back centre, the town spread over the
 * meadow below, the harbour on the stream's bank at the front right.
 * Plain data, read by src/assets/town-panorama.ts; sprites from the studio
 * set `art/sets/town-panorama`. Positions are panorama pixels (640 x 320):
 * x the sprite's centre, y its bottom row; an add-on's are offsets from
 * its dwelling's slot.
 */
import type { PanoramaLayout, PanoramaStage } from "../town-panorama.ts";

const one = (building: string, sprite = building): PanoramaStage[] => [
  { building, sprite },
];

export const REALM_PANORAMA: PanoramaLayout = {
  faction: "humans",
  // The meadow left of the road, the trees and hills behind (bzc.273).
  landCrop: { x: 85, y: 150, w: 150, h: 105 },
  sprites: {
    palisade: [113, 72],
    keep: [76, 114],
    "royal-castle": [128, 128],
    "round-table": [112, 121],
    "chapel-of-oaths": [74, 126],
    "magic-guild-1": [52, 66],
    "magic-guild-2": [50, 101],
    "magic-guild-3": [62, 128],
    "magic-guild-4": [64, 154],
    "village-hall": [96, 105],
    "town-hall": [106, 126],
    "city-hall": [114, 127],
    marketplace: [94, 65],
    "resource-silo": [76, 78],
    tavern: [90, 83],
    "tithe-barn": [82, 78],
    "squires-hall": [124, 120],
    "archery-range": [121, 79],
    butts: [79, 59],
    barracks: [118, 119],
    guardroom: [73, 81],
    friary: [105, 107],
    stables: [121, 114],
    "slayers-lodge": [110, 126],
    tiltyard: [80, 72],
    admiralty: [80, 82],
    shipyard: [82, 82],
    lighthouse: [31, 81],
  },
  slots: [
    {
      id: "castle",
      stages: [
        { building: "fort-1", sprite: "palisade" },
        { building: "fort-2", sprite: "keep" },
        { building: "fort-3", sprite: "royal-castle" },
      ],
      x: 330,
      y: 150,
    },
    { id: "round-table", stages: one("round-table"), x: 205, y: 166 },
    { id: "chapel", stages: one("chapel-of-oaths"), x: 420, y: 150 },
    {
      id: "guild",
      stages: [1, 2, 3, 4].map((n) => ({
        building: `magic-guild-${n}`,
        sprite: `magic-guild-${n}`,
      })),
      x: 505,
      y: 178,
    },
    {
      id: "hall",
      stages: [
        { building: "village-hall", sprite: "village-hall" },
        { building: "town-hall", sprite: "town-hall" },
        { building: "city-hall", sprite: "city-hall" },
      ],
      x: 80,
      y: 200,
    },
    { id: "friary", stages: one("friary"), x: 268, y: 226 },
    { id: "marketplace", stages: one("marketplace"), x: 46, y: 258 },
    { id: "tavern", stages: one("tavern"), x: 166, y: 262 },
    { id: "silo", stages: one("resource-silo"), x: 148, y: 214 },
    { id: "slayers-lodge", stages: one("slayers-lodge"), x: 440, y: 232 },
    { id: "stables", stages: one("stables"), x: 578, y: 222 },
    {
      id: "tiltyard",
      stages: one("tiltyard"),
      addOnTo: "stables",
      x: 14,
      y: 40,
    },
    { id: "tithe-barn", stages: one("tithe-barn"), x: 250, y: 282 },
    { id: "barracks", stages: one("barracks"), x: 500, y: 286 },
    {
      id: "guardroom",
      stages: one("guardroom"),
      addOnTo: "barracks",
      x: -72,
      y: 2,
    },
    { id: "squires-hall", stages: one("squires-hall"), x: 362, y: 318 },
    { id: "archery-range", stages: one("archery-range"), x: 172, y: 318 },
    {
      id: "butts",
      stages: one("butts"),
      addOnTo: "archery-range",
      x: -97,
      y: 2,
    },
    {
      id: "shipyard",
      stages: one("shipyard"),
      coastal: true,
      x: 512,
      y: 320,
    },
    {
      id: "lighthouse",
      stages: one("lighthouse"),
      coastal: true,
      x: 622,
      y: 316,
    },
    {
      id: "admiralty",
      stages: one("admiralty"),
      coastal: true,
      x: 580,
      y: 320,
    },
  ],
};
