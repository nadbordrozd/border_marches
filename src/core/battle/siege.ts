/**
 * Siege battles, part 1: the rules (docs/design/SIEGE.md, bead bzc.255).
 *
 * A town battle with fort level 1+ is a siege. The defender's side of the
 * field has a wall line on column {@link SIEGE_WALL_COL}: four wall
 * sections and a gate in the middle; fort level 2+ digs a moat on the
 * column outside it, and fort level 3 raises two towers on the outer
 * sections. The attacker has a catapult that throws at one piece at every
 * round start.
 *
 * This module is pure geometry and selection (no draft, no events): the
 * field a {@link SiegeSetup} builds, what blocks whom, the moat, the
 * inside and outside of the walls, the catapult's automatic target and
 * seeded hit roll, and the towers' target. The round-start throw and the
 * tower shots run in siege-round.ts; movement and the Strike maths read
 * the predicates here (engine.ts, resolve.ts).
 *
 * Deterministic: the catapult's 75% hit is a roll seeded by the battle
 * seed and the round (`deriveSeed(seed, "siege-catapult", round)`), the
 * same in every rehearsal and replay.
 */

import { deriveSeed } from "../rng.ts";
import { creatureFightValue, totalHp } from "./damage.ts";
import { BATTLE_HEIGHT, hexDistance, sameHex } from "./hex.ts";
import type { Hex } from "./hex.ts";
import { ability } from "./registry.ts";
import type {
  BattleCreatureStats,
  BattleSide,
  BattleStack,
  SiegePiece,
  SiegePieceId,
  SiegeSetup,
  SiegeState,
  SiegeTower,
  StackId,
} from "./types.ts";

/** The wall column: columns east of it (12 to 14) are inside the walls. */
export const SIEGE_WALL_COL = 11;
/** The moat column (fort level 2+), just outside the wall. */
export const SIEGE_MOAT_COL = 10;
/** The gate's row (the field's middle row). */
export const SIEGE_GATE_ROW = 5;

/** The pieces in field order, top to bottom. */
export const SIEGE_PIECE_IDS: readonly SiegePieceId[] = [
  "wall-0",
  "wall-1",
  "gate",
  "wall-2",
  "wall-3",
];

/** The wall column's rows of each piece (11 rows: 3 + 2 + 1 + 2 + 3). */
export const SIEGE_PIECE_ROWS: Readonly<
  Record<SiegePieceId, readonly number[]>
> = {
  "wall-0": [0, 1, 2],
  "wall-1": [3, 4],
  gate: [5],
  "wall-2": [6, 7],
  "wall-3": [8, 9, 10],
};

/** HP of a wall section by fort level (index 0 unused: no walls). */
export const SIEGE_WALL_HP: readonly number[] = [0, 2, 3, 3];
/** HP of the gate by fort level. */
export const SIEGE_GATE_HP: readonly number[] = [0, 2, 3, 3];
/** The fort level from which the moat is dug. */
export const SIEGE_MOAT_FORT = 2;
/** The fort level of the two towers. */
export const SIEGE_TOWER_FORT = 3;
/** Defense of a stack standing in the moat (fliers excepted). */
export const SIEGE_MOAT_DEFENSE = -3;
/** The catapult's chance to hit, in percent. */
export const SIEGE_CATAPULT_HIT_PERCENT = 75;
/** HP a catapult hit takes. */
export const SIEGE_CATAPULT_DAMAGE = 1;
/** A shot from outside the walls at a stack inside: x this percent. */
export const SIEGE_SHOT_OVER_WALLS_PERCENT = 50;

/** The towers: each on the outer end hex of an outer section. */
export const SIEGE_TOWER_SPOTS: readonly {
  readonly id: SiegeTower["id"];
  readonly piece: SiegePieceId;
  readonly row: number;
}[] = [
  { id: "tower-top", piece: "wall-0", row: 0 },
  { id: "tower-bottom", piece: "wall-3", row: BATTLE_HEIGHT - 1 },
];

/** The fort level of a setup, clamped to 0..3 (0: no siege). */
export function siegeFortLevel(setup: SiegeSetup | undefined): number {
  if (setup === undefined) return 0;
  const n = Math.trunc(setup.fortLevel);
  return Number.isFinite(n) ? Math.max(0, Math.min(3, n)) : 0;
}

/**
 * The siege works a setup builds (SIEGE.md 3), or null when the fort level
 * is 0: the pieces at full HP, the moat at fort 2+ (every row of the moat
 * column but the gate's, which is the causeway to the gate), the towers at
 * fort 3 with a positive Harm.
 */
