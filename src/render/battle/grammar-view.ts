/**
 * Drawable data for the battle grammar (RULES_V2.md 1.3 to 1.5): condition
 * badges, link lines and ground marks, read from a battle state. Colours
 * follow the five schools.
 *
 * Condition badges (UI_V2 UI2-04): each condition shows as its 16 px icon
 * (`iconFor("condition", kind, 16)`, the art the keyword registry names) on
 * a small plate in the stack's hex: two, or the first and a "+N" plate for
 * the rest, so the row fits the hex (bead bzc.321.6; tags.ts places it).
 * Link lines are drawn only for links that touch the active or the hovered
 * stack.
 */

import {
  appointmentOf,
  conditionIconId,
  conditionKind,
  getStack,
  groundKind,
  isAlive,
  neighbors,
  pendingShells,
} from "../../core/battle/index.ts";
import type {
  BattleState,
  Hex,
  School,
  StackId,
  GroundFeature,
} from "../../core/battle/index.ts";
import { SCHOOL_BRIGHT } from "../../assets/school-colours.ts";
import type { Point } from "./geometry.ts";

/** One colour per school of the wheel (2.1). */
export const SCHOOL_COLORS: Readonly<Record<School, string>> = SCHOOL_BRIGHT;

/** What one's own spell costs one's own army. */
export const LOSS_COLOR = "#f29a7e";

export const REMAINS_COLOR = "#c9b79a";

export interface ConditionPip {
  readonly uid: number;
  readonly kind: string;
  readonly color: string;
  readonly bane: boolean;
  /** A Hold (Frozen, Asleep, Turned): shown first. */
  readonly hold: boolean;
  /** One end of a link (Sworn, Challenged, ...): shown next. */
  readonly linked: boolean;
  /**
   * The size its badge shows in a corner, for a gauge whose size is the
   * point (Steam, FACTION_DWARVES 3); absent for the others.
   */
  readonly size?: number;
}

/** The condition icon that marks an Appointment's stack. */
export const APPOINTMENT_ICON = "reckoning";

/** Condition kinds whose badge shows their size (Steam's 1 to 10). */
export const SIZED_BADGES: ReadonlySet<string> = new Set(["steam"]);

export function pipOf(c: {
  readonly uid: number;
  readonly kind: string;
  readonly school: School;
  readonly polarity: "boon" | "bane";
  readonly hold?: boolean;
  readonly link?: StackId | null;
  readonly size?: number;
  /** Where it comes from: a spell's own price has a badge of its own. */
  readonly source?: string;
}): ConditionPip {
  const kind = conditionIconId({ kind: c.kind, source: c.source ?? "" });
  return {
    uid: c.uid,
    kind,
    // A spell's own price is a loss, not Bloom's green (bead bzc.312).
    color: kind === c.kind ? SCHOOL_COLORS[c.school] : LOSS_COLOR,
    bane: c.polarity === "bane",
    hold: c.hold === true,
    linked: c.link !== undefined && c.link !== null,
    ...(SIZED_BADGES.has(c.kind) && c.size !== undefined
      ? { size: c.size }
      : {}),
  };
}

/**
 * A stack's badges: its conditions, and the mark of an Appointment it has to
 * keep, in the picture of Deadline's Reckoning: damage that falls due.
 */
export function conditionPips(state: BattleState, id: StackId): ConditionPip[] {
  return [
    ...getStack(state, id).conditions.map(pipOf),
    ...state.scheduled
      .filter((e) => appointmentOf(e)?.stackId === id)
      .map((e) => ({
        uid: -e.id,
        kind: APPOINTMENT_ICON,
        color: SCHOOL_COLORS.clock,
        bane: true,
        hold: false,
        linked: false,
      })),
  ];
}

/** Plates in one row at most; with more conditions the last says "+N". */
export const MAX_BADGES = 2;

/** Holds, then links, then banes, then boons; list order within each. */
export function badgeOrder<T extends ConditionPip>(pips: readonly T[]): T[] {
  const rank = (p: ConditionPip): number =>
    p.hold ? 0 : p.linked ? 1 : p.bane ? 2 : 3;
  return pips
    .map((p, i) => ({ p, i }))
    .sort((a, b) => rank(a.p) - rank(b.p) || a.i - b.i)
    .map((x) => x.p);
}

/**
 * The badges one stack shows: Holds first, then links, then banes, then
 * boons (list order within each), all of them when they fit in
 * {@link MAX_BADGES} plates, else one less and how many more it bears.
 */
export function badgeRow(pips: readonly ConditionPip[]): {
  readonly shown: readonly ConditionPip[];
  readonly more: number;
} {
  const sorted = badgeOrder(pips);
  const shown =
    sorted.length <= MAX_BADGES ? sorted : sorted.slice(0, MAX_BADGES - 1);
  return { shown, more: sorted.length - shown.length };
}

/** A badge plate: a 16 px icon inside a 1 px border. */
export const BADGE_SIZE = 18;
/** Pixels between plates. */
export const BADGE_GAP = 1;
/** Width of the "+N" plate. */
export const MORE_W = 18;

/**
 * The width of a stack's badge row, 0 without conditions. `plates` is how
 * many it may have: one where neighbours leave no room for more.
 */
