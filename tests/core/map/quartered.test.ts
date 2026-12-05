/**
 * The Quartered Crown (bead bzc.246, docs/design/MAP_COMPOSITION.md
 * section 18). The user: "Make another map. have all the biomes on it and a
 * bunch of water. Maybe 1 big landmass and some small islands. There should
 * be 6-12 towns on the map". Every land ground on one great continent, the
 * sea round it with isles worth sailing to, four starts each on the sea and
 * joined by land, and neutral towns on the continent and the isles. Its
 * pins and fairness bounds are in tests/core/map/named.test.ts. Hand-set
 * states only, no turns.
 */
import { describe, expect, it } from "vitest";
import { HEAVY_TIMEOUT } from "../../timeouts.ts";
import { newGame } from "../../../src/core/game/index.ts";
import { townDock } from "../../../src/core/game/naval.ts";
import {
  DAY_MP,
  startTownsOf,
  travelCosts,
} from "../../../src/core/map/fairness.ts";
import { buildNamedMap, findNamedMap } from "../../../src/core/map/named.ts";
import {
  DIRECTIONS_8,
  TERRAINS,
  inBounds,
  validateMap,
} from "../../../src/core/map/types.ts";
import type {
  GameMap,
  MapObject,
  Terrain,
} from "../../../src/core/map/types.ts";
import { HARBOUR_SHIPYARD } from "../../../src/data/naval.ts";

const ID = "quartered-crown";
const SIDE = 108;
const LANDS = TERRAINS.filter((t) => t !== "water");
/** The five landscapes, which never border each other on land. */
const LANDSCAPES: readonly Terrain[] = [
  "snow",
  "volcanic",
  "sand",
  "frosting",
  "swamp",
];
const STEPS = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
] as const;

let cached: GameMap | undefined;
const map = (): GameMap => (cached ??= buildNamedMap(ID));
const index = (o: { x: number; y: number }): number => o.y * SIDE + o.x;
const terrain = (i: number): Terrain => map().cells[i]?.terrain ?? "water";

/** 4-connected pieces of the cells `test` holds on, largest first. */
function pieces(test: (i: number) => boolean): number[][] {
  const seen = new Uint8Array(SIDE * SIDE);
  const out: number[][] = [];
  for (let s = 0; s < SIDE * SIDE; s++) {
    if (seen[s] === 1 || !test(s)) continue;
    seen[s] = 1;
    const cells = [s];
    for (let k = 0; k < cells.length; k++) {
      const i = cells[k] as number;
      const x = i % SIDE;
      const y = (i - x) / SIDE;
      for (const [dx, dy] of STEPS) {
        const j = (y + dy) * SIDE + x + dx;
        if (!inBounds(map(), x + dx, y + dy) || seen[j] === 1 || !test(j))
          continue;
        seen[j] = 1;
        cells.push(j);
      }
    }
    out.push(cells);
  }
  return out.sort((a, b) => b.length - a.length);
}

/** Rock of the sea's straits: mountain with water on two sides or more. */
const reefRock = (i: number): boolean => {
  const c = map().cells[i];
  if (c?.terrain !== "wasteland" || c.obstacle !== "mountain") return false;
  const x = i % SIDE;
  const y = (i - x) / SIDE;
  let wet = 0;
  for (const [dx, dy] of DIRECTIONS_8)
    if (map().cells[(y + dy) * SIDE + x + dx]?.terrain === "water") wet++;
  return wet >= 2;
};
/** Land bodies, reefs left out: the continent first, then the isles. */
const bodies = (): number[][] =>
  pieces((i) => terrain(i) !== "water" && !reefRock(i)).filter(
    (p) => p.length >= 40,
  );

const towns = (): MapObject[] => map().objects.filter((o) => o.kind === "town");
const neutralTowns = (): MapObject[] =>
  towns().filter(
    (o) => typeof o.data["start"] !== "number" && o.data["hold"] !== true,
  );

