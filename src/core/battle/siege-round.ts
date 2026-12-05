/**
 * The siege's round start (docs/design/SIEGE.md 5 and 6): the attacker's
 * catapult throws once at a wall piece, then every standing tower shoots
 * once. The engine runs it right after the `roundStart` event, before the
 * scheduled events of the round start.
 *
 * Events: `catapult` (target, hit, HP after), `wallDown` when a piece
 * falls (its hexes and the towers it takes down, caused by the throw),
 * `towerShot` per shot with the `harm` event it causes.
 */

import { isAlive } from "./abilities.ts";
import type { Draft, Resolver } from "./resolve.ts";
import {
  SIEGE_CATAPULT_DAMAGE,
  catapultHits,
  catapultTarget,
  siegePiece,
  standingTowers,
  towerTarget,
} from "./siege.ts";

/** The rule (event source) of the catapult's throws. */
export const SIEGE_CATAPULT_RULE = "siege:catapult";
/** The rule (event source) of the towers' shots. */
export const SIEGE_TOWER_RULE = "siege:tower";

/** The catapult's throw of this round, if anything stands to throw at. */
function throwCatapult(d: Draft): void {
  const siege = d.siege;
  if (siege === undefined) return;
  const pick = catapultTarget({ siege, stacks: d.stacks });
  if (pick === null) return;
  const piece = siegePiece(siege, pick.target);
  if (piece === null) return;
  d.beginStep();
  const hit = catapultHits(d.seed, d.round);
  const hpAfter = hit
    ? Math.max(0, piece.hp - SIEGE_CATAPULT_DAMAGE)
    : piece.hp;
  const down = hit && hpAfter === 0;
  d.siege = {
    ...siege,
    pieces: siege.pieces.map((p) =>
      p.id === piece.id ? { ...p, hp: hpAfter } : p,
    ),
    // An aim at a fallen piece goes back to the automatic choice.
    aim: down && siege.aim === piece.id ? null : siege.aim,
  };
  const idx = d.emit(
    {
      type: "catapult",
      target: piece.id,
      aimed: pick.aimed,
      hit,
      hpAfter,
    },
    SIEGE_CATAPULT_RULE,
  );
  if (down)
    d.within(idx, SIEGE_CATAPULT_RULE, () =>
      d.emit({
        type: "wallDown",
        piece: piece.id,
        hexes: piece.hexes,
        towers: siege.towers
          .filter((t) => t.piece === piece.id)
          .map((t) => t.id),
      }),
    );
}

/** Each standing tower shoots once: Harm to its best target. */
function shootTowers(d: Draft, fx: Resolver): void {
  for (const tower of standingTowers(d.siege)) {
    // The towers stop when the defenders hold no living stack.
    if (!d.stacks.some((s) => isAlive(s) && s.side === "defender")) return;
    const target = towerTarget(d.stacks, tower.harm);
    if (target === null) return;
    d.beginStep();
    const idx = d.emit(
      {
        type: "towerShot",
        tower: tower.id,
        hex: tower.hex,
        targetId: target,
        harm: tower.harm,
      },
      SIEGE_TOWER_RULE,
    );
    d.within(idx, SIEGE_TOWER_RULE, () => fx.harm(target, tower.harm));
    fx.resolveReactions();
    if (d.winner !== null) return;
  }
}

/**
 * The siege's round start: the catapult's throw, then the towers' shots.
 * Nothing on an open field. The caller runs the battle-end test after it.
 */
export function siegeRoundStart(d: Draft, fx: Resolver): void {
  if (d.siege === undefined) return;
  throwCatapult(d);
  shootTowers(d, fx);
}
