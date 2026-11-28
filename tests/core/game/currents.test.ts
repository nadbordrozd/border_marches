/**
 * Currents (docs/design/NAVAL.md 2.4, bead bzc.173): a step along a current
 * costs half, against or across it the usual; paths and reach prefer them;
 * saves without them are unchanged. Small hand-built states only.
 */
import { describe, expect, it } from "vitest";
import {
  findPath,
  moveHeroAlong,
  reachableCells,
  type GameState,
  type HeroState,
} from "../../../src/core/game/index.ts";
import { currentAt, isWithCurrent } from "../../../src/core/game/naval.ts";
import { reachFor } from "../../../src/core/ai/reach.ts";
import { validateMap } from "../../../src/core/map/types.ts";
import type { SeaCurrent } from "../../../src/core/map/types.ts";
import { readSave, saveGame, type SaveStorage } from "../../../src/ui/save.ts";
import { describeCell } from "../../../src/ui/format.ts";
import { ok } from "./helpers.ts";
import { STRAIT, boat, navalGame } from "./naval-helpers.ts";

/** A straight current from (x0, y) to (x1, y). */
function along(x0: number, x1: number, y: number): SeaCurrent {
  const step = x1 >= x0 ? 1 : -1;
  const n = Math.abs(x1 - x0) + 1;
  return {
    cells: Array.from({ length: n }, (_, k): [number, number] => [
      x0 + k * step,
      y,
    ]),
  };
}

/**
 * The strait game with the hero aboard a ship at (x, y), 1500 sea points
 * and the map's currents.
 */
function afloat(currents: SeaCurrent[], x = 5, y = 5): GameState {
  const s = navalGame(STRAIT, [], [boat("b", x, y, 0)], 4, 5);
  const map = currents.length > 0 ? { ...s.map, currents } : s.map;
  for (const p of s.players) p.explored.fill(true);
  return {
    ...s,
    map,
    heroes: s.heroes.map((h) => ({
      ...h,
      x,
      y,
      mp: 1500,
      maxMp: 1500,
      seaMaxMp: 1500,
    })),
  };
}

const hero = (s: GameState): HeroState => s.heroes[0]!;
const cost = (s: GameState, x: number, y: number): number =>
  findPath(s, hero(s).id, x, y, { ignoreFog: true })!.total;

