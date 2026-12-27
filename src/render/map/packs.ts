/**
 * How the map's art is packed for the first load (bead
 * border_marches-bzc.284). The adventure map draws about 1,460 images; as
 * files of their own they cost one request each. So the sprites travel as a
 * few sheets and the ground textures as smaller lossless files, all derived
 * from the PNGs the manifest lists (their pixels are the same):
 *
 *   common          units, heroes, towns, objects, icons, water, the sea
 *   land-<family>   the trees, peaks, scenery, doodads and decorations of
 *                   one art family of grounds (ground-family.ts)
 *   ground-<name>   one ground texture; ground-<name>-glow its overlay
 *   ground-edge-mask   the brush that cuts the borders between grounds
 *
 * tools/art/map-packs.mjs writes the files and src/assets/map-packs.json
 * (where each sprite lies) from {@link mapPackList}; its `validate` (part of
 * `studio-art.mjs validate`) derives them again. asset-files.ts loads them.
 */
import { decorationById } from "../../assets/decorations";
import type { DecorationAsset } from "../../assets/decorations";
import { ART_GROUNDS, GROUND_FAMILY } from "../../assets/ground-family";
import type { ArtGround } from "../../assets/ground-family";
import {
  GROUND_EDGE_MASK,
  GROUND_OVERLAYS,
  GROUND_TEXTURES,
} from "../../assets/manifest";
import type { GroundTerrain, ImageAsset } from "../../assets/manifest";
import type { Terrain } from "../../core/map/types";
import { mapSpriteList } from "./asset-list";

/** The sheet with everything any map may show. */
export const COMMON_PACK = "common";

const landPack = (family: ArtGround): string => `land-${family}`;

/** The categories whose images belong to one ground (sea scenery to none). */
const LAND = new Set<ImageAsset["category"]>([
  "tree",
  "peak",
  "scenery",
  "doodad",
]);

/** The sheet a sprite of the map lies on. */
export function packOf(asset: ImageAsset): string {
  if (LAND.has(asset.category)) {
    const { terrain } = asset as ImageAsset & { terrain?: GroundTerrain };
    return terrain === undefined
      ? COMMON_PACK
      : landPack(GROUND_FAMILY[terrain]);
  }
  if (asset.category === "decoration") {
    const def = decorationById((asset as DecorationAsset).decoration);
    const families = new Set(def?.terrains.map((t) => GROUND_FAMILY[t]));
    const [only] = families;
    // One that suits several families lies with what every map loads.
    if (families.size === 1 && only !== undefined) return landPack(only);
  }
  return COMMON_PACK;
}

export interface MapPackList {
  /** Every sheet with its sprites, in list order. */
  readonly sheets: Readonly<Record<string, readonly ImageAsset[]>>;
  /** The images shipped as a file of their own. */
  readonly textures: readonly ImageAsset[];
}

/** What tools/art/map-packs.mjs packs: every image the map draws, once. */
export function mapPackList(): MapPackList {
  const sheets: Record<string, ImageAsset[]> = { [COMMON_PACK]: [] };
  for (const family of ART_GROUNDS) sheets[landPack(family)] = [];
  const seen = new Set<string>();
  for (const asset of mapSpriteList()) {
    if (seen.has(asset.key)) continue;
    seen.add(asset.key);
    const sheet = sheets[packOf(asset)];
    if (sheet === undefined) throw new Error(`no sheet for ${asset.key}`);
    sheet.push(asset);
  }
  return {
    sheets,
    textures: [
      ...Object.values(GROUND_TEXTURES),
      ...Object.values(GROUND_OVERLAYS).filter((a) => a !== undefined),
      GROUND_EDGE_MASK,
    ],
  };
}

/** The files every map needs, whatever its grounds. */
export const ALWAYS_NEEDED: readonly string[] = [
  COMMON_PACK,
  GROUND_EDGE_MASK.key,
];

/**
 * The grounds from the commonest: nearly every map has the first five; the
 * others come and go with its size and its players.
 */
export const COMMONEST_GROUNDS: readonly GroundTerrain[] = [
  "grass",
  "jungle",
  "steppe",
  "badlands",
  "wasteland",
  "frosting",
  "swamp",
  "sand",
  "volcanic",
  "snow",
];

/** What of a map says which files draw it (a GameMap is one). */
export interface DrawnMap {
  readonly cells: readonly { readonly terrain: Terrain }[];
  readonly decorations?: readonly { readonly id: string }[];
}

/** The land grounds of a map. */
export function groundsOf(map: Pick<DrawnMap, "cells">): GroundTerrain[] {
  const found = new Set(map.cells.map((c) => c.terrain));
  return (Object.keys(GROUND_TEXTURES) as GroundTerrain[]).filter((t) =>
    found.has(t),
  );
}

/** The files a ground needs: its texture, its overlay, its land's sheet. */
export function filesForGround(terrain: GroundTerrain): string[] {
  const overlay = GROUND_OVERLAYS[terrain];
  return [
    GROUND_TEXTURES[terrain].key,
    ...(overlay === undefined ? [] : [overlay.key]),
    landPack(GROUND_FAMILY[terrain]),
  ];
}

/** The files the view needs to draw a map, each once. */
export function filesForMap(map: DrawnMap): string[] {
  const files = new Set([
    ...ALWAYS_NEEDED,
    ...groundsOf(map).flatMap(filesForGround),
  ]);
  // A decoration may stand on a neighbour of its own ground.
  for (const placed of map.decorations ?? [])
    for (const look of decorationById(placed.id)?.looks ?? [])
      files.add(packOf(look));
  return [...files];
}
