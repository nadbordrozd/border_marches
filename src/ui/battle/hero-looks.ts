/**
 * Who stands at each top corner of the battlefield (bead bzc.224): the
 * hero leading a side, with a banner in its player's colour. A side with
 * no hero (neutral guards, a garrison) shows none.
 */

import type { BattleSide } from "../../core/battle/index.ts";
import type { BattleSetup } from "../../core/game/battle.ts";
import type { GameState } from "../../core/game/types.ts";
import { PLAYER_COLOURS, playerColour } from "../../data/players.ts";
import type { HeroLook } from "../../render/battle/assets.ts";

/** A side's banner when its owner is unknown (the battle's side colours). */
const SIDE_BANNER: Readonly<Record<BattleSide, string>> = {
  attacker: "#3a6fd8",
  defender: "#d8402f",
};

/**
 * The figure of each side's hero: its class and its banner colour (the
 * given colour, else the owner's default player colour, else the side's).
 */
export function battleHeroLooks(
  setup: Pick<BattleSetup, "attacker" | "defender">,
  colours: Partial<Record<BattleSide, string>> = {},
): Partial<Record<BattleSide, HeroLook>> {
  const out: Partial<Record<BattleSide, HeroLook>> = {};
  for (const side of ["attacker", "defender"] as const) {
    const army = setup[side];
    if (army.hero === null) continue;
    const owner = army.owner;
    const colour =
      colours[side] ??
      (owner === null ? SIDE_BANNER[side] : playerColour(owner).hex);
    out[side] = { heroClass: army.hero.heroClass, colour };
  }
  return out;
}

/** The players' own colours by side, from the game state. */
export function sideColoursOf(
  state: Pick<GameState, "players">,
  setup: Pick<BattleSetup, "attacker" | "defender">,
): Partial<Record<BattleSide, string>> {
  const out: Partial<Record<BattleSide, string>> = {};
  for (const side of ["attacker", "defender"] as const) {
    const owner = setup[side].owner;
    if (owner === null) continue;
    const id = state.players.find((p) => p.id === owner)?.colour;
    const hex = PLAYER_COLOURS.find((c) => c.id === id)?.hex;
    if (hex !== undefined) out[side] = hex;
  }
  return out;
}
