/**
 * Where a stack's small marks go: its count, its condition badges, the mark
 * of what an enemy is about to do and the swap badge (bead
 * border_marches-bzc.321.6). They are drawn over every sprite, so each one
 * stays inside its own stack's hex and off every head, its own stack's and
 * the neighbours', whose sprites stand up into the hex.
 *
 * Every mark has a place it likes (the count at the front foot, as in
 * Heroes III; the badges at the back foot; an enemy's plan before its
 * chest) and takes the nearest one that is free. The places are worked out
 * for the hexes the stacks rest on and kept as offsets from the feet, so a
 * walking stack carries its marks along and nothing jumps on the way.
 * Pure: unit tested, and asked again by the crowded-battle browser check.
 */

import type { BattleSide, Hex, StackId } from "../../core/battle/index.ts";
import { hexIndex } from "../../core/battle/index.ts";
import { unitArt } from "../../assets/unit-art.ts";
import { UNIT_HEADS } from "../../assets/unit-heads.ts";
import { UNIT_OPAQUE_TOP } from "../../assets/unit-tops.ts";
import {
  FEET_BELOW_CENTER,
  HEX_SIZE,
  HEX_W,
  feetPoint,
  hexToStage,
} from "./geometry.ts";
import { BADGE_SIZE, badgeRowWidth } from "./grammar-view.ts";
import type { ConditionPip } from "./grammar-view.ts";
import { homeFacing } from "./scene.ts";
import type { Scene } from "./scene.ts";

/** A box in stage pixels; for a mark, `x` and `y` are offsets from the feet. */
export interface TagBox {
  readonly x: number;
  readonly y: number;
  readonly w: number;
  readonly h: number;
}

/** The marks of one stack (null: it has none of that kind). */
export interface UnitTags {
  readonly chip: TagBox | null;
  readonly badges: TagBox | null;
  readonly intent: TagBox | null;
  readonly swap: TagBox | null;
}

/** What the layout needs to know of a stack. */
export interface TagUnit {
  readonly id: StackId;
  readonly creatureId: string;
  readonly side: BattleSide;
  /** The hex it rests on. */
  readonly home: Hex;
  readonly count: number;
  readonly defending: boolean;
  readonly pips: readonly ConditionPip[];
  /** An enemy whose plan shows as a mark. */
  readonly intent: boolean;
  /** A linked partner the active stack may swap with. */
  readonly swap: boolean;
}

export const CHIP_H = 15;
/** The Defend shield's width, left of the number inside the chip. */
export const DEFEND_W = 12;
/** The plan mark and the swap badge are square. */
export const INTENT_SIZE = 15;
export const SWAP_SIZE = 17;

/** The count chip's width for a number (12 px bold Verdana digits). */
export function chipWidth(count: number, defending: boolean): number {
  const digits = String(count).length;
  return Math.max(20, Math.ceil(digits * 8.6) + 7) + (defending ? DEFEND_W : 0);
}

/** The head of a stack standing with its feet at (x, y), in stage pixels. */
export function headBox(
  creatureId: string,
  facing: "left" | "right",
  x: number,
  y: number,
): TagBox {
  const art = unitArt(creatureId);
  const mid = (art.feet.footLeft + art.feet.footRight) / 2;
  const [l, t, r, b] = UNIT_HEADS[art.key] ?? [
    mid - 11,
    UNIT_OPAQUE_TOP[art.key] ?? 0,
    mid + 11,
    (UNIT_OPAQUE_TOP[art.key] ?? 0) + 24,
  ];
  return {
    x: facing === "right" ? x - mid + l : x + mid - r,
    y: y - art.feet.contactY + t,
    w: r - l,
    h: b - t,
  };
}

/** The shared area of two boxes, in square pixels. */
export function sharedArea(a: TagBox, b: TagBox): number {
  const w = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x);
  const h = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y);
  return w > 0 && h > 0 ? w * h : 0;
}

/** Whether an offset from a hex's centre is in the hex, `slack` px wider. */
function inHex(dx: number, dy: number, slack: number): boolean {
  const ax = Math.abs(dx);
  return (
    ax <= HEX_W / 2 + slack &&
    Math.abs(dy) <= HEX_SIZE - (ax / (HEX_W / 2)) * (HEX_SIZE / 2) + slack
  );
}

