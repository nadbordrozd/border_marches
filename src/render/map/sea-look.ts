/**
 * How each thing on the sea is drawn (bead border_marches-bzc.201,
 * docs/design/NAVAL.md section 25). The rule: nothing on the water may look
 * as if it floats above the surface or stands on it. A sea sprite either
 * sits IN the water (cut at a waterline, foam and ripples round it) or
 * stands on a rock or islet with a white foam line round it. Nothing on
 * the water casts a ground shadow.
 *
 * The pixels are sea-paint.ts's; this module picks the treatment of each
 * sea object type and sea creature and places the painted copy in the
 * world. Render only: the map, its rules and its fingerprints are
 * untouched.
 */
import { CELL_PX, type UnitAsset } from "../../assets/manifest";
import { SHIP_ART } from "../../assets/map-objects";
import type { MapObjectArt } from "../../assets/object-art";
import { REEF_ASSETS } from "../../assets/reefs";
import { seaBox, type SeaBake, type SeaRock } from "./sea-paint";

const CELL = CELL_PX;

/** A sea site's or pickup's treatment. */
export type SeaSiteLook =
  /** Its art carries its own foam band: drawn as it is, without a shadow. */
  | { readonly mode: "own" }
  /** A foam band is painted round its base (sea-paint.ts "collar"). */
  | { readonly mode: "collar" }
  /**
   * Half under water: `depth` rows above its foot are under the surface;
   * its waterline lies `line` px above its footprint's bottom edge.
   */
  | { readonly mode: "sink"; readonly depth: number; readonly line: number };

/**
 * Every sea object type drawn on the water. Coastal sites (the Fishing
 * Village, Pirate Cove, Shipwright, Ferry Landing) stand on the shore and
 * keep their ground shadow; ships are drawn by ship-art.ts.
 */
export const SEA_SITE_LOOKS: Readonly<Record<string, SeaSiteLook>> = {
  // Rocks and islets whose art has its foam band (the user: "looks exactly
  // like a rock sticking out of the sea").
  buoy: { mode: "own" },
  "mermaid-rock": { mode: "own" },
  "pearl-bed": { mode: "own" },
  "sirens-rock": { mode: "own" },
  whirlpool: { mode: "own" },
  // Sites whose art meets the water without foam ("like it's on top of
  // water"): a foam band round the base. The bigger lighthouse's own foam
  // line is a single pixel, lost on the shallows, so it gets the band too.
  lighthouse: { mode: "collar" },
  "siren-grotto": { mode: "collar" },
  "shrine-of-the-tides": { mode: "collar" },
  "coral-grotto": { mode: "collar" },
  "krakens-deep": { mode: "collar" },
  // A whole hull in the art: sunk to its deck.
  shipwreck: { mode: "sink", depth: 20, line: 14 },
  // Pickups afloat, partly under water ("the buoy does this well").
  flotsam: { mode: "sink", depth: 13, line: 26 },
  "sea-chest": { mode: "sink", depth: 19, line: 24 },
  castaway: { mode: "sink", depth: 7, line: 24 },
  "message-in-a-bottle": { mode: "sink", depth: 13, line: 26 },
};

/** A sea creature's treatment on the adventure map (its battle art is untouched). */
export type SeaCreatureLook =
  /** Half under water: `depth` rows above its feet are under the surface. */
  | { readonly mode: "sink"; readonly depth: number }
  /** Sitting on a reef rock with foam round it. */
  | { readonly mode: "perch" }
  /** Drawn as the pirate ship (NAVAL.md 10.1: "the Corsair guard on the map"). */
  | { readonly mode: "ship" };

/**
 * Sea creatures by creature id; any other creature standing on the water
 * sinks by {@link DEFAULT_SINK} of its height.
 */
export const SEA_CREATURE_LOOKS: Readonly<Record<string, SeaCreatureLook>> = {
  jellyfish: { mode: "sink", depth: 20 },
  "drowned-sailor": { mode: "sink", depth: 26 },
  hammerhead: { mode: "sink", depth: 24 },
  "sea-serpent": { mode: "sink", depth: 22 },
  kraken: { mode: "sink", depth: 34 },
  "bog-leech": { mode: "sink", depth: 6 },
  "lagoon-lurker": { mode: "sink", depth: 18 },
  "deep-sea-diver": { mode: "sink", depth: 26 },
  // The ones that suit a rock: a mermaid singing on it, a crab on it.
  siren: { mode: "perch" },
  "giant-crab": { mode: "perch" },
  "hermit-crab": { mode: "perch" },
  corsair: { mode: "ship" },
};

/** Any other creature on the water: this share of its height is under it. */
export const DEFAULT_SINK = 0.38;

/** Where a sunk creature's waterline lies: px below its cell's middle. */
export const CREATURE_WATERLINE = 8;
/** Where a perch rock's waterline lies: px below its cell's middle. */
export const PERCH_WATERLINE = 24;

