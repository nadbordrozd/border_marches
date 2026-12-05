/**
 * The generator's catalogue placement (bead bzc.13): types, density,
 * value-proportional guards, rule-placed objects, quests and contents.
 */
import { describe, expect, it } from "vitest";
import { HEAVY_TIMEOUT } from "../../timeouts.ts";
import {
  generateMap,
  generateMapWithInfo,
} from "../../../src/core/map/generate.ts";
import { mapDensity } from "../../../src/core/map/density.ts";
import type { GameMap, MapObject } from "../../../src/core/map/types.ts";
import {
  cellAt,
  isPassable,
  objectCells,
  validateMap,
} from "../../../src/core/map/types.ts";
import {
  OBJECT_TYPES,
  type ObjectTypeId,
} from "../../../src/data/objectTypes.ts";
import { SEA_OBJECT_TYPE_IDS } from "../../../src/data/sea-objects.ts";
import { classFightValue } from "../../../src/data/guardClasses.ts";
import { guardClass } from "../../../src/core/map/gen/fortify.ts";
import { guardHolding, toughenedFv } from "../../../src/core/map/guard-roll.ts";
import { tierClassOf } from "../../../src/core/map/artifact-tiers.ts";
import { getCreature, isCreatureId } from "../../../src/data/creatures.ts";
import { newGame } from "../../../src/core/game/index.ts";
import { everySize } from "../../../src/core/map/gen/config.ts";

const maps = new Map<string, GameMap>();
function map(seed: number, size: "S" | "SM" | "M"): GameMap {
  const k = `${seed}${size}`;
  let m = maps.get(k);
  if (m === undefined) {
    m = generateMap(seed, { size, players: 3 });
    maps.set(k, m);
  }
  return m;
}
const typeOf = (o: MapObject): string => String(o.data["type"] ?? o.kind);

