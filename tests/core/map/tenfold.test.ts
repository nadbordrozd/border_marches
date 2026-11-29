/**
 * The Tenfold Shore (bead bzc.196, docs/design/MAP_COMPOSITION.md section
 * 16): all ten land grounds as broad lands, sea along the bottom and both
 * sides with two isles in it, every start joined by land and on the sea,
 * the terrain features and the sea content. Its pins and fairness bounds
 * are in tests/core/map/named.test.ts. Hand-set states only, no turns.
 */
import { describe, expect, it } from "vitest";
import { HEAVY_TIMEOUT } from "../../timeouts.ts";
import { findPath, newGame } from "../../../src/core/game/index.ts";
import { isSeaCell, townDock } from "../../../src/core/game/naval.ts";
import { openGround } from "../../../src/core/map/chokepoints.ts";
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
import type { GameMap, MapObject } from "../../../src/core/map/types.ts";
import { HARBOUR_SHIPYARD } from "../../../src/data/naval.ts";

const ID = "tenfold-shore";
const SIDE = 108;
const LANDS = TERRAINS.filter((t) => t !== "water");

let cached: GameMap | undefined;
const map = (): GameMap => (cached ??= buildNamedMap(ID));

const obj = (id: string): MapObject => {
  const o = map().objects.find((x) => x.id === id);
  if (o === undefined) throw new Error(`no object ${id}`);
  return o;
};
const index = (o: { x: number; y: number }): number => o.y * SIDE + o.x;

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
      for (const [dx, dy] of [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ] as const) {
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

const terrain = (i: number): string => map().cells[i]?.terrain ?? "water";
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
/** Land bodies, reefs left out: the mainland first, then the isles. */
const bodies = (): number[][] =>
  pieces((i) => terrain(i) !== "water" && !reefRock(i)).filter(
    (p) => p.length >= 60,
  );

/** Share of water in the rectangle of cells [x0, x1) x [y0, y1). */
function wet(x0: number, x1: number, y0: number, y1: number): number {
  let n = 0;
  for (let y = y0; y < y1; y++)
    for (let x = x0; x < x1; x++) if (terrain(y * SIDE + x) === "water") n++;
  return n / ((x1 - x0) * (y1 - y0));
}

describe("The Tenfold Shore", { timeout: HEAVY_TIMEOUT }, () => {
  it("is a valid naval Large map for three, listed in setup", () => {
    const def = findNamedMap(ID);
    expect(def?.name).toBe("The Tenfold Shore");
    expect([def?.size, def?.players]).toEqual(["L", 3]);
    const m = map();
    expect([m.width, m.height, m.naval]).toEqual([SIDE, SIDE, true]);
    expect(validateMap(m)).toEqual([]);
    expect(startTownsOf(m).map((t) => t.data["faction"])).toEqual([
      "humans",
      "candy",
      "goblins",
    ]);
    // All five factions hold a town: the starts and the neutral three.
    const factions = new Set(
      m.objects
        .filter((o) => o.kind === "town" && o.data["name"] !== "Warlord's Hold")
        .map((o) => o.data["faction"]),
    );
    expect([...factions].sort()).toEqual([
      "candy",
      "dwarves",
      "goblins",
      "humans",
      "undead",
    ]);
  });

  it("shows all ten land grounds, each as one broad land", () => {
    expect(LANDS).toHaveLength(10);
    for (const t of LANDS) {
      // The mainland's piece of each ground (the isles repeat two).
      const most = pieces((i) => terrain(i) === t)[0];
      expect(most?.length ?? 0, t).toBeGreaterThanOrEqual(350);
    }
    // No small patch of one ground inside another (bead bzc.186): what is
    // small is a reef, or land with no other ground beside it.
    for (const t of LANDS) {
      for (const piece of pieces((i) => terrain(i) === t)) {
        if (piece.length >= 50 || piece.every(reefRock)) continue;
        const touches = piece.some((i) => {
          const x = i % SIDE;
          const y = (i - x) / SIDE;
          return [
            [1, 0],
            [-1, 0],
            [0, 1],
            [0, -1],
          ].some(([dx, dy]) => {
            const j = (y + (dy as number)) * SIDE + x + (dx as number);
            if (!inBounds(map(), x + (dx as number), y + (dy as number)))
              return false;
            const other = terrain(j);
            return other !== "water" && other !== t && !reefRock(j);
          });
        });
        expect(touches, `${t} patch of ${piece.length}`).toBe(false);
      }
    }
  });

  it("has a wide sea along the bottom and both sides, and land along the top", () => {
    expect(wet(0, SIDE, 94, SIDE)).toBeGreaterThan(0.75);
    expect(wet(0, 11, 0, SIDE)).toBeGreaterThan(0.85);
    expect(wet(SIDE - 11, SIDE, 0, SIDE)).toBeGreaterThan(0.85);
    expect(wet(22, 86, 0, 4)).toBeLessThan(0.1);
    const water = map().cells.filter((c) => c.terrain === "water").length;
    expect(water / (SIDE * SIDE)).toBeGreaterThan(0.38);
    expect(water / (SIDE * SIDE)).toBeLessThan(0.52);
    // Bays and headlands: the west coast wanders.
    const coast: number[] = [];
    for (let y = 8; y < 80; y++) {
      let x = 0;
      while (x < SIDE - 1 && terrain(y * SIDE + x) === "water") x++;
      coast.push(x);
    }
    expect(Math.max(...coast) - Math.min(...coast)).toBeGreaterThanOrEqual(8);
  });

  it("has two isles out in the sea, each with a guarded Wonder", () => {
    const [main, ...isles] = bodies();
    expect(isles).toHaveLength(2);
    for (const isle of isles) expect(isle.length).toBeGreaterThan(100);
    for (const id of ["artifact-parrot-cay", "artifact-cinder-isle"]) {
      const prize = obj(id);
      expect(main?.includes(index(prize)), id).toBe(false);
      expect(
        isles.some((p) => p.includes(index(prize))),
        id,
      ).toBe(true);
      const guard = map().objects.find(
        (o) =>
          o.kind === "monster" &&
          (o.data["guards"] as string[] | undefined)?.includes(id),
      );
      expect(guard, id).toBeDefined();
      // By ship only.
      for (const t of startTownsOf(map())) {
        const walk = travelCosts(map(), t.x, t.y, { gatesOpen: true });
        expect(walk[index(prize)]).toBe(Infinity);
        const sail = travelCosts(map(), t.x, t.y, {
          gatesOpen: true,
          sail: true,
        });
        expect(Number.isFinite(sail[index(prize)])).toBe(true);
      }
    }
  });

  it("joins every start, neutral town and the Hold by land", () => {
    const main = new Set(bodies()[0]);
    const towns = map().objects.filter((o) => o.kind === "town");
    for (const town of towns) expect(main.has(index(town))).toBe(true);
    for (const start of startTownsOf(map())) {
      const walk = travelCosts(map(), start.x, start.y);
      for (const town of towns)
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

  it("leaves no open ground a ship and a walk cannot reach", () => {
    const m = map();
    const open = openGround(m);
    const start = startTownsOf(m)[0]!;
    const d = travelCosts(m, start.x, start.y, { gatesOpen: true, sail: true });
    const lost: number[] = [];
    open.forEach((v, i) => {
      if (v === 1 && !Number.isFinite(d[i]) && !reefRock(i)) lost.push(i);
    });
    expect(lost.map((i) => `${i % SIDE},${Math.floor(i / SIDE)}`)).toEqual([]);
  });

  it("has lakes, bridged streams, lava, and mountains and woods on every land", () => {
    const m = map();
    // Inland lakes: water bodies too small to be seas.
    const lakes = pieces((i) => terrain(i) === "water").filter(
      (p) =>
        p.length >= 9 &&
        p.every((i) => !isSeaCell(m, i % SIDE, Math.floor(i / SIDE))),
    );
    expect(lakes.length).toBeGreaterThanOrEqual(6);
    const water = (m.streams ?? []).filter((s) => s.liquid !== "lava");
    expect(water.length).toBeGreaterThanOrEqual(6);
    const bridges = m.cells.filter((c) => c.stream === true && c.road);
    expect(bridges.length).toBeGreaterThanOrEqual(2);
    const lava = m.cells.flatMap((c, i) => (c.obstacle === "lava" ? [i] : []));
    expect(lava.length).toBeGreaterThanOrEqual(30);
    for (const i of lava) expect(terrain(i)).toBe("volcanic");
    expect((m.streams ?? []).some((s) => s.liquid === "lava")).toBe(true);
    for (const t of LANDS) {
      for (const obstacle of ["mountain", "forest"] as const) {
        const n = m.cells.filter(
          (c, i) => c.terrain === t && c.obstacle === obstacle && !reefRock(i),
        ).length;
        expect(n, `${t} ${obstacle}`).toBeGreaterThanOrEqual(10);
      }
    }
  });

  it("puts every start on the sea, with a Shipyard and a boat at hand", () => {
    const m = map();
    const state = newGame(m, {
      players: [
        { kind: "human", faction: "humans" },
        { kind: "ai", faction: "candy" },
        { kind: "ai", faction: "goblins" },
      ],
    });
    const ofType = (type: string): MapObject[] =>
      m.objects.filter((o) => o.data["type"] === type);
    const boats = ofType("moored-boat");
    expect(boats.length).toBeGreaterThanOrEqual(3);
    expect(ofType("shipwright").length).toBeGreaterThanOrEqual(1);
    for (const town of startTownsOf(m)) {
      expect(townDock(m, town.id), town.id).not.toBeNull();
      expect(state.towns[town.id]?.buildings, town.id).toContain(
        HARBOUR_SHIPYARD,
      );
      const days = travelCosts(m, town.x, town.y, { sail: true });
      const near = Math.min(...boats.map((o) => days[index(o)] as number));
      expect(near / DAY_MP, town.id).toBeLessThan(2);
    }
    // Each hero can be planned a way to each isle's prize.
    for (const hero of state.heroes) {
      for (const id of ["artifact-parrot-cay", "artifact-cinder-isle"]) {
        const prize = obj(id);
        const path = findPath(state, hero.id, prize.x, prize.y, {
          ignoreFog: true,
          throughGuards: true,
        });
        expect(path, `${hero.id} to ${id}`).not.toBeNull();
      }
    }
  });

  it("fills the sea: guardians, wrecks, sites and the Kraken's Deep", () => {
    const m = map();
    const atSea = m.objects.filter((o) => isSeaCell(m, o.x, o.y));
    expect(
      atSea.filter((o) => o.kind === "monster").length,
    ).toBeGreaterThanOrEqual(10);
    expect(
      atSea.filter((o) => o.kind !== "monster").length,
    ).toBeGreaterThanOrEqual(40);
    for (const type of ["krakens-deep", "lighthouse", "shipwreck", "whirlpool"])
      expect(
        m.objects.some((o) => o.data["type"] === type),
        type,
      ).toBe(true);
    expect(m.currents?.length ?? 0).toBeGreaterThan(0);
  });
});
