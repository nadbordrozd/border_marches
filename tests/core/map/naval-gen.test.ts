/**
 * The naval generator (docs/design/NAVAL.md 8, bead bzc.155): the Water
 * modes None, Coast, Inland Sea and Islands; sea zones, straits and their
 * guards, landing cells, docks, the Islands starts' Shipyard and boat, the
 * sea fill, the two naval fairness measures, and dry maps unchanged.
 */
import { describe, expect, it } from "vitest";
import { HEAVY_TIMEOUT } from "../../timeouts.ts";
import {
  generateMap,
  generateMapWithInfo,
  waterModeFor,
  waterModesFor,
} from "../../../src/core/map/generate.ts";
import type {
  GenerateInfo,
  MapSize,
  WaterMode,
} from "../../../src/core/map/generate.ts";
import { mapFingerprint } from "../../../src/core/map/named.ts";
import { DEFAULT_GEN_CONFIG } from "../../../src/core/map/gen/config.ts";
import { startFairness } from "../../../src/core/map/fairness.ts";
import type { GameMap, MapObject } from "../../../src/core/map/types.ts";
import { validateMap } from "../../../src/core/map/types.ts";
import {
  isSeaCell,
  seaMask,
  shipsFromMap,
  townDock,
} from "../../../src/core/game/naval.ts";
import { newGame } from "../../../src/core/game/newGame.ts";
import { HARBOUR_SHIPYARD, NAVAL_ARTIFACTS } from "../../../src/data/naval.ts";
import { SEA_GUARD_IDS, SEA_HOMES } from "../../../src/data/sea.ts";
import { SEA_OBJECT_TYPE_IDS } from "../../../src/data/sea-objects.ts";
import { getCreature, isCreatureId } from "../../../src/data/creatures.ts";
import { strayDoors } from "./strait-doors.ts";
import { cpuMs } from "../../cpu-time.ts";

const cache = new Map<string, { map: GameMap; info: GenerateInfo }>();
function gen(
  seed: number,
  size: MapSize,
  water?: WaterMode,
): { map: GameMap; info: GenerateInfo } {
  const k = `${seed}${size}${water ?? "-"}`;
  let m = cache.get(k);
  if (m === undefined) {
    m = generateMapWithInfo(
      seed,
      water === undefined ? { size } : { size, water },
    );
    cache.set(k, m);
  }
  return m;
}

const typeOf = (o: MapObject): string => String(o.data["type"] ?? o.kind);
const startTowns = (map: GameMap): MapObject[] =>
  map.objects
    .filter((o) => o.kind === "town" && typeof o.data["start"] === "number")
    .sort((a, b) => Number(a.data["start"]) - Number(b.data["start"]));