describe("catalogue placement", { timeout: HEAVY_TIMEOUT }, () => {
  it("places a wide variety of catalogued types, valid and deterministic", () => {
    const m = map(3, "M");
    expect(validateMap(m)).toEqual([]);
    const types = new Set(m.objects.map(typeOf));
    expect(types.size).toBeGreaterThanOrEqual(45);
    for (const o of m.objects) {
      if (o.kind === "town" || o.kind === "monster" || o.kind === "hero-start")
        continue;
      expect(OBJECT_TYPES[typeOf(o) as ObjectTypeId]).toBeDefined();
    }
    const again = generateMap(3, { size: "M", players: 3 });
    expect(JSON.stringify(again.objects)).toBe(JSON.stringify(m.objects));
  });

  it("over a few maps, places every type that the fill or rules can", () => {
    const seen = new Set<string>();
    for (const seed of [1, 2, 3, 4]) {
      for (const o of map(seed, "M").objects) seen.add(typeOf(o));
    }
    // The Mystery Bag (bead bzc.105) is placed since bead bzc.110.
    const authored: ObjectTypeId[] = ["event-tile", "sign"];
    // The sea objects (bead bzc.151) come with the sea fill of a naval map
    // (bead bzc.155): a few naval maps of each Water place every one.
    const sea: readonly string[] = SEA_OBJECT_TYPE_IDS;
    for (const t of Object.keys(OBJECT_TYPES) as ObjectTypeId[]) {
      if (authored.includes(t) || sea.includes(t)) continue;
      expect(seen, t).toContain(t);
    }
    const wet = new Set<string>();
    for (const [seed, size, water] of [
      [1, "M", "islands"],
      [2, "M", "islands"],
      [3, "M", "inland"],
      [4, "M", "inland"],
      [1, "L", "inland"],
      [1, "M", "coast"],
      [2, "M", "coast"],
    ] as const) {
      for (const o of generateMap(seed, { size, water }).objects)
        wet.add(typeOf(o));
    }
    for (const t of sea) expect(wet, t).toContain(t);
    // A dry map has none of them.
    for (const t of sea) expect(seen, t).not.toContain(t);
  });

  it("is dense: 18 or more visitable objects per 100 open cells", () => {
    // Three starts crowd a small map with town yards: 15 there.
    for (const [seed, size, least] of [
      [1, "S", 15],
      [2, "SM", 18],
      [3, "M", 18],
    ] as const) {
      expect(mapDensity(map(seed, size)).visitable).toBeGreaterThan(least);
    }
  });

  it("guards are creatures sized in proportion to what they guard", () => {
    const m = map(2, "SM");
    const byId = new Map(m.objects.map((x) => [x.id, x]));
    let checked = 0;
    for (const o of m.objects) {
      if (o.kind !== "monster" || o.data["pass"] === true) continue;
      if (o.data["choke"] === true) continue;
      // Any creature of the game (bead bzc.184).
      expect(isCreatureId(o.data["creature"])).toBe(true);
      const fv =
        Number(o.data["count"]) *
        getCreature(String(o.data["creature"])).fightValue;
      const value = Number(o.data["value"]);
      if (value < 1500) continue;
      checked++;
      expect(fv / value).toBeGreaterThan(0.3);
      // Up to its class's strength (bead bzc.181, guardClasses.ts), the
      // class of its strongest artifact's tier (bead bzc.202), or its
      // toughened strength for what it holds (bead bzc.244: 2.6 to 3.2
      // times the guard the old bound allowed, with floors, so 1.6 x value
      // no longer bounds it), the farthest ring's, with the draw's
      // tolerance.
      const cls = guardClass(o);
      const tier = tierClassOf(m, o, byId);
      expect(fv).toBeLessThan(
        Math.max(
          1.6 * value,
          cls === undefined ? 0 : 1.25 * classFightValue(cls, 3),
          tier === undefined ? 0 : 1.25 * classFightValue(tier, 3),
          1.2 * toughenedFv(guardHolding(m, o, byId), 1.6 * value, 3),
        ),
      );
    }
    expect(checked).toBeGreaterThan(5);
  });

  it("never guards banks, seer huts or buried things on the map", () => {
    const m = map(1, "M");
    const guarded = new Set<string>();
    for (const o of m.objects) {
      const g = o.data["guards"];
      if (o.kind === "monster" && Array.isArray(g) && g.length === 1) {
        guarded.add(String(g[0]));
      }
    }
    for (const o of m.objects) {
      if (
        o.kind === "bank" ||
        o.kind === "buried" ||
        typeOf(o) === "seer-hut"
      ) {
        expect(guarded.has(o.id), o.id).toBe(false);
      }
    }
  });

  it("places the rule objects: obelisks, the Keystone, caches, waystone pairs", () => {
    const m = map(2, "SM");
    const count = (t: string): number =>
      m.objects.filter((o) => typeOf(o) === t).length;
    expect(count("obelisk")).toBeGreaterThanOrEqual(4);
    expect(count("buried-keystone")).toBe(1);
    expect(count("buried-cache")).toBeGreaterThanOrEqual(3);
    const stones = m.objects.filter((o) => typeOf(o) === "two-way-waystone");
    const pairs = new Map<string, number>();
    for (const s of stones) {
      const p = String(s.data["pair"]);
      pairs.set(p, (pairs.get(p) ?? 0) + 1);
    }
    for (const n of pairs.values()) expect(n).toBe(2);
    expect(count("keepers-vault")).toBeLessThanOrEqual(1);
  });

  it("every border gate has a keymaster's tent of its colour", () => {
    for (const seed of [1, 2, 3]) {
      const m = map(seed, "M");
      for (const g of m.objects.filter((o) => typeOf(o) === "border-gate")) {
        expect(
          m.objects.some(
            (o) =>
              typeOf(o) === "keymasters-tent" &&
              o.data["colour"] === g.data["colour"],
          ),
        ).toBe(true);
      }
    }
  });

  it("gives every seer hut, quest gate and lodge a quest", () => {
    const m = map(4, "M");
    for (const o of m.objects) {
      const t = typeOf(o);
      if (t === "seer-hut" || t === "quest-gate" || t === "caretaker-lodge") {
        expect(o.data["quest"], o.id).toBeDefined();
      }
      if (t === "seer-hut") expect(o.data["reward"]).toBeDefined();
    }
  });

  it("gives every start the same strange thing near home", () => {
    const m = map(5, "SM");
    const strange = m.objects.filter((o) => o.data["strange"] === true);
    expect(strange.length).toBeGreaterThanOrEqual(3);
    const kinds = new Set(strange.map((o) => typeOf(o)));
    expect(kinds.size).toBe(1);
  });

  it("starts a playable game on a full map", () => {
    const s = newGame(map(2, "SM"), {
      players: [
        { kind: "human", faction: "humans" },
        { kind: "ai", faction: "undead" },
        { kind: "ai", faction: "goblins" },
      ],
    });
    expect(s.sites).toEqual({});
    expect(Object.keys(s.mines).length).toBeGreaterThan(6);
  });
});

