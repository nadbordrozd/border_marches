/**
 * The adventure map view: a Canvas 2D renderer of a GameMap as one
 * continuous landscape (bead border_marches-xaj.7).
 *
 * How a frame is drawn:
 *
 * 1. the night sky outside the map (after Pulp Wars starfield-v7.ts, much
 *    simplified: one layer of faint stars moving at a tenth of the pan);
 * 2. the map in CHUNKS of 8 x 8 cells, each cached at master resolution:
 *    the ground layer (ground.ts: grounds, spill, water shelf, coast, forest
 *    shade, roads) and then every TALL_BODY entry (canopy trees, peaks,
 *    doodads, scenery, placed decorations and props) that overlaps the chunk, in
 *    pass order;
 * 3. the FOREGROUND entries in row, column, layer order: the bands above
 *    low rock, the cached crown bands of the canopy (canopy-paint.ts),
 *    objects, monsters, heroes, path arrows, chips;
 * 4. the fog of war, also cached in chunks, over everything.
 *
 * The terrain is planned once per map (terrain-plan.ts, bead bzc.106): it
 * reads only the map, so setObjects (a pickup taken, a monster beaten, a
 * gate opened) changes only the foreground and never a tree, a peak, a
 * doodad or a cached ground chunk; a change of the explored cells rebuilds
 * (and fades) only the fog chunks round them.
 *
 * Currents (bead bzc.173, current-art.ts) drift over the water with the
 * animated terrain, under everything standing on it.
 * Animated terrain (bead bzc.83, terrain-motion.ts): water glints, the
 * pulsing glow of volcanic cracks and the living decorations are overlays
 * drawn after the cached chunks and before the foreground, only for the
 * visible chunks, at MOTION.fps while any is in view; the chunks are never
 * painted again for them. setTerrainMotion(false) (reduced motion, the
 * "Animated terrain" setting off, a screen over the map) stops the clock
 * and draws every overlay at time 0; a hidden tab gets no frames at all.
 *
 * The camera is a world point at the viewport centre and a zoom step
 * (0.75, 1, 1.5, 2); the world origin is snapped to whole device pixels and
 * whole device scales draw nearest-neighbour, fractional ones smoothed.
 */
import { DEFAULT_FACING, turnedKey } from "../../assets/hero-turns";
import type { Facing } from "../../assets/hero-turns";
import {
  CELL_PX,
  HERO_ASSETS,
  HERO_TURN_ASSETS,
  UNIT_ASSETS,
} from "../../assets/manifest";
import type { UnitAsset } from "../../assets/manifest";
import { artMissing } from "../../assets/missing-art";
import { objectCells } from "../../core/map/types";
import type { GameMap, MapObject } from "../../core/map/types";
import type { MapAssets, Surface } from "./assets";
import { context2d, createSurface } from "./assets";
import { PEAK_ASSETS } from "../../assets/peaks";
import { SCENERY_ASSETS } from "../../assets/scenery";
import { TREE_ASSETS } from "../../assets/trees";
import { installCanopyBands, toneTree } from "./canopy-paint";
import { toneScenery } from "./scenery-paint";
import {
  BOG_POOL,
  BUBBLING_SCENERY,
  bubbleAt,
  poolArt,
  poolBubbleDots,
  poolBubbleReach,
  poolBubbleStage,
  poolKey,
  sceneryBubbleSlots,
} from "./bog-pools";
import type { PoolBubble } from "./bog-pools";
import { paintFog } from "./fog";
import { FxField, drawFx } from "../fx/field.ts";
import { reportOnce, resetCanvas } from "../frames.ts";
import type { FxClock } from "../fx/field.ts";
import { GROUND_RANK, openWaterAt, paintGround } from "./ground";
import type { GroundLayout, PixelImage } from "./ground";
import { groundReview } from "./ground-review";
import {
  LIVING_MOTION,
  MOTION,
  bubbleLevel,
  cellLavaBubbleSlots,
  lavaRing,
  cellGlintSlots,
  cellPhase,
  cellSparkleSlots,
  frameDue,
  glintLevel,
  glowAlpha,
  hotOverlay,
  livingPose,
  magmaAlpha,
  sparkleLevel,
  sparklePixels,
  spriteParts,
  squashX,
  squashY,
} from "./terrain-motion";
import type { GlintSlot, LivingMotion, SparkleSlot } from "./terrain-motion";
import {
  CREST_GLINT,
  cellCrestGlints,
  crestGlintLit,
  seaStyle,
} from "./sea-texture";
import type { CrestGlint } from "./sea-texture";
import {
  CURRENT_LOOK,
  currentCells,
  currentMarks,
  markStrokes,
} from "./current-art";
import type { CurrentCell } from "./current-art";
import { FLOW, flowLit, flowSlots } from "./stream";
import type { FlowSlot } from "./stream";
import { LAVA_FLOW, LAVA_GROUP, lavaDepth } from "./lava";
import { hashUnit } from "./hash";
import { doodadArt } from "./doodad-art";
import { doodadSpecs } from "./doodads";
import { tonePeak } from "./peak-paint";
import { paintPeakUnder } from "./peaks";
import type { PeakField } from "./peaks";
import { paintReefWater } from "./reefs";
import type { ReefField } from "./reefs";
import { paintSea, type Raster } from "./sea-paint";
import {
  decorationCells,
  mapDecorations,
  placeDecoration,
} from "./decorations";
import type { PlacedDecoration } from "./decorations";
import {
  atBuilding,
  compareEntries,
  decorationEntries,
  groundOf,
  objectEntries,
  overFog,
  ownerFlagEntry,
  raisedOver,
  unitEntry,
  unitLift,
} from "./scene";
import type { SceneEntry, SpriteOp } from "./scene";
import { OWNER_FLAG } from "../../assets/owner-flag";
import {
  FLAG_FRAMES,
  FLAG_FRAME_MS,
  recolourFlag,
  waveFrame,
} from "./owner-flag";
import {
  MapInput,
  PinchSteps,
  TOUCH_SLOP_PX,
  WheelZoom,
  glideAt,
  glideMs,
} from "./input";
import type { Glide } from "./input";
import { pathMarkers } from "./path-markers";
import { SHIP_ART, shipArt } from "../../assets/map-objects";
import {
  artSprite,
  onDeck,
  placeholderShip,
  placeholderSprite,
  shipEntries,
  shipLook,
  type ShipSprite,
} from "./ship-art";
import {
  LEAD_FADE_MS,
  drawHoles,
  drawLeadFade,
  drawLeads,
  ruledOut,
} from "./lead-marks";
import type { HoleMark, LeadFade, LeadMark } from "./lead-marks";
import type { FightTone, PathMarker } from "./path-markers";
import { planTerrain } from "./terrain-plan";
import type { WorldRect } from "./terrain-plan";

const CELL = CELL_PX;
export const ZOOM_STEPS = [0.75, 1, 1.5, 2] as const;
export const DEFAULT_ZOOM = 0.75;
/**
 * The hero sprite drawn when a MapHero names none: the Knight Errant, as
 * PLACEHOLDER_HERO (src/assets/unit-art.ts).
 */
export const DEFAULT_HERO = "hero-knight-errant";
/** Cells per side of a cached chunk. */
export const CHUNK_CELLS = 8;
const CHUNK_PX = CHUNK_CELLS * CELL;
/** Cached chunks kept (each about 1.6 MB). */
const CHUNK_LIMIT = 72;
/** Nested ellipse scales of a soft ground shadow (bead bzc.97). */
const SHADOW_STEPS = [1, 0.8, 0.6] as const;

export interface MapHero {
  readonly id: string;
  readonly x: number;
  readonly y: number;
  /** Unit or hero sprite key; {@link DEFAULT_HERO} when absent. */
  readonly unit?: string;
  /** Owner's flag colour (CSS colour); drawn as a pennant over the hero. */
  readonly colour?: string;
  /** Aboard a ship (bead bzc.149): drawn standing on its deck. */
  readonly afloat?: boolean;
  /** The way it looks (bead bzc.290); south-east when absent. */
  readonly facing?: Facing;
}

/**
 * An owner flag (bead bzc.146) on the town, mine or dwelling whose
 * entrance is cell (x, y): the flag sprite in the owner's colour planted
 * at the building sprite's anchor.
 */
export interface MapFlag {
  readonly x: number;
  readonly y: number;
  /** CSS colour (#rrggbb). */
  readonly colour: string;
  /** The flagged object; else the object whose entrance is (x, y). */
  readonly objectId?: string;
}

export interface PathStep {
  readonly x: number;
  readonly y: number;
  /** Reachable this turn (green) or beyond (red). */
  readonly reachable: boolean;
  /**
   * The step stands on a building that is not the target (bead bzc.107):
   * the only way on; marked with a ring. Absent: false.
   */
  readonly visit?: boolean;
  /** Boards a ship (bead bzc.149): an anchor. */
  readonly board?: boolean;
  /** A landing that ends the day: a ring and "lands: day ends". */
  readonly landEndsDay?: boolean;
  /** On foot over water on Lily Road's pads (bead bzc.159): a lily pad. */
  readonly lily?: boolean;
  /** At or past the place where a fight breaks out: red (bzc.321.24). */
  readonly danger?: boolean;
  /** The fight: crossed swords with these words over them. */
  readonly fight?: { readonly text: string; readonly tone: FightTone };
}

/**
 * A ship on the map (bead bzc.149): its art when loaded, else a
 * code-drawn placeholder, flying its owner's flag from the masthead
 * (bead bzc.192; the sail keeps its own colour).
 */
export interface MapShip {
  readonly id: string;
  readonly x: number;
  readonly y: number;
  /** Owner's colour (CSS); absent for a neutral boat (no flag). */
  readonly colour?: string;
  /**
   * The hero aboard (its id): the ship moves with that hero's walk and
   * the hero stands on its deck. Absent: moored, sail furled.
   */
  readonly heroId?: string;
  /** The way its bow points (bead bzc.290); south-east when absent. */
  readonly facing?: Facing;
}

export interface Cell {
  readonly x: number;
  readonly y: number;
}

export interface MapViewStats {
  /** Duration of the last render() in ms. */
  readonly lastFrameMs: number;
  /** Chunks built so far and the total time spent building them, ms. */
  readonly chunksBuilt: number;
  /** Cached chunks painted again in part after a decoration change. */
  readonly chunksPatched: number;
  readonly chunkBuildMs: number;
  readonly fogChunksBuilt: number;
  readonly fogBuildMs: number;
  readonly drawnEntries: number;
  /** Frames drawn by the terrain animation clock (bead bzc.83). */
  readonly motionFrames: number;
}

export interface MapView {
  setMap(map: GameMap): void;
  /**
   * Explored cells, row-major (non-zero / true = explored); null shows the
   * whole map.
   */
  setExplored(mask: ArrayLike<number | boolean> | null): void;
  /** Objects to draw; defaults to the map's own objects on setMap. */
  setObjects(objects: readonly MapObject[]): void;
  /**
   * Purely decorative pieces to draw (decorations.ts, bead bzc.48):
   * passable decorations and impassable props. Drawing only: the placer
   * keeps props off paths and makes their cells block movement. setMap
   * resets them to the map's own (GameMap.decorations, bead bzc.72).
   */
  setDecorations(decorations: readonly PlacedDecoration[]): void;
  setHeroes(heroes: readonly MapHero[]): void;
  /** Ships on the map (bead bzc.149), drawn on explored cells. */
  setShips(ships: readonly MapShip[]): void;
  /** Owner flags (player colours) on towns, mines and dwellings. */
  setFlags(flags: readonly MapFlag[]): void;
  /**
   * The planned path's markers (path-markers.ts); `from` is the hero's
   * cell, for the half-way arrow into the first step.
   */
  setPathPreview(steps: readonly PathStep[] | null, from?: Cell): void;
  /** A selected cell: a monster there shows its count chip. */
  setSelected(cell: Cell | null): void;
  /**
   * Spell targeting (bead bzc.47): cells that may be chosen, outlined with
   * a stepped pulse over the units (null clears).
   */
  setTargetCells(cells: readonly Cell[] | null): void;
  /** Marked cells (buried caches): a red cross on each, over the fog too. */
  setMarks(cells: readonly Cell[]): void;
  /**
   * Where the things tales speak of can still be, and the holes dug for them
   * (lead-marks.ts). Places that a new hole rules out fade away, unless
   * `still`.
   */
  setLeads(
    leads: readonly LeadMark[],
    holes?: readonly HoleMark[],
    still?: boolean,
  ): void;
  /**
   * The land of an area as it is drawn, 80 px to a cell, without fog,
   * heroes or flags and with only these objects on it: for the treasure map.
   */
  drawLand(
    area: { x: number; y: number; w: number; h: number },
    objects: readonly MapObject[],
  ): Surface;
  setZoom(zoom: number, anchor?: { sx: number; sy: number }): void;
  getZoom(): number;
  /** Centres the view on cell (x, y) at once (stops a glide). */
  centerOn(x: number, y: number): void;
  /**
   * Glides the camera to centre cell (x, y), eased; resolves when it is
   * there (at once when it already is, or when another camera move takes
   * over). `still` (reduced motion) snaps.
   */
  glideTo(x: number, y: number, still?: boolean): Promise<void>;
  /**
   * Map input on or off (bead xaj.18): off while a town or battle screen,
   * a dialog, a walk or the AI's turn is up. Off, the map neither pans,
   * zooms, hovers nor clicks, and a drag, held arrow key or edge scroll in
   * progress is dropped.
   */
  setInputEnabled(on: boolean): void;
  /** The canvas CSS pixel of a cell's centre (may lie off the canvas). */
  cellToScreen(x: number, y: number): { x: number; y: number };
  /** The cell under canvas CSS pixel (sx, sy), or null off the map. */
  screenToCell(sx: number, sy: number): Cell | null;
  /**
   * The cell a pointer at a canvas point means (bead bzc.291): the cell
   * under it, or the one below when the point is on the body of a unit or
   * a pickup standing there and the cell itself shows nothing.
   */
  pickCell(sx: number, sy: number): Cell | null;
  onHover(callback: (cell: Cell | null) => void): void;
  onClick(callback: (cell: Cell, event: PointerEvent) => void): void;
  /** Draws a frame now. */
  render(): void;
  /** Builds every chunk of the map now (for benchmarks and screenshots). */
  prebuild(): void;
  /** Re-reads the canvas size. */
  resize(): void;
  stats(): MapViewStats;
  destroy(): void;
  /**
   * Motion (bead bzc.26). Walks a hero sprite from one cell to the next
   * with a bob, the camera following; resolves after `ms`. With `still`
   * (reduced motion) it only waits.
   */
  walkHero(
    id: string,
    from: Cell,
    to: Cell,
    ms: number,
    still?: boolean,
  ): Promise<void>;
  /** Pixel effects over the map (world pixels), drawn under the fog. */
  spawnFx(fn: (field: FxField, clock: FxClock) => void): void;
  /** The owner flag of the object at cell (x, y) is hoisted (a capture). */
  raiseFlag(x: number, y: number): void;
  /**
   * World pixel of the cloth of the owner flag the object at cell (x, y)
   * would fly, or null when it has no sprite (bead bzc.146).
   */
  flagPoint(x: number, y: number): { x: number; y: number } | null;
  /** Revealed fog fades out instead of vanishing (false: snaps). */
  setFogFade(on: boolean): void;
  /**
   * How far above its anchored seat a hero is drawn, world pixels (bead
   * bzc.291); 0 at a building's door or afloat. Effects at a hero add it.
   */
  heroLift(id: string): number;
  /** World pixel of a cell's centre. */
  cellCentre(x: number, y: number): { x: number; y: number };
  /**
   * Animated terrain on or off (bead bzc.83): water glints, pulsing magma
   * and living decorations move only while on; off, they hold still.
   */
  setTerrainMotion(on: boolean): void;
}