export function badgeRowWidth(
  pips: readonly ConditionPip[],
  plates = MAX_BADGES,
): number {
  if (plates === 1) return pips.length === 0 ? 0 : BADGE_SIZE;
  const n = Math.min(pips.length, MAX_BADGES);
  if (n === 0) return 0;
  const last = pips.length > MAX_BADGES ? MORE_W : BADGE_SIZE;
  return (n - 1) * (BADGE_SIZE + BADGE_GAP) + last;
}

export interface BadgeRect {
  readonly x: number;
  readonly y: number;
  readonly w: number;
  readonly h: number;
  /** The condition on this plate, or null for the "+N" plate. */
  readonly pip: ConditionPip | null;
  /**
   * How many more conditions there are: on the "+N" plate, or in the corner
   * of the one icon there is room for (0 on other icons).
   */
  readonly more: number;
}

/**
 * A stack's badge plates, in stage pixels: one row whose top left corner is
 * `at` (the stack's own place for it: `UnitTags.badges` in tags.ts). In a
 * row one plate wide the first icon says in its corner how many more.
 */
export function badgeRects(
  at: Point,
  pips: readonly ConditionPip[],
  plates = MAX_BADGES,
): BadgeRect[] {
  const { shown, more } = badgeRow(pips);
  const y = Math.round(at.y);
  let x = Math.round(at.x);
  const first = shown[0];
  if (plates === 1 && first !== undefined)
    return [
      {
        x,
        y,
        w: BADGE_SIZE,
        h: BADGE_SIZE,
        pip: first,
        more: pips.length - 1,
      },
    ];
  const out: BadgeRect[] = [];
  for (const pip of shown) {
    out.push({ x, y, w: BADGE_SIZE, h: BADGE_SIZE, pip, more: 0 });
    x += BADGE_SIZE + BADGE_GAP;
  }
  if (more > 0) out.push({ x, y, w: MORE_W, h: BADGE_SIZE, pip: null, more });
  return out;
}

/**
 * The stack whose badge row is under `p`, if any. `rows` gives each row's
 * place as an offset from the stack's feet.
 */
export function badgeAt(
  units: Iterable<{
    readonly id: StackId;
    readonly x: number;
    readonly y: number;
    readonly visible: boolean;
    readonly count: number;
  }>,
  rows: ReadonlyMap<
    StackId,
    {
      readonly badges: {
        readonly x: number;
        readonly y: number;
        readonly w: number;
        readonly h: number;
      } | null;
    }
  >,
  p: Point,
): StackId | null {
  for (const u of units) {
    const row = rows.get(u.id)?.badges;
    if (!u.visible || u.count <= 0 || !row) continue;
    const x = p.x - u.x - row.x;
    const y = p.y - u.y - row.y;
    // The whole row, gaps and borders included.
    if (x >= -1 && x <= row.w + 1 && y >= -1 && y <= row.h + 1) return u.id;
  }
  return null;
}

export interface LinkLine {
  readonly near: StackId;
  readonly far: StackId;
  readonly color: string;
  readonly label: string;
}

/** Every link on the field, drawn from its near end to its far end. */
export function linkLines(state: BattleState): LinkLine[] {
  const out: LinkLine[] = [];
  for (const s of state.stacks) {
    if (!isAlive(s)) continue;
    for (const c of s.conditions) {
      if (c.link === null) continue;
      out.push({
        near: s.id,
        far: c.link,
        color: SCHOOL_COLORS[c.school],
        label: conditionKind(c.kind).name,
      });
    }
  }
  return out;
}

/**
 * The links worth drawing now: those with an end at the active or the
 * hovered stack. Every other link is told by its badge (Sworn, Challenged)
 * and shows its line when either end is pointed at.
 */
export function visibleLinks(
  links: readonly LinkLine[],
  activeId: StackId | null,
  hoverId: StackId | null,
): LinkLine[] {
  const on = (id: StackId): boolean => id === activeId || id === hoverId;
  return links.filter((l) => on(l.near) || on(l.far));
}

export interface GroundMark {
  readonly hex: Hex;
  readonly kind: string;
  readonly color: string;
  readonly glyph: string;
}

/** A wall that goes by itself (Iron Wall, MAGIC_V3.md). */
export function isPassingWall(g: GroundFeature): boolean {
  return g.class === "blocking" && g.clock !== null && g.kind !== "rock";
}

/**
 * Ground marked on its hex: what does not block (tinted, with its icon) and
 * the walls a spell puts up for some rounds (drawn standing). The terrain's
 * own obstacles have their art.
 */
export function groundMarks(state: BattleState): GroundMark[] {
  return state.ground
    .filter((g) => g.class !== "blocking" || isPassingWall(g))
    .map((g) => ({
      hex: g.hex,
      kind: g.kind,
      color: g.school ? SCHOOL_COLORS[g.school] : REMAINS_COLOR,
      glyph: groundKind(g.kind).name.charAt(0).toUpperCase(),
    }));
}

/**
 * A shell in the air (FACTION_DWARVES 5, Lob): its target hex, the hexes
 * its splash reaches, the round at whose start it lands and the side that
 * lobbed it. Drawn on the field from the moment it is lobbed.
 */
export interface ShellMark {
  readonly hex: Hex;
  readonly splash: readonly Hex[];
  readonly round: number;
  readonly stackId: StackId;
}

/** The shells in the air, in order of landing (`pendingShells`). */
export function shellMarks(state: BattleState): ShellMark[] {
  return pendingShells(state).map((p) => ({
    hex: p.hex,
    splash: neighbors(p.hex),
    round: p.round,
    stackId: p.stackId,
  }));
}
