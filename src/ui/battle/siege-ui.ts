/**
 * Siege battles on the battle screen (bead bzc.256, docs/design/SIEGE.md
 * 13): the words for the wall pieces, the hover card lines of a wall,
 * gate, rubble, moat or causeway hex, the half-damage note of a shot over
 * the walls, the battle log's lines for the catapult and the towers, and
 * the catapult's aim (the bar button, its choices and keys). Pure: the
 * screen renders and dispatches.
 */

import {
  SIEGE_CATAPULT_HIT_PERCENT,
  SIEGE_MOAT_DEFENSE,
  SIEGE_WALL_COL,
  catapultTarget,
  insideWalls,
  isMoat,
  isRangedCreature,
  isStanding,
  outsideWalls,
  pieceAt,
  siegePiece,
} from "../../core/battle/index.ts";
import type {
  BattleEvent,
  BattleStack,
  BattleState,
  DamageBreakdown,
  Hex,
  SiegePieceId,
  StackId,
} from "../../core/battle/index.ts";
import { SIEGE_GATE_ROW, SIEGE_MOAT_COL } from "../../core/battle/index.ts";
import type { BarAction, BarContext } from "./actions.ts";
import { creatureName } from "./preview.ts";

/** The pieces' names, top to bottom. */
const PIECE_NAMES: Readonly<Record<SiegePieceId, string>> = {
  "wall-0": "Top wall",
  "wall-1": "Upper wall",
  gate: "Gate",
  "wall-2": "Lower wall",
  "wall-3": "Bottom wall",
};

/** A piece's name: "Top wall", "Gate". */
export function siegePieceName(id: SiegePieceId | string): string {
  return PIECE_NAMES[id as SiegePieceId] ?? id;
}

/** The same in a sentence: "the top wall", "the gate". */
export function thePiece(id: SiegePieceId | string): string {
  return `the ${siegePieceName(id).toLowerCase()}`;
}

/** A tower's name: "Top tower", "Bottom tower". */
export function towerName(id: string): string {
  return id === "tower-top" ? "Top tower" : "Bottom tower";
}

/** Whether `hex` is the causeway: the dry hex before the gate (fort 2+). */
export function isCauseway(state: BattleState, hex: Hex): boolean {
  const s = state.siege;
  return (
    s !== undefined &&
    s.moat.length > 0 &&
    hex.col === SIEGE_MOAT_COL &&
    hex.row === SIEGE_GATE_ROW
  );
}

/**
 * The hover card lines of a hex in a siege (SIEGE.md 4-6): the wall piece
 * on it (its HP, whom it stops, the catapult's next throw, a tower), its
 * rubble, the moat or the causeway. Empty elsewhere and on an open field.
 */
export function siegeHexLines(state: BattleState, hex: Hex): string[] {
  const s = state.siege;
  if (s === undefined) return [];
  const out: string[] = [];
  const p = pieceAt(s, hex);
  if (p !== null) {
    const name = siegePieceName(p.id);
    const tower = s.towers.find(
      (t) => t.hex.col === hex.col && t.hex.row === hex.row,
    );
    if (!isStanding(p)) {
      out.push(
        `Rubble of ${thePiece(p.id)}: open ground now, every stack may walk and stand here.`,
      );
      if (tower)
        out.push(`Its ${towerName(tower.id).toLowerCase()} fell with it.`);
      return out;
    }
    out.push(`${name}: ${p.hp}/${p.maxHp} HP.`);
    out.push(
      p.kind === "gate"
        ? "Defenders walk through it and may stand in it; attackers cannot pass until it falls. Fliers cross the walls but cannot land in the shut gate."
        : "Blocks every stack: none walks through or stands on it. Fliers cross over it.",
    );
    out.push(
      `The attacker's catapult throws once at every round start: ${SIEGE_CATAPULT_HIT_PERCENT}% to hit, 1 HP a hit; at 0 HP it falls to rubble, open to all.`,
    );
    const next = catapultTarget(state);
    if (next !== null && next.target === p.id)
      out.push(
        `The next throw goes here (${next.aimed ? "aimed" : "the catapult's own choice"}).`,
      );
    if (tower)
      out.push(
        `${towerName(tower.id)}: its archer shoots ${tower.harm} Harm at an attacking stack at every round start. It falls with this wall.`,
      );
    return out;
  }
  if (isMoat(s, hex))
    out.push(
      `Moat: entering it ends a walk; a stack standing in it has ${SIEGE_MOAT_DEFENSE} Defense. Fliers cross it freely.`,
    );
  else if (isCauseway(state, hex))
    out.push("Causeway: dry ground before the gate, no moat.");
  return out;
}

/**
 * The siege line of a stack's hover card: an attacking shooter outside
 * the walls is told that its shots at stacks inside do half damage.
 */
export function siegeStackLines(
  state: BattleState,
  stack: BattleStack,
): string[] {
  const s = state.siege;
  if (s === undefined || !isRangedCreature(stack.creature)) return [];
  if (!outsideWalls(s, stack.hex)) return [];
  const inside = state.stacks.some(
    (x) => x.count > 0 && x.side !== stack.side && insideWalls(s, x.hex),
  );
  return inside
    ? ["Over the walls: its shots at stacks inside the walls do half damage."]
    : [];
}