export function siegeField(setup: SiegeSetup | undefined): SiegeState | null {
  const fort = siegeFortLevel(setup);
  if (fort === 0) return null;
  const pieces: SiegePiece[] = SIEGE_PIECE_IDS.map((id) => {
    const hp =
      id === "gate"
        ? (SIEGE_GATE_HP[fort] as number)
        : (SIEGE_WALL_HP[fort] as number);
    return {
      id,
      kind: id === "gate" ? "gate" : "wall",
      hexes: SIEGE_PIECE_ROWS[id].map((row) => ({ col: SIEGE_WALL_COL, row })),
      hp,
      maxHp: hp,
    };
  });
  const moat: Hex[] = [];
  if (fort >= SIEGE_MOAT_FORT) {
    for (let row = 0; row < BATTLE_HEIGHT; row++)
      if (row !== SIEGE_GATE_ROW) moat.push({ col: SIEGE_MOAT_COL, row });
  }
  const harm = Math.max(0, Math.trunc(setup?.towerHarm ?? 0));
  const towers: SiegeTower[] =
    fort >= SIEGE_TOWER_FORT && harm > 0
      ? SIEGE_TOWER_SPOTS.map((t) => ({
          id: t.id,
          hex: { col: SIEGE_WALL_COL, row: t.row },
          piece: t.piece,
          harm,
        }))
      : [];
  return {
    fortLevel: fort,
    wallCol: SIEGE_WALL_COL,
    pieces,
    moat,
    towers,
    aim: null,
  };
}

/** Whether the piece still stands (HP left). */
export function isStanding(piece: SiegePiece): boolean {
  return piece.hp > 0;
}

export function siegePiece(
  siege: SiegeState,
  id: SiegePieceId,
): SiegePiece | null {
  return siege.pieces.find((p) => p.id === id) ?? null;
}

/** The piece covering `hex` (standing or down), or null. */
export function pieceAt(
  siege: SiegeState | undefined,
  hex: Hex,
): SiegePiece | null {
  if (siege === undefined || hex.col !== siege.wallCol) return null;
  return siege.pieces.find((p) => p.hexes.some((h) => sameHex(h, hex))) ?? null;
}

/**
 * Whether a standing wall keeps a stack fighting for `side` out of `hex`
 * (SIEGE.md 4): every standing section blocks everyone; the standing gate
 * blocks every side but the defender's. `side` null (a hex asked about
 * for nobody, a push or a summon) treats the gate as shut.
 */
export function siegeBlocks(
  siege: SiegeState | undefined,
  hex: Hex,
  side: BattleSide | null,
): boolean {
  const p = pieceAt(siege, hex);
  if (p === null || !isStanding(p)) return false;
  return !(p.kind === "gate" && side === "defender");
}

/** Every hex a standing wall keeps a stack of `side` out of. */
export function siegeBlockedHexes(
  siege: SiegeState | undefined,
  side: BattleSide | null,
): Hex[] {
  if (siege === undefined) return [];
  const out: Hex[] = [];
  for (const p of siege.pieces) {
    if (!isStanding(p) || (p.kind === "gate" && side === "defender")) continue;
    out.push(...p.hexes);
  }
  return out;
}

/** Whether `hex` is a moat hex. */
export function isMoat(siege: SiegeState | undefined, hex: Hex): boolean {
  return siege !== undefined && siege.moat.some((h) => sameHex(h, hex));
}

/** Inside the walls: the wall column (gate, rubble) and every column east. */
export function insideWalls(siege: SiegeState | undefined, hex: Hex): boolean {
  return siege !== undefined && hex.col >= siege.wallCol;
}

/** Outside the walls: every column west of the wall column. */
export function outsideWalls(siege: SiegeState | undefined, hex: Hex): boolean {
  return siege !== undefined && hex.col < siege.wallCol;
}

/**
 * Fliers and teleporters (a walk that is a teleport: Mist, the
 * Gyrocopters, Swing Across) cross walls and moat: the moat neither stops
 * them nor lowers their Defense. They still cannot stand on a wall.
 */
export function crossesWalls(creature: BattleCreatureStats): boolean {
  return creature.abilities.some((a) => ability(a).teleportWalk === true);
}

/** Whether a tower still stands (its section has HP left). */
export function towerStanding(siege: SiegeState, tower: SiegeTower): boolean {
  const p = siegePiece(siege, tower.piece);
  return p !== null && isStanding(p);
}

/** The towers that still stand, in order. */
export function standingTowers(siege: SiegeState | undefined): SiegeTower[] {
  if (siege === undefined) return [];
  return siege.towers.filter((t) => towerStanding(siege, t));
}

/** Whether walkers can get in: the gate or any section is down. */
export function siegeBreached(siege: SiegeState | undefined): boolean {
  return siege !== undefined && siege.pieces.some((p) => !isStanding(p));
}

/**
 * The seeded catapult roll of `round` (SIEGE.md 5): a hit 75 times in 100.
 * The same seed and round always give the same answer.
 */
