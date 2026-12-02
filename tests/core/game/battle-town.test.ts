/**
 * The defending town on the battle setup (bead bzc.228,
 * docs/design/BATTLE_SCENE.md 6 (c)): a battle at a town carries its
 * faction and fort level for the battlefield's look; a battle in the field
 * carries none.
 */
import { describe, expect, it } from "vitest";
import {
  battleSetup,
  cloneState,
  findPath,
  moveHeroAlong,
  newGame,
  type GameState,
  type PlayerSetup,
} from "../../../src/core/game/index.ts";
import type { MapObject } from "../../../src/core/map/types.ts";
import {
  buildMap,
  field,
  gameOn,
  heroStart,
  monster,
  ok,
  town,
} from "./helpers.ts";

const PLAYERS: PlayerSetup[] = [
  { kind: "human", faction: "humans" },
  { kind: "ai", faction: "undead" },
];

/** Player 0: town (0,1), hero (1,1). Player 1: town (11,1), hero (10,1). */
function twoPlayers(extra: MapObject[] = []): GameState {
  const objects: MapObject[] = [
    town("t0", 0, 1, 0),
    heroStart(1, 1, 0),
    town("t1", 11, 1, 1),
    heroStart(10, 1, 1),
    ...extra,
  ];
  const s = newGame(buildMap(field(12, 3), objects), { players: PLAYERS });
  for (const t of Object.values(s.towns)) t.garrison.fill(null);
  return s;
}

function attack(s: GameState, heroId: string, x: number, y: number): GameState {
  const path = findPath(s, heroId, x, y, { ignoreFog: true });
  if (path === null) throw new Error(`no path to ${x},${y}`);
  return ok(moveHeroAlong(s, heroId, path.steps)).state;
}

describe("the defending town on the battle setup", () => {
  it("is absent in a battle in the field", () => {
    const s = gameOn(field(7, 3), [monster("m", 3, 1)], 0, 1);
    const at = attack(s, "hero-0", 3, 1);
    const setup = battleSetup(at)!;
    expect(setup.battle.kind).toBe("monster");
    expect(setup.town).toBeUndefined();
    expect("town" in setup).toBe(false);
  });

  it("is absent when two heroes meet outside a town", () => {
    const at = attack(twoPlayers(), "hero-0", 10, 1);
    const setup = battleSetup(at)!;
    expect(setup.battle.kind).toBe("hero");
    expect(setup.town).toBeUndefined();
  });

  it("names the garrisoned town's faction and fort level", () => {
    const s = cloneState(twoPlayers());
    s.heroes[1]!.x = 5; // away from its town
    s.heroes[1]!.y = 0;
    const t1 = s.towns["t1"]!;
    t1.garrison[0] = { creature: "squire", count: 5 };
    const camp = battleSetup(attack(s, "hero-0", 11, 1))!;
    expect(camp.battle.kind).toBe("town");
    expect(camp.town).toEqual({
      faction: t1.faction,
      fortLevel: 0,
      isHold: false,
    });
    t1.buildings.push("fort-1", "fort-2");
    const fort = battleSetup(attack(s, "hero-0", 11, 1))!;
    expect(fort.town).toEqual({
      faction: t1.faction,
      fortLevel: 2,
      isHold: false,
    });
  });

  it("names the town a defending hero stands in", () => {
    const s = cloneState(twoPlayers());
    s.heroes[1]!.x = 11; // standing in its town
    s.towns["t1"]!.buildings.push("fort-1");
    const at = attack(s, "hero-0", 11, 1);
    expect(at.pendingBattle?.townId).toBe("t1");
    const setup = battleSetup(at)!;
    expect(setup.battle.kind).toBe("hero");
    expect(setup.town).toEqual({
      faction: s.towns["t1"]!.faction,
      fortLevel: 1,
      isHold: false,
    });
  });

  it("marks the Warlord's Hold", () => {
    const s = gameOn(field(4, 1), [town("hold", 2, 0, null)]);
    const at = attack(s, "hero-0", 2, 0);
    const setup = battleSetup(at)!;
    expect(setup.town).toMatchObject({ isHold: true });
    expect(setup.town?.faction).toBe(at.towns["hold"]!.faction);
  });

  it("is derived from the state, so a reloaded game rebuilds it", () => {
    const s = cloneState(twoPlayers());
    s.heroes[1]!.x = 11;
    const at = attack(s, "hero-0", 11, 1);
    const copy = JSON.parse(JSON.stringify(at)) as GameState;
    expect(battleSetup(copy)).toEqual(battleSetup(at));
  });
});
