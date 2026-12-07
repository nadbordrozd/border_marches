/**
 * The Horde's town panorama (bead border_marches-bzc.268): the fort at the
 * foot of the flat-topped red mesa in the back centre, the war camp spread
 * over the ochre plain below, the harbour on the muddy creek at the front
 * right. Plain data, read by src/assets/town-panorama.ts; sprites from the
 * studio set `art/sets/town-panorama-goblins`. Positions are panorama
 * pixels (640 x 320): x the sprite's centre, y its bottom row; an add-on's
 * are offsets from its dwelling's slot.
 */
import type { PanoramaLayout, PanoramaStage } from "../town-panorama.ts";

const one = (building: string, sprite = building): PanoramaStage[] => [
  { building, sprite },
];

export const HORDE_PANORAMA: PanoramaLayout = {
  faction: "goblins",
  // The ochre plain left of the track, rocks and dead trees (bzc.273).
  landCrop: { x: 85, y: 191, w: 150, h: 105 },
  sprites: {
    stakes: [103, 54],
    "scrap-wall": [122, 68],
    "skull-tower": [128, 128],
    "village-hall": [88, 87],
    "town-hall": [106, 105],
    "city-hall": [122, 122],
    "magic-guild-1": [42, 61],
    "magic-guild-2": [58, 113],
    "magic-guild-3": [59, 128],
    marketplace: [82, 61],
    "resource-silo": [73, 79],
    tavern: [82, 81],
    "loot-pile": [96, 79],
    "goblin-holes": [126, 108],
    "powder-shed": [124, 113],
    "wolf-kennels": [126, 99],
    "hex-hut": [95, 116],
    "ogre-pit": [122, 114],
    "boss-tent": [126, 119],
    "mosh-pit": [80, 62],
    "pitch-vats": [80, 59],
    "racing-track": [77, 56],
    "launch-ramp": [76, 77],
    "great-flinger": [123, 124],
    shipyard: [78, 69],
    lighthouse: [40, 80],
    admiralty: [72, 73],
  },
  slots: [
    {
      id: "fort",
      stages: [
        { building: "fort-1", sprite: "stakes" },
        { building: "fort-2", sprite: "scrap-wall" },
        { building: "fort-3", sprite: "skull-tower" },
      ],
      x: 330,
      y: 155,
    },
    { id: "great-flinger", stages: one("great-flinger"), x: 205, y: 166 },
    { id: "launch-ramp", stages: one("launch-ramp"), x: 455, y: 128 },
    {
      id: "guild",
      stages: [1, 2, 3].map((n) => ({
        building: `magic-guild-${n}`,
        sprite: `magic-guild-${n}`,
      })),
      x: 525,
      y: 180,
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
    { id: "hex-hut", stages: one("hex-hut"), x: 268, y: 226 },
    { id: "marketplace", stages: one("marketplace"), x: 46, y: 258 },
    { id: "tavern", stages: one("tavern"), x: 166, y: 262 },
    { id: "silo", stages: one("resource-silo"), x: 148, y: 214 },
    { id: "ogre-pit", stages: one("ogre-pit"), x: 440, y: 232 },
    { id: "wolf-kennels", stages: one("wolf-kennels"), x: 585, y: 222 },
    {
      id: "racing-track",
      stages: one("racing-track"),
      addOnTo: "wolf-kennels",
      x: 5,
      y: 40,
    },
    { id: "loot-pile", stages: one("loot-pile"), x: 250, y: 282 },
    { id: "boss-tent", stages: one("boss-tent"), x: 482, y: 288 },
    { id: "goblin-holes", stages: one("goblin-holes"), x: 362, y: 318 },
    {
      id: "mosh-pit",
      stages: one("mosh-pit"),
      addOnTo: "goblin-holes",
      x: -100,
      y: 0,
    },
    { id: "powder-shed", stages: one("powder-shed"), x: 172, y: 318 },
    {
      id: "pitch-vats",
      stages: one("pitch-vats"),
      addOnTo: "powder-shed",
      x: -97,
      y: 2,
    },
    {
      id: "shipyard",
      stages: one("shipyard"),
      coastal: true,
      x: 540,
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
