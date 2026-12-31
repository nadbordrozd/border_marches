/**
 * What the battle canvas shows at one moment: units where the animation has
 * put them (not necessarily where the engine state has them yet), the
 * overlays of the player's hover, and short-lived effects. The renderer
 * draws a Scene; the animator and the screen change it.
 */

import { isAlive } from "../../core/battle/index.ts";
import type {
  BattleSide,
  BattleStack,
  BattleState,
  Hex,
  StackId,
} from "../../core/battle/index.ts";
import { FxField } from "../fx/field.ts";
import { feetPoint } from "./geometry.ts";
import type { Point } from "./geometry.ts";
import {
  conditionPips,
  groundMarks,
  linkLines,
  shellMarks,
} from "./grammar-view.ts";
import type {
  ConditionPip,
  GroundMark,
  LinkLine,
  ShellMark,
} from "./grammar-view.ts";
import { siegeView } from "./siege.ts";
import type { SiegeView } from "./siege.ts";

export interface UnitView {
  readonly id: StackId;
  /** The side it fights for now (a Turned stack changes colour). */
  side: BattleSide;
  readonly creatureId: string;
  /** Feet position in stage pixels. */
  x: number;
  y: number;
  /** The hex it last rested on: its marks are placed for it (tags.ts). */
  home: Hex;
  count: number;
  /** 0..1; dying units fade out. */
  alpha: number;
  /** Red hit flash, 0..1. */
  flash: number;
  /** Conditions in list order, drawn as badges beside the count. */
  pips: ConditionPip[];
  defending: boolean;
  visible: boolean;
  /** Height factor, 0..1: a falling stack collapses, a rising one grows. */
  squash: number;
  /** Pixels above the ground (Launched arcs); the shadow stays below. */
  lift: number;
  /**
   * A coloured glow over the sprite (bead bzc.208): gold as a buff lands,
   * violet for a debuff, the school's colour on a caster; `glowK` 0..1.
   */
  glow?: string | undefined;
  glowK?: number | undefined;
  /**
   * Which way the stack looks (bead bzc.207): toward the enemy's side at
   * rest ({@link homeFacing}); the animator turns it toward the hex it
   * walks to, the stack it strikes or shoots and its spell's target, and
   * the end of the action turns it back.
   */
  facing: Facing;
}

/** Left or right on the battlefield; the renderer mirrors to match. */
export type Facing = "left" | "right";

/**
 * The facing of a stack at rest: attackers (on the left) look right,
 * defenders (on the right) look left, so the two lines face each other. A
 * Turned stack faces the way of the side it fights for now.
 */
export function homeFacing(side: BattleSide): Facing {
  return side === "attacker" ? "right" : "left";
}

/**
 * Turns a stack toward stage x `x`; a target straight above or below
 * (within a pixel) leaves its facing as it is.
 */
export function faceToward(u: UnitView, x: number): void {
  if (x > u.x + 1) u.facing = "right";
  else if (x < u.x - 1) u.facing = "left";
}

/** A condition icon popping on (landed) or fading off (expired). */
export interface Badge {
  readonly stackId: StackId;
  /** The condition kind, whose icon pops. */
  readonly kind: string;
  readonly bane: boolean;
  readonly mode: "land" | "expire";
  readonly t0: number;
  readonly life: number;
}

/** A banner across the top of the field (the hero's Command, an item). */
export interface Banner {
  readonly text: string;
  readonly sub: string;
  readonly side: BattleSide;
  readonly color: string;
  readonly t0: number;
  readonly life: number;
}

export interface FloatText {
  readonly text: string;
  readonly color: string;
  readonly x: number;
  readonly y: number;
  /** Start time and life in ms (scene clock). */
  readonly t0: number;
  readonly life: number;
  readonly big: boolean;
  /** Reduced motion: shown in place, no rise. */
  readonly still?: boolean;
}

export interface Projectile {
  readonly from: Point;
  readonly to: Point;
  /** 0..1 progress, driven by the animator. */
  t: number;
  readonly color: string;
}

export interface Poof {
  readonly x: number;
  readonly y: number;
  readonly t0: number;
  readonly life: number;
}

export type HexMark =
  | "reachable"
  | "path"
  | "move-target"
  | "attack-from"
  | "target"
  | "target-blocked"
  | "inspect"
  /** A valid target of the act being aimed. */
  | "act-valid"
  /** The valid target under the pointer. */
  | "act-hover"
  /** A legal target the spell would change nothing on (muted). */
  | "act-noeffect"
  /** A target already chosen. */
  | "chosen"
  /** Where Hit and Run may step after the attack. */
  | "after"
  /** A linked partner under the pointer: swap with it. */
  | "swap";

/** A short label drawn on a hex (the order of chosen targets). */
export interface HexLabel {
  readonly hex: Hex;
  readonly text: string;
}

export interface Overlay {
  /** Hex index -> mark; drawn in this order of precedence by the renderer. */
  readonly marks: ReadonlyMap<number, HexMark>;
  /** Hex of the stack whose turn it is, or null. */
  readonly active: Hex | null;
  /** Hex index of an attack target and the side the blow comes from. */
  readonly strike: { readonly from: Hex; readonly target: Hex } | null;
  /** An area effect's hexes, drawn as one dashed outline. */
  readonly area?: readonly Hex[];
  /** Linked partners the active stack may swap with (a badge on each). */
  readonly swaps?: readonly Hex[];
  readonly labels?: readonly HexLabel[];
  /**
   * Targeting (bead bzc.47): the hexes and stacks that may be chosen. The
   * stacks get a pulsing ring at their feet; with `dim`, every other hex
   * and stack is darkened.
   */
  readonly focus?: TargetFocus;
}

