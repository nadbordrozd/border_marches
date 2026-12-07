/**
 * The Deepforge's town panorama (bead border_marches-bzc.270): the fort on
 * the flat-topped rock shelf under the snowy mountains in the back centre,
 * the Steamworks spread over the stone plateau below, the harbour on the
 * mountain stream at the front right. Plain data, read by
 * src/assets/town-panorama.ts; sprites from the studio set
 * `art/sets/town-panorama-dwarves`. Positions are panorama pixels
 * (640 x 320): x the sprite's centre, y its bottom row; an add-on's are
 * offsets from its dwelling's slot.
 */
import type { PanoramaLayout, PanoramaStage } from "../town-panorama.ts";

const one = (building: string, sprite = building): PanoramaStage[] => [
  { building, sprite },
];

export const DEEPFORGE_PANORAMA: PanoramaLayout = {
  faction: "dwarves",
  // The green patch right of the road, below the rock shelf (bzc.273).
  landCrop: { x: 395, y: 165, w: 150, h: 105 },
  sprites: {
    "riveted-palisade": [123, 54],
    "ironbound-wall": [124, 71],
    "gun-keep": [125, 125],
    "village-hall": [74, 80],
    "town-hall": [101, 117],
    "city-hall": [124, 126],
    "magic-guild-1": [52, 70],
    "magic-guild-2": [62, 112],
    "magic-guild-3": [64, 143],
    "magic-guild-4": [56, 179],
    marketplace: [81, 62],
    "resource-silo": [62, 74],
    tavern: [74, 81],
    "tinkers-workshop": [128, 124],
    "rivet-range": [127, 122],
    "gyro-hangar": [119, 125],
    "mortar-yard": [124, 96],
    "boiler-works": [126, 123],
    "great-foundry": [120, 125],
    "scrap-heap": [72, 66],
    "rivet-forge": [69, 75],
    "powder-magazine": [79, 73],
    "deep-shaft": [80, 83],
    "repair-yard": [82, 81],
    "the-great-boiler": [109, 125],
    shipyard: [82, 78],
    lighthouse: [37, 82],
    admiralty: [75, 75],
  },
  slots: [
    {
      id: "fort",
      stages: [
        { building: "fort-1", sprite: "riveted-palisade" },
        { building: "fort-2", sprite: "ironbound-wall" },
        { building: "fort-3", sprite: "gun-keep" },
      ],
      x: 350,
      y: 152,
    },
    { id: "deep-shaft", stages: one("deep-shaft"), x: 478, y: 140 },
    {
      id: "great-boiler",
      stages: one("the-great-boiler"),
      x: 215,
      y: 172,
    },
    {
      id: "guild",
      stages: [1, 2, 3, 4].map((n) => ({
        building: `magic-guild-${n}`,
        sprite: `magic-guild-${n}`,
      })),
      x: 530,
      y: 190,
    },
    {
      id: "hall",
      stages: [
        { building: "village-hall", sprite: "village-hall" },
        { building: "town-hall", sprite: "town-hall" },
        { building: "city-hall", sprite: "city-hall" },
      ],
      x: 82,
      y: 205,
    },
    { id: "silo", stages: one("resource-silo"), x: 145, y: 214 },
    { id: "mortar-yard", stages: one("mortar-yard"), x: 300, y: 232 },
    {
      id: "powder-magazine",
      stages: one("powder-magazine"),
      addOnTo: "mortar-yard",
      x: -88,
      y: -4,
    },
    { id: "boiler-works", stages: one("boiler-works"), x: 445, y: 238 },
    { id: "gyro-hangar", stages: one("gyro-hangar"), x: 578, y: 230 },
    { id: "marketplace", stages: one("marketplace"), x: 46, y: 262 },
    { id: "tavern", stages: one("tavern"), x: 250, y: 288 },
    { id: "repair-yard", stages: one("repair-yard"), x: 445, y: 318 },
    { id: "great-foundry", stages: one("great-foundry"), x: 508, y: 292 },
    {
      id: "tinkers-workshop",
      stages: one("tinkers-workshop"),
      x: 365,
      y: 318,
    },
    {
      id: "scrap-heap",
      stages: one("scrap-heap"),
      addOnTo: "tinkers-workshop",
      x: -100,
      y: 0,
    },
    { id: "rivet-range", stages: one("rivet-range"), x: 172, y: 318 },
    {
      id: "rivet-forge",
      stages: one("rivet-forge"),
      addOnTo: "rivet-range",
      x: -100,
      y: 2,
    },
    {
      id: "shipyard",
      stages: one("shipyard"),
      coastal: true,
      x: 545,
      y: 320,
    },
    {
      id: "lighthouse",
      stages: one("lighthouse"),
      coastal: true,
      x: 626,
      y: 290,
    },
    {
      id: "admiralty",
      stages: one("admiralty"),
      coastal: true,
      x: 600,
      y: 320,
    },
  ],
};
