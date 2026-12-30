/**
 * Image loading for the battle screen and the choice of art per obstacle.
 */

import { heroArt, unitArt, unitPortrait } from "../../assets/unit-art.ts";
import { battleScenery } from "../../assets/battle-scenery.ts";
import { BATTLE_TOWNS, battleTownLook } from "../../assets/battle-towns.ts";
import type { BattleTownLook } from "../../assets/battle-towns.ts";
import { buildingArt, townArt, townArtFaction } from "../../assets/town-art.ts";
import {
  FORT_BUILDINGS,
  TOWN_BUILDING_IDS,
} from "../../assets/town-buildings.ts";
import { OWNER_FLAG } from "../../assets/owner-flag.ts";
import { FLAG_FRAMES, recolourFlag, waveFrame } from "../map/owner-flag.ts";
import type { BattleSide } from "../../core/battle/index.ts";
import type { HeroFigure } from "./heroes.ts";
import { paintScenery } from "./scenery.ts";
import { NAVAL_SCENE } from "../../assets/battle-pieces.ts";
import { paintNavalScene } from "./naval-scene.ts";
import { stillContext, stillCopy } from "../still.ts";
import type { NavalSceneImages, PierLand } from "./naval-scene.ts";
import type { PaintedScenery, SceneryImages } from "./scenery.ts";
import type { TownImages } from "./town.ts";
import {
  FOREST_SETS,
  GROUND_TEXTURES,
  assetUrl,
  mountainPieces,
} from "../../assets/manifest.ts";
import type {
  GroundTerrain,
  ImageAsset,
  UnitAsset,
} from "../../assets/manifest.ts";
import type { Terrain } from "../../core/map/types.ts";
import { conditionKindIds, hexIndex } from "../../core/battle/index.ts";
import { SUMMONED_CREATURES } from "../../core/magic/index.ts";
import type { Hex } from "../../core/battle/index.ts";
import { hashInts } from "../../core/rng.ts";
import { MARKER_ICONS, iconFor } from "../../assets/icons.ts";
import { artMissing } from "../../assets/missing-art.ts";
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
  if (iconFor("ground", kind).fallback) artMissing(`ground ${kind}`);
  void loadImage(iconFor("ground", kind).asset).then(
    (img) => groundIcons.set(kind, img),
    () => {},
  );
  return null;
}

/**
 * Ground that stands up like an obstacle and is put there by a spell: Iron
 * Wall (MAGIC_V3.md, bead bzc.309), one plate of the Deepforge's own town
 * wall on each hex. It is a ground mark (groundMarks), so it comes and goes
 * with its events, but is drawn among the stacks.
 */
const GROUND_PIECES: Readonly<Record<string, ImageAsset | undefined>> = {
  "iron-wall": BATTLE_TOWNS.dwarves?.fort?.walls[0],
};

const groundPieces = new Map<string, HTMLImageElement | null>();

/** Whether a ground kind is drawn standing (see {@link groundPiece}). */
export function standsUp(kind: string): boolean {
  return GROUND_PIECES[kind] !== undefined;
}

/** The standing piece of a ground kind, or null while it loads. */
export function groundPiece(kind: string): HTMLImageElement | null {
  const have = groundPieces.get(kind);
  if (have !== undefined) return have;
  const asset = GROUND_PIECES[kind];
  if (asset === undefined || typeof Image === "undefined") return null;
  groundPieces.set(kind, null);
  void loadImage(asset).then(
    (img) => void groundPieces.set(kind, img),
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
  if (ref.fallback) artMissing(`condition ${kind}`);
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

export function loadImage(
  asset: Pick<ImageAsset, "path">,
): Promise<HTMLImageElement> {
  const url = assetUrl(asset, baseUrl());
  let p = cache.get(url);
  if (!p) {
    p = new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => {
        // A failed file may be asked for again.
        cache.delete(url);
        artMissing(asset.path);
        reject(new Error(`cannot load ${url}`));
      };
      img.src = url;
    });
    cache.set(url, p);
  }
  return p;
}

