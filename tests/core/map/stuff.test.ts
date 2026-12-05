/**
 * More stuff and stronger guards (bead bzc.181,
 * docs/design/MAP_COMPOSITION.md section 11): guards of valuable things
 * rise to their classes while the starts' own stay as they were, most
 * bottlenecks are held, no stretch of open ground is left empty, and
 * guarded clusters and loose things are common.
 */
import { describe, expect, it } from "vitest";
import { HEAVY_TIMEOUT } from "../../timeouts.ts";
import { tierClassOf } from "../../../src/core/map/artifact-tiers.ts";
import { getCreature } from "../../../src/data/creatures.ts";
import { guardStrength } from "../../../src/data/guardPool.ts";
import {
  ATTRITION_CAP,
  BANK_GUARD_CLASSES,
  PRIZE_GUARD_CLASSES,
  WAY_CAP,
  classFightValue,
  guardClassOf,
  recruitWeek,
} from "../../../src/data/guardClasses.ts";
import {
  findChokepoints,
  guardedChoke,
  heldCells,
  openGround,
} from "../../../src/core/map/chokepoints.ts";
import { guardClass, raiseStack } from "../../../src/core/map/gen/fortify.ts";
import { generateMapWithInfo } from "../../../src/core/map/generate.ts";
import type { GenerateInfo, MapSize } from "../../../src/core/map/generate.ts";
import { buildNamedMap, NAMED_MAPS } from "../../../src/core/map/named.ts";
import type { GameMap, MapObject } from "../../../src/core/map/types.ts";
import { isPickup } from "../../../src/core/game/site-state.ts";

const cache = new Map<string, { map: GameMap; info: GenerateInfo }>();
function gen(size: MapSize, seed: number) {
  const key = `${size}${seed}`;
  let out = cache.get(key);
  if (out === undefined) {
    out = generateMapWithInfo(seed, { size });
    cache.set(key, out);
  }
  return out;
}

const CASES: ReadonlyArray<readonly [MapSize, number]> = [
  ["S", 1],
  ["S", 2],
  ["S", 3],
  ["M", 1],
  ["M", 2],
  ["M", 3],
];

/** Whether an object is a start's own (never raised). */
function own(map: GameMap, info: GenerateInfo, o: MapObject): boolean {
  const zone = info.zoneOf[o.y * map.width + o.x] ?? 0;
  return info.homeGuards.includes(o.id) || info.zones[zone]?.role === "start";
}

const fvOf = (stacks: ReadonlyArray<{ creature: string; count: number }>) =>
  stacks.reduce((s, x) => s + x.count * getCreature(x.creature).fightValue, 0);

describe("guard classes (bzc.181)", { timeout: HEAVY_TIMEOUT }, () => {
  it("measures strength in a town's weekly tiers 1-3", () => {
    expect(recruitWeek()).toBeGreaterThan(2500);
    expect(recruitWeek()).toBeLessThan(4500);
  });

  it("raises a stack in numbers and tier, never weakening it", () => {
    const strong = guardClassOf(PRIZE_GUARD_CLASSES, 7000)!;
    const weak = { creature: "notary", count: 20, fv: 20 * 107 };
    const out = raiseStack(1, weak, strong, classFightValue(strong, 2));
    expect(getCreature(out.creature).tier).toBeGreaterThanOrEqual(4);
    expect(out.fv).toBeGreaterThan(0.85 * classFightValue(strong, 2));
    // Equal guards stay equal; a stronger one is left alone.
    expect(raiseStack(1, weak, strong, classFightValue(strong, 2))).toEqual(
      out,
    );
    const big = { creature: "beanstalk-giant", count: 40, fv: 40 * 1707 };
    expect(raiseStack(1, big, strong, classFightValue(strong, 2))).toBe(big);
  });

  it("raises the guards of valuable things, in numbers and tier", () => {
    const rich = PRIZE_GUARD_CLASSES.find((c) => c.id === WAY_CAP)!;
    let raised = 0;
    let full = 0;
    for (const [size, seed] of CASES) {
      const { map, info } = gen(size, seed);
      for (const o of map.objects) {
        if (o.kind !== "monster" || o.data["pass"] === true) continue;
        const cls = guardClass(o);
        if (cls === undefined || own(map, info, o)) continue;
        const what = `${size}${seed} ${o.id} value ${String(o.data["value"])}`;
        // A guard in a way is capped at WAY_CAP; any other has its class.
        // A shooting stack is three quarters of its class (bead bzc.190).
        const fv = guardStrength(
          getCreature(String(o.data["creature"])),
          Number(o.data["count"]),
        );
        expect(fv, what).toBeGreaterThan(0.75 * classFightValue(rich, 0));
        expect(
          getCreature(String(o.data["creature"])).tier,
          what,
        ).toBeGreaterThanOrEqual(rich.tiers[0]);
        raised++;
        if (fv > 0.75 * classFightValue(cls, 0)) full++;
      }
    }
    expect(raised).toBeGreaterThan(40);
    expect(full / raised).toBeGreaterThan(0.8);
  });

  it("keeps the starts' own guards and the ways' guards modest", () => {
    for (const [size, seed] of CASES) {
      const { map, info } = gen(size, seed);
      const byId = new Map(map.objects.map((o) => [o.id, o]));
      for (const o of map.objects) {
        if (o.kind !== "monster" || o.data["pass"] === true) continue;
        // A dead-end cluster of the furnishing, more than two days out in a
        // start's zone, rises for a Wonder it holds (bead bzc.202).
        const far =
          !info.homeGuards.includes(o.id) &&
          tierClassOf(map, o, byId) !== undefined;
        // Bead bzc.244: toughened for what they hold, but never past the
        // first class at their ring (ATTRITION_CAP; was 7000 for a
        // bottleneck and 9000 for a start's own before the toughening),
        // with the draw's tolerance.
        const cap = PRIZE_GUARD_CLASSES.find((c) => c.id === ATTRITION_CAP);
        if (cap === undefined) throw new Error("no ATTRITION_CAP class");
        const most = 1.16 * classFightValue(cap, Number(o.data["ring"] ?? 3));
        if (o.data["choke"] === true || (own(map, info, o) && !far))
          expect(Number(o.data["fv"]), o.id).toBeLessThan(most);
      }
    }
  });

  it("raises medium and large banks away from the starts", () => {
    let banks = 0;
    for (const [size, seed] of CASES) {
      const { map, info } = gen(size, seed);
      for (const o of map.objects) {
        if (o.kind !== "bank" || own(map, info, o)) continue;
        const cls = guardClassOf(BANK_GUARD_CLASSES, Number(o.data["value"]));
        const guard = o.data["guard"] as
          Array<{ creature: string; count: number }> | undefined;
        if (cls === undefined || guard === undefined) continue;
        banks++;
        expect(fvOf(guard), `${size}${seed} ${o.id}`).toBeGreaterThan(
          0.8 * classFightValue(cls, 2),
        );
        expect(guard.length, o.id).toBeLessThanOrEqual(3);
      }
    }
    expect(banks).toBeGreaterThan(10);
  });
});