describe("The Quartered Crown", { timeout: HEAVY_TIMEOUT }, () => {
  it("is a valid naval Large map for four, listed with the named maps", () => {
    const def = findNamedMap(ID);
    expect(def?.name).toBe("The Quartered Crown");
    expect([def?.size, def?.players]).toEqual(["L", 4]);
    const m = map();
    expect([m.width, m.height, m.naval]).toEqual([SIDE, SIDE, true]);
    expect(validateMap(m)).toEqual([]);
    expect(startTownsOf(m).map((t) => t.data["faction"])).toEqual([
      "humans",
      "goblins",
      "lost-world",
      "undead",
    ]);
  });

  it("has 6-12 towns: four starts, the Hold and neutral towns of every faction", () => {
    const all = towns();
    expect(all.length).toBeGreaterThanOrEqual(6);
    expect(all.length).toBeLessThanOrEqual(12);
    expect(startTownsOf(map())).toHaveLength(4);
    const neutral = neutralTowns();
    expect(neutral.length).toBeGreaterThanOrEqual(4);
    for (const t of neutral)
      expect(String(t.data["name"]).length).toBeGreaterThan(3);
    // All six factions hold a neutral town.
    expect([...new Set(neutral.map((t) => t.data["faction"]))].sort()).toEqual([
      "candy",
      "dwarves",
      "goblins",
      "humans",
      "lost-world",
      "undead",
    ]);
  });

  it("is about two-fifths sea round one great continent", () => {
    const water = map().cells.filter((c) => c.terrain === "water").length;
    expect(water / (SIDE * SIDE)).toBeGreaterThanOrEqual(0.35);
    expect(water / (SIDE * SIDE)).toBeLessThanOrEqual(0.5);
    const [main, ...isles] = bodies();
    const land = map().cells.filter((c) => c.terrain !== "water").length;
    expect((main?.length ?? 0) / land).toBeGreaterThan(0.85);
    // The map's rim is sea.
    let rim = 0;
    let rimWet = 0;
    for (let k = 0; k < SIDE; k++)
      for (const i of [
        k,
        (SIDE - 1) * SIDE + k,
        k * SIDE,
        k * SIDE + SIDE - 1,
      ]) {
        rim++;
        if (terrain(i) === "water" || reefRock(i)) rimWet++;
      }
    expect(rimWet / rim).toBeGreaterThan(0.9);
    expect(isles.length).toBeGreaterThanOrEqual(4);
  });

  it("has a ragged coast of bays and capes, and wandering borders", () => {
    const main = bodies()[0] ?? [];
    const on = new Set(main);
    // The coast: far longer than a square's of the same land, and every
    // side bites in and juts out by many cells.
    const coast = main.filter((i) => {
      const x = i % SIDE;
      const y = (i - x) / SIDE;
      return STEPS.some(
        ([dx, dy]) => terrain((y + dy) * SIDE + x + dx) === "water",
      );
    });
    // (A square-ish outline gave 1.19 and insets of 3 to 5 cells.)
    expect(coast.length / (4 * Math.sqrt(main.length))).toBeGreaterThan(1.4);
    for (const side of [0, 1, 2, 3]) {
      const inset: number[] = [];
      for (let k = 30; k < SIDE - 30; k++) {
        let d = 0;
        const cell = (): number => {
          const [x, y] =
            side === 0
              ? [k, d]
              : side === 1
                ? [SIDE - 1 - d, k]
                : side === 2
                  ? [k, SIDE - 1 - d]
                  : [d, k];
          return y * SIDE + x;
        };
        while (d < SIDE / 2 && !on.has(cell())) d++;
        inset.push(d);
      }
      expect(
        Math.max(...inset) - Math.min(...inset),
        `side ${side}`,
      ).toBeGreaterThanOrEqual(10);
    }
    // The lands' borders wander as on a random map, not along the straight
    // lines between the drawn zones' seeds (bead bzc.246).
    expect(findNamedMap(ID)?.gen?.chart?.warp ?? 0).toBeGreaterThanOrEqual(0.3);
  });

  it("shows every land ground in broad lands, landscapes never side by side", () => {
    const land = map().cells.filter((c) => c.terrain !== "water").length;
    for (const t of LANDS) {
      const n = map().cells.filter((c) => c.terrain === t).length;
      expect(n / land, t).toBeGreaterThanOrEqual(0.05);
      // The continent holds a broad land of every ground.
      const main = new Set(bodies()[0]);
      const most = pieces((i) => terrain(i) === t && main.has(i))[0];
      expect(most?.length ?? 0, t).toBeGreaterThanOrEqual(200);
    }
    // Snow beside desert reads as a mistake (MAP_COMPOSITION section 8).
    const touching = new Set<string>();
    map().cells.forEach((c, i) => {
      if (!LANDSCAPES.includes(c.terrain)) return;
      const x = i % SIDE;
      const y = (i - x) / SIDE;
      for (const [dx, dy] of STEPS) {
        if (!inBounds(map(), x + dx, y + dy)) continue;
        const other = terrain((y + dy) * SIDE + x + dx);
        if (other !== c.terrain && LANDSCAPES.includes(other))
          touching.add([c.terrain, other].sort().join("|"));
      }
    });
    expect([...touching]).toEqual([]);
  });

  it("has isles out at sea, each worth the sail, two with towns", () => {
    const [main, ...isles] = bodies();
    const continent = new Set(main);
    const worth = new Set(["mine", "bank", "dwelling", "town"]);
    const start = startTownsOf(map())[0] as MapObject;
    const walk = travelCosts(map(), start.x, start.y, { gatesOpen: true });
    for (const isle of isles) {
      const on = new Set(isle);
      const things = map().objects.filter((o) => on.has(index(o)));
      const prize = things.filter(
        (o) =>
          worth.has(o.kind) ||
          (o.kind === "artifact" && o.data["artifact"] !== undefined),
      );
      expect(prize.length, `isle at ${isle[0]}`).toBeGreaterThan(0);
      // By ship only.
      for (const o of prize) expect(walk[index(o)]).toBe(Infinity);
    }
    const isleTowns = neutralTowns().filter((t) => !continent.has(index(t)));
    expect(isleTowns).toHaveLength(2);
    expect(neutralTowns().length - isleTowns.length).toBeGreaterThanOrEqual(4);
  });

  it("joins every start, the continent's towns and the Hold by land", () => {
    const main = new Set(bodies()[0]);
    const onLand = towns().filter((t) => main.has(index(t)));
    for (const start of startTownsOf(map())) {
      expect(main.has(index(start)), start.id).toBe(true);
      const walk = travelCosts(map(), start.x, start.y);
      for (const town of onLand)
        expect(Number.isFinite(walk[index(town)]), town.id).toBe(true);
      for (const other of startTownsOf(map())) {
        if (other.id === start.id) continue;
        // With no key: no gate stands between the starts.
        const days = (walk[index(other)] as number) / DAY_MP;
        expect(days).toBeGreaterThan(3);
        expect(days).toBeLessThan(9);
      }
    }
  });

  it("puts every start on the sea, with a Shipyard and a boat at hand", () => {
    const m = map();
    const state = newGame(m, {
      players: [
        { kind: "human", faction: "humans" },
        { kind: "ai", faction: "goblins" },
        { kind: "ai", faction: "lost-world" },
        { kind: "ai", faction: "undead" },
      ],
    });
    const boats = m.objects.filter((o) => o.data["type"] === "moored-boat");
    expect(boats.length).toBeGreaterThanOrEqual(4);
    for (const town of startTownsOf(m)) {
      expect(townDock(m, town.id), town.id).not.toBeNull();
      expect(state.towns[town.id]?.buildings, town.id).toContain(
        HARBOUR_SHIPYARD,
      );
      const days = travelCosts(m, town.x, town.y, { sail: true });
      const near = Math.min(...boats.map((o) => days[index(o)] as number));
      expect(near / DAY_MP, town.id).toBeLessThan(2);
    }
  });
});