/** Whether a strike's breakdown carries the over-the-walls halving. */
export function overTheWalls(b: DamageBreakdown | null | undefined): boolean {
  return b?.abilityMultipliers.some((m) => m.source === "siege-walls") ?? false;
}

/** The battle log's line of a siege event, or null for any other event. */
export function siegeLogLine(
  e: BattleEvent,
  before: Pick<BattleState, "stacks">,
): string | null {
  switch (e.type) {
    case "catapult": {
      const aimed = e.aimed ? " (aimed)" : "";
      if (!e.hit) return `The catapult misses ${thePiece(e.target)}${aimed}`;
      return e.hpAfter > 0
        ? `The catapult hits ${thePiece(e.target)}${aimed}: ${e.hpAfter} HP left`
        : `The catapult hits ${thePiece(e.target)}${aimed}`;
    }
    case "wallDown": {
      const what =
        e.piece === "gate"
          ? "The gate falls: the way in is open"
          : `${siegePieceName(e.piece)} falls: a breach in the walls`;
      return e.towers.length > 0 ? `${what}, and its tower with it` : what;
    }
    case "towerShot": {
      const t = before.stacks.find((x) => x.id === e.targetId);
      const who = t ? creatureName(t.creature, t.count) : "an attacker";
      return `The ${towerName(e.tower).toLowerCase()} shoots ${who}: ${e.harm} Harm`;
    }
    case "catapultAim":
      return e.target === null
        ? "The catapult is left to its own choice"
        : `The catapult is aimed at ${thePiece(e.target)}`;
    default:
      return null;
  }
}

/** One choice of the catapult's aim: a standing piece, or automatic. */
export interface CatapultChoice {
  /** The piece, or null for the automatic choice. */
  readonly target: SiegePieceId | null;
  readonly label: string;
  /** The current aim (an aimed piece, or automatic when none is aimed). */
  readonly current: boolean;
  /** The next throw goes there. */
  readonly next: boolean;
}

/**
 * The catapult's choices, top to bottom: every standing piece, then
 * "Automatic" (naming what it would pick now). Empty when nothing stands.
 */
export function catapultChoices(state: BattleState): CatapultChoice[] {
  const s = state.siege;
  if (s === undefined) return [];
  const next = catapultTarget(state);
  const up = s.pieces.filter(isStanding);
  if (up.length === 0) return [];
  const aim = s.aim !== null && up.some((p) => p.id === s.aim) ? s.aim : null;
  const auto = catapultTarget({ ...state, siege: { ...s, aim: null } });
  return [
    ...up.map((p) => ({
      target: p.id,
      label: `${siegePieceName(p.id)} ${p.hp}/${p.maxHp}`,
      current: aim === p.id,
      next: next?.target === p.id,
    })),
    {
      target: null,
      label: `Automatic${auto ? ` (${siegePieceName(auto.target).toLowerCase()})` : ""}`,
      current: aim === null,
      next: false,
    },
  ];
}

/** The aim action for a choice, if the active attacking stack may send it. */
export function aimAction(
  state: BattleState,
  target: SiegePieceId | null,
): {
  type: "aimCatapult";
  stackId: StackId;
  target: SiegePieceId | null;
} | null {
  const s = state.siege;
  const id = state.activeStackId;
  if (s === undefined || id === null || state.winner !== null) return null;
  const actor = state.stacks.find((x) => x.id === id);
  if (!actor || actor.side !== "attacker") return null;
  if (target !== null) {
    const p = siegePiece(s, target);
    if (p === null || !isStanding(p)) return null;
  }
  return { type: "aimCatapult", stackId: id, target };
}

/** The catapult's bar hotkey (T: where it throws). */
export const CATAPULT_KEY = "T";

/**
 * The catapult's bar button (SIEGE.md 5): on an attacking stack's turn in
 * a siege. Pressing it starts the aim; the badge says the current aim.
 */
export function catapultBarAction(
  state: BattleState,
  ctx: BarContext,
): BarAction | null {
  const s = state.siege;
  const id = state.activeStackId;
  if (s === undefined || id === null || state.winner !== null) return null;
  const actor = state.stacks.find((x) => x.id === id);
  if (!actor || actor.side !== "attacker") return null;
  const standing = s.pieces.some(isStanding);
  const reason = !ctx.playerTurn
    ? (ctx.notTurnReason ?? "Not your turn")
    : standing
      ? null
      : "Every wall piece is down";
  const aimed = s.aim !== null ? siegePieceName(s.aim) : "auto";
  return {
    key: "catapult",
    group: "siege",
    label: "Catapult",
    short: "Catapult",
    hotkey: CATAPULT_KEY,
    icon: { drawn: "catapult" },
    rule: `Choose what your catapult throws at. At every round start it throws one stone at a standing wall piece or the gate: ${SIEGE_CATAPULT_HIT_PERCENT}% to hit, 1 HP a hit, and a piece at 0 HP falls to rubble. Left to itself it takes the gate first, then the wall nearest your strongest walker.`,
    usage:
      "Free: the turn goes on. The aim holds until that piece falls. Click a piece on the field, or ↑ ↓ and Enter; 0 for automatic.",
    state: reason === null ? "ready" : "blocked",
    reason,
    badge: standing ? aimed : null,
  };
}

/** Whether `hex` is on the wall column (a piece's hex). */
export function onWallColumn(hex: Hex | null): boolean {
  return hex !== null && hex.col === SIEGE_WALL_COL;
}
