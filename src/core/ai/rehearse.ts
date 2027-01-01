/**
 * Plays the next computer player's turn once ahead, on copies nobody keeps
 * (bead bzc.324.3). The browser compiles code while it runs, so the first
 * computer turn after a saved game is loaded took two to three times as long
 * as the same turn later. The page runs this a step at a time while the
 * human plays. It decides nothing: another AdventureAi plays the real turn,
 * and its limits count work, so it does the same with or without this.
 */
import { aiStep, type BattleResolver, type GameState } from "../game/index.ts";
import { AdventureAi } from "./adventure-ai.ts";

/** Steps a rehearsal takes at most (an XL turn is 20 to 35). */
const MOST_STEPS = 40;

/** Yields after each step; the caller goes on when it has time. */
export function* rehearseTurn(
  state: GameState,
  resolver: BattleResolver,
): Generator<undefined, void> {
  const player = state.players.find((p) => p.kind === "ai" && !p.eliminated);
  if (player === undefined) return;
  const ai = new AdventureAi();
  let s: GameState = { ...state, currentPlayer: player.id };
  for (let i = 0; i < MOST_STEPS; i++) {
    const step = aiStep(s, (p) => (p === player.id ? ai : null), resolver);
    if (step.outcome !== "continue") return;
    s = step.state;
    yield;
  }
}
