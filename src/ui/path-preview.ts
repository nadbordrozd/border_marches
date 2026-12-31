/**
 * The planned walk as the map draws it (render/map/path-markers.ts), from
 * the path the rules planned and the fight they say it runs into.
 */
import { isLilyStep } from "../core/game/index.ts";
import type { GameState, HeroState, Path } from "../core/game/index.ts";
import type { GameMap } from "../core/map/types.ts";
import type { PathMarkerStep } from "../render/map/path-markers.ts";
import type { FightReader } from "./fight-odds.ts";
import { fightLabel, walkFight } from "./map-clicks.ts";

/**
 * A planned step as the path preview draws it: today or later, a
 * building on the way (bzc.107), a boarding's anchor, a day-ending
 * landing's ring (bzc.149) and Lily Road's pads (bzc.159).
 */
function previewStep(
  map: GameMap,
  s: Path["steps"][number],
  danger: Pick<PathMarkerStep, "danger" | "fight">,
): PathMarkerStep {
  return {
    ...danger,
    x: s.x,
    y: s.y,
    reachable: s.day === 0,
    // Through a building only when no way round exists (bzc.107).
    ...(s.building === undefined ? {} : { visit: true }),
    ...(s.board === undefined ? {} : { board: true }),
    ...(s.endsDay === true ? { landEndsDay: true } : {}),
    ...(isLilyStep(map, s) ? { lily: true } : {}),
  };
}

/**
 * The planned walk as the map draws it. A fight on it (map-clicks.ts
 * walkFight) shows where the player looks: the path is red from the step
 * that sets it off, and swords stand there, or on the stack or hero the
 * walk attacks, with a word on how it looks.
 */
export function previewSteps(
  state: GameState,
  hero: HeroState,
  path: Path,
  read?: FightReader,
): PathMarkerStep[] {
  const fight = walkFight(state, hero, path);
  const { steps } = path;
  const swords =
    fight === null
      ? -1
      : steps[steps.length - 1]?.attack === true
        ? steps.length - 1
        : fight.step;
  return steps.map((s, i) => {
    if (fight === null) return previewStep(state.map, s, {});
    const danger = i >= fight.step;
    if (i !== swords) return previewStep(state.map, s, { danger });
    const { text, odds } = fightLabel(hero, fight, read);
    const tone =
      // Not known yet: neither good nor bad.
      odds === "even" || odds === null
        ? "even"
        : odds === "easy" || odds === "likely"
          ? "good"
          : "bad";
    return previewStep(state.map, s, { danger, fight: { text, tone } });
  });
}
