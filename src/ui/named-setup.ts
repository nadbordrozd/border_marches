/**
 * The poster and the start towns of a named map. Pure, without the page:
 * tools/menu-posters.mjs writes the menu's posters from it.
 */
import { newGame } from "../core/game/index.ts";
import type { GameState } from "../core/game/index.ts";
import { buildNamedMap, NAMED_MAPS } from "../core/map/named.ts";
import type { NamedMapDef } from "../core/map/named.ts";
import { minimapPixels } from "./minimap.ts";

export { NAMED_MAPS };

export interface PosterPixels {
  readonly width: number;
  readonly height: number;
  readonly pixels: Uint8ClampedArray<ArrayBuffer>;
}

/** A named map's game at its start, with its own factions. */
function posterGame(def: NamedMapDef): GameState {
  return newGame(buildNamedMap(def), {
    seed: def.seed,
    players:
      def.demo === undefined
        ? def.factions.map((faction) => ({ kind: "ai", faction }))
        : [{ kind: "human", faction: def.factions[0] ?? "humans" }],
  });
}

/** Minimap pixels of a named map at its start, unfogged. */
export function namedMapPixels(
  def: NamedMapDef,
  state: GameState = posterGame(def),
): PosterPixels {
  // Player -1 sees no fog: the whole map, every town in its owner colour.
  return {
    width: state.map.width,
    height: state.map.height,
    pixels: minimapPixels(state, -1),
  };
}

/** Where each seat's start towns stand on the poster, in percent. */
export type PosterStarts = ReadonlyArray<ReadonlyArray<readonly number[]>>;

/**
 * The middle of every start town, by seat: src/assets/posters/starts.json,
 * which the setup marks on the poster (bead bzc.292). A demo map has none:
 * nobody picks a seat there.
 */
export function namedMapStarts(
  def: NamedMapDef,
  state: GameState = posterGame(def),
): PosterStarts {
  return def.demo === undefined ? startsOf(state) : [];
}

/** The middle of every player's towns, in percent of the map. */
export function startsOf(state: GameState): PosterStarts {
  const { map } = state;
  const percent = (sum: number, cells: number, side: number): number =>
    Math.round((1000 * (sum / cells + 0.5)) / side) / 10;
  return state.players.map((p) =>
    map.objects
      .filter((o) => o.kind === "town" && state.towns[o.id]?.owner === p.id)
      .map((o) => {
        const cells = [[o.x, o.y] as const, ...o.blocked];
        const sum = (axis: 0 | 1): number =>
          cells.reduce((n, c) => n + c[axis], 0);
        return [
          percent(sum(0), cells.length, map.width),
          percent(sum(1), cells.length, map.height),
        ];
      }),
  );
}