/** How long newly revealed cells take to clear (ms). */
export const FOG_FADE_MS = 160;
/** How long a captured flag takes to rise (ms). */
export const FLAG_RAISE_MS = 520;
/** The most a camera glide advances in one frame (ms). */
const GLIDE_FRAME_MS = 40;

type Context = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;

interface Chunk {
  readonly surface: Surface | null;
}

/** The animated overlays of a ground chunk (bead bzc.83). */
interface ChunkAnim {
  /** Glint slots on open water nothing is drawn over. */
  readonly glints: readonly GlintSlot[];
  /** Light running along the wave crests (bead bzc.206, sea-texture.ts). */
  readonly crests: readonly CrestGlint[];
  /** Per magma pulse group, a half-size glow image (null: none). */
  readonly magma: readonly (Surface | null)[];
  /** Sugar sparkle slots on bare frosting (bead bzc.115). */
  readonly sparkles: readonly SparkleSlot[];
  /** Bubble slots of the bog pools that show (bead bzc.205). */
  readonly bubbles: readonly PoolBubble[];
  /** Moving light on bare stream water (bead bzc.182). */
  readonly flows: readonly FlowSlot[];
  /** The lava streams' light and the lava lakes' bubbles (bzc.183). */
  readonly lavaFlows: readonly FlowSlot[];
  readonly lavaBubbles: readonly SparkleSlot[];
}

const NO_ANIM: ChunkAnim = {
  glints: [],
  crests: [],
  magma: [],
  sparkles: [],
  bubbles: [],
  flows: [],
  lavaFlows: [],
  lavaBubbles: [],
};

/**
 * A pool whose water bubbles (bead bzc.205): a bog pool or one of the
 * swamp's scenery pools, its picture as drawn and its bubble slots.
 */
interface Bubbling {
  readonly x: number;
  readonly y: number;
  readonly image: PixelImage;
  readonly bubbles: readonly PoolBubble[];
}

interface GroundChunk extends Chunk {
  /** Its overlays; null when they must be worked out again (a patch). */
  anim: ChunkAnim | null;
}

/** A living decoration (bead bzc.83): drawn every frame, not cached. */
interface LivingDecoration {
  readonly key: string;
  readonly motion: LivingMotion;
  readonly phase: number;
  /** Top-left of the sprite, world px. */
  readonly x: number;
  readonly y: number;
  readonly w: number;
  readonly h: number;
  readonly footY: number;
  readonly cells: readonly (readonly [number, number])[];
}

/** The parts of a living sprite and the two frames of each. */
interface LivingArt {
  readonly parts: readonly {
    readonly x: number;
    readonly y: number;
    readonly frames: readonly [Surface, Surface];
  }[];
}

/** The glow colour of the magma, drawn additively. */
const MAGMA_GLOW: readonly [number, number, number] = [255, 132, 40];

/** Size of the path markers against their original 20 px drawing. */
const PATH_MARKER_SCALE = 0.78;

/** Side of a Lily Road pad's surface, drawn centred on its cell. */
const LILY_PAD_PX = 64;

/**
 * A Lily Road pad (NAVAL 10.2, bead bzc.159): a round green lily pad
 * with its notch, lit from the bottom left, under the path's arrows on a
 * water step; `angle` turns the notch so a row of pads is not stamped.
 * Every other pad carries a pink water lily.
 */
