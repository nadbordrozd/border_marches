/**
 * Stepping back from a neutral guard before the battle (bead bzc.321.27):
 * when there is a way back, and what it costs. And the planned walk a hero
 * keeps over the night.
 */
import { describe, expect, it } from "vitest";
import {
  endDay,
  fightPendingBattle,
  findPath,
  moveHeroAlong,
  setHeroGoal,
  stepBack,
} from "../../../src/core/game/index.ts";
import type { GameState } from "../../../src/core/game/index.ts";
import type { MapObject } from "../../../src/core/map/types.ts";
import { sendToTavern } from "../../../src/core/game/players.ts";
import { cloneState } from "../../../src/core/game/state.ts";
import { loadGame, saveGame } from "../../../src/ui/save.ts";
import {
  errorOf,
  field,
  gameOn,
  monster,
  ok,
  pickup,
  town,
} from "./helpers.ts";

/** The first hero's walk to (x, y), as the map plans it. */
function walk(s: GameState, x: number, y: number): GameState {
  const path = findPath(s, "hero-0", x, y, { ignoreFog: true })!;
  return ok(moveHeroAlong(s, "hero-0", path.steps)).state;
}
const back = (s: GameState) => s.pendingBattle?.back;

describe("a step back from a neutral guard", () => {
  const met = () => walk(gameOn(field(7, 3), [monster("m", 3, 1)], 0, 1), 3, 1);

  it("puts the hero on the cell before, the walk spent, nothing else lost", () => {
    const at = met();
    expect(at.heroes[0]).toMatchObject({ x: 2, y: 1, mp: 1300 });
    const { state, events } = ok(stepBack(at));
    expect(state).toEqual({
      ...at,
      pendingBattle: null,
      heroes: at.heroes.map((h) =>
        h.id === "hero-0" ? { ...h, x: 1, y: 1 } : h,
      ),
    });
    expect(events).toEqual([
      {
        type: "moved",
        heroId: "hero-0",
        cells: [[1, 1]],
        mpSpent: 0,
        stop: "back",
      },
    ]);
  });

  it("finds the same battlefield when the hero comes again", () => {
    const at = met();
    const again = walk(ok(stepBack(at)).state, 3, 1);
    expect(again.pendingBattle).toEqual(at.pendingBattle);
    expect(again.battles).toBe(at.battles);
    expect(again.heroes[0]!.mp).toBeLessThan(at.heroes[0]!.mp);
  });

  it("leaves a hero that already stood beside it where it stands", () => {
    const s = gameOn(field(3, 1), [monster("m", 2, 0)], 1, 0);
    const at = ok(moveHeroAlong(s, "hero-0", [{ x: 2, y: 0 }])).state;
    const { state } = ok(stepBack(at));
    expect(state.heroes[0]).toMatchObject({ x: 1, y: 0, mp: 1500 });
    expect(state.pendingBattle).toBeNull();
  });

  // Re-pinned (bead bzc.321.32, was "no step back"): the game never takes
  // an army the player did not stake.
  it("from a guard that catches the hero on its way", () => {
    const s = gameOn(field(7, 3), [monster("m", 3, 1)], 0, 1);
    // Past the stack, not to it.
    const at = ok(
      moveHeroAlong(s, "hero-0", [
        { x: 1, y: 1 },
        { x: 2, y: 1 },
      ]),
    ).state;
    expect(at.pendingBattle?.objectId).toBe("m");
    const { state } = ok(stepBack(at));
    expect(state.heroes[0]).toMatchObject({ x: 1, y: 1 });
    expect(state.pendingBattle).toBeNull();
    // No way past it: the same step meets the same guard.
    expect(walk(state, 2, 1).pendingBattle?.objectId).toBe("m");
  });

  it("from the guard of a thing the hero reaches for, which stays", () => {
    const things: MapObject[] = [
      pickup("ore", 3, 1, { resource: "ore", amount: 4 }),
      monster("m", 4, 1),
    ];
    const start = gameOn(field(7, 3), things, 0, 1);
    const at = walk(start, 3, 1);
    expect(at.pendingBattle?.pickupId).toBe("ore");
    const { state } = ok(stepBack(at));
    expect(state.pendingBattle).toBeNull();
    expect(state.collected).not.toContain("ore");
    expect(state.players[0]!.resources).toEqual(start.players[0]!.resources);
    expect(state.monsters["m"]).toEqual(start.monsters["m"]);
    expect(walk(state, 3, 1).pendingBattle?.objectId).toBe("m");
  });
});

describe("no step back", () => {
  it("from the next stack after a fight", () => {
    const s = gameOn(
      field(5, 3),
      [monster("a", 2, 0), monster("b", 2, 2)],
      0,
      1,
    );
    const at = walk(s, 2, 2);
    expect(back(at)).toBeDefined();
    const won = ok(
      fightPendingBattle(at, (setup) => ({
        winner: "attacker",
        attacker: setup.attacker.stacks.map((x) => x?.count ?? 0),
        defender: setup.defender.stacks.map(() => 0),
      })),
    ).state;
    expect(won.pendingBattle?.objectId).toBe("a");
    expect(back(won)).toBeUndefined();
  });

  it("from a town's garrison, or with no battle at all", () => {
    const s = gameOn(field(4, 1), [town("hold", 2, 0, null)], 0, 0);
    expect(errorOf(stepBack(s))).toBe("no-battle");
    const at = walk(s, 2, 0);
    expect(at.pendingBattle?.kind).toBe("town");
    expect(errorOf(stepBack(at))).toBe("no-battle");
  });
});

describe("a planned walk", () => {
  const planned = () =>
    setHeroGoal(gameOn(field(40, 1), [], 0, 0), "hero-0", { x: 30, y: 0 });

  it("is still the hero's in the morning, and in the save", () => {
    const morning = ok(endDay(planned())).state;
    expect(morning.heroes[0]!.goal).toEqual({ x: 30, y: 0 });
    const kept = new Map<string, string>();
    const storage = {
      getItem: (k: string) => kept.get(k) ?? null,
      setItem: (k: string, v: string) => void kept.set(k, v),
      removeItem: (k: string) => void kept.delete(k),
    };
    expect(saveGame(storage, morning)).toBe(true);
    expect(loadGame(storage)?.heroes[0]!.goal).toEqual({ x: 30, y: 0 });
  });

  it("goes when it is dropped, and when the hero leaves the map", () => {
    const s = planned();
    expect("goal" in setHeroGoal(s, "hero-0", null).heroes[0]!).toBe(false);
    const beaten = cloneState(s);
    sendToTavern(beaten, beaten.heroes[0]!);
    expect(beaten.heroes[0]!.goal).toBeUndefined();
  });
});
