// Walking a hero up to another own hero (bead border_marches-bzc.254):
// with PathOptions.meet the path ends beside the friend with a free `meet`
// step onto its cell; moveHeroAlong stops beside it ("meet"). Without the
// option (the AI) there is still no path. Hand-built states only.
import { describe, expect, it } from "vitest";
import {
  findPath,
  moveHeroAlong,
  standsOn,
  type GameState,
  type HeroState,
} from "../../../src/core/game/index.ts";
import { errorOf, field, gameOn, monster, ok } from "./helpers.ts";
import { STRAIT, navalGame } from "./naval-helpers.ts";

const MEET = { ignoreFog: true, meet: true } as const;

/** Adds an own hero "hero-9" at (x, y), a copy of hero-0. */
function friend(s: GameState, x: number, y: number): HeroState {
  const h = s.heroes[0]!;
  const f: HeroState = { ...structuredClone(h), id: "hero-9", x, y };
  s.heroes.push(f);
  return f;
}

const me = (s: GameState): HeroState =>
  s.heroes.find((h) => h.id === "hero-0")!;

describe("findPath to an own hero", () => {
  it("has no path without the option, as before (the AI)", () => {
    const s = gameOn(field(10, 3), [], 1, 1);
    friend(s, 6, 1);
    expect(findPath(s, "hero-0", 6, 1, { ignoreFog: true })).toBeNull();
  });

  it("ends beside the friend with a free meet step onto its cell", () => {
    const s = gameOn(field(10, 3), [], 1, 1);
    friend(s, 6, 1);
    const path = findPath(s, "hero-0", 6, 1, MEET)!;
    const last = path.steps[path.steps.length - 1]!;
    expect(last).toMatchObject({ x: 6, y: 1, cost: 0, attack: false });
    expect(last.meet).toBe(true);
    expect(standsOn(last)).toBe(false);
    const stand = path.steps[path.steps.length - 2]!;
    expect(Math.max(Math.abs(stand.x - 6), Math.abs(stand.y - 1))).toBe(1);
    // Four steps of 100 to (5, 1): the meeting itself costs nothing.
    expect(path.total).toBe(400);
    expect(
      path.steps.every((st, i) => i === path.steps.length - 1 || standsOn(st)),
    ).toBe(true);
  });

  it("is the meet step alone when the heroes already stand side by side", () => {
    const s = gameOn(field(10, 3), [], 1, 1);
    friend(s, 2, 2);
    const path = findPath(s, "hero-0", 2, 2, MEET)!;
    expect(path.steps).toHaveLength(1);
    expect(path.steps[0]).toMatchObject({ x: 2, y: 2, cost: 0, meet: true });
  });

  it("has no path to a friend walled off by mountains", () => {
    const s = gameOn(["gggMgg", "gggMgg", "gggMgg"], [], 0, 1);
    friend(s, 5, 1);
    expect(findPath(s, "hero-0", 5, 1, MEET)).toBeNull();
  });

  it("plans the walk to the guard first when the friend lies beyond it", () => {
    // A one-row corridor: the goblins' zone covers every way to the friend.
    const s = gameOn(field(10, 1), [monster("m", 4, 0, "goblin", 5)], 0, 0);
    friend(s, 8, 0);
    const path = findPath(s, "hero-0", 8, 0, {
      ...MEET,
      throughGuards: true,
    })!;
    expect(path.blockedBy).toBe("m");
    expect(path.steps.some((st) => st.meet === true)).toBe(false);
  });

  it("plans a meeting on a naval map too", () => {
    const s = navalGame(STRAIT, [], [], 4, 5);
    friend(s, 1, 8);
    const path = findPath(s, "hero-0", 1, 8, MEET)!;
    const last = path.steps[path.steps.length - 1]!;
    expect(last).toMatchObject({ x: 1, y: 8, cost: 0, meet: true });
    expect(last.afloat).toBeUndefined();
  });
});

describe("moveHeroAlong to an own hero", () => {
  it("stops beside the friend with stop 'meet', paying only the walk", () => {
    const s = gameOn(field(10, 3), [], 1, 1);
    friend(s, 6, 1);
    const path = findPath(s, "hero-0", 6, 1, MEET)!;
    const r = ok(moveHeroAlong(s, "hero-0", path.steps));
    expect(r.events[0]).toMatchObject({
      type: "moved",
      stop: "meet",
      mpSpent: 400,
    });
    const h = me(r.state);
    expect({ x: h.x, y: h.y }).toEqual({ x: 5, y: 1 });
    expect(r.state.pendingBattle ?? null).toBeNull();
  });

  it("meets at once from beside the friend, even with no moves left", () => {
    const s = gameOn(field(10, 3), [], 1, 1);
    friend(s, 2, 1);
    me(s).mp = 0;
    const r = ok(moveHeroAlong(s, "hero-0", [{ x: 2, y: 1 }]));
    expect(r.events[0]).toMatchObject({ stop: "meet", mpSpent: 0, cells: [] });
  });

  it("stops for the night when the walk does not reach the friend today", () => {
    const s = gameOn(field(30, 1), [], 0, 0);
    friend(s, 25, 0);
    const path = findPath(s, "hero-0", 25, 0, MEET)!;
    const r = ok(moveHeroAlong(s, "hero-0", path.steps));
    expect(r.events[0]).toMatchObject({ stop: "no-mp" });
  });

  it("refuses a path that runs through a friend", () => {
    const s = gameOn(field(10, 1), [], 0, 0);
    friend(s, 2, 0);
    expect(
      errorOf(
        moveHeroAlong(s, "hero-0", [
          { x: 1, y: 0 },
          { x: 2, y: 0 },
          { x: 3, y: 0 },
        ]),
      ),
    ).toBe("bad-path");
  });
});
