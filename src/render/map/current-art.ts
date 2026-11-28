/**
 * Currents on the adventure map (docs/design/NAVAL.md 2.4 and 10.2, bead
 * bzc.173), drawn in code as part of the water: on every cell of a current a
 * thin streak with a small chevron head and a shorter plain ripple, drifting
 * the way the current runs. Each sits a little off the middle and drifts in
 * its own time, so a current reads as moving water rather than a row of
 * signs. This is the pure part; the map view (map-view.ts) draws the marks
 * over the cached ground for the visible cells.
 *
 * While the terrain holds still (reduced motion, the "Animated terrain"
 * setting off: time 0) every mark rests where its cell puts it, the chevron
 * still pointing the way.
 */
import { CELL_PX } from "../../assets/manifest";
import type { SeaCurrent } from "../../core/map/types";
import { hashUnit } from "./hash";

const CELL = CELL_PX;

export const CURRENT_LOOK = {
  /** A mark drifts one cell in this long, ms. */
  periodMs: 2600,
  /** The chevron's reach back and to each side, world px. */
  arm: 5,
  /** Least and most length of a streak, world px. */
  streak: [12, 20] as const,
  /** Least and most a mark sits off the middle of its current, world px. */
  aside: [5, 17] as const,
  /** Stroke width, world px. */
  width: 1.8,
  /** Colours (CSS): the chevron, the streak and the shade under both. */
  chevron: "rgba(244, 253, 255, 0.76)",
  streakColour: "rgba(244, 253, 255, 0.46)",
  shade: "rgba(20, 92, 134, 0.22)",
} as const;

/** A current's cell and the way the water runs there. */
export interface CurrentCell {
  /** Cell coordinates. */
  readonly x: number;
  readonly y: number;
  /** Unit heading, taken over the cells either side. */
  readonly ux: number;
  readonly uy: number;
}

/** The cells of every current, in their order. */
export function currentCells(
  currents: readonly SeaCurrent[] | undefined,
): CurrentCell[] {
  const out: CurrentCell[] = [];
  for (const current of currents ?? []) {
    const { cells } = current;
    cells.forEach(([x, y], k) => {
      // Two cells each way, so a slanting current keeps one heading.
      const a = cells[Math.max(0, k - 2)];
      const b = cells[Math.min(cells.length - 1, k + 2)];
      if (a === undefined || b === undefined) return;
      const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
      if (len === 0) return;
      out.push({ x, y, ux: (b[0] - a[0]) / len, uy: (b[1] - a[1]) / len });
    });
  }
  return out;
}

/** One drifting mark: its front end, its heading and how strongly it shows. */
export interface CurrentMark {
  /** The front of the mark (a chevron's tip), world px. */
  readonly x: number;
  readonly y: number;
  /** Unit heading. */
  readonly ux: number;
  readonly uy: number;
  /** Length of its streak, world px. */
  readonly length: number;
  /** It has a chevron at its front. */
  readonly head: boolean;
  /** 0..1: it fades in where it rises and out where it sinks. */
  readonly alpha: number;
}

const between = (range: readonly [number, number], u: number): number =>
  range[0] + (range[1] - range[0]) * u;

/**
 * The two marks of a current cell at time `t` ms (0: still): a chevron on
 * one side of the current's middle and a plain ripple on the other.
 */
export function currentMarks(cell: CurrentCell, t: number): CurrentMark[] {
  const { x, y, ux, uy } = cell;
  const side = hashUnit(x, y, 0xc0) < 0.5 ? -1 : 1;
  return [0, 1].map((k) => {
    const roll = (salt: number): number => hashUnit(x, y, 0xc1 + 8 * k + salt);
    const length = between(CURRENT_LOOK.streak, roll(1)) * (k === 0 ? 1 : 0.7);
    const aside =
      between(CURRENT_LOOK.aside, roll(2)) * (k === 0 ? side : -side);
    // Where along its drift it is, 0..1: its own phase.
    const phase = roll(3);
    const u = t > 0 ? (t / CURRENT_LOOK.periodMs + phase) % 1 : phase;
    // Still, a mark keeps to the middle half of its drift.
    const along = (t > 0 ? u - 0.5 : (u - 0.5) * 0.5) * CELL + length / 2;
    return {
      x: x * CELL + CELL / 2 + ux * along - uy * aside,
      y: y * CELL + CELL / 2 + uy * along + ux * aside,
      ux,
      uy,
      length,
      head: k === 0,
      alpha: t > 0 ? Math.min(1, 4 * u, 4 * (1 - u)) : 1,
    };
  });
}

/** A line segment, world px. */
export type Segment = readonly [number, number, number, number];

/** The strokes of a mark: its streak, and the two arms of a chevron. */
export function markStrokes(mark: CurrentMark): {
  streak: Segment;
  arms: readonly [Segment, Segment] | null;
} {
  const { x, y, ux, uy, length, head } = mark;
  const { arm } = CURRENT_LOOK;
  // Back along the heading, then out to each side.
  const bx = x - ux * arm;
  const by = y - uy * arm;
  // A chevron's streak starts a little behind its tip.
  const front = head ? 2 : 0;
  return {
    streak: [x - ux * front, y - uy * front, x - ux * length, y - uy * length],
    arms: head
      ? [
          [bx - uy * arm, by + ux * arm, x, y],
          [x, y, bx + uy * arm, by - ux * arm],
        ]
      : null,
  };
}