export function catapultHits(seed: number, round: number): boolean {
  return (
    deriveSeed(seed, "siege-catapult", round) % 100 < SIEGE_CATAPULT_HIT_PERCENT
  );
}

/** Stack fight value (count x creature FV). */
function stackFv(s: BattleStack): number {
  return s.count * creatureFightValue(s.creature);
}

/**
 * The catapult's automatic target (SIEGE.md 5; the AI's choice and the
 * default for a human who has not aimed): the gate while it stands, then
 * the standing section nearest the attacker's strongest melee walker (not
 * a shooter, not a flier); without one, nearest its strongest stack. Ties
 * go to the earlier piece. Null when nothing stands.
 */
export function autoCatapultTarget(state: {
  readonly siege?: SiegeState | undefined;
  readonly stacks: readonly BattleStack[];
}): SiegePieceId | null {
  const siege = state.siege;
  if (siege === undefined) return null;
  const up = siege.pieces.filter(isStanding);
  if (up.length === 0) return null;
  if (up.some((p) => p.kind === "gate")) return "gate";
  const ours = state.stacks.filter((s) => s.count > 0 && s.side === "attacker");
  const strongest = (list: readonly BattleStack[]): BattleStack | null => {
    let best: BattleStack | null = null;
    for (const s of list)
      if (best === null || stackFv(s) > stackFv(best)) best = s;
    return best;
  };
  const lead =
    strongest(
      ours.filter(
        (s) => (s.creature.shots ?? 0) <= 0 && !crossesWalls(s.creature),
      ),
    ) ?? strongest(ours);
  if (lead === null) return (up[0] as SiegePiece).id;
  let best = up[0] as SiegePiece;
  let bestDist = Infinity;
  for (const p of up) {
    const d = Math.min(...p.hexes.map((h) => hexDistance(h, lead.hex)));
    if (d < bestDist) {
      bestDist = d;
      best = p;
    }
  }
  return best.id;
}

/**
 * The piece the next throw goes at: the attacker's aim while that piece
 * stands, else the automatic target. Null when nothing stands.
 */
export function catapultTarget(state: {
  readonly siege?: SiegeState | undefined;
  readonly stacks: readonly BattleStack[];
}): { readonly target: SiegePieceId; readonly aimed: boolean } | null {
  const siege = state.siege;
  if (siege === undefined) return null;
  if (siege.aim !== null) {
    const p = siegePiece(siege, siege.aim);
    if (p !== null && isStanding(p)) return { target: p.id, aimed: true };
  }
  const auto = autoCatapultTarget(state);
  return auto === null ? null : { target: auto, aimed: false };
}

/**
 * A tower's target (SIEGE.md 6): the attacking stack (fighting for the
 * attacker) whose loss to `harm` is worth the most, HP removed (at most
 * the stack's HP) x fight value per HP; ties to the stronger stack, then
 * field order. Null when no attacking stack lives.
 */
export function towerTarget(
  stacks: readonly BattleStack[],
  harm: number,
): StackId | null {
  let best: BattleStack | null = null;
  let bestWorth = -1;
  for (const s of stacks) {
    if (s.count <= 0 || s.side !== "attacker") continue;
    const hp = totalHp({ count: s.count, hp: s.creature.hp, topHp: s.topHp });
    const worth =
      (Math.min(harm, hp) * creatureFightValue(s.creature)) /
      Math.max(1, s.creature.hp);
    if (
      best === null ||
      worth > bestWorth ||
      (worth === bestWorth && stackFv(s) > stackFv(best))
    ) {
      best = s;
      bestWorth = worth;
    }
  }
  return best?.id ?? null;
}

/**
 * What a fort level gives its defenders in battle, in one sentence (the
 * town and kingdom screens' tips).
 */
export function siegeWorksText(fortLevel: number): string {
  const fort = siegeFortLevel({ fortLevel });
  if (fort === 0)
    return "Defenders fight in the open. Build a fort to raise walls the attacker must break with a catapult.";
  const hp = `${SIEGE_WALL_HP[fort]} HP`;
  const parts = [
    `Walls of four sections and a gate (${hp} each) that only defenders pass; the attacker's catapult breaks them one hit a round, and shots from outside the walls do half damage`,
  ];
  if (fort >= SIEGE_MOAT_FORT)
    parts.push(
      `a moat that stops a walk and costs ${-SIEGE_MOAT_DEFENSE} Defense`,
    );
  if (fort >= SIEGE_TOWER_FORT) parts.push("two towers that shoot every round");
  return `${parts.join("; ")}.`;
}

/**
 * Hexes no seeded obstacle may take in a siege: the wall column and the
 * moat column (the moat and the causeway before the gate).
 */
export function isSiegeReserved(siege: SiegeState | null, hex: Hex): boolean {
  return (
    siege !== null && (hex.col === siege.wallCol || hex.col === SIEGE_MOAT_COL)
  );
}