describe(
  "one-way waystones (stretch, bead bzc.32)",
  { timeout: HEAVY_TIMEOUT },
  () => {
    const ways = (m: GameMap): MapObject[] =>
      m.objects.filter((o) => typeOf(o) === "one-way-waystone");

    it("places one per size step, exits in another wild zone no deeper, far from starts", () => {
      let total = 0;
      for (const [seed, size, most] of [
        [4, "S", 1],
        [2, "SM", 2],
        [1, "M", 3],
        [3, "M", 3],
      ] as const) {
        const { map: m, info } = generateMapWithInfo(seed, { size });
        expect(validateMap(m)).toEqual([]);
        const list = ways(m);
        expect(list.length, `${size}${seed}`).toBeGreaterThanOrEqual(1);
        expect(list.length).toBeLessThanOrEqual(most);
        total += list.length;
        const zoneAt = (x: number, y: number) =>
          info.zones[m.zones?.[y * m.width + x] ?? -1];
        const taken = new Set<string>();
        for (const o of m.objects)
          for (const [x, y] of objectCells(o)) taken.add(`${x},${y}`);
        const starts = m.objects.filter(
          (o) => o.kind === "town" && o.data["start"] !== undefined,
        );
        const guards = m.objects.filter((o) => o.kind === "monster");
        const entranceZones = new Set<number>();
        for (const w of list) {
          const [ex, ey] = w.data["exit"] as [number, number];
          const a = zoneAt(w.x, w.y);
          const b = zoneAt(ex, ey);
          expect(a?.role).toMatch(/^(middle|town)$/);
          expect(b?.role).toMatch(/^(middle|town)$/);
          expect(b?.id).not.toBe(a?.id);
          expect(b!.tier).toBeLessThanOrEqual(a!.tier);
          expect(entranceZones.has(a!.id)).toBe(false);
          entranceZones.add(a!.id);
          // The exit is open ground that no object covers.
          expect(isPassable(cellAt(m, ex, ey)!)).toBe(true);
          expect(taken.has(`${ex},${ey}`)).toBe(false);
          expect(cellAt(m, w.x, w.y)?.road).toBe(false);
          for (const [x, y] of [
            [w.x, w.y],
            [ex, ey],
          ] as const) {
            // The rule is a day of movement with the roads; on the ground
            // that is never fewer than 6 cells from a start town.
            for (const t of starts) {
              expect(
                Math.max(Math.abs(t.x - x), Math.abs(t.y - y)),
              ).toBeGreaterThanOrEqual(6);
            }
            for (const g of guards) {
              expect(
                Math.max(Math.abs(g.x - x), Math.abs(g.y - y)),
              ).toBeGreaterThan(1);
            }
          }
        }
      }
      expect(total).toBeGreaterThanOrEqual(7);
    });

    it("is deterministic and leaves the rest of the map as it was without them", () => {
      const on = generateMap(2, { size: "SM" });
      expect(JSON.stringify(generateMap(2, { size: "SM" }))).toBe(
        JSON.stringify(on),
      );
      // Decorations go round every object, waystones too (bead bzc.72), so
      // the two are compared before them; so do lakes and streams (bead
      // bzc.182), and the furnishing's loose things and bottleneck guards
      // (bead bzc.181): where a waystone stood they lay a pile or a guard,
      // which re-rolls those laid after it (seed 2 since bead bzc.217).
      const dry = { waters: { enabled: false }, litter: { enabled: false } };
      const bare = generateMap(2, {
        size: "SM",
        decorations: false,
        config: dry,
      });
      const off = generateMap(2, {
        size: "SM",
        decorations: false,
        config: { ...dry, objects: { oneWayWaystones: everySize(0) } },
      });
      expect(ways(off)).toEqual([]);
      expect(JSON.stringify(off.cells)).toBe(JSON.stringify(bare.cells));
      expect(JSON.stringify(off.objects)).toBe(
        JSON.stringify(
          bare.objects.filter((o) => typeOf(o) !== "one-way-waystone"),
        ),
      );
    });
  },
);

describe("drill yards (bead bzc.32)", { timeout: HEAVY_TIMEOUT }, () => {
  it("places one on S and M maps and one or two on L, in wild zones, unguarded at value 0", () => {
    for (const [size, least, most] of [
      ["S", 1, 1],
      ["SM", 1, 1],
      ["M", 1, 2],
    ] as const) {
      for (const seed of [1, 2, 3, 4]) {
        const { map: m, info } = generateMapWithInfo(seed, { size });
        const yards = m.objects.filter((o) => typeOf(o) === "drill-yard");
        expect(yards.length, `${size}${seed}`).toBeGreaterThanOrEqual(least);
        expect(yards.length, `${size}${seed}`).toBeLessThanOrEqual(most);
        for (const y of yards) {
          const zone = info.zones[m.zones?.[y.y * m.width + y.x] ?? -1];
          expect(zone?.role).toMatch(/^(middle|town)$/);
          expect(y.footprint).toEqual({ w: 2, h: 2 });
          expect(y.data["value"]).toBe(OBJECT_TYPES["drill-yard"].value);
          // Its value (0) is below every zone's free value: no guard.
          expect(
            m.objects.some(
              (o) =>
                o.kind === "monster" &&
                Array.isArray(o.data["guards"]) &&
                (o.data["guards"] as string[]).includes(y.id),
            ),
          ).toBe(false);
        }
      }
    }
  });

  it("is left out when its per-map count is [0, 0] (the named maps)", () => {
    const off = generateMap(1, {
      size: "M",
      config: {
        objects: {
          perMap: { "drill-yard": everySize<[number, number]>([0, 0]) },
        },
      },
    });
    expect(off.objects.filter((o) => typeOf(o) === "drill-yard")).toEqual([]);
    expect(validateMap(off)).toEqual([]);
  });
});
