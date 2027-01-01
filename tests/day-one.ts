/**
 * The army of a normal player's first day (bead bzc.325.5): one dwelling
 * built, every creature the town's dwellings then hold, the town's militia,
 * and the hero's own, all by the game's own commands. And the price of a
 * single fight of it. Shared by the unit test of the first fights and the
 * script that works out their counts (tests/sim/first-fight-counts.ts).
 */
import { battlesAhead, fightPrice } from "../src/core/game/fight-price.ts";
import type { FightPrice } from "../src/core/game/fight-price.ts";
import type { BattleResolver } from "../src/core/game/battle.ts";
import type { GameState } from "../src/core/game/index.ts";
import { newGame } from "../src/core/game/newGame.ts";
import { newHeroState } from "../src/core/game/players.ts";
import { build, recruitAll, takeGarrison } from "../src/core/game/town.ts";
import { generateMap } from "../src/core/map/generate.ts";
import type { GameMap } from "../src/core/map/types.ts";
import { deriveSeed } from "../src/core/rng.ts";
import { getHeroClass } from "../src/data/classes.ts";
import { getCreature } from "../src/data/creatures.ts";
import { townTree } from "../src/data/factions.ts";
import type { HeroDef } from "../src/data/players.ts";
import type { CreatureId } from "../src/data/types.ts";

const ME = "hero-0";
let map: GameMap | undefined;
const games = new Map<string, GameState>();

const armyOf = (state: GameState): number =>
  (state.heroes.find((h) => h.id === ME)?.army ?? []).reduce(
    (sum, s) =>
      sum + (s === null ? 0 : s.count * getCreature(s.creature).fightValue),
    0,
  );

/** The hero's own faction's town of this game. */
function townId(state: GameState): string {
  const town = Object.values(state.towns).find((t) => t.owner === 0);
  if (town === undefined) throw new Error("no town");
  return town.id;
}

/** A game whose first player has this hero, on its first morning. */
function morning(def: HeroDef): GameState {
  map ??= generateMap(1, { size: "S" });
  const game = newGame(map, {
    players: [
      { kind: "human", faction: getHeroClass(def.heroClass).faction },
      { kind: "ai", faction: "random" },
    ],
  });
  return {
    ...game,
    heroes: game.heroes.map((h) =>
      h.id === ME ? newHeroState(ME, def, 0, h.x, h.y) : h,
    ),
  };
}

/** What the hero has for nothing: its own army and the town's militia. */
export function freeArmy(def: HeroDef): GameState {
  const game = morning(def);
  const taken = takeGarrison(game, townId(game));
  return taken.ok ? taken.state : game;
}

/** The hero with the whole army of a normal player's first day. */
export function dayOne(def: HeroDef): GameState {
  const known = games.get(def.id);
  if (known !== undefined) return known;
  const game = freeArmy(def);
  const town = townId(game);
  const tree = townTree(getHeroClass(def.heroClass).faction);
  let best: GameState | undefined;
  for (const [id, b] of Object.entries(tree?.buildings ?? {})) {
    if (b?.dwelling === undefined) continue;
    const built = build(game, town, id);
    if (!built.ok) continue;
    const hired = recruitAll(built.state, town);
    if (!hired.ok) continue;
    if (best === undefined || armyOf(hired.state) > armyOf(best))
      best = hired.state;
  }
  if (best === undefined) throw new Error(`${def.id} builds no dwelling`);
  games.set(def.id, best);
  return best;
}

/** What `count` of a creature on the map cost that hero, on field `field`. */
export function priceAgainst(
  state: GameState,
  creature: CreatureId,
  count: number,
  field: number,
  resolver: BattleResolver,
): FightPrice {
  const guard = Object.values(state.monsters)[0];
  if (guard === undefined) throw new Error("no guard");
  const ahead = battlesAhead(
    {
      ...state,
      seed: deriveSeed(field, "first-fight"),
      monsters: {
        ...state.monsters,
        [guard.id]: { ...guard, creature, count },
      },
    },
    [{ kind: "monster", objectId: guard.id, heroId: ME }],
  );
  if (ahead === null) throw new Error("no battle");
  return fightPrice(ahead, resolver);
}