/**
 * Today's maps, pinned before bead bzc.155 (mapFingerprint of
 * generateMap(seed, { size })): Water None and no Water at all must still
 * make them byte for byte. Re-pinned by bead bzc.181 (stronger guards,
 * bottleneck guards, more loose things and decorations on every map), and
 * by bead bzc.184 (guards drawn from every creature: only their creatures,
 * counts and strengths changed; without the draw the bzc.181 pins held),
 * by bead bzc.186 (the ground settled into broad biomes) and by bead
 * bzc.190 (shooting guard stacks are three quarters of their count, and a
 * neutral garrison near a start draws a start-area creature), and by bead
 * bzc.191 (creature stats retuned: only guard creatures, counts and
 * strengths and neutral garrisons changed), and by bead bzc.182 (inland
 * lakes where woods stood and streams over open ground, poured after the
 * objects: no placed object moved, only loose things laid round them),
 * and by bead bzc.202 (artifacts drawn and guarded by tier, more clusters
 * with two artifacts; no stream begins on a sea guard's cell), and by bead
 * bzc.211 (a player town's placeholder faction is "neutral", not
 * "lost-world": with it mapped back, the bzc.202 pins hold), and by bead
 * bzc.212 (the Lost World's creatures rebuilt: only guard counts and
 * strengths, bank guards, neutral garrisons and guard creatures drawn in
 * the classes the Raptors left changed; with the MVP records mapped back,
 * the bzc.211 pins hold), and by bead bzc.217 (the Lost World playable: a
 * neutral town's faction is the seeded pick of six, and Lost World
 * outposts seek the jungle zones, which re-places the objects after them
 * on five of the seven maps; with the Lost World taken back out of both
 * lists, the bzc.212 pins hold), and by bead bzc.218 (the Shaman's
 * fight value 360 to 342: a guard drawn as Shamans holds more of them for
 * its fight value, on M:2, M:3 and L:1; with Damage 10 the bzc.217 pins
 * hold), and by bead bzc.235 (Scapegoat to Accord tier 2, Soft Words to
 * tier 1: every map's spells drawn by tier re-rolled, in shrines, loose
 * scrolls, tollhouse pools and prizes; nothing placed moved, and with the
 * old tiers the bzc.218 pins hold), and by bead bzc.244 (guards toughened
 * for what they hold, BALANCE.md 16: only guard creatures, counts and fight
 * values changed; nothing placed moved), and by bead bzc.251 (no creature
 * that lives only at sea guards land: land guards that had drawn one, and
 * others of the same tiers whose draw weights shifted, took other
 * creatures; only guard creatures, counts and fight values, bank guards and
 * neutral garrisons changed; cells and placements are the same; with the
 * old pool the bzc.244 pins hold), and by bead bzc.252 (the attrition
 * factors and the Legendary class raised for guards fighting as five or six
 * stacks, BALANCE.md 18: again only guard creatures, counts and fight
 * values), and by bead bzc.253 (deeper creature tiers, BALANCE.md 17: the
 * tier 5 and 6 creatures' fight values rose, so guards of those tiers hold
 * other counts; only guard creatures, counts and fight values changed), and
 * by bead bzc.250 (the rich, valuable and great guard classes raised to
 * 3.8, 5.8 and 12 recruit weeks, BALANCE.md 19: only the classed guards'
 * creatures, counts and fight values changed, 3-79 a map; with the old
 * weeks the bzc.253 pins hold), and by bead bzc.261 (guards drawn evenly by
 * tier and strength with a map-wide penalty on repeats, and every guard
 * class and attrition factor raised, BALANCE.md 21: only guard creatures,
 * tiers, counts and fight values, bank guards and neutral garrisons
 * changed; cells and placements are the same), and by bead bzc.294 (chests
 * give 1000 XP, rich ones 2000, were 750 and 1500: only those numbers
 * changed; with the old ones the bzc.261 pins hold), and by bead bzc.307
 * (seven new Wonders in the loot, the Upper Bulb no longer cursed and no whole
 * Marvel as cursed loot: the artifacts drawn changed, their guards with them,
 * and the objects placed after them).
 */
// Bead bzc.303: the condition tools are tier 3, so shrines and scrolls hold
// other spells (nothing else differs).
// Bead bzc.312: the five other tomes are in the loot (left out of it, the
// pins before hold).
// Bead bzc.321.5 (MAP_COMPOSITION.md 20): two small fights by each start, in
// clearings of the woods, with the loose things placed after them; and no
// guard or dwelling beside its like, so guards and huts hold other creatures.
// Bead bzc.325.4: three first fights by each start, in sight of its gate,
// with the loose things placed after them.
// Bead bzc.323.5: nobody can strike back at Gingerbread Men after a run-up, so
// they no longer guard start areas (with them in that pool main's pins hold).
// Bead bzc.325.5: each first fight's guard names its start's town
// (`firstOf`; without that field the pins before hold).
const DRY: Record<string, string> = {
  "S:1": "4822639f",
  "S:2": "b7749c67",
  "S:3": "cdfad41b",
  "M:1": "1ddc91a9",
  "M:2": "1695e613",
  "M:3": "6f5efbd6",
  "L:1": "13c1bf73",
};

