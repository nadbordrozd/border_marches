/**
 * The players and the poster of a named map. Pure, without the page:
 * tools/menu-posters.mjs draws the menu's posters from it.
 */
import { newGame } from "../core/game/index.ts";
import type { PlayerSetup } from "../core/game/index.ts";
import { buildNamedMap, NAMED_MAPS } from "../core/map/named.ts";
import type { NamedMapDef } from "../core/map/named.ts";
import type { FactionId } from "../data/types.ts";
import { minimapPixels } from "./minimap.ts";

export { NAMED_MAPS };

/**
 * The players of a named map: the human takes seat 0 with its faction and
 * the computer the map's recommended factions for the other seats; when
 * the human picks a faction recommended for another seat, the two swap.
 * On a demo map (bead bzc.289) the human is alone.
 */
export function namedPlayerSetups(
  def: NamedMapDef,
  faction: FactionId,
): PlayerSetup[] {
  if (def.demo !== undefined) return [{ kind: "human", faction }];
  const factions = [...def.factions];
  const k = factions.indexOf(faction);
  if (k > 0) factions[k] = factions[0] ?? faction;
  factions[0] = faction;
  return factions.map((f, i) => ({
    kind: i === 0 ? "human" : "ai",
    faction: f,
  }));
}

export interface PosterPixels {
  readonly width: number;
  readonly height: number;
  readonly pixels: Uint8ClampedArray<ArrayBuffer>;
}

/** Minimap pixels of a named map at its start, unfogged. */
export function namedMapPixels(def: NamedMapDef): PosterPixels {
  const state = newGame(buildNamedMap(def), {
    seed: def.seed,
    players: namedPlayerSetups(def, def.factions[0] ?? "humans"),
  });
  // Player -1 sees no fog: the whole map, every town in its owner colour.
  return {
    width: state.map.width,
    height: state.map.height,
    pixels: minimapPixels(state, -1),
  };
}