export interface TargetFocus {
  /** Hex indices that stay lit. */
  readonly hexes: ReadonlySet<number>;
  /** Stacks that may be chosen (ringed) or are chosen (lit). */
  readonly stacks: ReadonlySet<StackId>;
  /** Stacks ringed as valid targets (a subset of `stacks`). */
  readonly ringed: ReadonlySet<StackId>;
  /** Darken everything else. */
  readonly dim: boolean;
}

/** The small picture of what an enemy is about to do to someone. */
export type IntentMark = "attack" | "shoot" | "act";

/**
 * What an enemy stack would do now (RULES_V2 1.13): a small mark on the
 * field when it strikes, shoots or casts, none when it only moves, waits or
 * misses its turn; the words show when the stack is pointed at (bead
 * bzc.321.6).
 */
export interface IntentBadge {
  readonly stackId: StackId;
  readonly target: StackId | null;
  readonly text: string;
  readonly mark: IntentMark | null;
}

export interface Scene {
  readonly units: Map<StackId, UnitView>;
  /** Links drawn as lines from near end to far end. */
  links: LinkLine[];
  /** Non-blocking ground features, tinted on their hexes. */
  ground: GroundMark[];
  /** Mortar shells in the air, marked on their target hexes. */
  shells: ShellMark[];
  /** Enemy intents; empty while animating. */
  intents: IntentBadge[];
  overlay: Overlay;
  texts: FloatText[];
  projectiles: Projectile[];
  poofs: Poof[];
  /** Scene clock in ms, advanced by the screen each frame. */
  now: number;
  /** Round banner. */
  round: number;
  /** Pixel effects (bead bzc.26). */
  readonly fx: FxField;
  badges: Badge[];
  banners: Banner[];
  /** Reduced motion: no pulses, sparkles or idle motion. */
  reduced: boolean;
  /** Ground icons growing in: hex index -> start time (scene clock). */
  groundGrow: Map<number, number>;
  /** A siege's walls, moat, towers and catapult (bead bzc.256), or null. */
  siege: SiegeView | null;
}

export const EMPTY_OVERLAY: Overlay = {
  marks: new Map(),
  active: null,
  strike: null,
};

export function createScene(state: BattleState): Scene {
  const scene: Scene = {
    units: new Map(),
    links: [],
    ground: [],
    shells: [],
    intents: [],
    overlay: EMPTY_OVERLAY,
    texts: [],
    projectiles: [],
    poofs: [],
    now: 0,
    round: state.round,
    fx: new FxField(),
    badges: [],
    banners: [],
    reduced: false,
    groundGrow: new Map(),
    siege: null,
  };
  syncScene(scene, state);
  return scene;
}

/**
 * Whether a called or raised stack stands on after its army has fallen: the
 * battle is over without it, and it goes with the last of them (bead
 * bzc.321.27).
 */
function leftBehind(state: BattleState, s: BattleStack): boolean {
  return (
    state.endReason === "eliminated" &&
    s.summoned === true &&
    s.owner !== state.winner
  );
}

/** Puts every unit exactly where the engine state has it. */
export function syncScene(scene: Scene, state: BattleState): void {
  for (const s of state.stacks) {
    const p = feetPoint(s.hex);
    const prev = scene.units.get(s.id);
    const view: UnitView = prev ?? {
      id: s.id,
      side: s.side,
      creatureId: s.creature.id,
      x: p.x,
      y: p.y,
      home: s.hex,
      count: s.count,
      alpha: 1,
      flash: 0,
      pips: [],
      defending: false,
      visible: true,
      squash: 1,
      lift: 0,
      facing: homeFacing(s.side),
    };
    view.x = p.x;
    view.y = p.y;
    view.home = s.hex;
    view.count = s.count;
    view.alpha = 1;
    view.flash = 0;
    view.squash = 1;
    view.lift = 0;
    view.glowK = 0;
    view.visible = isAlive(s) && !leftBehind(state, s);
    view.pips = conditionPips(state, s.id);
    view.side = s.side;
    view.facing = homeFacing(s.side);
    view.defending = s.defending;
    scene.units.set(s.id, view);
  }
  scene.links = linkLines(state);
  scene.ground = groundMarks(state);
  scene.shells = shellMarks(state);
  scene.round = state.round;
  scene.siege = siegeView(state, scene.siege);
}

/**
 * The view of a stack that appears mid-batch (a summon), created hidden so
 * the animator can fade it in. Returns the existing view when there is one.
 */
export function ensureUnit(
  scene: Scene,
  state: BattleState,
  id: StackId,
): UnitView | undefined {
  const have = scene.units.get(id);
  if (have) return have;
  const s = state.stacks.find((x) => x.id === id);
  if (!s) return undefined;
  const p = feetPoint(s.hex);
  const view: UnitView = {
    id: s.id,
    side: s.side,
    creatureId: s.creature.id,
    x: p.x,
    y: p.y,
    home: s.hex,
    count: s.count,
    alpha: 0,
    flash: 0,
    pips: [],
    defending: false,
    visible: true,
    squash: 1,
    lift: 0,
    facing: homeFacing(s.side),
  };
  scene.units.set(id, view);
  return view;
}

/** Drops finished effects. */
export function pruneEffects(scene: Scene): void {
  scene.texts = scene.texts.filter((t) => scene.now - t.t0 < t.life);
  scene.poofs = scene.poofs.filter((p) => scene.now - p.t0 < p.life);
  scene.badges = scene.badges.filter((b) => scene.now - b.t0 < b.life);
  scene.banners = scene.banners.filter((b) => scene.now - b.t0 < b.life);
  scene.fx.prune(scene.now);
}
