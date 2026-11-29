/**
 * Image loading for the battle screen and the choice of art per obstacle.
 */

import { namedHeroPortrait, unitArt } from "../../assets/unit-art.ts";
import {
  FOREST_SETS,
  GROUND_TEXTURES,
  assetByKey,
  assetUrl,
  mountainPieces,
} from "../../assets/manifest.ts";
import type {
  GroundTerrain,
  ImageAsset,
  UnitAsset,
} from "../../assets/manifest.ts";
import { PEAK_ASSETS } from "../../assets/peaks.ts";
import { treesOf } from "../../assets/trees.ts";
import type { Terrain } from "../../core/map/types.ts";
import { conditionKindIds, hexIndex } from "../../core/battle/index.ts";
import type { Hex } from "../../core/battle/index.ts";
import { hashInts } from "../../core/rng.ts";
import { MARKER_ICONS, iconFor } from "../../assets/icons.ts";
import {
  NAVAL_PIECE_ART,
  dressNaval,
  waterTile,
  type NavalArt,
  type NavalImages,
  type NavalPieceKey,
} from "./naval.ts";

const cache = new Map<string, Promise<HTMLImageElement>>();

/** Ground icons by kind, once loaded (drawn on their hexes). */
const groundIcons = new Map<string, HTMLImageElement>();

/**
 * The 32 px icon of a ground kind (`iconFor("ground", kind)`), or null while
 * it loads; the first call starts the load. Unknown kinds get the ground
 * fallback icon.
 */
export function groundIcon(kind: string): HTMLImageElement | null {
  const have = groundIcons.get(kind);
  if (have) return have;
  if (typeof Image === "undefined") return null;
  void loadImage(iconFor("ground", kind).asset).then(
    (img) => groundIcons.set(kind, img),
    () => {},
  );
  return null;
}

/** Loads the icons of these ground kinds now. */
export async function preloadGroundIcons(
  kinds: readonly string[],
): Promise<void> {
  await Promise.all(
    kinds.map((kind) =>
      loadImage(iconFor("ground", kind).asset).then(
        (img) => void groundIcons.set(kind, img),
        () => {},
      ),
    ),
  );
}

/** The shell marker (FACTION_DWARVES 5, Lob) at 32 px, once loaded. */
let shellMarker: HTMLImageElement | null = null;
let shellMarkerAsked = false;

/**
 * The 32 px shell marker drawn on a shell's target hex, or null while it
 * loads; the first call starts the load.
 */
export function shellMarkerIcon(): HTMLImageElement | null {
  if (shellMarker !== null) return shellMarker;
  if (typeof Image === "undefined" || shellMarkerAsked) return null;
  shellMarkerAsked = true;
  void loadImage(MARKER_ICONS.shell[32]).then(
    (img) => void (shellMarker = img),
    () => {},
  );
  return null;
}

/** 16 px condition icons by kind, once loaded (badges under count chips). */
const conditionIcons = new Map<string, CanvasImageSource>();

/**
 * A condition's 16 px badge icon (`iconFor("condition", kind, 16)`), or
 * null while it loads; the first call starts the load. Every condition kind
 * has its own 16 px take; an unknown kind gets the condition fallback, which
 * the badge draws into its 16 px square.
 */
export function conditionIcon(kind: string): CanvasImageSource | null {
  const have = conditionIcons.get(kind);
  if (have) return have;
  if (typeof Image === "undefined") return null;
  void loadConditionIcon(kind);
  return null;
}

const conditionIconsAsked = new Set<string>();

async function loadConditionIcon(kind: string): Promise<void> {
  if (conditionIconsAsked.has(kind)) return;
  conditionIconsAsked.add(kind);
  const ref = iconFor("condition", kind, 16);
  try {
    const img = await loadImage(ref.asset);
    conditionIcons.set(kind, img);
  } catch {
    // Missing file: the badge plate is drawn empty.
  }
}

/** Loads the badge icons of these condition kinds now. */
export async function preloadConditionIcons(
  kinds: readonly string[],
): Promise<void> {
  await Promise.all(kinds.map(loadConditionIcon));
}

/** Every ground kind with an icon of its own. */
export const GROUND_ICON_KINDS = [
  "rock",
  "corpse",
  "bones",
  "wreck",
  "fire",
  "brambles",
  "mist",
  "sweets",
] as const;

function baseUrl(): string {
  return import.meta.env.BASE_URL;
}

/**
 * URL of the 48x48 portrait of the hero leading a side: the named hero's own
 * portrait, else its class's (bead bzc.29).
 */
export function heroPortraitUrl(hero: {
  readonly defId?: string;
  readonly heroClass?: string;
}): string {
  return assetUrl(
    namedHeroPortrait(hero.defId ?? "", hero.heroClass),
    baseUrl(),
  );
}