describe(
  "Water None: today's maps (bead bzc.155)",
  { timeout: HEAVY_TIMEOUT },
  () => {
    it("makes the same maps as before, with or without the option", () => {
      for (const [key, fp] of Object.entries(DRY)) {
        const [size, seed] = key.split(":") as [MapSize, string];
        const plain = generateMap(Number(seed), { size });
        expect(mapFingerprint(plain), key).toBe(fp);
        expect(plain.naval, key).toBeUndefined();
        const none = generateMap(Number(seed), { size, water: "none" });
        expect(mapFingerprint(none), `${key} none`).toBe(fp);
        expect(JSON.stringify(none)).toBe(JSON.stringify(plain));
      }
    });

    it("offers Inland Sea and Islands on M and up; smaller maps make Coast", () => {
      expect(waterModesFor("S")).toEqual(["none", "coast"]);
      expect(waterModesFor("SM")).toEqual(["none", "coast"]);
      for (const s of ["M", "L", "XL"] as const)
        expect(waterModesFor(s)).toEqual([
          "none",
          "coast",
          "inland",
          "islands",
        ]);
      expect(waterModeFor("S", "islands")).toBe("coast");
      expect(waterModeFor("M", "islands")).toBe("islands");
      const s = gen(1, "S", "islands");
      expect(s.info.sea?.mode).toBe("coast");
    });

    it("never draws a sea artifact on a dry map; a naval map can hold one", () => {
      const sea = (m: GameMap): boolean => {
        const text = JSON.stringify(m.objects);
        return NAVAL_ARTIFACTS.some((a) => text.includes(`"${a}"`));
      };
      for (const seed of [1, 2, 3]) expect(sea(gen(seed, "M").map)).toBe(false);
      const naval = [1, 2, 3, 4].some((seed) =>
        sea(gen(seed, "M", "islands").map),
      );
      expect(naval).toBe(true);
    });
  },
);

