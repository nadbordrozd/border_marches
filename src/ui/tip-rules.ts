/**
 * The rules of the hover cards that need no page (bead
 * border_marches-bzc.321.33), for tooltip.ts:
 *
 *   - a card stands beside the thing it explains, on the side with room for
 *     all of it, never over it while some side has room (`placeCard`);
 *   - a card opens when the hand points at something, never because a window
 *     opened or changed under a mouse at rest (`MouseRest`).
 */

export interface Box {
  readonly left: number;
  readonly top: number;
  readonly right: number;
  readonly bottom: number;
}

export interface Spot {
  readonly left: number;
  readonly top: number;
}

/** Air between a card and the pointer, a thing, a card it belongs to. */
export const GAP = 14;
export const BESIDE = 8;
/** Air between a card and the window's edges. */
export const MARGIN = 6;
/** A card at a side of something longer than this is too far to look. */
const LONG = 260;

const clamp = (v: number, least: number, most: number): number =>
  Math.max(least, Math.min(v, most));

/**
 * Where a card of size (w, h) goes for a pointer at (x, y) in a window of
 * (vw, vh): below-right of the pointer, flipped left or above when it
 * would leave the window, and clamped inside the margin.
 */
export function placeTip(
  x: number,
  y: number,
  w: number,
  h: number,
  vw: number,
  vh: number,
): Spot {
  let left = x + GAP;
  let top = y + GAP + 4;
  if (left + w > vw - MARGIN) left = x - GAP - w;
  if (top + h > vh - MARGIN) top = y - GAP - h;
  return {
    left: Math.round(clamp(left, MARGIN, Math.max(MARGIN, vw - MARGIN - w))),
    top: Math.round(clamp(top, MARGIN, Math.max(MARGIN, vh - MARGIN - h))),
  };
}

/**
 * Where a card of size (w, h) goes beside `thing`: right, left, below or
 * above it, the first with room; for one of a row (`row`) above or below
 * first, so that its neighbours stay in view. Null when no side has room, or
 * only one far from the pointer's `x`.
 */
export function placeCard(
  thing: Box,
  w: number,
  h: number,
  vw: number,
  vh: number,
  options: { readonly row?: boolean; readonly x?: number } = {},
): Spot | null {
  const wide = thing.right - thing.left;
  const tall = thing.bottom - thing.top;
  const middle = (thing.left + thing.right) / 2;
  const over = wide > w ? (options.x ?? middle) : middle;
  const left = clamp(over - w / 2, MARGIN, vw - MARGIN - w);
  const top = clamp(thing.top, MARGIN, vh - MARGIN - h);
  const spots = {
    right: { left: thing.right + BESIDE, top },
    left: { left: thing.left - BESIDE - w, top },
    below: { left, top: thing.bottom + BESIDE },
    above: { left, top: thing.top - BESIDE - h },
  };
  const sides = wide > LONG ? [] : (["right", "left"] as const);
  const ends = tall > LONG ? [] : (["below", "above"] as const);
  const order =
    options.row === true
      ? [...[...ends].reverse(), ...sides]
      : [...sides, ...ends];
  for (const side of order) {
    const s = spots[side];
    if (s.left < MARGIN || s.left + w > vw - MARGIN) continue;
    if (s.top < MARGIN || s.top + h > vh - MARGIN) continue;
    return { left: Math.round(s.left), top: Math.round(s.top) };
  }
  return null;
}

/**
 * Where the box of a word goes beside the kept card `at`: to its right, else
 * its left, else below or above it, and clamped inside the margin.
 */
export function placeBeside(
  at: Box,
  w: number,
  h: number,
  vw: number,
  vh: number,
): Spot {
  const room = (s: Spot): Spot => ({
    left: Math.round(clamp(s.left, MARGIN, Math.max(MARGIN, vw - MARGIN - w))),
    top: Math.round(clamp(s.top, MARGIN, Math.max(MARGIN, vh - MARGIN - h))),
  });
  if (at.right + BESIDE + w <= vw - MARGIN)
    return room({ left: at.right + BESIDE, top: at.top });
  if (at.left - BESIDE - w >= MARGIN)
    return room({ left: at.left - BESIDE - w, top: at.top });
  const below = at.bottom + BESIDE;
  return room({
    left: at.left,
    top: below + h <= vh - MARGIN ? below : at.top - BESIDE - h,
  });
}

/** A hand that holds the mouse still moves it no further than this (px). */
export const REST_PX = 2;

/**
 * Whether the mouse moved or the page did. A browser sends the events of a
 * pointer again, at the same place, when something new comes under it: those
 * open no card, and none opens until the hand has left that place.
 */
export class MouseRest {
  private last: { x: number; y: number; t: number } | null = null;
  private rest: { x: number; y: number } | null = null;

  /**
   * An event of the mouse at (x, y), sent at `t`; true when the hand moved
   * it. The several events of one move have one place and one time.
   */
  event(x: number, y: number, t: number): boolean {
    const l = this.last;
    this.last = { x, y, t };
    if (l !== null && l.x === x && l.y === y) {
      if (l.t !== t) this.rest ??= { x, y };
    } else if (
      this.rest !== null &&
      Math.hypot(x - this.rest.x, y - this.rest.y) > REST_PX
    )
      this.rest = null;
    return !this.resting();
  }

  /** Whether something changed under the mouse since the hand moved it. */
  resting(): boolean {
    return this.rest !== null;
  }
}
