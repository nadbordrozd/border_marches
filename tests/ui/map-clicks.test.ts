// Clicking towns on the adventure map (bead border_marches-50f): plan a
// path with a hero selected, open an own town on a double-click, with no
// hero or with the hero inside; enemy and neutral towns as before.
import { describe, expect, it } from "vitest";
import type { GameState, HeroState } from "../../src/core/game/index.ts";
import {
  DOUBLE_CLICK_MS,
  isDoubleClick,
  ownHeroClick,
  targetName,
  townClickAction,
  type TownClick,
} from "../../src/ui/map-clicks.ts";
import { pathLine, pathSummary } from "../../src/ui/hints.ts";
import { guardedWords } from "../../src/ui/format.ts";
import { withThe } from "../../src/data/artifacts.ts";
import { field, gameOn, pickup } from "../core/game/helpers.ts";

const base: TownClick = {
  own: true,
  heroSelected: true,
  heroInTown: false,
  plannedHere: false,
  double: false,
};

describe("townClickAction: own towns", () => {
  it("plans a path there with a hero selected, then walks after the double-click window", () => {
    expect(townClickAction(base)).toBe("plan");
    expect(townClickAction({ ...base, plannedHere: true })).toBe("walk-later");
  });

  it("opens on a double-click, never walking", () => {
    expect(townClickAction({ ...base, double: true })).toBe("open");
    expect(townClickAction({ ...base, double: true, plannedHere: true })).toBe(
      "open",
    );
  });

  it("opens on a single click with no hero or with the hero inside", () => {
    expect(townClickAction({ ...base, heroSelected: false })).toBe("open");
    expect(townClickAction({ ...base, heroInTown: true })).toBe("open");
  });
});

describe("townClickAction: enemy and neutral towns", () => {
  const foreign = { ...base, own: false };

  it("plans, then walks on the next click, as before", () => {
    expect(townClickAction(foreign)).toBe("plan");
    expect(townClickAction({ ...foreign, plannedHere: true })).toBe("walk");
    expect(townClickAction({ ...foreign, double: true })).toBe("plan");
  });

  it("does nothing without a hero, and never opens", () => {
    expect(townClickAction({ ...foreign, heroSelected: false })).toBe("none");
    expect(townClickAction({ ...foreign, heroInTown: true })).toBe("none");
    expect(
      townClickAction({ ...foreign, heroSelected: false, double: true }),
    ).toBe("none");
  });
});

describe("isDoubleClick", () => {
  it("needs the same town within DOUBLE_CLICK_MS", () => {
    const last = { key: "town-1", at: 1000 };
    expect(isDoubleClick(null, "town-1", 1000)).toBe(false);
    expect(isDoubleClick(last, "town-1", 1000 + DOUBLE_CLICK_MS)).toBe(true);
    expect(isDoubleClick(last, "town-1", 1001 + DOUBLE_CLICK_MS)).toBe(false);
    expect(isDoubleClick(last, "town-2", 1100)).toBe(false);
  });
});

// Clicking another own hero (bead bzc.254): meet side by side, else plan
// the walk to meet it (a second click walks), else select it.
describe("ownHeroClick", () => {
  function two(fx: number, fy: number): [GameState, HeroState, HeroState] {
    const s = gameOn(field(12, 5), [], 1, 2);
    for (const p of s.players) p.explored.fill(true);
    const a = s.heroes[0]!;
    a.mp = 1500;
    a.maxMp = 1500;
    const b: HeroState = { ...structuredClone(a), id: "hero-9", x: fx, y: fy };
    s.heroes.push(b);
    return [s, a, b];
  }

  it("meets side by side, even with no moves left", () => {
    const [s, a, b] = two(2, 3);
    expect(ownHeroClick(s, a, b, null).action).toBe("meet");
    a.mp = 0;
    expect(ownHeroClick(s, a, b, null).action).toBe("meet");
  });

  it("plans the walk to meet, and walks it on the second click", () => {
    const [s, a, b] = two(8, 2);
    const first = ownHeroClick(s, a, b, null);
    expect(first.action).toBe("plan");
    expect(first.path?.steps.at(-1)?.meet).toBe(true);
    expect(ownHeroClick(s, a, b, { x: 8, y: 2 }).action).toBe("walk");
    // Another plan elsewhere does not count.
    expect(ownHeroClick(s, a, b, { x: 5, y: 2 }).action).toBe("plan");
    const line = pathLine(pathSummary(first.path!, a));
    expect(line).toBe("Today: 600 moves, then meet");
  });

  it("selects with no hero selected, no way there or no step today", () => {
    const [s, a, b] = two(8, 2);
    expect(ownHeroClick(s, undefined, b, null).action).toBe("select");
    a.mp = 50;
    const tired = ownHeroClick(s, a, b, null);
    expect(tired.action).toBe("select");
    expect(tired.path).not.toBeNull();
    a.mp = 1500;
    for (let y = 0; y < 5; y++) {
      const cell = s.map.cells[y * s.map.width + 6]!;
      cell.terrain = "water";
    }
    const cut = ownHeroClick(s, a, b, null);
    expect(cut).toEqual({ action: "select", path: null });
  });
});

describe("names with a The of their own, and the same thing twice (bzc.321.32)", () => {
  it("says the once, and counts what is there twice", () => {
    expect(withThe("The Thirteenth Chime")).toBe("the Thirteenth Chime");
    expect(withThe("Galoshes")).toBe("the Galoshes");
    expect(withThe("the marked guard")).toBe("the marked guard");
    expect(guardedWords(["Resource Pile", "Resource Pile"])).toBe(
      "2 Resource Piles",
    );
    expect(guardedWords(["Sawmill", "Resource Pile", "Resource Pile"])).toBe(
      "the Sawmill and 2 Resource Piles",
    );
    const s = gameOn(
      field(5, 1),
      [
        {
          ...pickup("bell", 3, 0, {
            type: "loose-artifact",
            artifact: "the-thirteenth-chime",
          }),
          kind: "artifact" as const,
        },
      ],
      0,
      0,
    );
    const obj = s.map.objects.find((o) => o.id === "bell")!;
    expect(targetName(s, obj)).toBe("the Thirteenth Chime");
  });
});