describe("naval maps (NAVAL 8)", { timeout: HEAVY_TIMEOUT }, () => {
  const MODES: ReadonlyArray<[WaterMode, MapSize, readonly [number, number]]> =
    [
      ["coast", "S", [0.05, 0.18]],
      ["coast", "M", [0.07, 0.16]],
      ["coast", "L", [0.07, 0.16]],
      ["inland", "M", [0.24, 0.36]],
      ["inland", "L", [0.24, 0.42]],
      ["islands", "M", [0.43, 0.6]],
      ["islands", "L", [0.43, 0.6]],
    ];

  it("are valid, naval, deterministic and within the water share", () => {
    for (const [water, size, [lo, hi]] of MODES) {
      for (const seed of [1, 2]) {
        const label = `${water} ${size} ${seed}`;
        const { map, info } = gen(seed, size, water);
        expect(validateMap(map), label).toEqual([]);
        expect(map.naval, label).toBe(true);
        expect(info.skipped, label).toEqual([]);
        const sea = info.sea;
        expect(sea, label).toBeDefined();
        if (sea === undefined) continue;
        expect(sea.bodies, label).toBeGreaterThan(0);
        expect(sea.share, label).toBeGreaterThanOrEqual(lo);
        expect(sea.share, label).toBeLessThanOrEqual(hi);
        // Every sea cell the generator counts is sea to the game.
        const mask = seaMask(map);
        let n = 0;
        for (let i = 0; i < mask.length; i++) n += mask[i] ?? 0;
        expect(n, label).toBeGreaterThanOrEqual(sea.seaCells);
      }
    }
    const again = generateMap(2, { size: "M", water: "islands" });
    expect(mapFingerprint(again)).toBe(
      mapFingerprint(gen(2, "M", "islands").map),
    );
  });

  it("keeps three or more landing cells on every coast", () => {
    for (const [water, size] of MODES) {
      for (const seed of [1, 2]) {
        const sea = gen(seed, size, water).info.sea;
        const counts = Object.entries(sea?.landings ?? {});
        expect(counts.length, `${water} ${size} ${seed}`).toBeGreaterThan(0);
        for (const [z, n] of counts)
          expect(
            n,
            `${water} ${size} ${seed} zone ${z}`,
          ).toBeGreaterThanOrEqual(3);
      }
    }
  });

  it("guards every strait in its channel with a sea guard, Krakens at the Hold", () => {
    for (const [water, size] of MODES) {
      if (water === "coast") continue;
      for (const seed of [1, 2]) {
        const { map, info } = gen(seed, size, water);
        const label: string = `${water} ${size} ${seed}`;
        const straits = info.sea?.straits ?? [];
        if (water === "islands")
          expect(straits.length, label).toBeGreaterThan(0);
        for (const s of straits) {
          const guard = map.objects.find((o) => o.id === s.guard);
          expect(guard?.kind, label).toBe("monster");
          if (guard === undefined) continue;
          expect(guard.data["strait"], label).toBe(true);
          expect(isSeaCell(map, guard.x, guard.y), label).toBe(true);
          expect(SEA_GUARD_IDS, label).toContain(guard.data["creature"]);
          // The channel is 1-3 cells wide and inside the guard's zone.
          expect(s.channel.length, label).toBeLessThanOrEqual(6);
          for (const c of s.channel) {
            const x = c % map.width;
            const y = Math.floor(c / map.width);
            expect(
              Math.max(Math.abs(x - guard.x), Math.abs(y - guard.y)),
              label,
            ).toBeLessThanOrEqual(1);
          }
        }
        // The straits are the only ways between sea zones: with the
        // channels closed, no sea zone's water reaches another's.
        const zoneOf = info.sea?.seaZoneOf;
        if (zoneOf === undefined) continue;
        const shut = new Set(straits.flatMap((s) => s.channel));
        const w = map.width;
        for (let i = 0; i < zoneOf.length; i++) {
          const z: number = zoneOf[i] ?? -1;
          if (z < 0 || shut.has(i)) continue;
          for (const [dx, dy] of [
            [1, 0],
            [0, 1],
          ] as const) {
            const x = (i % w) + dx;
            const y = Math.floor(i / w) + dy;
            if (x >= w || y >= map.height) continue;
            const j = y * w + x;
            const o: number = zoneOf[j] ?? -1;
            if (o < 0 || o === z || shut.has(j)) continue;
            expect.fail(`${label}: sea zones ${z} and ${o} meet at ${i}`);
          }
        }
      }
    }
    // Islands: the strait into the Hold's waters is the strongest guard.
    for (const seed of [1, 2]) {
      const { map, info } = gen(seed, "M", "islands");
      const guards = (info.sea?.straits ?? []).map((s) =>
        map.objects.find((o) => o.id === s.guard),
      );
      const hold = guards.filter((g) => g?.data["holdStrait"] === true);
      expect(hold.length, `islands M ${seed}`).toBeGreaterThan(0);
      const top = Math.max(...guards.map((g) => Number(g?.data["fv"] ?? 0)));
      expect(Math.max(...hold.map((g) => Number(g?.data["fv"] ?? 0)))).toBe(
        top,
      );
    }
  });

  it("gives every Inland Sea and Islands start a dock; Islands starts a built Shipyard and a boat at it", () => {
    for (const [water, size] of MODES) {
      if (water === "coast") continue;
      for (const seed of [1, 2]) {
        const { map } = gen(seed, size, water);
        const label = `${water} ${size} ${seed}`;
        for (const t of startTowns(map)) {
          const dock = townDock(map, t.id);
          expect(dock, `${label} ${t.id}`).not.toBeNull();
          if (water !== "islands" || dock === null) continue;
          expect(t.data["shipyard"], label).toBe(true);
          const boat = map.objects.find(
            (o) => o.kind === "boat" && o.x === dock.x && o.y === dock.y,
          );
          expect(boat, `${label} boat at ${t.id}'s dock`).toBeDefined();
        }
      }
    }
    const { map } = gen(1, "M", "islands");
    const state = newGame(map, {
      players: [
        { kind: "human", faction: "humans" },
        { kind: "ai", faction: "undead" },
      ],
    });
    const owned = Object.values(state.towns).filter((t) => t.owner !== null);
    expect(owned.length).toBeGreaterThan(0);
    for (const t of owned) expect(t.buildings).toContain(HARBOUR_SHIPYARD);
    expect(state.ships?.length ?? 0).toBeGreaterThanOrEqual(
      startTowns(map).length,
    );
    expect(shipsFromMap(map).length).toBe(state.ships?.length);
  });

  it("fills the seas: about 1.5 sites per 100 sea cells and the open water's more, sea types only, pairs and docks set", () => {
    const seen = new Set<string>();
    for (const [water, size] of MODES) {
      for (const seed of [1, 2]) {
        const { map, info } = gen(seed, size, water);
        const label = `${water} ${size} ${seed}`;
        const sea = info.sea;
        if (sea === undefined) continue;
        const placed = map.objects.filter((o) =>
          (SEA_OBJECT_TYPE_IDS as readonly string[]).includes(typeOf(o)),
        );
        for (const o of placed) seen.add(typeOf(o));
        const visitable = placed.filter((o) => o.kind !== "boat").length;
        // The fill's 1.5, then the drift and the clusters' sea pickups
        // (bead bzc.203: about 2.4 a cluster).
        const more = DEFAULT_GEN_CONFIG.sea.scatter;
        const want =
          (sea.seaCells * (1.5 + more.drift + 2.4 * more.clusters)) / 100;
        expect(visitable, label).toBeGreaterThanOrEqual(Math.floor(want * 0.6));
        expect(visitable, label).toBeLessThanOrEqual(Math.ceil(want * 1.6) + 6);
        for (const o of placed) {
          const t = typeOf(o);
          if (t === "whirlpool" || t === "ferry-landing") {
            const twins = placed.filter(
              (p) => typeOf(p) === t && p.data["pair"] === o.data["pair"],
            );
            expect(twins.length, `${label} ${o.id}`).toBe(2);
          }
          if (t === "shipwright") {
            const d = o.data["dock"] as [number, number];
            expect(isSeaCell(map, d[0], d[1]), `${label} ${o.id}`).toBe(true);
          }
        }
        // Sea guards guard sea cells; land guards stand on land.
        for (const m of map.objects) {
          if (m.kind !== "monster") continue;
          const c = String(m.data["creature"]);
          if (isSeaCell(map, m.x, m.y))
            expect(
              SEA_GUARD_IDS as readonly string[],
              `${label} ${m.id}`,
            ).toContain(c);
        }
      }
    }
    // The common sea types all show up across these maps.
    for (const t of [
      "lighthouse",
      "moored-boat",
      "shipwright",
      "whirlpool",
      "krakens-deep",
      "flotsam",
      "buoy",
    ])
      expect(seen, t).toContain(t);
  });

  it("sizes sea guards from SEA_HOMES by ring where the count fits", () => {
    const { map } = gen(1, "L", "islands");
    let homed = 0;
    let all = 0;
    for (const m of map.objects) {
      if (m.kind !== "monster" || !isSeaCell(map, m.x, m.y)) continue;
      all++;
      const home = SEA_HOMES[m.data["creature"] as keyof typeof SEA_HOMES];
      const ring = Number(m.data["ring"]);
      if (ring >= home.rings[0] && ring <= home.rings[1]) homed++;
    }
    expect(all).toBeGreaterThan(10);
    expect(homed / all).toBeGreaterThan(0.6);
  });
});

