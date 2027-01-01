/**
 * The battle's own small pictures (bead border_marches-bzc.322.6): what has
 * no content icon. Painted for the rail; the 64 px ones stand on its brass
 * discs at their own size and in a 32 px box at exactly half.
 */
import { painted } from "../painted-scene.ts";
import { BATTLE_RAIL, STAT_EMBLEMS } from "../../assets/painted-ui.ts";

const PICTURES = {
  wait: BATTLE_RAIL.wait,
  undo: BATTLE_RAIL.undo,
  retreat: BATTLE_RAIL.retreat,
  catapult: BATTLE_RAIL.catapult,
  book: BATTLE_RAIL.book,
  shield: STAT_EMBLEMS.defense,
  auto: BATTLE_RAIL.auto,
  speed: BATTLE_RAIL.speed,
  log: BATTLE_RAIL.log,
} as const;

export type DrawnIcon = keyof typeof PICTURES;

/** The picture at 32 px, or at 64 (`size`) for those painted so large. */
export function drawnIcon(id: DrawnIcon, size: 32 | 64 = 32): HTMLElement {
  const picture = PICTURES[id];
  const image = painted(
    picture,
    picture.w > size ? "bm-pic bm-pic-half" : "bm-pic",
  );
  image.setAttribute("width", String(Math.min(size, picture.w)));
  image.setAttribute("height", String(Math.min(size, picture.h)));
  return image;
}
