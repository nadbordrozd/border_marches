/**
 * The code's explicit faction defaults (FACTION_LOST_WORLD.md section 12,
 * bead border_marches-bzc.211). None of them is the Lost World, so that
 * faction's rebuild moves only its own pins. The fallback sprites live with
 * the art lookups (`PLACEHOLDER_HERO` in src/assets/unit-art.ts, `townArt`
 * in src/assets/town-art.ts).
 */
import type { FactionId } from "./types.ts";

/** The faction of a player that is not given one (`newGame`): the Realm. */
export const DEFAULT_FACTION: FactionId = "humans";

/**
 * The faction a map writes on a player's town before a game starts (the
 * generator and `prepareStarts`): none. `newGame` replaces it with the
 * owner's faction.
 */
export const START_TOWN_FACTION: FactionId = "neutral";