describe(
  "currents and the generator follow-ups (bead bzc.173)",
  { timeout: HEAVY_TIMEOUT },
  () => {
    it("lets a ship from one sea zone to another only past the guard of their strait", () => {
      // M Islands 12, 14 and 16 and L Islands 4 and 5 had a stray door
      // before the bead; 3174 is the Saltglass Isles' seed.
      const cases: ReadonlyArray<[WaterMode, MapSize, readonly number[]]> = [
        ["islands", "M", [1, 2, 3, 5, 12, 14, 16, 3174]],
        ["inland", "M", [1, 2, 3]],
        ["islands", "L", [4, 5]],
        ["inland", "L", [1, 5]],
      ];
      let straits = 0;
      const low: string[] = [];
      for (const [water, size, seeds] of cases) {
        for (const seed of seeds) {
          const label = `${water} ${size} ${seed}`;
          const { map, info } = gen(seed, size, water);
          expect(validateMap(map), label).toEqual([]);
          expect(info.sea, label).toBeDefined();
          if (info.sea === undefined) continue;
          straits += info.sea.straits.length;
          expect(strayDoors(map, info.sea), label).toEqual([]);
          // Every strait guard is in proportion to what it is priced for.
          for (const s of info.sea.straits) {
            const g = map.objects.find((o) => o.id === s.guard);
            const creature = String(g?.data["creature"]);
            if (g === undefined || !isCreatureId(creature)) continue;
            const ratio =
              (Number(g.data["count"]) * getCreature(creature).fightValue) /
              Number(g.data["value"]);
            if (ratio < 0.45) low.push(`${label} ${g.id} ${ratio.toFixed(2)}`);
          }
        }
      }
      expect(straits).toBeGreaterThan(80);
      expect(low).toEqual([]);
    });

    it("gives every Coast sea its Shipwright", () => {
      // Seeds 5, 13, 51, 53 and 78 (M) and 15 (L) had a coast without one.
      const cases: ReadonlyArray<[MapSize, readonly number[]]> = [
        ["M", [1, 2, 5, 13, 51, 53, 78]],
        ["L", [15]],
        ["S", [1, 2, 3, 4]],
      ];
      for (const [size, seeds] of cases) {
        for (const seed of seeds) {
          const { map, info } = gen(seed, size, "coast");
          const label = `coast ${size} ${seed}`;
          expect(validateMap(map), label).toEqual([]);
          expect(
            map.objects.filter((o) => typeOf(o) === "shipwright").length,
            label,
          ).toBeGreaterThanOrEqual(info.sea?.bodies ?? 0);
          expect(map.currents, label).toBeUndefined();
        }
      }
    });

    it("keeps an Inland Sea to its share when a start lies far out", () => {
      for (const seed of [2, 14]) {
        const sea = gen(seed, "L", "inland").info.sea;
        expect(sea?.share, `seed ${seed}`).toBeLessThanOrEqual(0.355);
        expect(sea?.share, `seed ${seed}`).toBeGreaterThan(0.25);
      }
    });

    it("lays one or two straight currents of 6-12 cells in the sea zones of Inland Sea and Islands maps", () => {
      for (const water of ["inland", "islands"] as const) {
        for (const size of ["M", "L"] as const) {
          for (const seed of [1, 2]) {
            const label = `${water} ${size} ${seed}`;
            const { map, info } = gen(seed, size, water);
            const currents = map.currents ?? [];
            const zoneOf = info.sea?.seaZoneOf;
            expect(currents.length, label).toBeGreaterThan(0);
            if (zoneOf === undefined) continue;
            const perZone = new Map<number, number>();
            // Sea guards: their zones cover the sea (a land guard's does not).
            const guards = map.objects.filter(
              (o) => o.kind === "monster" && isSeaCell(map, o.x, o.y),
            );
            const docks = startTowns(map).map((t) => townDock(map, t.id));
            for (const { cells } of currents) {
              expect(cells.length, label).toBeGreaterThanOrEqual(6);
              expect(cells.length, label).toBeLessThanOrEqual(12);
              const zones = new Set(
                cells.map(([x, y]) => zoneOf[y * map.width + x] ?? -1),
              );
              expect(zones.size, label).toBe(1);
              const z = [...zones][0] ?? -1;
              expect(z, label).toBeGreaterThanOrEqual(0);
              perZone.set(z, (perZone.get(z) ?? 0) + 1);
              // Straight: no cell strays from the line of its ends.
              const [ax, ay] = cells[0] ?? [0, 0];
              const [bx, by] = cells[cells.length - 1] ?? [0, 0];
              const len = Math.hypot(bx - ax, by - ay);
              for (const [x, y] of cells) {
                const off = Math.abs(
                  (bx - ax) * (y - ay) - (by - ay) * (x - ax),
                );
                expect(off / len, label).toBeLessThan(1.01);
                expect(isSeaCell(map, x, y), label).toBe(true);
                for (const g of guards)
                  expect(
                    Math.max(Math.abs(g.x - x), Math.abs(g.y - y)),
                    `${label} ${g.id}`,
                  ).toBeGreaterThan(1);
                for (const d of docks)
                  if (d !== null)
                    expect(
                      Math.max(Math.abs(d.x - x), Math.abs(d.y - y)),
                      label,
                    ).toBeGreaterThan(1);
              }
            }
            for (const n of perZone.values())
              expect(n, label).toBeLessThanOrEqual(2);
          }
        }
      }
      expect(gen(1, "M").map.currents).toBeUndefined();
    });
  },
);