describe("currents (NAVAL 2.4)", () => {
  it("halve a step along them, not against or across", () => {
    const s = afloat([along(5, 9, 5)]);
    expect(validateMap(s.map)).toEqual([]);
    expect(isWithCurrent(s.map, 5, 5, 6, 5)).toBe(true);
    expect(isWithCurrent(s.map, 6, 5, 5, 5)).toBe(false);
    // Along it: 4 steps of 50.
    expect(cost(s, 9, 5)).toBe(200);
    // Against it, from its tail: the usual 100 a step.
    expect(cost(afloat([along(5, 9, 5)], 9, 5), 5, 5)).toBe(400);
    // Across it: one cell up and one down, both the usual.
    const across = afloat([along(5, 9, 5)], 7, 4);
    expect(cost(across, 7, 6)).toBe(200);
    // Two cells at once along it is no step of it: only the next counts.
    expect(isWithCurrent(s.map, 5, 5, 7, 5)).toBe(false);
  });

  it("make a diagonal step 71", () => {
    const s = afloat(
      [
        {
          cells: [
            [5, 5],
            [6, 6],
            [7, 7],
          ],
        },
      ],
      5,
      5,
    );
    expect(cost(s, 7, 7)).toBe(142);
    expect(cost(afloat([]), 7, 7)).toBe(282);
  });

  it("are taken by paths even when they are the longer way", () => {
    // The current runs along row 3, two rows north of the straight way.
    const s = afloat([along(5, 14, 3)]);
    const path = findPath(s, hero(s).id, 14, 5, { ignoreFog: true })!;
    expect(path.total).toBeLessThan(9 * 100);
    expect(path.steps.some((p) => p.y === 3)).toBe(true);
    expect(cost(afloat([]), 14, 5)).toBe(900);
  });

  it("give the same costs as an exhaustive search (the A* stays admissible)", () => {
    // Two currents that bend and cross the way.
    const currents: SeaCurrent[] = [
      along(14, 6, 1),
      {
        cells: [
          [6, 3],
          [7, 4],
          [8, 5],
          [9, 6],
          [10, 7],
          [10, 8],
          [11, 9],
          [12, 10],
          [13, 10],
        ],
      },
    ];
    const s = afloat(currents);
    const all = reachableCells(s, hero(s).id, 100_000, { ignoreFog: true });
    for (let y = 0; y < 12; y++) {
      for (let x = 5; x < 15; x++) {
        if (x === 5 && y === 5) continue;
        expect(cost(s, x, y), `${x},${y}`).toBe(all.get(y * 20 + x));
      }
    }
  });

  it("carry a walk further on the same points, and the AI's reach with it", () => {
    const s = afloat([along(5, 14, 5)]);
    const low = {
      ...s,
      heroes: s.heroes.map((h) => ({ ...h, mp: 300 })),
    };
    const path = findPath(low, hero(low).id, 11, 5, { ignoreFog: true })!;
    expect(path.steps.every((p) => p.day === 0)).toBe(true);
    const walked = ok(moveHeroAlong(low, hero(low).id, path.steps)).state;
    expect([hero(walked).x, hero(walked).mp]).toEqual([11, 0]);
    const reach = reachFor(low, hero(low), 300);
    expect(reach.cost.has(5 * 20 + 11)).toBe(true);
    const still = afloat([]);
    const shortReach = reachFor(still, hero(still), 300);
    expect(shortReach.cost.has(5 * 20 + 11)).toBe(false);
  });

  it("say which way they run on hover", () => {
    const s = afloat([along(9, 6, 5)]);
    const player = hero(s).owner;
    s.players.find((p) => p.id === player)!.explored.fill(true);
    expect(describeCell(s, player, 8, 5)).toBe(
      [
        "Current",
        "Runs west. Ships sail here.",
        "A step along it costs 50 (71 diagonally), half the usual.",
        "Against or across it costs the usual 100.",
      ].join("\n"),
    );
    expect(describeCell(s, player, 6, 5)).toContain("Runs west and ends here.");
    expect(currentAt(s.map, 10, 5)).toBeNull();
    expect(describeCell(s, player, 10, 5)).toContain("Ships sail here.");
  });

  it("are saved with the map; a save without them loads as it was", () => {
    const store = new Map<string, string>();
    const storage: SaveStorage = {
      getItem: (k) => store.get(k) ?? null,
      setItem: (k, v) => void store.set(k, v),
      removeItem: (k) => void store.delete(k),
    };
    for (const currents of [[along(5, 9, 5)], []]) {
      const s = afloat(currents);
      expect(saveGame(storage, s)).toBe(true);
      const read = readSave(storage);
      expect(read.kind).toBe("ok");
      if (read.kind !== "ok") continue;
      expect(read.state.map.currents).toEqual(s.map.currents);
      expect("currents" in read.state.map).toBe(currents.length > 0);
      expect(cost(read.state, 9, 5)).toBe(currents.length > 0 ? 200 : 400);
    }
  });

  it("are refused on a dry map, off the water, broken or doubled", () => {
    const s = afloat([]);
    const check = (currents: SeaCurrent[], naval = true): string =>
      validateMap({ ...s.map, naval, currents }).join("; ");
    expect(check([along(5, 9, 5)], false)).toContain("dry map");
    expect(check([along(2, 6, 5)])).toContain("not water");
    expect(
      check([
        {
          cells: [
            [5, 5],
            [7, 5],
          ],
        },
      ]),
    ).toContain("does not follow");
    expect(check([along(5, 9, 5), along(9, 11, 5)])).toContain("used twice");
  });
});