export function loadImage(
  asset: Pick<ImageAsset, "path">,
): Promise<HTMLImageElement> {
  const url = assetUrl(asset, baseUrl());
  let p = cache.get(url);
  if (!p) {
    p = new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error(`cannot load ${url}`));
      img.src = url;
    });
    cache.set(url, p);
  }
  return p;
}

/** The battle ground for a map terrain (water never hosts a battle). */
export function battleGround(terrain: Terrain): GroundTerrain {
  return terrain === "water" ? "grass" : terrain;
}

/**
 * The sprite of a creature id. Kept for callers of the battle module: it is
 * {@link unitArt}, the one lookup for every screen (bead border_marches-9is),
 * whose table agrees with each creature's data sprite (tests/assets).
 */
export function unitAssetFor(creatureId: string): UnitAsset {
  return unitArt(creatureId);
}

/**
 * The badlands' battle trees: the map's dry dead trees, snags and dead
 * shrubs (bead bzc.198).
 */
const BADLANDS_CLUMPS: readonly ImageAsset[] = [
  "deadwood",
  "snag",
  "deadbrush",
].flatMap((species) => treesOf("badlands", species));

/** The badlands' battle rocks: the small banded mesas of the map's ranges. */
const BADLANDS_MESAS: readonly ImageAsset[] = PEAK_ASSETS.filter(
  (peak) => peak.terrain === "badlands" && peak.tier === "peak",
);

/** The volcanic field's trees (bead bzc.177): the map's dead woods. */
const VOLCANIC_CLUMPS: readonly ImageAsset[] = [
  "ashen",
  "emberleaf",
  "cindersnag",
].flatMap((species) => treesOf("volcanic", species));

/** The volcanic field's rocks (bead bzc.177): the small basalt crags. */
const VOLCANIC_CRAGS: readonly ImageAsset[] = PEAK_ASSETS.filter(
  (peak) => peak.terrain === "volcanic" && peak.tier === "peak",
);

/** The chocolate field's trees (bead bzc.193): the map's candy groves. */
const CANDY_CLUMPS: readonly ImageAsset[] = [
  "frosted",
  "cotton",
  "lollipop",
  "gumdrop",
].flatMap((species) => treesOf("frosting", species));

/** The chocolate field's rocks (bead bzc.193): small iced chocolate peaks. */
const CANDY_CRAGS: readonly ImageAsset[] = PEAK_ASSETS.filter(
  (peak) => peak.terrain === "frosting" && peak.tier === "peak",
);

/** The grounds whose battles stand their own map trees and small mountains. */
const OWN_OBSTACLES: Readonly<
  Partial<
    Record<
      GroundTerrain,
      { trees: readonly ImageAsset[]; rocks: readonly ImageAsset[] }
    >
  >
> = {
  badlands: { trees: BADLANDS_CLUMPS, rocks: BADLANDS_MESAS },
  volcanic: { trees: VOLCANIC_CLUMPS, rocks: VOLCANIC_CRAGS },
  frosting: { trees: CANDY_CLUMPS, rocks: CANDY_CRAGS },
};

/**
 * The cracked badlands, the volcanic cinders (bead bzc.177) and the
 * sprinkled chocolate (bead bzc.193), the burnt stubble of the wasteland
 * and the reed mat of the swamp (bead bzc.199) fill the battlefield 1:1 at
 * full contrast, where they fight the hex grid and the stacks: the share of
 * their own mean colour washed over them.
 */
const BATTLE_CALM: Readonly<Partial<Record<GroundTerrain, [string, number]>>> =
  {
    badlands: ["#b06e38", 0.45],
    wasteland: ["#625d57", 0.5],
    volcanic: ["#433635", 0.4],
    frosting: ["#7d4b33", 0.3],
    swamp: ["#545236", 0.45],
  };

/** A ground texture calmed for the battlefield ({@link BATTLE_CALM}). */
function calmed(
  terrain: GroundTerrain,
  image: HTMLImageElement,
): HTMLImageElement | HTMLCanvasElement {
  const calm = BATTLE_CALM[terrain];
  if (calm === undefined) return image;
  const canvas = document.createElement("canvas");
  canvas.width = image.naturalWidth;
  canvas.height = image.naturalHeight;
  const ctx = canvas.getContext("2d");
  if (ctx === null) return image;
  ctx.drawImage(image, 0, 0);
  ctx.fillStyle = calm[0];
  ctx.globalAlpha = calm[1];
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  return canvas;
}

/** Art for one obstacle hex: a small tree clump or a lone low rock. */
export interface ObstacleArt {
  readonly asset: ImageAsset;
  readonly kind: "trees" | "rock";
}