describe("naval fairness (NAVAL 8.4)", { timeout: HEAVY_TIMEOUT }, () => {
  it("measures days to open sea and the first strait on naval maps only", () => {
    const dry = startFairness(gen(1, "M").map);
    for (const s of dry.starts) {
      expect(s.openSea).toBeUndefined();
      expect(s.firstStrait).toBeUndefined();
    }
    const naval = startFairness(gen(1, "M", "islands").map);
    for (const s of naval.starts) {
      expect(s.openSea).toBeGreaterThan(0);
      expect(s.openSea).toBeLessThan(2);
      expect(s.firstStrait).toBeGreaterThan(0);
    }
  });

  it("keeps the starts within the bounds: open sea within half a day, first strait within 25%", () => {
    let fair = 0;
    let maps = 0;
    for (const water of ["inland", "islands"] as const) {
      for (const seed of [1, 2, 3, 5, 6]) {
        const f = startFairness(gen(seed, "M", water).map);
        const open = f.starts.map((s) => s.openSea ?? 0);
        const str = f.starts.map((s) => s.firstStrait ?? 0);
        const top = Math.max(...str);
        // The first strait holds the same guard for every start.
        if (top > 0)
          expect(
            (top - Math.min(...str)) / top,
            `${water} ${seed}`,
          ).toBeLessThan(0.25);
        maps++;
        if (Math.max(...open) - Math.min(...open) < 0.5) fair++;
      }
    }
    // Days to open sea: within half a day on (nearly) every map.
    expect(fair / maps).toBeGreaterThanOrEqual(0.9);
  });
});

describe("generation time per size", { timeout: HEAVY_TIMEOUT }, () => {
  // Not a speed budget (those live in `npm run perf`): a hang guard, with
  // the times printed for the record.
  it("makes Islands maps of every size in reasonable time", () => {
    const times: string[] = [];
    for (const size of ["S", "M", "L"] as const) {
      const t = cpuMs();
      const map = generateMap(7, { size, water: "islands" });
      const ms = cpuMs() - t;
      times.push(`${size} ${Math.round(ms)} ms`);
      expect(map.naval).toBe(true);
      expect(ms).toBeLessThan(60_000);
    }
    console.info(`naval generation: ${times.join(", ")}`);
  });
});