/** URL of a creature's 48x48 portrait (the queue, cards, the result). */
export function creaturePortraitUrl(creatureId: string): string {
  return assetUrl(unitPortrait(creatureId), baseUrl());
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

/** A creature's sprite, loaded. */
export interface UnitImage {
  readonly img: HTMLImageElement;
  readonly asset: UnitAsset;
}

/**
 * Every creature a battle may draw: the armies' own and the ones that can
 * join while it is fought ({@link SUMMONED_CREATURES}: Seedlings, Shades,
 * Hermit Crabs), on either side. A creature raised from remains fell in this
 * battle, so it is one of the armies' (bead bzc.293).
 */
export function battleCreatureIds(armies: readonly string[]): string[] {
  return [...new Set([...armies, ...Object.keys(SUMMONED_CREATURES)])];
}

/** Sprites asked for after their battle opened, by creature id. */
const lateUnits = new Map<string, UnitImage | null>();

/**
 * The sprite of a creature on the field, or null while it loads. The battle
 * loads every creature of {@link battleCreatureIds} before it opens; one that
 * is missing all the same (its file failed) is asked for here once more.
 */
export function unitImage(
  units: ReadonlyMap<string, UnitImage>,
  id: string,
): UnitImage | null {
  const have = units.get(id) ?? lateUnits.get(id);
  if (have !== undefined) return have;
  if (typeof Image === "undefined") return null;
  lateUnits.set(id, null);
  const asset = unitArt(id);
  void loadImage(asset).then(
    (img) => void lateUnits.set(id, { img, asset }),
    () => {},
  );
  return null;
}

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
export function calmed(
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

/**
 * Art for one obstacle hex: a small tree clump or a lone low rock, or one
 * of the terrain's own battle obstacles (`prop`, bead bzc.224) cropped to
 * its body and standing on its bottom row.
 */
export interface ObstacleArt {
  readonly asset: ImageAsset;
  readonly kind: "trees" | "rock" | "prop";
}

/**
 * Obstacle art by battle seed and hex (deterministic, rendering only): the
 * terrain's forest seam clumps (small single clumps) and the low single
 * mountain pieces, drawn 1:1. Two thirds trees, one third rocks. Every
 * ground has a scene row (BATTLE_SCENERY) since bead bzc.225 and uses its
 * own obstacles; this older pick stays as the fallback for a terrain
 * without one.
 */
export function obstacleArt(
  terrain: GroundTerrain,
  seed: number,
  h: Hex,
): ObstacleArt {
  const roll = hashInts(seed, hexIndex(h), 0xb47);
  // A terrain with its own battle scene picks from its own obstacle set.
  const scene = battleScenery(terrain)?.obstacles ?? [];
  if (scene.length > 0) {
    const asset = scene[(roll >>> 4) % scene.length] as ImageAsset;
    return { asset, kind: "prop" };
  }
  const seams: readonly ImageAsset[] = FOREST_SETS[terrain].seams;
  const rocks: readonly ImageAsset[] = mountainPieces("low-single");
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
  /** Every creature that fights or may join ({@link battleCreatureIds}). */
  readonly units: ReadonlyMap<string, UnitImage>;
  readonly obstacles: ReadonlyMap<
    number,
    { img: HTMLImageElement; art: ObstacleArt }
  >;
  /**
   * The terrain's backdrop, decals and side scenery (bead bzc.224), a sea
   * layout's naval scene (bead bzc.229), or absent: a land terrain
   * without a scene row.
   */
  readonly scenery?: PaintedScenery;
  /** The heroes leading the sides, where a side has one. */
  readonly heroes: Partial<Record<BattleSide, HeroFigure>>;
  /**
   * The defending town's look on a town battle (bead bzc.228): a siege
   * draws its wall line from these pieces (bead bzc.256).
   */
  readonly town?: TownImages;
}

/** Who leads a side, for its figure on the field. */
export interface HeroLook {
  /** Hero class id; unknown or absent draws the placeholder hero. */
  readonly heroClass?: string | undefined;
  /** The banner's colour (the player's). */
  readonly colour: string;
}

/** The town a battle is fought at, for its look (bead bzc.228). */
export interface TownLook {
  /** The town's faction id ("neutral" for the Warlord's Hold). */
  readonly faction: string;
  /** Its fort level: the camp stage at 0-1, the fort at 2-3. */
  readonly fortLevel: number;
}

/**
 * The battlefield look of a town: its family and stage as the map draws it
 * (townArt: a town without art of its own takes the Horde's fort), or
 * undefined when that family has no battle look.
 */
export function townLookArt(town: TownLook): BattleTownLook | undefined {
  const map = townArt(town.faction, town.fortLevel);
  return battleTownLook(map.faction, map.stage);
}

/**
 * The town-screen buildings that stand behind a town battle's wall: the
 * family's buildings up to its harbour, without its fort buildings (the
 * wall is the fort).
 */
export function townInsideArt(town: TownLook): ImageAsset[] {
  const faction = townArtFaction(townArt(town.faction, town.fortLevel).faction);
  if (faction === undefined) return [];
  const ids = TOWN_BUILDING_IDS[faction];
  const harbour = ids.indexOf("shipyard");
  const forts = new Set(FORT_BUILDINGS[faction]);
  return ids
    .slice(0, harbour < 0 ? ids.length : harbour)
    .filter((id) => !forts.has(id))
    .flatMap((id) => {
      const art = buildingArt(faction, id);
      return art === null ? [] : [art];
    });
}

async function loadTown(town: TownLook): Promise<TownImages | undefined> {
  const look = townLookArt(town);
  if (look === undefined) return undefined;
  const [towers, walls, gates, landmark, buildings] = await Promise.all([
    loadAll(look.towers),
    loadAll(look.walls),
    loadAll(look.gates),
    loadImage(look.landmark).catch(() => null),
    loadAll(townInsideArt(town)),
  ]);
  const camp = townArt(town.faction, town.fortLevel).stage === "camp";
  return { towers, walls, gates, landmark, buildings, camp };
}

async function loadAll(
  assets: readonly ImageAsset[],
): Promise<HTMLImageElement[]> {
  const out = await Promise.all(
    assets.map((a) => loadImage(a).catch(() => null)),
  );
  return out.filter((img): img is HTMLImageElement => img !== null);
}

/**
 * The scenery of a terrain with a scene row, painted for this battle; an
 * image that fails to load is left out of its list.
 */
async function loadScenery(
  terrain: GroundTerrain,
  ground: CanvasImageSource,
  seed: number,
  obstacles: readonly Hex[],
  townImages?: TownImages,
): Promise<PaintedScenery | undefined> {
  const row = battleScenery(terrain);
  if (row === undefined) return undefined;
  const [horizon, clouds, decals, patches, edges] = await Promise.all([
    loadAll(row.horizon),
    loadAll(row.clouds),
    loadAll(row.decals),
    loadAll(row.patches),
    loadAll(row.edges),
  ]);
  const images: SceneryImages = { horizon, clouds, decals, patches, edges };
  return paintScenery(row, images, ground, seed, obstacles, townImages);
}

/**
 * The naval scene of a sea layout (bead bzc.229), painted for this battle,
 * with a pier's land half in its terrain's own scene; an image that fails
 * to load is left out of its list.
 */
async function loadNavalScenery(
  naval: NavalArt,
  seed: number,
  pier?: {
    readonly terrain: GroundTerrain;
    readonly ground: CanvasImageSource;
    readonly obstacles: readonly Hex[];
  },
): Promise<PaintedScenery> {
  const art = NAVAL_SCENE;
  const [horizon, sails, clouds, bulwark, clutter, decals, hatches] =
    await Promise.all([
      loadAll(art.horizon),
      loadAll(art.sails),
      loadAll(art.clouds),
      loadAll(art.bulwark),
      loadAll(art.clutter),
      loadAll(art.decals),
      loadAll(art.hatches),
    ]);
  const images: NavalSceneImages = {
    horizon,
    sails,
    clouds,
    bulwark,
    clutter,
    decals,
    hatches,
  };
  let land: PierLand | undefined;
  if (pier !== undefined) {
    const row = battleScenery(pier.terrain);
    const [lh, lc, ld, lp, le] = row
      ? await Promise.all([
          loadAll(row.horizon),
          loadAll(row.clouds),
          loadAll(row.decals),
          loadAll(row.patches),
          loadAll(row.edges),
        ])
      : [[], [], [], [], []];
    land = {
      row,
      images: { horizon: lh, clouds: lc, decals: ld, patches: lp, edges: le },
      ground: pier.ground,
      obstacles: pier.obstacles,
    };
  }
  return paintNavalScene(naval, art, images, seed, land);
}

/** A mirrored copy of an image (the defender's hero faces left). */
function mirroredCopy(img: HTMLImageElement): HTMLCanvasElement {
  const c = document.createElement("canvas");
  c.width = img.naturalWidth;
  c.height = img.naturalHeight;
  const ctx = stillContext(c);
  if (ctx !== null) {
    ctx.imageSmoothingEnabled = false;
    ctx.translate(c.width, 0);
    ctx.scale(-1, 1);
    ctx.drawImage(img, 0, 0);
  }
  return c;
}

/** The owner flag's wave frames in a colour (the hero's banner). */
function bannerFrames(
  flag: HTMLImageElement,
  colour: string,
): HTMLCanvasElement[] {
  const { w, h } = OWNER_FLAG;
  const read = document.createElement("canvas");
  read.width = w;
  read.height = h;
  const rctx = read.getContext("2d");
  if (rctx === null) return [];
  rctx.drawImage(flag, 0, 0);
  const pixels = rctx.getImageData(0, 0, w, h);
  const tinted = recolourFlag(
    { width: w, height: h, data: pixels.data },
    colour,
  );
  const frames: HTMLCanvasElement[] = [];
  for (let k = 0; k < FLAG_FRAMES; k += 1) {
    const frame = waveFrame(tinted, OWNER_FLAG.clothLeft, k);
    const c = document.createElement("canvas");
    c.width = w;
    c.height = h;
    stillContext(c)?.putImageData(
      new ImageData(new Uint8ClampedArray(frame.data), w, h),
      0,
      0,
    );
    frames.push(c);
  }
  return frames;
}

async function loadHeroes(
  looks: Partial<Record<BattleSide, HeroLook>>,
): Promise<Partial<Record<BattleSide, HeroFigure>>> {
  const out: Partial<Record<BattleSide, HeroFigure>> = {};
  const flag = await loadImage(OWNER_FLAG).catch(() => null);
  for (const side of ["attacker", "defender"] as const) {
    const look = looks[side];
    if (look === undefined) continue;
    const asset = heroArt(look.heroClass ?? "");
    const img = await loadImage(asset).catch(() => null);
    if (img === null) continue;
    out[side] = {
      img: side === "defender" ? mirroredCopy(img) : img,
      asset,
      banner: flag === null ? [] : bannerFrames(flag, look.colour),
    };
  }
  return out;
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
  /** The armies' creatures; those that may join later are added here. */
  creatureIds: readonly string[],
  obstacles: readonly Hex[],
  /** A sea layout: its look, and a pier's land terrain. */
  naval?: { readonly art: NavalArt; readonly land?: GroundTerrain },
  /** The heroes leading the sides (bead bzc.224); none when absent. */
  heroes: Partial<Record<BattleSide, HeroLook>> = {},
  /** The defending town, on a town battle (bead bzc.228). */
  town?: TownLook,
): Promise<BattleArt> {
  const groundP = loadImage(GROUND_TEXTURES[terrain]);
  const landP =
    naval?.land !== undefined
      ? loadImage(GROUND_TEXTURES[naval.land])
      : undefined;
  const iconsP = Promise.all([
    preloadGroundIcons(GROUND_ICON_KINDS),
    Object.keys(GROUND_PIECES).map(groundPiece),
    preloadConditionIcons(conditionKindIds()),
  ]);
  const units = new Map<string, UnitImage>();
  await Promise.all(
    battleCreatureIds(creatureIds).map(async (id) => {
      const asset = unitArt(id);
      const img = await loadImage(asset).catch(() => null);
      // A failed sprite must not stop the battle: unitImage asks again.
      if (img !== null) units.set(id, { img, asset });
    }),
  );
  // A pier's rocks stand on its land half: that terrain's obstacles.
  const obstacleTerrain = naval?.land ?? terrain;
  const obstacleEntries = await Promise.all(
    obstacles.map(async (h) => {
      const art = obstacleArt(obstacleTerrain, seed, h);
      const img = await loadImage(art.asset);
      return [hexIndex(h), { img, art }] as const;
    }),
  );
  await iconsP;
  const water = naval ? waterTile() : null;
  const land = landP ? await landP : undefined;
  const dressed = naval
    ? dressNaval(naval.art, await loadNavalImages())
    : undefined;
  const ground = water ?? calmed(terrain, await groundP);
  const townImages =
    town === undefined || naval ? undefined : await loadTown(town);
  // The backdrop and scenery: the terrain's on land, the naval scene on a
  // sea layout (bead bzc.229); the heroes on both.
  const scenery =
    naval && dressed
      ? await loadNavalScenery(
          dressed,
          seed,
          naval.land !== undefined && land !== undefined
            ? {
                terrain: naval.land,
                ground: calmed(naval.land, land),
                obstacles,
              }
            : undefined,
        )
      : await loadScenery(terrain, ground, seed, obstacles, townImages);
  const figures = await loadHeroes(heroes);
  return {
    ground,
    ...(scenery !== undefined
      ? { scenery: { ...scenery, canvas: stillCopy(scenery.canvas) } }
      : {}),
    heroes: figures,
    ...(townImages !== undefined ? { town: townImages } : {}),
    ...(land !== undefined ? { land } : {}),
    ...(dressed ? { naval: dressed } : {}),
    units,
    obstacles: new Map(obstacleEntries),
  };
}
