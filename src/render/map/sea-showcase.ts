/**
 * A review map of everything drawn on the sea (bead border_marches-bzc.201),
 * shown by the debug page at ?view=map&map=sea: every sea site and pickup
 * (each look), every creature that may guard a sea cell, on deep water with
 * a small sandy islet for scale. Not a game map: nothing here is used by
 * map generation.
 */
import type { GameMap, MapCell, MapObject } from "../../core/map/types";

function place(
  id: string,
  kind: MapObject["kind"],
  x: number,
  y: number,
  size: number,
  data: Record<string, unknown>,
): MapObject {
  return {
    id,
    kind,
    x,
    y,
    footprint: { w: size, h: size },
    blocked: [],
    data,
  };
}

/** [type, kind, size, variant]: the sea objects, in rows. */
const SITES: readonly (readonly [
  string,
  MapObject["kind"],
  number,
  string?,
])[] = [
  ["buoy", "site", 1],
  ["mermaid-rock", "site", 1],
  ["lighthouse", "site", 1],
  ["shrine-of-the-tides", "site", 1],
  ["whirlpool", "teleport", 1],
  ["flotsam", "site", 1],
  ["sea-chest", "site", 1],
  ["castaway", "site", 1],
  ["message-in-a-bottle", "site", 1],
];

const BIG: readonly (readonly [string, MapObject["kind"], string?])[] = [
  ["pearl-bed", "mine"],
  ["siren-grotto", "dwelling"],
  ["sirens-rock", "site"],
  ["shipwreck", "bank", "small"],
  ["shipwreck", "bank", "medium"],
  ["shipwreck", "bank", "large"],
  ["coral-grotto", "bank", "small"],
  ["coral-grotto", "bank", "large"],
];

/** Every creature that may guard a sea cell (guardsSea), and the crab. */
export const SEA_SHOWCASE_CREATURES: readonly string[] = [
  "jellyfish",
  "drowned-sailor",
  "giant-crab",
  "corsair",
  "siren",
  "hammerhead",
  "sea-serpent",
  "kraken",
  "bog-leech",
  "lagoon-lurker",
  "deep-sea-diver",
];

export function seaShowcase(): GameMap {
  const width = 26;
  const height = 16;
  const objects: MapObject[] = [];
  SITES.forEach(([type, kind, size], i) => {
    objects.push(place(`site-${i}`, kind, 1 + i * 2, 2, size, { type }));
  });
  BIG.forEach(([type, kind, size], i) => {
    objects.push(
      place(`big-${i}`, kind, 1 + i * 3, 5, 2, {
        type,
        ...(size === undefined ? {} : { size }),
      }),
    );
  });
  objects.push({
    ...place("kraken-deep", "bank", 1, 8, 2, { type: "krakens-deep" }),
    footprint: { w: 3, h: 2 },
  });
  SEA_SHOWCASE_CREATURES.forEach((creature, i) => {
    objects.push(
      place(`monster-${i}`, "monster", 5 + i * 2, 9, 1, {
        creature,
        count: 10,
      }),
    );
  });
  // A second row of creatures on shallow water by the islet.
  SEA_SHOWCASE_CREATURES.forEach((creature, i) => {
    objects.push(
      place(`monster-b-${i}`, "monster", 1 + i * 2, 13, 1, {
        creature,
        count: 10,
      }),
    );
  });
  const cells: MapCell[] = [];
  for (let y = 0; y < height; y += 1)
    for (let x = 0; x < width; x += 1) {
      // A sandy islet in the middle of the bottom rows.
      const islet = y >= 14 && x >= 8 && x <= 15;
      cells.push({
        terrain: islet ? "sand" : "water",
        obstacle: "none",
        road: false,
      });
    }
  return { width, height, seed: 201, cells, objects, naval: true };
}