/** Cost of a square pixel of a mark on a head, and on another mark. */
const ON_OTHER_HEAD = 30;
const ON_OWN_HEAD = 15;
/** And on another's hood, hair or helmet: this far round its face. */
const ROUND_HEAD = 7;
const ON_ROUND_HEAD = 0.5;
const ON_MARK = 40;
/** Cost of a pixel away from the place a mark likes. */
const AWAY = 1;
const STEP = 2;
/**
 * How far over its hex's edge a corner of a mark may stand, tried in turn: a
 * little first; more only when nothing else is free, or for a number too
 * long to fit between a hex's slanted sides.
 */
const SLACKS = [3, 5, 8, 14] as const;
/** The last of them is for a mark that fits no other way. */
const LAST_SLACK = SLACKS.length - 1;
/** More than any way inside a hex costs: the mark lies on something. */
const COVERS = 220;

/**
 * The best place for a `w` x `h` mark in the hex centred on `c`: its box
 * inside the hex, off the heads and the marks already placed, as near as
 * can be to its liked centre (an offset from `c`).
 */
function place(
  c: { readonly x: number; readonly y: number },
  w: number,
  h: number,
  liked: readonly [number, number],
  ownHead: TagBox,
  heads: readonly TagBox[],
  marks: readonly TagBox[],
): TagBox & { readonly cost: number } {
  let best: (TagBox & { cost: number }) | null = null;
  let least = Infinity;
  for (const [i, slack] of SLACKS.entries()) {
    if (i === LAST_SLACK && best !== null) break;
    for (let y = -HEX_SIZE; y + h <= HEX_SIZE + slack; y += STEP) {
      for (let x = -HEX_W / 2 - slack; x + w <= HEX_W / 2 + slack; x += STEP) {
        if (
          !inHex(x, y, slack) ||
          !inHex(x + w, y, slack) ||
          !inHex(x, y + h, slack) ||
          !inHex(x + w, y + h, slack)
        )
          continue;
        const box = { x: Math.round(c.x + x), y: Math.round(c.y + y), w, h };
        let cost =
          AWAY * Math.hypot(x + w / 2 - liked[0], y + h / 2 - liked[1]);
        // A pixel of air round a mark: its dark edge is drawn outside it.
        const wide = { x: box.x - 1, y: box.y - 1, w: w + 2, h: h + 2 };
        cost += ON_OWN_HEAD * sharedArea(wide, ownHead);
        for (const o of heads) {
          if (cost >= least) break;
          cost += ON_OTHER_HEAD * sharedArea(wide, o);
          cost +=
            ON_ROUND_HEAD *
            sharedArea(wide, {
              x: o.x - ROUND_HEAD,
              y: o.y - ROUND_HEAD,
              w: o.w + 2 * ROUND_HEAD,
              h: o.h + ROUND_HEAD,
            });
        }
        for (const o of marks) cost += ON_MARK * sharedArea(wide, o);
        if (cost < least) {
          least = cost;
          best = { ...box, cost };
        }
      }
    }
    if (least <= COVERS) break;
  }
  return (
    best ?? {
      x: Math.round(c.x - w / 2),
      y: Math.round(c.y + 14),
      w,
      h,
      cost: Infinity,
    }
  );
}

const NO_TAGS: UnitTags = {
  chip: null,
  badges: null,
  intent: null,
  swap: null,
};

/** A mark to place: its size (a second width is the narrow one). */
interface Wanted {
  readonly kind: keyof UnitTags;
  readonly widths: readonly number[];
  readonly h: number;
  readonly liked: readonly [number, number];
}

/** Every order of a few things, the given one first. */
function orders<T>(items: readonly T[]): T[][] {
  if (items.length < 2) return [[...items]];
  return items.flatMap((first, i) =>
    orders(items.filter((_, j) => j !== i)).map((rest) => [first, ...rest]),
  );
}