/** The flat-topped reef rocks a creature sits on, and where its feet go. */
export const PERCH_ROCKS: readonly SeaRock[] = (
  [
    ["reef-cluster-3", 14],
    ["reef-cluster-11", 13],
  ] as const
).map(([key, seat]) => {
  const asset = REEF_ASSETS.find((a) => a.key === key);
  if (asset === undefined) throw new Error(`no reef rock ${key}`);
  return { key, w: asset.w, h: asset.h, seat };
});

/** The key a painted copy is cached and drawn under. */
export function seaKey(bake: SeaBake): string {
  return [
    "sea",
    bake.mode,
    bake.base,
    bake.depth,
    bake.footX,
    bake.footY,
    bake.rock?.key ?? "",
    bake.calm ?? 0,
  ].join(":");
}

/** One sprite of a painted copy, as scene.ts draws it. */
export interface SeaSprite {
  readonly key: string;
  readonly w: number;
  readonly h: number;
  /** World top-left. */
  readonly x: number;
  readonly y: number;
  readonly bake: SeaBake;
}

/**
 * A sea site or pickup drawn with `look`, its art placed by placeArt at
 * `p` on the footprint whose bottom edge is `bottom` (world px). Null for
 * an "own" look: the art is drawn as it is.
 */
export function seaSiteSprite(
  art: MapObjectArt,
  look: SeaSiteLook,
  p: { readonly x: number; readonly y: number },
  bottom: number,
): SeaSprite | null {
  if (look.mode === "own") return null;
  const bake: SeaBake = {
    base: art.asset.key,
    w: art.asset.w,
    h: art.asset.h,
    mode: look.mode,
    footX: art.foot.x,
    footY: art.foot.y,
    depth: look.mode === "sink" ? look.depth : 0,
  };
  const box = seaBox(bake);
  // A sunk pickup is lowered so its waterline lies `line` above the
  // footprint's bottom; a collared site stays where it stood.
  const drop =
    look.mode === "sink"
      ? bottom - look.line - (p.y + art.foot.y - look.depth)
      : 0;
  return {
    key: seaKey(bake),
    w: box.w,
    h: box.h,
    x: p.x - box.ox,
    y: p.y - box.oy + drop,
    bake,
  };
}

/** The rows of a unit sprite above its feet that sink by default. */
function defaultDepth(unit: UnitAsset): number {
  return Math.round(unit.feet.contactY * DEFAULT_SINK * 0.8);
}

/**
 * A creature standing on the sea cell (x, y): sunk, or on a rock. Null for
 * the Corsair, which is drawn as the pirate ship ({@link pirateShipSprite}).
 * `salt` picks the rock.
 */
export function seaCreatureSprite(
  unit: UnitAsset,
  creature: string,
  x: number,
  y: number,
  salt = 0,
): SeaSprite | null {
  const look: SeaCreatureLook = SEA_CREATURE_LOOKS[creature] ?? {
    mode: "sink",
    depth: defaultDepth(unit),
  };
  if (look.mode === "ship") return null;
  const footX = unit.anchor.x;
  const footY = unit.feet.contactY;
  const rock =
    look.mode === "perch"
      ? PERCH_ROCKS[Math.abs(salt) % PERCH_ROCKS.length]
      : undefined;
  const bake: SeaBake = {
    base: unit.key,
    w: unit.w,
    h: unit.h,
    mode: look.mode,
    footX,
    footY,
    depth: look.mode === "sink" ? look.depth : 0,
    ...(rock === undefined ? {} : { rock }),
  };
  const box = seaBox(bake);
  const cx = x * CELL + CELL / 2;
  const waterY =
    y * CELL +
    CELL / 2 +
    (look.mode === "perch" ? PERCH_WATERLINE : CREATURE_WATERLINE);
  return {
    key: seaKey(bake),
    w: box.w,
    h: box.h,
    x: cx - box.waterX,
    y: waterY - box.waterY,
    bake,
  };
}

/** The pirate ship standing in for a Corsair guard on (x, y). */
export function pirateShipSprite(
  x: number,
  y: number,
): { key: string; w: number; h: number; x: number; y: number } {
  const art = SHIP_ART.pirate;
  // As a ship's foot (ship-art.ts shipFoot): its waterline 16 px above the
  // cell's bottom edge.
  const footX = x * CELL + CELL / 2;
  const footY = (y + 1) * CELL - 16;
  return {
    key: art.asset.key,
    w: art.asset.w,
    h: art.asset.h,
    x: Math.round(footX - art.foot.x),
    y: Math.round(footY - art.foot.y),
  };
}

/** A small hash of an object id, to pick among looks. */
export function idSalt(id: string): number {
  let h = 0;
  for (let i = 0; i < id.length; i += 1) h = (h * 31 + id.charCodeAt(i)) | 0;
  return h;
}
