/**
 * The starts' first fights sized to who plays there (bead bzc.325.5,
 * docs/design/MAP_COMPOSITION.md section 20.8). A map is made before the
 * game knows its players, so the generator places these guards at one
 * strength for all; a new game knows every seat's faction, a drawn one too,
 * and gives each start's own guards the count of the table
 * (src/data/firstFights.ts). That costs the generator nothing.
 *
 * An open start (nobody plays it), and a guard the table does not know, keep
 * the generator's count. So does every other guard of the map.
 */
import { getCreature } from "../../data/creatures.ts";
import { firstFightCount } from "../../data/firstFights.ts";
import type { FactionId } from "../../data/types.ts";
import type { GameMap, MapObject } from "./types.ts";

/**
 * Whose a first fight is (`data.firstOf` beside the mark
 * {@link FIRST_FIGHT} of guard-roll.ts): its start's town, and its place
 * among that start's fights, 0 the weakest.
 */
export interface FirstOf {
  start: string;
  rank: number;
}
export const FIRST_OF = "firstOf";

export function firstOf(o: MapObject): FirstOf | undefined {
  return o.data[FIRST_OF] as FirstOf | undefined;
}

/**
 * The map with every start's first fights at the count for the faction that
 * `factionOf` names for its town's id (undefined: nobody plays there). A
 * copy when one changes; the source never does.
 */
export function sizeFirstFights(
  map: GameMap,
  factionOf: (townId: string) => FactionId | undefined,
): GameMap {
  let changed = false;
  const objects = map.objects.map((o) => {
    const of = o.kind === "monster" ? firstOf(o) : undefined;
    const faction = of === undefined ? undefined : factionOf(of.start);
    if (of === undefined || faction === undefined) return o;
    const def = getCreature(String(o.data["creature"]));
    const count = firstFightCount(faction, def.id, of.rank);
    if (count === undefined || count === o.data["count"]) return o;
    changed = true;
    const fv = Math.round(count * def.fightValue);
    return { ...o, data: { ...o.data, count, fv } };
  });
  return changed ? { ...map, objects } : map;
}