/**
 * Obstacle art by battle seed and hex (deterministic, rendering only): the
 * terrain's forest seam clumps (small single clumps) and the low single
 * mountain pieces, drawn 1:1. Two thirds trees, one third rocks. The
 * badlands stand their own lone trees and small mesas instead (bead
 * bzc.178), the volcanic field its own dead trees and small basalt crags
 * (bead bzc.177; the pale pieces read as snow on its dark cinder), and the
 * chocolate field candy trees and small iced peaks (bead bzc.193).
 */
export function obstacleArt(
  terrain: GroundTerrain,
  seed: number,
  h: Hex,
): ObstacleArt {
  const roll = hashInts(seed, hexIndex(h), 0xb47);
  const own = OWN_OBSTACLES[terrain];
  const seams: readonly ImageAsset[] = own?.trees ?? FOREST_SETS[terrain].seams;
  const rocks: readonly ImageAsset[] =
    own?.rocks ?? mountainPieces("low-single");
  if (roll % 3 !== 0 && seams.length > 0) {
    const asset = seams[(roll >>> 4) % seams.length] as ImageAsset;
    return { asset, kind: "trees" };
  }
  const asset = rocks[(roll >>> 4) % rocks.length] as ImageAsset;
  return { asset, kind: "rock" };
}

export interface BattleArt {
  /**
   * The field's ground texture: the terrain's, or the water tile on a sea
   * layout (it also fills the view around the stage).
   */
  readonly ground: HTMLImageElement | HTMLCanvasElement;
  /** A pier's land half: the attacker's terrain texture (NAVAL.md 3.2). */
  readonly land?: HTMLImageElement;
  /** A sea layout's look (render/battle/naval.ts); absent on land. */
  readonly naval?: NavalArt;
  readonly units: ReadonlyMap<
    string,
    { img: HTMLImageElement; asset: UnitAsset }
  >;
  readonly obstacles: ReadonlyMap<
    number,
    { img: HTMLImageElement; art: ObstacleArt }
  >;
  readonly portraits: ReadonlyMap<string, string>;
}

/**
 * The registered naval art (bead bzc.160). A key with an image that fails
 * to load is left out, so that piece is drawn in code.
 */
async function loadNavalImages(): Promise<NavalImages> {
  const out: NavalImages = {};
  await Promise.all(
    Object.entries(NAVAL_PIECE_ART).map(async ([key, assets]) => {
      try {
        out[key as NavalPieceKey] = await Promise.all(assets.map(loadImage));
      } catch {
        // Keep the code drawing.
      }
    }),
  );
  return out;
}

/** Loads everything one battle draws. */
export async function loadBattleArt(
  terrain: GroundTerrain,
  seed: number,
  creatureIds: readonly string[],
  obstacles: readonly Hex[],
  /** A sea layout: its look, and a pier's land terrain. */
  naval?: { readonly art: NavalArt; readonly land?: GroundTerrain },
): Promise<BattleArt> {
  const groundP = loadImage(GROUND_TEXTURES[terrain]);
  const landP =
    naval?.land !== undefined
      ? loadImage(GROUND_TEXTURES[naval.land])
      : undefined;
  const iconsP = Promise.all([
    preloadGroundIcons(GROUND_ICON_KINDS),
    preloadConditionIcons(conditionKindIds()),
  ]);
  const unitEntries = await Promise.all(
    [...new Set(creatureIds)].map(async (id) => {
      const asset = unitArt(id);
      const img = await loadImage(asset);
      return [id, { img, asset }] as const;
    }),
  );
  const obstacleEntries = await Promise.all(
    obstacles.map(async (h) => {
      const art = obstacleArt(terrain, seed, h);
      const img = await loadImage(art.asset);
      return [hexIndex(h), { img, art }] as const;
    }),
  );
  const portraits = new Map<string, string>();
  for (const id of creatureIds) {
    const asset = unitArt(id);
    portraits.set(id, assetUrl(assetByKey(asset.portrait), baseUrl()));
  }
  const units = new Map<string, { img: HTMLImageElement; asset: UnitAsset }>();
  for (const [id, entry] of unitEntries) units.set(id, entry);
  await iconsP;
  const water = naval ? waterTile() : null;
  const land = landP ? await landP : undefined;
  const dressed = naval
    ? dressNaval(naval.art, await loadNavalImages())
    : undefined;
  return {
    ground: water ?? calmed(terrain, await groundP),
    ...(land !== undefined ? { land } : {}),
    ...(dressed ? { naval: dressed } : {}),
    units,
    obstacles: new Map(obstacleEntries),
    portraits,
  };
}