function lilyPad(angle: number, bloom: boolean): Surface {
  const size = LILY_PAD_PX;
  const surface = createSurface(size, size);
  const ctx = context2d(surface);
  const r = 26;
  ctx.translate(size / 2, size / 2 + 2);
  ctx.lineJoin = "round";
  // A soft dark ring on the water under the pad.
  ctx.fillStyle = "rgba(8, 32, 40, 0.35)";
  ctx.beginPath();
  ctx.ellipse(1, 3, r + 2, r * 0.62 + 2, 0, 0, Math.PI * 2);
  ctx.fill();
  // The pad, squashed by the view, with its notch.
  ctx.save();
  ctx.scale(1, 0.66);
  const notch = 0.32;
  const pad = (): void => {
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.arc(0, 0, r, angle + notch, angle - notch + Math.PI * 2);
    ctx.closePath();
  };
  pad();
  ctx.fillStyle = "#4f9e35";
  ctx.fill();
  // Lit toward the bottom left, shaded toward the top right.
  ctx.save();
  pad();
  ctx.clip();
  ctx.fillStyle = "#3b7d2a";
  ctx.beginPath();
  ctx.arc(r * 0.45, -r * 0.45, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#7cc94f";
  ctx.beginPath();
  ctx.arc(-r * 0.55, r * 0.5, r * 0.62, 0, Math.PI * 2);
  ctx.fill();
  // Veins from the notch.
  ctx.strokeStyle = "rgba(196, 240, 150, 0.7)";
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  for (let k = 1; k < 6; k++) {
    const a = angle + notch + ((Math.PI * 2 - 2 * notch) * k) / 6;
    ctx.moveTo(0, 0);
    ctx.lineTo(Math.cos(a) * r * 0.8, Math.sin(a) * r * 0.8);
  }
  ctx.stroke();
  ctx.restore();
  pad();
  ctx.strokeStyle = "#163a12";
  ctx.lineWidth = 2.5;
  ctx.stroke();
  ctx.restore();
  if (bloom) {
    // A pink water lily sitting off centre, away from the arrows' line.
    const bx = -r * 0.45;
    const by = r * 0.2;
    for (const [dx, dy] of [
      [-4, 0],
      [4, 0],
      [0, -3],
      [-2.5, 2.5],
      [2.5, 2.5],
    ] as const) {
      ctx.beginPath();
      ctx.ellipse(bx + dx, by + dy, 3.6, 2.6, 0, 0, Math.PI * 2);
      ctx.fillStyle = dy < 0 ? "#f4a6c8" : "#e2589b";
      ctx.strokeStyle = "#5a1838";
      ctx.lineWidth = 1.2;
      ctx.stroke();
      ctx.fill();
    }
    ctx.beginPath();
    ctx.arc(bx, by, 1.8, 0, Math.PI * 2);
    ctx.fillStyle = "#ffd84a";
    ctx.fill();
  }
  return surface;
}

/** The words of a fight on the path, by how it looks for the hero. */
const FIGHT_INK: Readonly<Record<FightTone, string>> = {
  good: "#b6f08a",
  even: "#ffd65c",
  bad: "#ff9a84",
};

/** The arrows and crosses of the path preview, code-drawn once each. */
function pathMarker(
  kind: PathMarker["kind"],
  angle: number,
  green: boolean,
): Surface {
  // A pad is not in the day colour: its arrows are (path-markers.ts).
  // Its variant (path-markers.ts lilyVariant) turns it; odd ones bloom.
  if (kind === "lily")
    return lilyPad(angle, Math.round((angle * 4) / Math.PI) % 2 === 1);
  const size = kind === "fight" ? 40 : 32;
  const surface = createSurface(size, size);
  const ctx = context2d(surface);
  const fill = green ? "#58d23c" : "#e2402e";
  const dark = "#10160c";
  ctx.translate(size / 2, size / 2);
  // Three markers per cell (path-markers.ts): smaller, so the line stays calm.
  // The swords of a fight are the one thing to see on it.
  const scale = kind === "fight" ? 1.35 : PATH_MARKER_SCALE;
  ctx.scale(scale, scale);
  ctx.lineJoin = "round";
  ctx.lineCap = "round";
  if (kind === "visit") {
    // A building the walk cannot avoid (bead bzc.107): an amber ring with
    // a dot in the day colour.
    for (const [width, colour] of [
      [8, dark],
      [4, "#ffc83a"],
    ] as const) {
      ctx.strokeStyle = colour;
      ctx.lineWidth = width;
      ctx.beginPath();
      ctx.arc(0, 0, 9, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.arc(0, 0, 4, 0, Math.PI * 2);
    ctx.fillStyle = fill;
    ctx.strokeStyle = dark;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fill();
    return surface;
  }
  if (kind === "anchor") {
    // A boarding (bead bzc.149): an anchor in the day colour.
    const anchor = (): void => {
      ctx.beginPath();
      ctx.arc(0, -9, 3, 0, Math.PI * 2);
      ctx.moveTo(0, -6);
      ctx.lineTo(0, 9);
      ctx.moveTo(-6, -2);
      ctx.lineTo(6, -2);
      ctx.moveTo(-9, 3);
      ctx.quadraticCurveTo(-7, 10, 0, 10);
      ctx.quadraticCurveTo(7, 10, 9, 3);
      ctx.stroke();
    };
    ctx.lineWidth = 7;
    ctx.strokeStyle = dark;
    anchor();
    ctx.lineWidth = 3.5;
    ctx.strokeStyle = fill;
    anchor();
    return surface;
  }
  if (kind === "landing") {
    // A landing that ends the day (bead bzc.149): a ring round a dot.
    for (const [width, colour] of [
      [8, dark],
      [4, "#7fd4ff"],
    ] as const) {
      ctx.strokeStyle = colour;
      ctx.lineWidth = width;
      ctx.beginPath();
      ctx.arc(0, 0, 10, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.arc(0, 0, 4, 0, Math.PI * 2);
    ctx.fillStyle = fill;
    ctx.strokeStyle = dark;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fill();
    return surface;
  }
  if (kind === "fight") {
    // Crossed swords: steel blades, brass hilts, points up.
    for (const side of [1, -1]) {
      ctx.save();
      ctx.rotate((side * Math.PI) / 4);
      for (const [width, blade, hilt] of [
        [7, dark, dark],
        [3, "#f4f6f8", "#ffc83a"],
      ] as const) {
        ctx.lineWidth = width;
        ctx.strokeStyle = blade;
        ctx.beginPath();
        ctx.moveTo(0, -12);
        ctx.lineTo(0, 5);
        ctx.stroke();
        ctx.strokeStyle = hilt;
        ctx.beginPath();
        ctx.moveTo(-4, 5.5);
        ctx.lineTo(4, 5.5);
        ctx.moveTo(0, 6);
        ctx.lineTo(0, 11);
        ctx.stroke();
      }
      ctx.restore();
    }
    return surface;
  }
  if (kind === "cross") {
    for (const [width, colour] of [
      [8, dark],
      [4, fill],
    ] as const) {
      ctx.strokeStyle = colour;
      ctx.lineWidth = width;
      ctx.beginPath();
      ctx.moveTo(-7, -7);
      ctx.lineTo(7, 7);
      ctx.moveTo(7, -7);
      ctx.lineTo(-7, 7);
      ctx.stroke();
    }
    return surface;
  }
  ctx.rotate(angle);
  ctx.beginPath();
  ctx.moveTo(10, 0);
  ctx.lineTo(0, -8);
  ctx.lineTo(0, -3.5);
  ctx.lineTo(-10, -3.5);
  ctx.lineTo(-10, 3.5);
  ctx.lineTo(0, 3.5);
  ctx.lineTo(0, 8);
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.strokeStyle = dark;
  ctx.lineWidth = 2.5;
  ctx.stroke();
  ctx.fill();
  return surface;
}

function starTile(): Surface {
  const size = 256;
  const surface = createSurface(size, size);
  const ctx = context2d(surface);
  ctx.fillStyle = "#0c1024";
  ctx.fillRect(0, 0, size, size);
  for (let i = 0; i < 60; i += 1) {
    const x = Math.floor(hashUnit(i, 1, 0x5a) * size);
    const y = Math.floor(hashUnit(i, 2, 0x5a) * size);
    const b = hashUnit(i, 3, 0x5a);
    ctx.fillStyle = b > 0.85 ? "#c8d0f0" : b > 0.5 ? "#7880a8" : "#3e4670";
    ctx.fillRect(x, y, 1, 1);
  }
  return surface;
}

const isWhole = (value: number): boolean =>
  Math.abs(value - Math.round(value)) < 1e-6;

export function createMapView(
  canvas: HTMLCanvasElement,
  assets: MapAssets,
): MapView {
  const screen = canvas.getContext("2d");
  if (screen === null) throw new Error("map renderer: no 2D context");
  const images = new Map<string, CanvasImageSource>(assets.images);
  // The canopy's trees, toned toward their ground (canopy-paint.ts).
  // Review only (bead bzc.144, `?treeScale=`): drawn larger, nearest
  // neighbour, as terrain-plan.ts reviewTreeScale places them.
  const treeScale = groundReview().treeScale;
  for (const tree of TREE_ASSETS) {
    const image = images.get(tree.key);
    if (image === undefined) continue;
    const toned = toneTree(image, tree.w, tree.h, tree.terrain, tree.species);
    if (treeScale === 1) {
      images.set(tree.key, toned);
      continue;
    }
    const w = Math.round(tree.w * treeScale);
    const h = Math.round(tree.h * treeScale);
    const big = createSurface(w, h);
    const bctx = context2d(big);
    bctx.imageSmoothingEnabled = false;
    bctx.drawImage(toned, 0, 0, w, h);
    images.set(tree.key, big);
  }
  // The scenery, toned calmer than the pickups (scenery-paint.ts).
  for (const a of SCENERY_ASSETS) {
    const image = images.get(a.key);
    if (image !== undefined)
      images.set(a.key, toneScenery(image, a.w, a.h, a.terrain, a.layer));
  }
  // The bog pools (bog-pools.ts, bead bzc.205), drawn by code.
  BOG_POOL.looks.forEach((_, look) => {
    const art = poolArt(look).image;
    const surface = createSurface(art.width, art.height);
    const ctx = context2d(surface);
    const data = ctx.createImageData(art.width, art.height);
    data.data.set(art.data);
    ctx.putImageData(data, 0, 0);
    images.set(poolKey(look), surface);
  });
  // The code-drawn doodads (doodad-art.ts).
  for (const list of Object.values(doodadSpecs()))
    for (const spec of list) {
      if (spec.art === undefined || images.has(spec.key)) continue;
      const art = doodadArt(spec.art.kind, spec.art.ground, spec.art.variant);
      const surface = createSurface(art.w, art.h);
      const ctx = context2d(surface);
      const data = ctx.createImageData(art.w, art.h);
      data.data.set(art.data);
      ctx.putImageData(data, 0, 0);
      images.set(spec.key, surface);
    }
  const markers = new Map<string, Surface>();
  const marker = (
    kind: PathMarker["kind"],
    dir: number,
    green: boolean,
  ): Surface => {
    const k = `${kind}:${dir}:${green ? 1 : 0}`;
    let found = markers.get(k);
    if (found === undefined) {
      found = pathMarker(kind, (dir * Math.PI) / 4, green);
      markers.set(k, found);
    }
    return found;
  };
  const stars = starTile();
  let starPattern: CanvasPattern | null = null;
  // The peaks, calmer than units, their outlines softened (peak-paint.ts).
  for (const peak of PEAK_ASSETS) {
    const image = images.get(peak.key);
    if (image !== undefined)
      images.set(
        peak.key,
        tonePeak(image, peak.w, peak.h, peak.terrain, peak.tier),
      );
  }
  let peakField: PeakField | null = null;
  let reefField: ReefField | null = null;

  let map: GameMap | null = null;
  let objects: readonly MapObject[] = [];
  let heroes: readonly MapHero[] = [];
  let ships: readonly MapShip[] = [];
  /** Heroes whose ship flies their flag (no pennant of their own). */
  const flaggedAboard = new Set<string>();
  /** The map's current cells (bead bzc.173). */
  let currents: readonly CurrentCell[] = [];
  let path: readonly PathMarker[] | null = null;
  let flags: readonly MapFlag[] = [];
  let flagsSig = "";
  /** Recoloured wave frames of the owner flag, by colour (bead bzc.146). */
  const flagFrames = new Map<string, Surface[]>();
  /** Whether the last frame drew an owner flag (its wave needs the clock). */
  let flagInView = false;
  let selected: Cell | null = null;
  let hovered: Cell | null = null;
  let targets: readonly Cell[] | null = null;
  let marks: readonly Cell[] = [];
  let leads: readonly LeadMark[] = [];
  let holes: readonly HoleMark[] = [];
  let leadFade: LeadFade | null = null;
  let explored: Uint8Array | null = null;

  let layout: GroundLayout | null = null;
  let bodies: readonly SceneEntry[] = [];
  /** The scenery patches (bead bzc.194), painted with the ground. */
  let flats: readonly SceneEntry[] = [];
  /** The bubbling pools (bead bzc.205), among the flats. */
  let bubbling: readonly Bubbling[] = [];
  /** Per scenery pool image: its picture as drawn and its bubble slots. */
  const sceneryWater = new Map<
    string,
    { image: PixelImage; slots: [number, number][] } | null
  >();
  const waterOf = (
    key: string,
    width: number,
    height: number,
  ): { image: PixelImage; slots: [number, number][] } | null => {
    let water = sceneryWater.get(key);
    if (water !== undefined) return water;
    const source = images.get(key);
    if (source === undefined) water = null;
    else {
      // The toned picture as the chunks draw it.
      const surface = createSurface(width, height);
      const ctx = context2d(surface);
      ctx.drawImage(source, 0, 0);
      const data = ctx.getImageData(0, 0, width, height).data;
      const image = { width, height, data };
      water = { image, slots: sceneryBubbleSlots(image, width * 131 + height) };
    }
    sceneryWater.set(key, water);
    return water;
  };
  /** Placed decorations and props (setDecorations, bead bzc.48). */
  let decorationBodies: readonly SceneEntry[] = [];
  /** The living decorations, drawn each frame (bead bzc.83). */
  let living: readonly LivingDecoration[] = [];
  const livingArt = new Map<string, LivingArt>();
  let motionOn = false;
  let motionEpoch = 0;
  let motionLoopId = 0;
  let lastMotionFrame = 0;
  /** Whether the last frame drew anything that moves. */
  let animatedInView = true;
  let foreground: SceneEntry[] = [];
  let terrainForeground: readonly SceneEntry[] = [];
  const chunks = new Map<string, GroundChunk>();
  /** Per cached chunk, the world box to paint again before its next draw. */
  const patches = new Map<string, WorldRect>();
  let fogChunks = new Map<string, Chunk>();
  // Motion (bead bzc.26): the fog being faded out, hero offsets, effects.
  let fadingFog: Map<string, Chunk> | null = null;
  let fogFadeStart = 0;
  /** What was explored before the fade in progress (null: everything). */
  let fogFadeFrom: Uint8Array | null = null;
  /** Reused surfaces for the pieces shown whole over the fog's edge. */
  const cutouts: Surface[] = [];
  let fogFade = true;
  const heroOffsets = new Map<string, { dx: number; dy: number }>();
  /** The pixels of the units pointed at, read once each (pickCell). */
  const unitRasters = new Map<string, Raster | null>();
  const flagRaises = new Map<string, number>();
  const fx = new FxField(400);
  let animating = false;

  let zoom = DEFAULT_ZOOM;
  let camX = 0;
  let camY = 0;
  let cssW = 1;
  let cssH = 1;
  let dpr = 1;

  const stat = {
    lastFrameMs: 0,
    chunksBuilt: 0,
    chunksPatched: 0,
    chunkBuildMs: 0,
    fogChunksBuilt: 0,
    fogBuildMs: 0,
    drawnEntries: 0,
    motionFrames: 0,
  };

  let hoverCallback: ((cell: Cell | null) => void) | null = null;
  let clickCallback: ((cell: Cell, event: PointerEvent) => void) | null = null;

  // ------------------------------------------------------------ state

  const isExplored = (x: number, y: number): boolean =>
    explored === null || map === null || explored[y * map.width + x] !== 0;

  const visibleEntry = (e: SceneEntry): boolean =>
    e.cells === undefined ||
    explored === null ||
    e.cells.some(([x, y]) => isExplored(x, y));

  /**
   * Marks the parts of cached chunks that world rectangles overlap for
   * painting again (patchChunk, when the chunk is next drawn): per chunk the
   * bounding box of what changed in it.
   */
  const markChunks = (rects: readonly WorldRect[]): void => {
    for (const key of chunks.keys()) {
      const [cx = 0, cy = 0] = key.split(",").map(Number);
      const x0 = cx * CHUNK_PX;
      const y0 = cy * CHUNK_PX;
      let box = patches.get(key) ?? null;
      for (const r of rects) {
        if (
          r.x1 <= x0 ||
          r.x0 >= x0 + CHUNK_PX ||
          r.y1 <= y0 ||
          r.y0 >= y0 + CHUNK_PX
        )
          continue;
        const part = {
          x0: Math.max(x0, r.x0),
          y0: Math.max(y0, r.y0),
          x1: Math.min(x0 + CHUNK_PX, r.x1),
          y1: Math.min(y0 + CHUNK_PX, r.y1),
        };
        box =
          box === null
            ? part
            : {
                x0: Math.min(box.x0, part.x0),
                y0: Math.min(box.y0, part.y0),
                x1: Math.max(box.x1, part.x1),
                y1: Math.max(box.y1, part.y1),
              };
      }
      if (box !== null) patches.set(key, box);
    }
  };

  /**
   * The terrain of the map (the crowd of peaks, bead xaj.30: peaks and
   * trees share the crown bands), planned from the map alone (bead bzc.106).
   */
  const rebuildTerrain = (): void => {
    chunks.clear();
    patches.clear();
    if (map === null) {
      peakField = null;
      reefField = null;
      layout = null;
      bodies = [];
      flats = [];
      bubbling = [];
      terrainForeground = [];
      return;
    }
    const plan = planTerrain(map);
    peakField = plan.peakField;
    reefField = plan.reefs;
    layout = plan.layout;
    bodies = plan.bodies;
    flats = plan.flats;
    bubbling = [
      ...plan.bogPools.map((p) => ({
        x: p.x,
        y: p.y,
        image: poolArt(p.look).image,
        bubbles: p.bubbles,
      })),
      // The swamp's scenery pools bubble too.
      ...plan.scenery.patches.flatMap((p): Bubbling[] => {
        const { asset } = p;
        if (asset.terrain !== "swamp" || !BUBBLING_SCENERY.has(asset.name))
          return [];
        const water = waterOf(asset.key, asset.w, asset.h);
        if (water === null) return [];
        return [
          {
            x: p.x,
            y: p.y,
            image: water.image,
            bubbles: water.slots.map(([sx, sy], k) =>
              bubbleAt(p.x + sx, p.y + sy, p.x, p.y, k),
            ),
          },
        ];
      }),
    ];
    terrainForeground = plan.foreground;
    installCanopyBands(images, plan.bands);
  };

  /** A ship's sprite: its art the way it goes, else the placeholder. */
  const shipSprite = (ship: MapShip): ShipSprite => {
    const look = shipLook(ship.heroId !== undefined);
    for (const art of [shipArt(look, ship.facing), SHIP_ART[look]])
      if (images.has(art.asset.key)) return artSprite(art);
    artMissing(`ship (${look})`);
    const drawn = placeholderShip(look === "sailing");
    if (!images.has(drawn.key)) images.set(drawn.key, drawn.surface);
    if (!images.has(drawn.frontKey)) images.set(drawn.frontKey, drawn.front);
    return placeholderSprite(drawn);
  };

  /** A hero's sprite: turned the way it looks. */
  const heroUnit = (hero: MapHero): UnitAsset => {
    const key = hero.unit ?? DEFAULT_HERO;
    const turned = turnedKey(key, hero.facing ?? DEFAULT_FACING);
    return (
      HERO_TURN_ASSETS.find((u) => u.key === turned) ??
      HERO_ASSETS.find((u) => u.key === key) ??
      UNIT_ASSETS.find((u) => u.key === key) ??
      (HERO_ASSETS[0] as UnitAsset)
    );
  };

  /** How far a hero on `cell` is raised onto the units' ground line. */
  const liftAt = (hero: MapHero, cell: Cell): number =>
    hero.afloat === true || atBuilding(objects, cell.x, cell.y)
      ? 0
      : unitLift(heroUnit(hero));

  const rebuildForeground = (): void => {
    // The ground lookup serves both the sea monsters (bzc.201) and the
    // mines' biome looks (bzc.200).
    const built = objectEntries(objects, groundOf(map));
    const entries: SceneEntry[] = [...terrainForeground, ...built];
    // Owner flags (bead bzc.146) right after their buildings.
    for (const f of flags) {
      const obj =
        objects.find((o) => o.id === f.objectId) ??
        objects.find((o) => o.x === f.x && o.y === f.y);
      const building =
        obj === undefined
          ? undefined
          : built.find((e) => e.objectId === obj.id);
      if (building === undefined) continue;
      const flag = ownerFlagEntry(building, f.colour, `${f.x},${f.y}`);
      if (flag !== null) entries.push(flag);
    }
    // Ships (beads bzc.149, bzc.158): the art, else the placeholder with
    // the hero on its deck; the owner flag at the masthead (bzc.192). A
    // hero shown aboard flies its own colour, also mid-walk, before the
    // state has handed it the ship.
    const hidden = new Set<string>();
    flaggedAboard.clear();
    for (const ship of ships) {
      const art = shipSprite(ship);
      if (ship.heroId !== undefined && !art.heroOnDeck) hidden.add(ship.heroId);
      const captain = heroes.find((h) => h.id === ship.heroId);
      const colour = captain?.colour ?? ship.colour;
      if (captain !== undefined && colour !== undefined)
        flaggedAboard.add(captain.id);
      const flag =
        colour === undefined ? undefined : { colour, cell: `ship:${ship.id}` };
      entries.push(...shipEntries(art, ship.x, ship.y, ship.heroId, flag));
    }
    for (const hero of heroes) {
      const e = unitEntry(heroUnit(hero), hero.x, hero.y, {
        objectId: hero.id,
        anchored: liftAt(hero, hero) === 0,
      });
      // Afloat: the ship art's own captain stands in for the hero (NAVAL
      // 10.1); the placeholder shows it on its deck.
      if (hidden.has(hero.id)) continue;
      entries.push(hero.afloat === true ? onDeck(e) : e);
    }
    foreground = entries.sort(compareEntries);
  };

  // ------------------------------------------------------------ chunks

  const chunkKey = (cx: number, cy: number): string => `${cx},${cy}`;

  const touch = <C extends Chunk>(
    cache: Map<string, C>,
    key: string,
    chunk: C,
  ): void => {
    cache.delete(key);
    cache.set(key, chunk);
    while (cache.size > CHUNK_LIMIT) {
      const oldest = cache.keys().next().value;
      if (oldest === undefined) break;
      cache.delete(oldest);
    }
  };

  /**
   * An entry's ground shadows (bead bzc.97): each ellipse as three nested
   * steps of a third of its alpha, a soft edge without a gradient. Drawn
   * for a whole set of entries before any of their sprites, so a shadow
   * falls on the ground and never on a neighbouring piece.
   */
  const drawShadows = (ctx: Context, e: SceneEntry): void => {
    for (const s of e.shadows) {
      ctx.fillStyle = `rgba(18, 22, 30, ${s.alpha / SHADOW_STEPS.length})`;
      for (const k of SHADOW_STEPS) {
        ctx.beginPath();
        ctx.ellipse(s.cx, s.cy, s.rx * k, s.ry * k, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  };

  /** The owner flag's wave frames in a colour, made on first use. */
  const flagFramesOf = (colour: string): Surface[] | null => {
    const cached = flagFrames.get(colour);
    if (cached !== undefined) return cached;
    const image = images.get(OWNER_FLAG.key);
    if (image === undefined) return null;
    const { w, h } = OWNER_FLAG;
    const read = createSurface(w, h);
    const readCtx = context2d(read);
    readCtx.drawImage(image, 0, 0);
    const pixels = readCtx.getImageData(0, 0, w, h);
    const tinted = recolourFlag(
      { width: w, height: h, data: pixels.data },
      colour,
    );
    const frames: Surface[] = [];
    for (let k = 0; k < FLAG_FRAMES; k += 1) {
      const frame = waveFrame(tinted, OWNER_FLAG.clothLeft, k);
      const surface = createSurface(w, h);
      context2d(surface).putImageData(
        new ImageData(new Uint8ClampedArray(frame.data), w, h),
        0,
        0,
      );
      frames.push(surface);
    }
    flagFrames.set(colour, frames);
    return frames;
  };

  /**
   * An owner flag: its wave frame (frame 0 while terrain motion is off,
   * reduced motion among the reasons) and, just after a capture, hoisted
   * out of its roof.
   */
  const drawFlagOp = (
    ctx: Context,
    s: SpriteOp,
    flag: NonNullable<SpriteOp["flag"]>,
  ): void => {
    const frames = flagFramesOf(flag.colour);
    if (frames === null) {
      artMissing(s.key);
      return;
    }
    flagInView = true;
    const t = motionOn ? performance.now() - motionEpoch : 0;
    const frame = frames[Math.floor(t / FLAG_FRAME_MS) % FLAG_FRAMES];
    if (frame === undefined) return;
    const start = flagRaises.get(flag.cell);
    const k =
      start === undefined
        ? 1
        : Math.min(1, (performance.now() - start) / FLAG_RAISE_MS);
    if (k >= 1 && start !== undefined) flagRaises.delete(flag.cell);
    // Hoisting: the flag climbs out of its foot, the top showing first.
    const shown = Math.max(1, Math.round(s.sh * k));
    ctx.drawImage(
      frame,
      s.sx,
      s.sy,
      s.sw,
      shown,
      s.dx,
      s.dy + s.sh - shown,
      s.sw,
      shown,
    );
  };

  /** A raster of a loaded image (for the sea copies). */
  const rasterOf = (key: string): Raster | null => {
    const image = images.get(key);
    if (image === undefined) return null;
    const { width, height } = image as { width: number; height: number };
    const surface = createSurface(width, height);
    const sctx = context2d(surface);
    sctx.drawImage(image, 0, 0);
    return sctx.getImageData(0, 0, width, height);
  };

  /**
   * A sprite on the water (bead bzc.201): its painted copy (sea-paint.ts),
   * made on first draw from the loaded source and kept under its key.
   */
  const seaImage = (s: SpriteOp): CanvasImageSource | undefined => {
    const cached = images.get(s.key);
    if (cached !== undefined || s.sea === undefined) return cached;
    const src = rasterOf(s.sea.base);
    if (src === null) return undefined;
    const rock =
      s.sea.rock === undefined ? undefined : rasterOf(s.sea.rock.key);
    if (rock === null) return undefined;
    const painted = paintSea(src, s.sea, rock);
    const surface = createSurface(painted.width, painted.height);
    context2d(surface).putImageData(
      new ImageData(
        new Uint8ClampedArray(painted.data),
        painted.width,
        painted.height,
      ),
      0,
      0,
    );
    images.set(s.key, surface);
    return surface;
  };

  /** Whether a unit's sprite, drawn 1:1, covers a world pixel. */
  const opaqueAt = (s: SpriteOp, wx: number, wy: number): boolean => {
    const px = Math.floor(wx - s.dx);
    const py = Math.floor(wy - s.dy);
    if (px < 0 || py < 0 || px >= s.sw || py >= s.sh) return false;
    let raster = unitRasters.get(s.key);
    if (raster === undefined) {
      raster = rasterOf(s.key);
      unitRasters.set(s.key, raster);
    }
    return (
      raster !== null &&
      (raster.data[(py * raster.width + px) * 4 + 3] ?? 0) > 0
    );
  };

  const drawSprites = (ctx: Context, e: SceneEntry): void => {
    for (const s of e.sprites) {
      if (s.flag !== undefined) {
        drawFlagOp(ctx, s, s.flag);
        continue;
      }
      const image = s.sea === undefined ? images.get(s.key) : seaImage(s);
      if (image === undefined) {
        artMissing(s.key);
        continue;
      }
      ctx.drawImage(
        image,
        s.sx,
        s.sy,
        s.sw,
        s.sh,
        s.dx,
        s.dy,
        s.dw ?? s.sw,
        s.dh ?? s.sh,
      );
    }
  };

  /** The flat scenery over a world box: drawn under shadows and bodies. */
  const drawFlats = (
    ctx: Context,
    x0: number,
    y0: number,
    x1: number,
    y1: number,
  ): void => {
    for (const e of flats)
      if (e.x1 > x0 && e.x0 < x1 && e.y1 > y0 && e.y0 < y1) drawSprites(ctx, e);
  };

  /**
   * The bodies over a world box in draw order: the terrain plan's and the
   * placed decorations' (bead bzc.48), merged by foot.
   */
  const bodiesOver = (
    x0: number,
    y0: number,
    x1: number,
    y1: number,
  ): readonly SceneEntry[] => {
    const over = (e: SceneEntry): boolean =>
      e.x1 > x0 && e.x0 < x1 && e.y1 > y0 && e.y0 < y1;
    const terrain = bodies.filter(over);
    const decor = decorationBodies.filter(over);
    if (decor.length === 0) return terrain;
    return [...terrain, ...decor].sort(compareEntries);
  };

  /** The bubbling pools over a world box. */
  const poolsOver = (
    x0: number,
    y0: number,
    x1: number,
    y1: number,
  ): Bubbling[] =>
    bubbling.filter(
      (p) =>
        p.x + p.image.width > x0 &&
        p.x < x1 &&
        p.y + p.image.height > y0 &&
        p.y < y1,
    );

  /**
   * Whether a chunk can hold animated ground: water, a stream, or volcanic
   * ground (or a cell next to it, whose cracks spill over) in or round it,
   * or a bubbling pool.
   */
  const chunkMoves = (cx: number, cy: number): boolean => {
    if (map === null) return false;
    if (
      poolsOver(
        cx * CHUNK_PX,
        cy * CHUNK_PX,
        (cx + 1) * CHUNK_PX,
        (cy + 1) * CHUNK_PX,
      ).length > 0
    )
      return true;
    const xa = Math.max(0, cx * CHUNK_CELLS - 1);
    const ya = Math.max(0, cy * CHUNK_CELLS - 1);
    const xb = Math.min(map.width - 1, (cx + 1) * CHUNK_CELLS);
    const yb = Math.min(map.height - 1, (cy + 1) * CHUNK_CELLS);
    for (let y = ya; y <= yb; y += 1)
      for (let x = xa; x <= xb; x += 1) {
        const cell = map.cells[y * map.width + x];
        const t = cell?.terrain;
        // Lava (bead bzc.183) lies on volcanic ground only.
        if (t === "water" || t === "volcanic" || cell?.stream === true)
          return true;
      }
    return false;
  };

  /**
   * The overlays of a chunk from its ground as painted (`ground`, before
   * the peak underlay and the bodies), the chunk as drawn (`final`) and
   * the hot cracks (`hot`): only pixels where the drawn chunk still shows
   * the ground glint or glow, so nothing lights up over a rock or a tree.
   */
  const chunkAnim = (
    x0: number,
    y0: number,
    w: number,
    h: number,
    ground: Uint8ClampedArray,
    final: Uint8ClampedArray,
    hot: Uint8Array,
  ): ChunkAnim => {
    if (map === null || layout === null) return NO_ANIM;
    const lay = layout;
    const bare = (x: number, y: number): boolean => {
      const o = ((y - y0) * w + (x - x0)) * 4;
      return (
        final[o] === ground[o] &&
        final[o + 1] === ground[o + 1] &&
        final[o + 2] === ground[o + 2]
      );
    };
    const glints: GlintSlot[] = [];
    const crests: CrestGlint[] = [];
    // Candidate B of bead bzc.206: the light runs along the wave crests
    // instead of the random glints.
    const style = seaStyle();
    const cx1 = Math.floor((x0 + w - 1) / CELL);
    const cy1 = Math.floor((y0 + h - 1) / CELL);
    for (let cy = Math.floor(y0 / CELL); cy <= cy1; cy += 1)
      for (let cx = Math.floor(x0 / CELL); cx <= cx1; cx += 1) {
        if (map.cells[cy * map.width + cx]?.terrain !== "water") continue;
        // A frozen lake lies still under its ice (bead bzc.182).
        const lake = lay.bank[cy * map.width + cx] ?? 0;
        if (lake > 0 && GROUND_RANK[lake - 1] === "snow") continue;
        if (style === "b") {
          for (const c of cellCrestGlints(style, cx, cy, lake > 0))
            if (
              c.points.every(
                ([x, y]) =>
                  x >= x0 &&
                  y >= y0 &&
                  x < x0 + w &&
                  y < y0 + h &&
                  openWaterAt(lay, x, y, MOTION.glint.shoreMargin) &&
                  bare(x, y),
              )
            )
              crests.push(c);
          continue;
        }
        for (const slot of cellGlintSlots(cx, cy)) {
          // The line and the twinkle's pixels above and below its middle.
          const mid = slot.x + (slot.len >> 1);
          const pixels: [number, number][] = [
            [mid, slot.y - 1],
            [mid, slot.y + 1],
          ];
          for (let k = 0; k < slot.len; k += 1)
            pixels.push([slot.x + k, slot.y]);
          const ok = pixels.every(
            ([x, y]) =>
              openWaterAt(lay, x, y, MOTION.glint.shoreMargin) && bare(x, y),
          );
          if (ok) glints.push(slot);
        }
      }
    // Sugar sparkles on frosting (bead bzc.115), only on bare ground.
    const sparkles: SparkleSlot[] = [];
    for (let cy = Math.floor(y0 / CELL); cy <= cy1; cy += 1)
      for (let cx = Math.floor(x0 / CELL); cx <= cx1; cx += 1) {
        if (map.cells[cy * map.width + cx]?.terrain !== "frosting") continue;
        for (const slot of cellSparkleSlots(cx, cy))
          if (
            sparklePixels(slot).every(
              ([x, y]) =>
                x >= x0 && y >= y0 && x < x0 + w && y < y0 + h && bare(x, y),
            )
          )
            sparkles.push(slot);
      }
    // The pools' bubbles (bead bzc.205), only where the drawn chunk still
    // shows the pool's water: never over a tree or a shadow.
    const bubbles: PoolBubble[] = [];
    for (const pool of poolsOver(x0, y0, x0 + w, y0 + h)) {
      const art = pool.image;
      const shows = (x: number, y: number): boolean => {
        if (x < x0 || y < y0 || x >= x0 + w || y >= y0 + h) return false;
        const o = ((y - y0) * w + (x - x0)) * 4;
        const a = ((y - pool.y) * art.width + (x - pool.x)) * 4;
        return (
          art.data[a + 3] === 255 &&
          final[o] === art.data[a] &&
          final[o + 1] === art.data[a + 1] &&
          final[o + 2] === art.data[a + 2]
        );
      };
      for (const slot of pool.bubbles)
        if (poolBubbleReach(slot).every(([x, y]) => shows(x, y)))
          bubbles.push(slot);
    }
    // Bubbles in the lava lakes (bead bzc.183), on open melt only.
    const lavaBubbles: SparkleSlot[] = [];
    if (lay.lava !== null)
      for (let cy = Math.floor(y0 / CELL); cy <= cy1; cy += 1)
        for (let cx = Math.floor(x0 / CELL); cx <= cx1; cx += 1) {
          if (map.cells[cy * map.width + cx]?.obstacle !== "lava") continue;
          for (const slot of cellLavaBubbleSlots(cx, cy))
            if (
              lavaRing(slot).every(
                ([x, y, rw, rh]) =>
                  x >= x0 &&
                  y >= y0 &&
                  x + rw <= x0 + w &&
                  y + rh <= y0 + h &&
                  bare(x, y),
              ) &&
              lavaDepth(lay.lava, slot.x, slot.y) > 10 &&
              lavaDepth(lay.lava, slot.x, slot.y - 16) > 0
            )
              lavaBubbles.push(slot);
        }
    // The ground's cracks (groups 1..3) and the lava's (from LAVA_GROUP),
    // which pulse together but glow more softly: they are bright already.
    const groups = MOTION.magma.groups * 2;
    const hw = Math.ceil(w / 2);
    const hh = Math.ceil(h / 2);
    const sums: (Float32Array | null)[] = Array.from(
      { length: groups },
      () => null,
    );
    for (let y = 0; y < h; y += 1)
      for (let x = 0; x < w; x += 1) {
        const g = hot[y * w + x] ?? 0;
        if (g === 0 || !bare(x0 + x, y0 + y)) continue;
        let sum = sums[g - 1];
        if (sum === undefined) continue;
        if (sum === null) {
          sum = new Float32Array(hw * hh);
          sums[g - 1] = sum;
        }
        const i = (y >> 1) * hw + (x >> 1);
        sum[i] = (sum[i] ?? 0) + 1;
      }
    const magma = sums.map((sum, g) => {
      if (sum === null) return null;
      // A soft halo: a 3 x 3 box blur of the half-size hot counts.
      const surface = createSurface(hw, hh);
      const ctx = context2d(surface);
      const image = ctx.createImageData(hw, hh);
      for (let y = 0; y < hh; y += 1)
        for (let x = 0; x < hw; x += 1) {
          let s = 0;
          for (let dy = -1; dy <= 1; dy += 1)
            for (let dx = -1; dx <= 1; dx += 1) {
              const xx = x + dx;
              const yy = y + dy;
              if (xx >= 0 && yy >= 0 && xx < hw && yy < hh)
                s += (sum[yy * hw + xx] ?? 0) * (dx === 0 && dy === 0 ? 3 : 1);
            }
          if (s <= 0) continue;
          const o = (y * hw + x) * 4;
          image.data[o] = MAGMA_GLOW[0];
          image.data[o + 1] = MAGMA_GLOW[1];
          image.data[o + 2] = MAGMA_GLOW[2];
          image.data[o + 3] =
            g >= LAVA_GROUP - 1
              ? Math.min(62, Math.round(s * 3))
              : Math.min(150, Math.round(s * 9));
        }
      ctx.putImageData(image, 0, 0);
      return surface;
    });
    // Light running down the streams (bead bzc.182), only where nothing
    // is drawn over the water; the lava streams' likewise.
    const shown = (lines: Parameters<typeof flowSlots>[0]): FlowSlot[] =>
      flowSlots(lines).filter(
        (s) =>
          s.x >= x0 &&
          s.y >= y0 &&
          s.x + 1 < x0 + w &&
          s.y + 1 < y0 + h &&
          bare(s.x, s.y) &&
          bare(s.x + 1, s.y + 1),
      );
    const flows = shown(lay.streamLines);
    const lavaFlows = shown(lay.lavaLines);
    return {
      glints,
      crests,
      magma,
      sparkles,
      bubbles,
      flows,
      lavaFlows,
      lavaBubbles,
    };
  };

  const buildChunk = (cx: number, cy: number): GroundChunk => {
    if (map === null || layout === null)
      return { surface: null, anim: NO_ANIM };
    const t0 = performance.now();
    const x0 = cx * CHUNK_PX;
    const y0 = cy * CHUNK_PX;
    const w = Math.min(CHUNK_PX, map.width * CELL - x0);
    const h = Math.min(CHUNK_PX, map.height * CELL - y0);
    if (w <= 0 || h <= 0) return { surface: null, anim: NO_ANIM };
    const surface = createSurface(w, h);
    const ctx = context2d(surface);
    const image = ctx.createImageData(w, h);
    const moves = chunkMoves(cx, cy);
    const hot = moves ? new Uint8Array(w * h) : undefined;
    paintGround(layout, assets.ground, x0, y0, w, h, image.data, hot);
    const ground = moves ? image.data.slice() : null;
    if (peakField !== null) paintPeakUnder(peakField, x0, y0, w, h, image.data);
    if (reefField !== null)
      paintReefWater(reefField, layout, x0, y0, w, h, image.data);
    ctx.putImageData(image, 0, 0);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";
    ctx.translate(-x0, -y0);
    const over = bodiesOver(x0, y0, x0 + w, y0 + h);
    drawFlats(ctx, x0, y0, x0 + w, y0 + h);
    for (const e of over) drawShadows(ctx, e);
    for (const e of over) drawSprites(ctx, e);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    const anim =
      ground !== null && hot !== undefined
        ? chunkAnim(
            x0,
            y0,
            w,
            h,
            ground,
            ctx.getImageData(0, 0, w, h).data,
            hot,
          )
        : NO_ANIM;
    stat.chunksBuilt += 1;
    stat.chunkBuildMs += performance.now() - t0;
    return { surface, anim };
  };

  /** Works a patched chunk's overlays out again from its ground. */
  const refreshAnim = (cx: number, cy: number, chunk: GroundChunk): void => {
    chunk.anim = NO_ANIM;
    const surface = chunk.surface;
    if (surface === null || map === null || layout === null) return;
    if (!chunkMoves(cx, cy)) return;
    const x0 = cx * CHUNK_PX;
    const y0 = cy * CHUNK_PX;
    const { width: w, height: h } = surface;
    const ground = new Uint8ClampedArray(w * h * 4);
    const hot = new Uint8Array(w * h);
    paintGround(layout, assets.ground, x0, y0, w, h, ground, hot);
    const final = context2d(surface).getImageData(0, 0, w, h).data;
    chunk.anim = chunkAnim(x0, y0, w, h, ground, final, hot);
  };

  /**
   * Paints a box of a cached chunk again (bead xaj.31): the ground and the
   * peak underlay of the box (both pure functions of the world pixel, the
   * underlay in 2 px blocks, so the box snaps to even pixels), then every
   * body over it, clipped to it: the same pixels as building the chunk anew.
   */
  const patchChunk = (cx: number, cy: number, box: WorldRect): void => {
    const surface = chunks.get(chunkKey(cx, cy))?.surface ?? null;
    if (surface === null || map === null || layout === null) return;
    const t0 = performance.now();
    const ox = cx * CHUNK_PX;
    const oy = cy * CHUNK_PX;
    const x0 = Math.max(ox, Math.floor(box.x0 / 2) * 2);
    const y0 = Math.max(oy, Math.floor(box.y0 / 2) * 2);
    const x1 = Math.min(ox + surface.width, Math.ceil(box.x1 / 2) * 2);
    const y1 = Math.min(oy + surface.height, Math.ceil(box.y1 / 2) * 2);
    if (x1 <= x0 || y1 <= y0) return;
    const ctx = context2d(surface);
    const image = ctx.createImageData(x1 - x0, y1 - y0);
    paintGround(layout, assets.ground, x0, y0, x1 - x0, y1 - y0, image.data);
    if (peakField !== null)
      paintPeakUnder(peakField, x0, y0, x1 - x0, y1 - y0, image.data);
    if (reefField !== null) {
      const [bw, bh] = [x1 - x0, y1 - y0];
      paintReefWater(reefField, layout, x0, y0, bw, bh, image.data);
    }
    ctx.putImageData(image, x0 - ox, y0 - oy);
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.beginPath();
    ctx.rect(x0 - ox, y0 - oy, x1 - x0, y1 - y0);
    ctx.clip();
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";
    ctx.translate(-ox, -oy);
    const over = bodiesOver(x0, y0, x1, y1);
    drawFlats(ctx, x0, y0, x1, y1);
    for (const e of over) drawShadows(ctx, e);
    for (const e of over) drawSprites(ctx, e);
    ctx.restore();
    const chunk = chunks.get(chunkKey(cx, cy));
    if (chunk !== undefined) chunk.anim = null;
    stat.chunksPatched += 1;
    stat.chunkBuildMs += performance.now() - t0;
  };

  const chunkAt = (cx: number, cy: number): GroundChunk => {
    const key = chunkKey(cx, cy);
    let chunk = chunks.get(key);
    const box = patches.get(key);
    if (box !== undefined) {
      patches.delete(key);
      if (chunk !== undefined) patchChunk(cx, cy, box);
    }
    if (chunk === undefined) chunk = buildChunk(cx, cy);
    if (chunk.anim === null) refreshAnim(cx, cy, chunk);
    touch(chunks, key, chunk);
    return chunk;
  };

  const buildFogChunk = (cx: number, cy: number): Chunk => {
    if (map === null || explored === null) return { surface: null };
    const t0 = performance.now();
    const x0 = cx * CHUNK_PX;
    const y0 = cy * CHUNK_PX;
    const w = Math.min(CHUNK_PX, map.width * CELL - x0);
    const h = Math.min(CHUNK_PX, map.height * CELL - y0);
    const data = new Uint8ClampedArray(w * h * 4);
    const any = paintFog(isExplored, map.width, map.height, x0, y0, w, h, data);
    stat.fogChunksBuilt += 1;
    stat.fogBuildMs += performance.now() - t0;
    if (!any) return { surface: null };
    const surface = createSurface(w, h);
    const ctx = context2d(surface);
    const image = ctx.createImageData(w, h);
    image.data.set(data);
    ctx.putImageData(image, 0, 0);
    return { surface };
  };

  const fogChunkAt = (cx: number, cy: number): Chunk => {
    const key = chunkKey(cx, cy);
    let chunk = fogChunks.get(key);
    if (chunk === undefined) chunk = buildFogChunk(cx, cy);
    touch(fogChunks, key, chunk);
    return chunk;
  };

  // ------------------------------------------------------------ camera

  const origin = (): { ox: number; oy: number } => {
    const ox = Math.round((cssW / 2 - camX * zoom) * dpr) / dpr;
    const oy = Math.round((cssH / 2 - camY * zoom) * dpr) / dpr;
    return { ox, oy };
  };

  const clampCamera = (): void => {
    if (map === null) return;
    const w = map.width * CELL;
    const h = map.height * CELL;
    const halfW = cssW / 2 / zoom;
    const halfH = cssH / 2 / zoom;
    // At least half a viewport of map stays in view on each axis.
    camX =
      w <= 2 * halfW
        ? w / 2
        : Math.min(w - halfW + CELL, Math.max(halfW - CELL, camX));
    camY =
      h <= 2 * halfH
        ? h / 2
        : Math.min(h - halfH + CELL, Math.max(halfH - CELL, camY));
  };

  const screenToWorld = (
    sx: number,
    sy: number,
  ): { wx: number; wy: number } => {
    const { ox, oy } = origin();
    return { wx: (sx - ox) / zoom, wy: (sy - oy) / zoom };
  };

  // ------------------------------------------------------------ render

  let frameRequested = false;
  const requestRender = (): void => {
    if (frameRequested) return;
    frameRequested = true;
    requestAnimationFrame(() => {
      frameRequested = false;
      renderFrame();
    });
  };

  const drawPath = (ctx: Context): void => {
    if (path === null) return;
    for (const m of path) {
      if (!isExplored(m.cell.x, m.cell.y)) continue;
      const surface = marker(m.kind, m.dir, m.reachable);
      ctx.drawImage(
        surface,
        m.cx * CELL - surface.width / 2,
        m.cy * CELL - surface.height / 2,
      );
    }
    // Labels last, over every marker (a day-ending landing, bzc.149; a
    // fight and how it looks, bzc.321.24).
    for (const m of path) {
      if (m.label === undefined || !isExplored(m.cell.x, m.cell.y)) continue;
      ctx.save();
      const fight = m.tone !== undefined;
      ctx.font = `bold ${fight ? 15 : 13}px sans-serif`;
      ctx.textAlign = "center";
      ctx.textBaseline = "top";
      ctx.lineJoin = "round";
      ctx.lineWidth = 4;
      ctx.strokeStyle = "#10160c";
      ctx.fillStyle = m.tone === undefined ? "#e8f7ff" : FIGHT_INK[m.tone];
      const lx = m.cx * CELL;
      // A fight's words stand over the swords: the card is below them.
      const ly = m.cy * CELL + (fight ? -38 : 14);
      ctx.strokeText(m.label, lx, ly);
      ctx.fillText(m.label, lx, ly);
      ctx.restore();
    }
  };

  /** Marked cells: a painted red cross with a dark edge, as on an old map. */
  const drawMarks = (ctx: Context): void => {
    if (marks.length === 0) return;
    ctx.save();
    ctx.lineCap = "round";
    for (const [width, colour] of [
      [13, "#2a120c"],
      [7.5, "#d8301f"],
      [2.5, "#ff8a6a"],
    ] as const) {
      ctx.lineWidth = width;
      ctx.strokeStyle = colour;
      ctx.beginPath();
      for (const c of marks) {
        const x = (c.x + 0.5) * CELL;
        const y = (c.y + 0.5) * CELL;
        const r = CELL * 0.24;
        ctx.moveTo(x - r, y - r);
        ctx.lineTo(x + r, y + r);
        ctx.moveTo(x + r, y - r);
        ctx.lineTo(x - r, y + r);
      }
      ctx.stroke();
    }
    ctx.restore();
  };

  /** Valid spell targets: a gold outline with a stepped pulse. */
  const drawTargets = (ctx: Context, now: number): void => {
    if (targets === null || targets.length === 0) return;
    const step = [0, 1, 2, 3, 2, 1][Math.floor(now / 140) % 6] ?? 1;
    // A wide aim (an explored cell anywhere) is a soft wash, not outlines.
    const wide = targets.length > 40;
    ctx.save();
    for (const c of targets) {
      if (!isExplored(c.x, c.y)) continue;
      const x = c.x * CELL;
      const y = c.y * CELL;
      if (wide) {
        ctx.fillStyle = `rgba(255, 214, 92, ${0.08 + step * 0.025})`;
        ctx.fillRect(x + 1, y + 1, CELL - 2, CELL - 2);
        continue;
      }
      const inset = 3 - step * 0.5;
      ctx.fillStyle = "rgba(255, 214, 92, 0.16)";
      ctx.fillRect(x + 2, y + 2, CELL - 4, CELL - 4);
      ctx.lineWidth = 5;
      ctx.strokeStyle = "rgba(20, 14, 8, 0.8)";
      ctx.strokeRect(x + inset, y + inset, CELL - 2 * inset, CELL - 2 * inset);
      ctx.lineWidth = 2.5;
      ctx.strokeStyle = step >= 2 ? "#fff0a0" : "#ffd65c";
      ctx.strokeRect(x + inset, y + inset, CELL - 2 * inset, CELL - 2 * inset);
    }
    if (
      wide &&
      hovered !== null &&
      targets.some((c) => c.x === hovered?.x && c.y === hovered.y)
    ) {
      ctx.lineWidth = 2.5;
      ctx.strokeStyle = "#fff0a0";
      ctx.strokeRect(
        hovered.x * CELL + 2,
        hovered.y * CELL + 2,
        CELL - 4,
        CELL - 4,
      );
    }
    ctx.restore();
  };

  /** A pole with a pennant; (px, py) is the foot of the pole. */
  const drawPennant = (
    ctx: Context,
    px: number,
    py: number,
    colour: string,
    pole: number,
  ): void => {
    ctx.fillStyle = "#2a1f14";
    ctx.fillRect(px - 1, py - pole, 2, pole);
    ctx.fillStyle = colour;
    ctx.strokeStyle = "rgba(20, 14, 8, 0.85)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(px + 1, py - pole);
    ctx.lineTo(px + 15, py - pole + 4);
    ctx.lineTo(px + 1, py - pole + 9);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  };

  /**
   * The heroes' pennants (owner flags are sprites, bead bzc.146). A hero
   * aboard has none: its ship's flag shows the owner (bead bzc.192).
   */
  const drawFlags = (ctx: Context, only?: ReadonlySet<string>): void => {
    for (const h of heroes) {
      if (only !== undefined && !only.has(h.id)) continue;
      if (h.colour === undefined || !isExplored(h.x, h.y)) continue;
      if (flaggedAboard.has(h.id)) continue;
      const off = heroOffsets.get(h.id);
      drawPennant(
        ctx,
        h.x * CELL + CELL / 2 + 12 + (off?.dx ?? 0),
        h.y * CELL + 10 - liftAt(h, h) + (off?.dy ?? 0),
        h.colour,
        20,
      );
    }
  };

  /**
   * Whatever is raised beside the fog (bead bzc.291), cut out of the frame
   * before the fog is laid over it: the frame's own pixels inside each
   * outline, so what stands in front of a piece still hides it and nothing
   * of the unexplored cells shows. Returns a function that puts back the
   * pieces a mask explored, with their pennants.
   */
  const cutOverFog = (
    ctx: Context,
    shown: readonly SceneEntry[],
    left: number,
    top: number,
    scale: number,
  ): ((mask?: Uint8Array) => void) => {
    if (map === null) return () => undefined;
    const { width, height } = map;
    const before = fadingFog === null ? null : fogFadeFrom;
    const wasExplored = (x: number, y: number): boolean =>
      before === null || before[y * width + x] !== 0;
    const pieces = shown
      .filter(
        (e) =>
          overFog(e, isExplored, width, height) ||
          (before !== null && overFog(e, wasExplored, width, height)),
      )
      .map((e, i) => {
        const off =
          e.objectId === undefined ? undefined : heroOffsets.get(e.objectId);
        const dx = left + (off?.dx ?? 0) * scale;
        const dy = top + (off?.dy ?? 0) * scale;
        const x = Math.floor(dx + e.x0 * scale);
        const y = Math.floor(dy + e.y0 * scale);
        const w = Math.ceil((e.x1 - e.x0) * scale) + 2;
        const h = Math.ceil((e.y1 - e.y0) * scale) + 2;
        let surface = cutouts[i];
        if (surface === undefined || surface.width < w || surface.height < h) {
          surface = createSurface(w, h);
          cutouts[i] = surface;
        }
        const c = context2d(surface);
        c.setTransform(1, 0, 0, 1, 0, 0);
        c.globalCompositeOperation = "source-over";
        c.clearRect(0, 0, surface.width, surface.height);
        c.setTransform(scale, 0, 0, scale, dx - x, dy - y);
        c.imageSmoothingEnabled = !isWhole(scale);
        drawSprites(c, e);
        c.setTransform(1, 0, 0, 1, 0, 0);
        c.globalCompositeOperation = "source-in";
        c.drawImage(canvas, -x, -y);
        return { e, surface, x, y, w, h };
      });
    return (mask) => {
      const back = pieces.filter(
        ({ e }) => mask === undefined || mask[e.row * width + e.col] !== 0,
      );
      if (back.length === 0) return;
      ctx.save();
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      for (const { surface, x, y, w, h } of back)
        ctx.drawImage(surface, 0, 0, w, h, x, y, w, h);
      ctx.restore();
      drawFlags(ctx, new Set(back.map(({ e }) => e.objectId ?? "")));
    };
  };

  /** Renders every frame while something moves; stops when all is still. */
  const animate = (): void => {
    if (animating) return;
    animating = true;
    const loop = (): void => {
      const now = performance.now();
      fx.prune(now);
      // A hoist whose flag is off screen or under fog ends on time too.
      for (const [cell, start] of flagRaises)
        if (now - start > FLAG_RAISE_MS) flagRaises.delete(cell);
      const busy =
        fx.size > 0 ||
        flagRaises.size > 0 ||
        heroOffsets.size > 0 ||
        targets !== null ||
        leadFade !== null ||
        (fadingFog !== null && now - fogFadeStart < FOG_FADE_MS);
      renderFrame();
      if (busy) requestAnimationFrame(loop);
      else animating = false;
    };
    requestAnimationFrame(loop);
  };

  const drawChip = (ctx: Context, cell: Cell): void => {
    if (map === null) return;
    const monster = objects.find(
      (o) => o.kind === "monster" && o.x === cell.x && o.y === cell.y,
    );
    if (monster === undefined || !isExplored(cell.x, cell.y)) return;
    const count = monster.data["count"];
    const text = typeof count === "number" ? String(count) : "?";
    const x = cell.x * CELL + CELL / 2;
    // On the monster's feet; at sea they are lower in the cell.
    const lift =
      foreground.find((e) => e.objectId === monster.id && e.lift !== undefined)
        ?.lift ?? 0;
    const y = cell.y * CELL + CELL - 6 - lift;
    ctx.font = "bold 12px Georgia, serif";
    const w = Math.max(22, ctx.measureText(text).width + 12);
    ctx.fillStyle = "rgba(20, 16, 10, 0.85)";
    ctx.strokeStyle = "#e8c77a";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(Math.round(x - w / 2) + 0.5, y - 8.5, Math.round(w), 16, 4);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "#f4e6c0";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(text, x, y + 0.5);
  };

  /** The two frames of each part of a living decoration's sprite. */
  const artOf = (d: LivingDecoration): LivingArt | null => {
    const found = livingArt.get(d.key);
    if (found !== undefined) return found;
    const image = images.get(d.key);
    if (image === undefined) return null;
    const read = createSurface(d.w, d.h);
    const rctx = context2d(read);
    rctx.drawImage(image, 0, 0);
    const pixels = {
      width: d.w,
      height: d.h,
      data: rctx.getImageData(0, 0, d.w, d.h).data,
    };
    const toSurface = (p: {
      width: number;
      height: number;
      data: Uint8ClampedArray;
    }): Surface => {
      const s = createSurface(p.width, p.height);
      const c = context2d(s);
      const img = c.createImageData(p.width, p.height);
      img.data.set(p.data);
      c.putImageData(img, 0, 0);
      return s;
    };
    const parts =
      d.motion === "flap"
        ? spriteParts(pixels).map((part) => ({
            x: part.x,
            y: part.y,
            frames: [
              toSurface(part.image),
              toSurface(squashX(part.image)),
            ] as const,
          }))
        : [
            {
              x: 0,
              y: 0,
              frames: [
                read,
                d.motion === "breathe"
                  ? toSurface(squashY(pixels))
                  : d.motion === "glow"
                    ? toSurface(hotOverlay(pixels))
                    : read,
              ] as const,
            },
          ];
    const art: LivingArt = { parts };
    livingArt.set(d.key, art);
    return art;
  };

  /**
   * Draws the animated terrain over the visible chunks at clock `t` (ms;
   * 0 = still): water glints, the magma glow, the living decorations.
   * Returns whether anything that moves is in view.
   */
  const drawTerrainMotion = (
    ctx: Context,
    anims: readonly { anim: ChunkAnim; x: number; y: number }[],
    t: number,
    vx0: number,
    vy0: number,
    vx1: number,
    vy1: number,
  ): boolean => {
    let any = false;
    // Glints: one path per brightness, filled once each.
    const dim = new Path2D();
    const bright = new Path2D();
    for (const { anim } of anims)
      for (const g of anim.glints) {
        if (g.x > vx1 || g.x + g.len < vx0 || g.y > vy1 || g.y < vy0) continue;
        any = true;
        const level = t > 0 ? glintLevel(g, t) : g.phase < 0.3 ? 1 : 0;
        if (level === 1) dim.rect(g.x, g.y, g.len, 1);
        else if (level === 2) {
          // A bright glint twinkles: its line and a pixel above and below.
          const mid = g.x + (g.len >> 1);
          bright.rect(g.x, g.y, g.len, 1);
          bright.rect(mid, g.y - 1, 1, 1);
          bright.rect(mid, g.y + 1, 1, 1);
        }
      }
    ctx.fillStyle = MOTION.glint.dim;
    ctx.fill(dim);
    ctx.fillStyle = MOTION.glint.bright;
    ctx.fill(bright);
    // Light running along the wave crests (bead bzc.206); still: none.
    const crestDim = new Path2D();
    const crestBright = new Path2D();
    for (const { anim } of anims)
      for (const c of anim.crests) {
        const [fx, fy] = c.points[0] ?? [0, 0];
        if (fx > vx1 || fx + c.points.length < vx0 || fy > vy1 || fy < vy0)
          continue;
        any = true;
        if (t <= 0) continue;
        const [lit, glow] = crestGlintLit(c, t);
        for (const i of lit) {
          const p = c.points[i];
          if (p !== undefined) crestBright.rect(p[0], p[1], 1, 1);
        }
        for (const i of glow) {
          const p = c.points[i];
          if (p !== undefined) crestDim.rect(p[0], p[1], 1, 1);
        }
      }
    ctx.fillStyle = CREST_GLINT.dim;
    ctx.fill(crestDim);
    ctx.fillStyle = CREST_GLINT.bright;
    ctx.fill(crestBright);
    // The streams' light, running downstream (bead bzc.182).
    const flowing = new Path2D();
    for (const { anim } of anims)
      for (const s of anim.flows) {
        if (s.x > vx1 || s.x + 2 < vx0 || s.y > vy1 || s.y + 2 < vy0) continue;
        any = true;
        if (flowLit(s, t)) flowing.rect(s.x, s.y, 2, 2);
      }
    ctx.fillStyle = FLOW.colour;
    ctx.fill(flowing);
    // Hot streaks creeping down the lava streams (bead bzc.183).
    const creeping = new Path2D();
    for (const { anim } of anims)
      for (const s of anim.lavaFlows) {
        if (s.x > vx1 || s.x + 2 < vx0 || s.y > vy1 || s.y + 2 < vy0) continue;
        any = true;
        if (flowLit(s, t, LAVA_FLOW.speed)) creeping.rect(s.x, s.y, 2, 2);
      }
    ctx.fillStyle = LAVA_FLOW.colour;
    ctx.fill(creeping);
    // Sugar sparkles on the frosting: a pixel, then a small cross.
    const sugarDim = new Path2D();
    const sugarBright = new Path2D();
    for (const { anim } of anims)
      for (const s of anim.sparkles) {
        if (s.x > vx1 || s.x < vx0 || s.y > vy1 || s.y < vy0) continue;
        any = true;
        // Still (time 0): a few slots show a dim grain of sugar, as the
        // water shows a few dim glints.
        const level = t > 0 ? sparkleLevel(s, t) : s.phase < 0.25 ? 1 : 0;
        if (level === 1) sugarDim.rect(s.x, s.y, 1, 1);
        else if (level === 2)
          for (const [x, y] of sparklePixels(s)) sugarBright.rect(x, y, 1, 1);
      }
    ctx.fillStyle = MOTION.sparkle.dim;
    ctx.fill(sugarDim);
    ctx.fillStyle = MOTION.sparkle.bright;
    ctx.fill(sugarBright);
    // The bog pools' bubbles (bead bzc.205): a bead of film swells into a
    // bubble, pops and rings out. Still (time 0) nothing shows: the pools
    // lie quiet.
    if (t > 0) {
      const tones = {
        ripple: new Path2D(),
        film: new Path2D(),
        edge: new Path2D(),
        bright: new Path2D(),
      };
      for (const { anim } of anims)
        for (const s of anim.bubbles) {
          if (s.x > vx1 + 6 || s.x < vx0 - 6 || s.y > vy1 + 5 || s.y < vy0 - 5)
            continue;
          any = true;
          for (const [x, y, tone] of poolBubbleDots(s, poolBubbleStage(s, t)))
            tones[tone].rect(x, y, 1, 1);
        }
      for (const tone of ["ripple", "film", "edge", "bright"] as const) {
        ctx.fillStyle = BOG_POOL.bubble[tone];
        ctx.fill(tones[tone]);
      }
    }
    // Lava bubbles (bead bzc.183): a white-hot swelling, then its ring.
    // Still (time 0) nothing shows, as in the bog.
    const swell = new Path2D();
    const burst = new Path2D();
    if (t > 0)
      for (const { anim } of anims)
        for (const s of anim.lavaBubbles) {
          if (s.x > vx1 || s.x < vx0 || s.y > vy1 || s.y < vy0) continue;
          any = true;
          const level = bubbleLevel(s, t);
          if (level === 1) swell.rect(s.x - 1, s.y - 1, 3, 3);
          else if (level === 2) for (const r of lavaRing(s)) burst.rect(...r);
        }
    ctx.fillStyle = MOTION.lavaBubble.dim;
    ctx.fill(swell);
    ctx.fillStyle = MOTION.lavaBubble.bright;
    ctx.fill(burst);
    // The magma glow, added over the cracks, its groups out of step.
    const glowing = anims.filter(({ anim }) => anim.magma.some((m) => m));
    if (glowing.length > 0) {
      any = true;
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      ctx.imageSmoothingEnabled = true;
      for (const { anim, x, y } of glowing)
        anim.magma.forEach((glow, g) => {
          if (glow === null) return;
          ctx.globalAlpha = magmaAlpha(g, t);
          ctx.drawImage(glow, x, y, glow.width * 2, glow.height * 2);
        });
      ctx.restore();
    }
    // The living decorations, each in its own pose.
    for (const d of living) {
      if (d.x > vx1 || d.x + d.w < vx0 || d.y > vy1 || d.y + d.h < vy0)
        continue;
      if (!d.cells.some(([x, y]) => isExplored(x, y))) continue;
      const art = artOf(d);
      if (art === null) continue;
      any = true;
      if (d.motion === "glow") {
        // A glowing decoration (bead bzc.125): the sprite, then its hot
        // pixels brightened at the pulse's alpha.
        const part = art.parts[0];
        if (part === undefined) continue;
        ctx.drawImage(part.frames[0], d.x + part.x, d.y + part.y);
        ctx.globalAlpha = glowAlpha(d.phase, t);
        ctx.drawImage(part.frames[1], d.x + part.x, d.y + part.y);
        ctx.globalAlpha = 1;
        continue;
      }
      art.parts.forEach((part, k) => {
        const pose = livingPose(d.motion, d.phase, t, k);
        ctx.drawImage(
          part.frames[pose.frame],
          d.x + part.x + pose.dx,
          d.y + part.y + pose.dy,
        );
      });
    }
    return any;
  };

  /**
   * The currents' drifting marks at clock `t` (0 = still) on the explored
   * cells in view (bead bzc.173). Returns whether any is in view.
   */
  const drawCurrents = (
    ctx: Context,
    t: number,
    vx0: number,
    vy0: number,
    vx1: number,
    vy1: number,
  ): boolean => {
    const shown = currents.filter(
      (c) =>
        (c.x + 1) * CELL >= vx0 &&
        (c.x - 1) * CELL <= vx1 &&
        (c.y + 1) * CELL >= vy0 &&
        (c.y - 1) * CELL <= vy1 &&
        isExplored(c.x, c.y),
    );
    if (shown.length === 0) return false;
    ctx.save();
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.lineWidth = CURRENT_LOOK.width;
    for (const cell of shown)
      for (const mark of currentMarks(cell, t)) {
        const { streak, arms } = markStrokes(mark);
        const trail = new Path2D();
        trail.moveTo(streak[0], streak[1]);
        trail.lineTo(streak[2], streak[3]);
        const chevron = new Path2D();
        if (arms !== null) {
          chevron.moveTo(arms[0][0], arms[0][1]);
          chevron.lineTo(arms[0][2], arms[0][3]);
          chevron.lineTo(arms[1][2], arms[1][3]);
        }
        ctx.globalAlpha = mark.alpha;
        // A shade a pixel below, so it reads on pale shallows too.
        ctx.translate(0, 1.5);
        ctx.strokeStyle = CURRENT_LOOK.shade;
        ctx.stroke(trail);
        ctx.stroke(chevron);
        ctx.translate(0, -1.5);
        ctx.strokeStyle = CURRENT_LOOK.streakColour;
        ctx.stroke(trail);
        ctx.strokeStyle = CURRENT_LOOK.chevron;
        ctx.stroke(chevron);
      }
    ctx.restore();
    return true;
  };

  /** The animation clock: a frame at MOTION.fps while anything moves. */
  const motionTick = (now: number): void => {
    motionLoopId = 0;
    if (!motionOn) return;
    const hidden = typeof document !== "undefined" && document.hidden;
    if (
      !hidden &&
      !animating &&
      animatedInView &&
      frameDue(lastMotionFrame, now)
    ) {
      lastMotionFrame = now;
      stat.motionFrames += 1;
      renderFrame();
    }
    motionLoopId = requestAnimationFrame(motionTick);
  };

  /** Splits placed decorations into cached bodies and living ones. */
  const setDecorationLists = (placed: readonly PlacedDecoration[]): void => {
    const still: PlacedDecoration[] = [];
    const moving: LivingDecoration[] = [];
    for (const p of placed) {
      const motion = LIVING_MOTION[p.id];
      if (motion === undefined) {
        still.push(p);
        continue;
      }
      const d = placeDecoration(p);
      moving.push({
        key: d.asset.key,
        motion,
        phase: cellPhase(p.x, p.y),
        x: d.x,
        y: d.y,
        w: d.asset.w,
        h: d.asset.h,
        footY: d.footY,
        cells: decorationCells(p),
      });
    }
    decorationBodies = decorationEntries(still);
    living = moving.sort((a, b) => a.footY - b.footY || a.x - b.x);
  };

  const render = (): void => {
    const t0 = performance.now();
    const ctx = screen;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    if (starPattern === null)
      starPattern = ctx.createPattern(stars as CanvasImageSource, "repeat");
    const { ox, oy } = origin();
    ctx.save();
    if (starPattern !== null) {
      starPattern.setTransform(
        new DOMMatrix().translate(
          Math.round(ox * 0.1 * dpr),
          Math.round(oy * 0.1 * dpr),
        ),
      );
      ctx.fillStyle = starPattern;
    } else ctx.fillStyle = "#0c1024";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.restore();
    stat.drawnEntries = 0;
    if (map === null) {
      stat.lastFrameMs = performance.now() - t0;
      return;
    }
    const scale = zoom * dpr;
    ctx.setTransform(scale, 0, 0, scale, ox * dpr, oy * dpr);
    ctx.imageSmoothingEnabled = !isWhole(scale);
    ctx.imageSmoothingQuality = "low";
    // Visible world rectangle.
    const vx0 = -ox / zoom;
    const vy0 = -oy / zoom;
    const vx1 = vx0 + cssW / zoom;
    const vy1 = vy0 + cssH / zoom;
    const chunkCols = Math.ceil(map.width / CHUNK_CELLS);
    const chunkRows = Math.ceil(map.height / CHUNK_CELLS);
    const c0 = Math.max(0, Math.floor(vx0 / CHUNK_PX));
    const c1 = Math.min(chunkCols - 1, Math.floor(vx1 / CHUNK_PX));
    const r0 = Math.max(0, Math.floor(vy0 / CHUNK_PX));
    const r1 = Math.min(chunkRows - 1, Math.floor(vy1 / CHUNK_PX));
    const anims: { anim: ChunkAnim; x: number; y: number }[] = [];
    for (let cy = r0; cy <= r1; cy += 1)
      for (let cx = c0; cx <= c1; cx += 1) {
        const chunk = chunkAt(cx, cy);
        if (chunk.surface !== null)
          ctx.drawImage(chunk.surface, cx * CHUNK_PX, cy * CHUNK_PX);
        if (chunk.anim !== null && chunk.anim !== NO_ANIM)
          anims.push({ anim: chunk.anim, x: cx * CHUNK_PX, y: cy * CHUNK_PX });
      }
    // Animated terrain over the cached ground (bead bzc.83).
    const tm = motionOn ? Math.max(1, performance.now() - motionEpoch) : 0;
    animatedInView = drawTerrainMotion(ctx, anims, tm, vx0, vy0, vx1, vy1);
    // The currents drift over the water (bead bzc.173).
    const drifting = drawCurrents(ctx, tm, vx0, vy0, vx1, vy1);
    animatedInView ||= drifting;
    drawHoles(ctx, holes);
    // Foreground in row, column, layer order.
    // Every visible shadow first, then the sprites (bead bzc.97).
    const chipCell = selected ?? hovered;
    const shown = foreground.filter(
      (e) =>
        !(e.x1 < vx0 || e.x0 > vx1 || e.y1 < vy0 || e.y0 > vy1) &&
        visibleEntry(e),
    );
    flagInView = false;
    for (const draw of [drawShadows, drawSprites])
      for (const e of shown) {
        const off =
          e.objectId === undefined ? undefined : heroOffsets.get(e.objectId);
        if (off !== undefined) {
          ctx.save();
          ctx.translate(off.dx, off.dy);
          draw(ctx, e);
          ctx.restore();
        } else draw(ctx, e);
      }
    stat.drawnEntries += shown.length;
    // A waving owner flag keeps the motion clock running (bead bzc.146).
    animatedInView ||= flagInView;
    // Path markers above the units of their row: drawn after the whole
    // foreground so a tree top never hides the route (HoMaM does the same).
    drawFlags(ctx);
    drawPath(ctx);
    if (chipCell !== null) drawChip(ctx, chipCell);
    const now = performance.now();
    drawTargets(ctx, now);
    drawFx(ctx, fx, now);
    if (explored !== null) {
      const putBack = cutOverFog(ctx, shown, ox * dpr, oy * dpr, scale);
      for (let cy = r0; cy <= r1; cy += 1)
        for (let cx = c0; cx <= c1; cx += 1) {
          const chunk = fogChunkAt(cx, cy);
          if (chunk.surface !== null)
            ctx.drawImage(chunk.surface, cx * CHUNK_PX, cy * CHUNK_PX);
        }
      putBack();
      // The fog as it was, fading out over the new fog (a reveal).
      const k = (now - fogFadeStart) / FOG_FADE_MS;
      if (fadingFog !== null && k < 1) {
        ctx.globalAlpha = Math.ceil((1 - k) * 4) / 4;
        for (let cy = r0; cy <= r1; cy += 1)
          for (let cx = c0; cx <= c1; cx += 1) {
            const chunk = fadingFog.get(chunkKey(cx, cy));
            if (chunk?.surface)
              ctx.drawImage(chunk.surface, cx * CHUNK_PX, cy * CHUNK_PX);
          }
        ctx.globalAlpha = 1;
        // What was in sight already stays whole; the rest fades in.
        if (fogFadeFrom !== null) putBack(fogFadeFrom);
      } else fadingFog = null;
    }
    if (leadFade !== null) {
      if (now - leadFade.start > LEAD_FADE_MS) leadFade = null;
      else drawLeadFade(ctx, leadFade, now);
    }
    drawLeads(ctx, leads);
    drawMarks(ctx);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    stat.lastFrameMs = performance.now() - t0;
  };

  const reportFrame = reportOnce("Drawing the map");
  let frameBroke = false;
  /**
   * A frame of an animation loop (bead bzc.314): one that fails is reported
   * and leaves the loop, the glide or the walk that asked for it going.
   */
  const renderFrame = (): void => {
    if (frameBroke) resetCanvas(canvas);
    frameBroke = true;
    try {
      render();
      frameBroke = false;
    } catch (error) {
      reportFrame(error);
    }
  };

  // ------------------------------------------------------------ input

  const input = new MapInput();
  const wheel = new WheelZoom();
  let lastTick = 0;
  let ticking = false;
  /** The camera glide in progress and the promise waiting on it. */
  let glide: (Glide & { resolve: () => void }) | null = null;

  const stopGlide = (): void => {
    const g = glide;
    glide = null;
    g?.resolve();
  };

  const tick = (now: number): void => {
    ticking = false;
    const dt =
      lastTick === 0 ? 1 / 60 : Math.min(0.05, (now - lastTick) / 1000);
    lastTick = now;
    const { vx, vy } = input.velocity(cssW, cssH, now);
    if (vx !== 0 || vy !== 0) {
      stopGlide();
      camX += (vx * dt) / zoom;
      camY += (vy * dt) / zoom;
      clampCamera();
      renderFrame();
    }
    if (!input.wantsTicks(cssW, cssH)) {
      lastTick = 0;
      return;
    }
    ticking = true;
    requestAnimationFrame(tick);
  };
  const startTicking = (): void => {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(tick);
  };

  const setHovered = (cell: Cell | null): void => {
    if (cell?.x === hovered?.x && cell?.y === hovered?.y) return;
    hovered = cell;
    hoverCallback?.(cell);
    requestRender();
  };

  /** Drops the gesture in progress and the hover (input off, blur). */
  const dropInput = (): void => {
    input.reset();
    setHovered(null);
  };

  /**
   * Fingers on the map (bead bzc.223): one pans as the mouse drags, two
   * pinch the zoom in steps as the wheel does. A finger shows no hover:
   * its tap hovers the cell it lifts from, then clicks it.
   */
  const touches = new Map<number, { x: number; y: number }>();
  const pinch = new PinchSteps();
  const spread = (): number => {
    const [a, b] = [...touches.values()];
    return a && b ? Math.hypot(a.x - b.x, a.y - b.y) : 0;
  };
  const onPinch = (): void => {
    const step = pinch.move(spread());
    if (step === 0 || !input.isEnabled()) return;
    const [a, b] = [...touches.values()];
    if (!a || !b) return;
    const index = ZOOM_STEPS.indexOf(zoom as (typeof ZOOM_STEPS)[number]);
    const next =
      ZOOM_STEPS[Math.max(0, Math.min(ZOOM_STEPS.length - 1, index + step))];
    if (next === undefined || next === zoom) return;
    stopGlide();
    view.setZoom(next, { sx: (a.x + b.x) / 2, sy: (a.y + b.y) / 2 });
  };
  const liftTouch = (id: number): void => {
    touches.delete(id);
    if (touches.size < 2) pinch.end();
  };

  const onPointerDown = (event: PointerEvent): void => {
    const touch = event.pointerType === "touch";
    if (touch) {
      // The first finger down: no other is on the glass, whatever release
      // went missing (a long press gives its finger to the card).
      if (event.isPrimary) {
        touches.clear();
        pinch.end();
      }
      touches.set(event.pointerId, { x: event.offsetX, y: event.offsetY });
      if (touches.size >= 2) {
        // A second finger: the press becomes a pinch (no pan, no tap).
        input.pointerUp();
        pinch.start(spread());
        stopGlide();
        return;
      }
    }
    // Only the left button acts; a right-click (or Control-click, the
    // Mac's right-click) inspects and never moves or plans (UI2-18).
    if (event.button !== 0 || event.ctrlKey) return;
    const slop = touch ? TOUCH_SLOP_PX : undefined;
    if (!input.pointerDown(event.offsetX, event.offsetY, camX, camY, slop))
      return;
    canvas.setPointerCapture(event.pointerId);
  };
  const onPointerMove = (event: PointerEvent): void => {
    const touch = event.pointerType === "touch";
    if (touch && touches.has(event.pointerId)) {
      touches.set(event.pointerId, { x: event.offsetX, y: event.offsetY });
      if (pinch.active()) {
        onPinch();
        return;
      }
    }
    const out = input.pointerMove(event.offsetX, event.offsetY, zoom);
    if (out.kind === "pan") {
      stopGlide();
      camX = out.camX;
      camY = out.camY;
      clampCamera();
      requestRender();
    } else if (out.kind === "hover" && !touch) {
      setHovered(view.pickCell(out.x, out.y));
      startTicking();
    }
  };
  const onPointerUp = (event: PointerEvent): void => {
    const touch = event.pointerType === "touch";
    if (touch) liftTouch(event.pointerId);
    // Settle the press before releasing the capture (lostpointercapture
    // drops a drag in progress).
    const click = input.pointerUp();
    if (canvas.hasPointerCapture(event.pointerId))
      canvas.releasePointerCapture(event.pointerId);
    // A finger leaves no pointer resting at an edge to scroll the map.
    if (touch) input.pointerLeave();
    if (!click) return;
    const cell = view.pickCell(event.offsetX, event.offsetY);
    if (cell === null) return;
    // A tap shows what a hover shows (the cell's card, the status line),
    // even on the cell tapped before, then clicks.
    if (touch) {
      hovered = cell;
      hoverCallback?.(cell);
      requestRender();
    }
    clickCallback?.(cell, event);
  };
  const onPointerCancel = (event: PointerEvent): void => {
    if (event.pointerType === "touch") liftTouch(event.pointerId);
    input.pointerUp();
    input.pointerLeave();
  };
  const onPointerLeave = (event: PointerEvent): void => {
    input.pointerLeave();
    // A lifted finger leaves the map: what its tap showed stays.
    if (event.pointerType !== "touch") setHovered(null);
  };
  const onWheel = (event: WheelEvent): void => {
    event.preventDefault();
    if (!input.isEnabled()) return;
    const step = wheel.push(event.deltaY, event.deltaMode, performance.now());
    if (step === 0) return;
    const index = ZOOM_STEPS.indexOf(zoom as (typeof ZOOM_STEPS)[number]);
    const next =
      ZOOM_STEPS[Math.max(0, Math.min(ZOOM_STEPS.length - 1, index + step))];
    if (next !== undefined && next !== zoom) {
      stopGlide();
      view.setZoom(next, { sx: event.offsetX, sy: event.offsetY });
    }
  };
  /** Arrow keys pan only the map on screen, never under a text field. */
  const onKeyDown = (event: KeyboardEvent): void => {
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    const target = event.target;
    if (
      target instanceof HTMLInputElement ||
      target instanceof HTMLTextAreaElement ||
      target instanceof HTMLSelectElement ||
      (target instanceof HTMLElement && target.isContentEditable)
    )
      return;
    if (!canvas.isConnected || canvas.offsetParent === null) return;
    if (!input.keyDown(event.key)) return;
    event.preventDefault();
    startTicking();
  };
  const onKeyUp = (event: KeyboardEvent): void => {
    input.keyUp(event.key);
  };
  const onBlur = (): void => dropInput();
  const onResize = (): void => view.resize();

  canvas.addEventListener("pointerdown", onPointerDown);
  canvas.addEventListener("pointermove", onPointerMove);
  canvas.addEventListener("pointerup", onPointerUp);
  canvas.addEventListener("pointercancel", onPointerCancel);
  canvas.addEventListener("lostpointercapture", onPointerCancel);
  canvas.addEventListener("pointerleave", onPointerLeave);
  canvas.addEventListener("wheel", onWheel, { passive: false });
  window.addEventListener("keydown", onKeyDown);
  window.addEventListener("keyup", onKeyUp);
  window.addEventListener("blur", onBlur);
  window.addEventListener("resize", onResize);

  const view: MapView = {
    setMap(next) {
      map = next;
      objects = next.objects;
      setDecorationLists(mapDecorations(next));
      currents = currentCells(next.currents);
      explored = null;
      fogChunks.clear();
      fadingFog = null;
      rebuildTerrain();
      rebuildForeground();
      camX = (next.width * CELL) / 2;
      camY = (next.height * CELL) / 2;
      clampCamera();
      requestRender();
    },
    setExplored(mask) {
      if (map === null) return;
      const was = explored;
      const fadeFrom = (): void => {
        fogFadeFrom = was;
        fogFadeStart = performance.now();
      };
      if (mask === null) {
        if (explored === null) return;
        explored = null;
      } else {
        const next = new Uint8Array(map.width * map.height);
        for (let i = 0; i < next.length; i += 1) next[i] = mask[i] ? 1 : 0;
        // Unchanged: keep the cached fog (and start no fade).
        if (explored !== null && next.every((v, i) => v === explored?.[i]))
          return;
        explored = next;
      }
      if (was !== null && explored !== null) {
        // Only the fog chunks within a cell of a revealed (or hidden) cell
        // change (a fog pixel reads its cell and the eight round it); only
        // those are built again and fade (bead xaj.31).
        const { width, height } = map;
        const stale = new Set<string>();
        for (let i = 0; i < explored.length; i += 1) {
          if (explored[i] === was[i]) continue;
          const x = i % width;
          const y = Math.floor(i / width);
          for (
            let yy = Math.max(0, y - 1);
            yy <= Math.min(height - 1, y + 1);
            yy += 1
          )
            for (
              let xx = Math.max(0, x - 1);
              xx <= Math.min(width - 1, x + 1);
              xx += 1
            )
              stale.add(
                chunkKey(
                  Math.floor(xx / CHUNK_CELLS),
                  Math.floor(yy / CHUNK_CELLS),
                ),
              );
        }
        const fading = new Map<string, Chunk>();
        for (const key of stale) {
          const chunk = fogChunks.get(key);
          if (chunk === undefined) continue;
          fading.set(key, chunk);
          fogChunks.delete(key);
        }
        if (fogFade && fading.size > 0) {
          fadingFog = fading;
          fadeFrom();
          animate();
        }
      } else if (fogFade && fogChunks.size > 0) {
        fadingFog = fogChunks;
        fadeFrom();
        fogChunks = new Map();
        animate();
      } else fogChunks.clear();
      requestRender();
    },
    setObjects(next) {
      // The terrain stays as it is: it reads only the map (bead bzc.106).
      objects = next;
      rebuildForeground();
      requestRender();
    },
    setDecorations(next) {
      const was = decorationBodies;
      setDecorationLists(next);
      // Paint the boxes of the decorations gone and new again.
      markChunks(
        [...was, ...decorationBodies].map((e) => ({
          x0: e.x0,
          y0: e.y0,
          x1: e.x1,
          y1: e.y1,
        })),
      );
      requestRender();
    },
    setHeroes(next) {
      heroes = next;
      rebuildForeground();
      requestRender();
    },
    setShips(next) {
      ships = next;
      rebuildForeground();
      requestRender();
    },
    setFlags(next) {
      const sig = next
        .map((f) => `${f.objectId ?? ""}@${f.x},${f.y}:${f.colour}`)
        .join("|");
      flags = next;
      if (sig === flagsSig) return;
      flagsSig = sig;
      rebuildForeground();
      requestRender();
    },
    setPathPreview(steps, from) {
      path = steps === null ? null : pathMarkers(steps, from ?? null);
      requestRender();
    },
    setSelected(cell) {
      selected = cell;
      requestRender();
    },
    setMarks(cells) {
      if (
        cells.length === marks.length &&
        cells.every((c, i) => c.x === marks[i]?.x && c.y === marks[i]?.y)
      )
        return;
      marks = [...cells];
      requestRender();
    },
    setLeads(next, dug = [], still = false) {
      if (next.length + leads.length + dug.length + holes.length === 0) return;
      // Only a hole rules places out; another map or player only shows.
      const fade =
        still || dug.length !== holes.length + 1
          ? null
          : ruledOut(leads, next, dug, performance.now());
      leads = next;
      holes = dug;
      if (fade !== null) {
        leadFade = fade;
        animate();
      }
      requestRender();
    },
    drawLand(area, shown) {
      const surface = createSurface(area.w * CELL, area.h * CELL);
      if (map === null) return surface;
      const ctx = context2d(surface);
      const x0 = area.x * CELL;
      const y0 = area.y * CELL;
      const x1 = x0 + area.w * CELL;
      const y1 = y0 + area.h * CELL;
      ctx.translate(-x0, -y0);
      const last = (side: number): number => Math.ceil(side / CHUNK_CELLS) - 1;
      const from = (v: number): number => Math.max(0, Math.floor(v / CHUNK_PX));
      const to = (v: number, side: number): number =>
        Math.min(last(side), Math.floor((v - 1) / CHUNK_PX));
      for (let cy = from(y0); cy <= to(y1, map.height); cy += 1)
        for (let cx = from(x0); cx <= to(x1, map.width); cx += 1) {
          const chunk = chunkAt(cx, cy);
          if (chunk.surface !== null)
            ctx.drawImage(chunk.surface, cx * CHUNK_PX, cy * CHUNK_PX);
        }
      const entries = [
        ...terrainForeground,
        ...objectEntries(shown, groundOf(map)),
      ]
        .filter((e) => e.x1 > x0 && e.x0 < x1 && e.y1 > y0 && e.y0 < y1)
        .sort(compareEntries);
      for (const draw of [drawShadows, drawSprites])
        for (const e of entries) draw(ctx, e);
      return surface;
    },
    setTargetCells(cells) {
      targets = cells === null ? null : [...cells];
      // The pulse keeps the frame loop running while targets glow.
      if (targets !== null) animate();
      requestRender();
    },
    setZoom(next, anchor) {
      if (!(ZOOM_STEPS as readonly number[]).includes(next)) return;
      const at = anchor ?? { sx: cssW / 2, sy: cssH / 2 };
      const before = screenToWorld(at.sx, at.sy);
      zoom = next;
      // Keep the world point under the anchor where it was.
      camX = before.wx - (at.sx - cssW / 2) / zoom;
      camY = before.wy - (at.sy - cssH / 2) / zoom;
      clampCamera();
      requestRender();
    },
    getZoom: () => zoom,
    centerOn(x, y) {
      stopGlide();
      camX = x * CELL + CELL / 2;
      camY = y * CELL + CELL / 2;
      clampCamera();
      requestRender();
    },
    glideTo(x, y, still = false) {
      stopGlide();
      const from = { x: camX, y: camY };
      camX = x * CELL + CELL / 2;
      camY = y * CELL + CELL / 2;
      clampCamera();
      const to = { x: camX, y: camY };
      const ms = glideMs(Math.hypot(to.x - from.x, to.y - from.y) * zoom);
      if (still || ms === 0) {
        requestRender();
        return Promise.resolve();
      }
      camX = from.x;
      camY = from.y;
      return new Promise<void>((resolve) => {
        const mine = { from, to, t0: 0, ms, resolve };
        glide = mine;
        // The glide's own clock: a slow frame (chunks built on the way)
        // advances it by at most GLIDE_FRAME_MS, so the camera never jumps.
        let clock = 0;
        let last = performance.now();
        const step = (): void => {
          if (glide !== mine) return;
          const now = performance.now();
          clock += Math.min(GLIDE_FRAME_MS, now - last);
          last = now;
          const at = glideAt(mine, clock);
          camX = at.x;
          camY = at.y;
          renderFrame();
          if (at.done) stopGlide();
          else requestAnimationFrame(step);
        };
        requestAnimationFrame(step);
      });
    },
    setInputEnabled(on) {
      if (on === input.isEnabled()) return;
      input.setEnabled(on);
      if (!on) dropInput();
    },
    cellToScreen(x, y) {
      const { ox, oy } = origin();
      return {
        x: ox + (x * CELL + CELL / 2) * zoom,
        y: oy + (y * CELL + CELL / 2) * zoom,
      };
    },
    screenToCell(sx, sy) {
      if (map === null) return null;
      const { wx, wy } = screenToWorld(sx, sy);
      const x = Math.floor(wx / CELL);
      const y = Math.floor(wy / CELL);
      return x >= 0 && y >= 0 && x < map.width && y < map.height
        ? { x, y }
        : null;
    },
    pickCell(sx, sy) {
      if (map === null) return null;
      const own = view.screenToCell(sx, sy);
      if (
        own !== null &&
        isExplored(own.x, own.y) &&
        (heroes.some((h) => h.x === own.x && h.y === own.y) ||
          objects.some(
            (o) =>
              o.kind !== "hero-start" &&
              o.kind !== "buried" &&
              objectCells(o).some(([x, y]) => x === own.x && y === own.y),
          ))
      )
        return own;
      const { wx, wy } = screenToWorld(sx, sy);
      const over = raisedOver(foreground, wx, wy, (s) => opaqueAt(s, wx, wy));
      return over === undefined || !visibleEntry(over)
        ? own
        : { x: over.col, y: over.row };
    },
    onHover(callback) {
      hoverCallback = callback;
    },
    onClick(callback) {
      clickCallback = callback;
    },
    render,
    prebuild() {
      if (map === null) return;
      for (let cy = 0; cy < Math.ceil(map.height / CHUNK_CELLS); cy += 1)
        for (let cx = 0; cx < Math.ceil(map.width / CHUNK_CELLS); cx += 1) {
          chunkAt(cx, cy);
          if (explored !== null) fogChunkAt(cx, cy);
        }
    },
    resize() {
      dpr = window.devicePixelRatio || 1;
      cssW = Math.max(1, canvas.clientWidth);
      cssH = Math.max(1, canvas.clientHeight);
      canvas.width = Math.round(cssW * dpr);
      canvas.height = Math.round(cssH * dpr);
      clampCamera();
      requestRender();
    },
    stats: () => ({ ...stat }),
    walkHero(id, from, to, ms, still = false) {
      if (still || ms <= 0) {
        heroOffsets.delete(id);
        return new Promise((r) => setTimeout(r, Math.max(0, ms)));
      }
      stopGlide();
      const dx0 = (from.x - to.x) * CELL;
      // Up onto a doorstep or down from it, the seat changes on the way.
      const hero = heroes.find((h) => h.id === id);
      const rise =
        hero === undefined ? 0 : liftAt(hero, to) - liftAt(hero, from);
      const dy0 = (from.y - to.y) * CELL + rise;
      const t0 = performance.now();
      heroOffsets.set(id, { dx: dx0, dy: dy0 });
      animate();
      return new Promise((resolve) => {
        const step = (): void => {
          const k = Math.min(1, (performance.now() - t0) / ms);
          const bob = Math.round(Math.abs(Math.sin(Math.PI * k)) * 3);
          heroOffsets.set(id, {
            dx: Math.round(dx0 * (1 - k)),
            dy: Math.round(dy0 * (1 - k)) - bob,
          });
          // The camera glides with the hero.
          camX = (to.x + (from.x - to.x) * (1 - k)) * CELL + CELL / 2;
          camY = (to.y + (from.y - to.y) * (1 - k)) * CELL + CELL / 2;
          clampCamera();
          if (k < 1) requestAnimationFrame(step);
          else {
            heroOffsets.delete(id);
            resolve();
          }
        };
        requestAnimationFrame(step);
      });
    },
    spawnFx(fn) {
      fn(fx, { now: performance.now() });
      animate();
    },
    flagPoint(x, y) {
      const obj = objects.find((o) => o.x === x && o.y === y);
      const building =
        obj === undefined ? undefined : objectEntries([obj], groundOf(map))[0];
      const flag =
        building === undefined
          ? null
          : ownerFlagEntry(building, "#000000", `${x},${y}`);
      const s = flag?.sprites[0];
      if (s === undefined) return null;
      return { x: s.dx + OWNER_FLAG.w / 2 + 2, y: s.dy + 10 };
    },
    raiseFlag(x, y) {
      flagRaises.set(`${x},${y}`, performance.now());
      animate();
    },
    setFogFade(on) {
      fogFade = on;
      if (!on) fadingFog = null;
    },
    heroLift(id) {
      const hero = heroes.find((h) => h.id === id);
      return hero === undefined ? 0 : liftAt(hero, hero);
    },
    cellCentre: (x, y) => ({ x: x * CELL + CELL / 2, y: y * CELL + CELL / 2 }),
    setTerrainMotion(on) {
      if (on === motionOn) return;
      motionOn = on;
      if (on) {
        motionEpoch = performance.now();
        animatedInView = true;
        if (motionLoopId === 0)
          motionLoopId = requestAnimationFrame(motionTick);
      } else if (motionLoopId !== 0) {
        cancelAnimationFrame(motionLoopId);
        motionLoopId = 0;
      }
      requestRender();
    },
    destroy() {
      motionOn = false;
      if (motionLoopId !== 0) cancelAnimationFrame(motionLoopId);
      canvas.removeEventListener("pointerdown", onPointerDown);
      canvas.removeEventListener("pointermove", onPointerMove);
      canvas.removeEventListener("pointerup", onPointerUp);
      canvas.removeEventListener("pointercancel", onPointerCancel);
      canvas.removeEventListener("lostpointercapture", onPointerCancel);
      canvas.removeEventListener("pointerleave", onPointerLeave);
      canvas.removeEventListener("wheel", onWheel);
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      window.removeEventListener("blur", onBlur);
      stopGlide();
      window.removeEventListener("resize", onResize);
      chunks.clear();
      patches.clear();
      fogChunks.clear();
    },
  };
  view.resize();
  return view;
}
