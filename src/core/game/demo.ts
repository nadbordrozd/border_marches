/**
 * A demo map's own command (bead bzc.289). A demo map is one to look
 * through every town and its screens without playing for them. The map
 * carries the fact (`map.demo`, {@link isDemo}), so it is part of the game
 * state and of a save; every other map plays by the usual rules. On one:
 *
 * - player 0 sees the whole map and starts with its treasury, and each home
 *   town with a hero who carries a Keystone (newGame.ts);
 * - a town may raise any number of buildings a day; costs and the needs
 *   between buildings still hold (town.ts `build`);
 * - one command raises a whole town ({@link finishTown});
 * - there is no goal and no rival, so the game has no end (newGame.ts).
 */
import { devBuildAll } from "./dev.ts";
import { fail, isDemo } from "./state.ts";
import type { CommandResult, GameState } from "./types.ts";

/** Raises every building an owned town still lacks, free (demo maps only). */
export function finishTown(state: GameState, townId: string): CommandResult {
  if (!isDemo(state)) {
    return fail("cannot-build", "only a demo map finishes a town at a stroke");
  }
  return devBuildAll(state, townId);
}
