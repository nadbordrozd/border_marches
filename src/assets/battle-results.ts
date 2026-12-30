/**
 * The paintings of the window after a battle (bead border_marches-bzc.321.9,
 * studio set battle-results): the field after a victory and after a defeat,
 * and the hero's standard, whose white cloth src/ui/battle/result-window.ts
 * dyes in the player's colour. All shown 1:1, like the portraits and icons
 * laid over them.
 */
import type { ImageAsset } from "./manifest";

const result = (
  name: "won" | "lost" | "standard",
  w: number,
  h: number,
): ImageAsset => ({
  key: `battle-result-${name}`,
  path: `assets/battle/results/${name}.png`,
  w,
  h,
  category: "battle-result",
});

export const RESULT_WON = result("won", 768, 336);
export const RESULT_LOST = result("lost", 768, 336);
export const HERO_STANDARD = result("standard", 216, 310);

export const BATTLE_RESULT_ASSETS: readonly ImageAsset[] = [
  RESULT_WON,
  RESULT_LOST,
  HERO_STANDARD,
];