describe("more on the map (bzc.181)", { timeout: HEAVY_TIMEOUT }, () => {
  it("holds most bottlenecks with a guard", () => {
    // Those near a town (guards keep off its yard) or whose guard would
    // take a free prize from a start's first days stay open.
    let all = 0;
    let held = 0;
    for (const [size, seed] of CASES) {
      const { map } = gen(size, seed);
      const zoc = heldCells(map);
      const open = openGround(map);
      const chokes = findChokepoints(map);
      const guarded = chokes.filter((c) => guardedChoke(map, c, zoc, open));
      expect(chokes.length, `${size}${seed}`).toBeGreaterThan(8);
      expect(guarded.length / chokes.length, `${size}${seed}`).toBeGreaterThan(
        0.7,
      );
      all += chokes.length;
      held += guarded.length;
    }
    expect(held / all).toBeGreaterThan(0.83);
  });

  it("leaves no stretch of open ground without something on it", () => {
    for (const [size, seed] of CASES) {
      const { map } = gen(size, seed);
      const w = map.width;
      const open = openGround(map);
      const at = new Uint8Array(open.length);
      for (const o of map.objects)
        if (o.kind !== "buried" && o.kind !== "hero-start")
          at[o.y * w + o.x] = 1;
      for (const [side, least, things] of [
        [8, 40, 1],
        [10, 60, 3],
      ] as const) {
        for (let y = 0; y + side <= map.height; y++) {
          for (let x = 0; x + side <= w; x++) {
            let p = 0;
            let t = 0;
            for (let dy = 0; dy < side; dy++)
              for (let dx = 0; dx < side; dx++) {
                const i = (y + dy) * w + x + dx;
                p += open[i] as number;
                t += at[i] as number;
              }
            if (p >= least)
              expect(
                t,
                `${size}${seed} ${side}@${x},${y}`,
              ).toBeGreaterThanOrEqual(things);
          }
        }
      }
    }
  });

  it("holds guarded clusters and strews loose things", () => {
    for (const [size, seed] of CASES) {
      const { map } = gen(size, seed);
      const byId = new Map(map.objects.map((o) => [o.id, o]));
      const guarded = new Set<string>();
      let clusters = 0;
      for (const o of map.objects) {
        if (o.kind !== "monster") continue;
        const ids = (o.data["guards"] as string[] | undefined) ?? [];
        for (const id of ids) guarded.add(id);
        const loot = ids.filter((id) => {
          const h = byId.get(id);
          return h !== undefined && isPickup(h);
        });
        if (loot.length >= 3) clusters++;
      }
      const loose = map.objects.filter(
        (o) => isPickup(o) && !guarded.has(o.id),
      ).length;
      const side = map.width * map.height;
      expect(clusters, `${size}${seed}`).toBeGreaterThanOrEqual(side / 600);
      expect(loose, `${size}${seed}`).toBeGreaterThanOrEqual(side / 80);
    }
  });

  it("furnishes the named maps too", () => {
    for (const def of NAMED_MAPS) {
      const map = buildNamedMap(def);
      const held = heldCells(map);
      const open = openGround(map);
      const chokes = findChokepoints(map);
      expect(
        chokes.filter((c) => guardedChoke(map, c, held, open)).length /
          chokes.length,
        def.id,
      ).toBeGreaterThan(0.7);
      expect(
        map.objects.filter((o) => o.data["choke"] === true).length,
        def.id,
      ).toBeGreaterThan(5);
    }
  });
});
