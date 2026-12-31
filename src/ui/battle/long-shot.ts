/**
 * Long shots on screen (RULES_V2 1.8, bead bzc.321.7): the forecast's line
 * with the broken arrow and the sentence on a shooter's card.
 */
import {
  LONG_SHOT,
  LONG_SHOT_HEXES,
  type DamageBreakdown,
} from "../../core/battle/index.ts";
import { cursorImage } from "../cursors.ts";
import { el } from "../dom.ts";

/** The one sentence on a shooter's card. */
export const LONG_SHOT_SENTENCE = `Beyond ${LONG_SHOT_HEXES} hexes its shots do half damage.`;

/** Whether a Strike's breakdown carries the long shot's halving. */
export function longShot(b: DamageBreakdown | null | undefined): boolean {
  return b?.abilityMultipliers.some((m) => m.source === LONG_SHOT) ?? false;
}

/** The forecast's line: the broken arrow and what it means. */
export function longShotLine(): HTMLElement {
  const words = `Long shot, over ${LONG_SHOT_HEXES} hexes: half damage`;
  const url = cursorImage("shoot-far");
  if (url === null) return el("div.bm-tip-walls", words);
  const icon = el("img.bm-tip-arrow");
  icon.src = url;
  icon.alt = "";
  return el("div.bm-tip-walls", icon, words);
}