/** The marks of every stack, by id, as offsets from its feet. */
export function layoutTags(
  units: readonly TagUnit[],
): ReadonlyMap<StackId, UnitTags> {
  const heads = units.map((u) => {
    const f = feetPoint(u.home);
    return headBox(u.creatureId, homeFacing(u.side), f.x, f.y);
  });
  const out = new Map<StackId, UnitTags>();
  /** Every mark placed so far, of any stack. */
  const placed: TagBox[] = [];
  units.forEach((u, i) => {
    const c = hexToStage(u.home);
    const front = homeFacing(u.side) === "right" ? 1 : -1;
    const own = heads[i] as TagBox;
    const near = heads.filter(
      (b, j) =>
        j !== i &&
        b.x < c.x + 40 &&
        b.x + b.w > c.x - 40 &&
        b.y < c.y + 40 &&
        b.y + b.h > c.y - 40,
    );
    const row = badgeRowWidth(u.pips);
    const wanted: Wanted[] = [];
    if (u.count > 0)
      wanted.push({
        kind: "chip",
        widths: [chipWidth(u.count, u.defending)],
        h: CHIP_H,
        liked: [front * 14, 15],
      });
    if (u.count > 0 && row > 0)
      wanted.push({
        kind: "badges",
        widths: [row, badgeRowWidth(u.pips, 1)],
        h: BADGE_SIZE,
        liked: [-front * 14, 13],
      });
    if (u.intent)
      wanted.push({
        kind: "intent",
        widths: [INTENT_SIZE],
        h: INTENT_SIZE,
        liked: [front * 19, -8],
      });
    if (u.swap)
      wanted.push({
        kind: "swap",
        widths: [SWAP_SIZE],
        h: SWAP_SIZE,
        liked: [-front * 18, -8],
      });
    // The count first, then the rest; where that leaves one without a free
    // place, whichever order serves them all best.
    const about = placed.filter(
      (b) => Math.abs(b.x - c.x) < 80 && Math.abs(b.y - c.y) < 70,
    );
    let best = { cost: Infinity, tags: NO_TAGS, marks: [] as TagBox[] };
    for (const order of orders(wanted)) {
      const marks = [...about];
      const tags: { -readonly [K in keyof UnitTags]: UnitTags[K] } = {
        ...NO_TAGS,
      };
      let total = 0;
      let covers = false;
      for (const { kind, widths, h, liked } of order) {
        const [wide = 0, narrow = wide] = widths;
        let box = place(c, wide, h, liked, own, near, marks);
        if (narrow < wide && box.cost > COVERS) {
          const small = place(c, narrow, h, liked, own, near, marks);
          if (small.cost < box.cost) box = small;
        }
        marks.push(box);
        total += box.cost;
        covers ||= box.cost > COVERS;
        tags[kind] = {
          x: box.x - c.x,
          y: box.y - c.y - FEET_BELOW_CENTER,
          w: box.w,
          h,
        };
      }
      if (total < best.cost) best = { cost: total, tags, marks };
      if (!covers) break;
    }
    out.set(u.id, best.tags);
    placed.push(...best.marks.slice(about.length));
  });
  return out;
}

const kept = new WeakMap<
  Scene,
  { key: string; tags: ReadonlyMap<StackId, UnitTags> }
>();

/** The marks of a scene's stacks, worked out again only when they change. */
export function sceneTags(scene: Scene): ReadonlyMap<StackId, UnitTags> {
  const planned = new Set(
    scene.intents.filter((x) => x.mark !== null).map((x) => x.stackId),
  );
  const swaps = new Set((scene.overlay.swaps ?? []).map(hexIndex));
  const units: TagUnit[] = [];
  let key = "";
  for (const u of scene.units.values()) {
    if (!u.visible) continue;
    const t: TagUnit = {
      id: u.id,
      creatureId: u.creatureId,
      side: u.side,
      home: u.home,
      count: u.count,
      defending: u.defending,
      pips: u.pips,
      intent: planned.has(u.id),
      swap: swaps.has(hexIndex(u.home)),
    };
    units.push(t);
    key += `${t.id},${t.side},${hexIndex(t.home)},${t.count > 0 ? chipWidth(t.count, t.defending) : 0},${badgeRowWidth(t.pips)},${t.intent},${t.swap};`;
  }
  const have = kept.get(scene);
  if (have?.key === key) return have.tags;
  const tags = layoutTags(units);
  kept.set(scene, { key, tags });
  return tags;
}
