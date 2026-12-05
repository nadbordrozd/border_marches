/**
 * More on the open sea (bead bzc.203, docs/design/NAVAL.md 27): guarded sea
 * clusters, islets and drift on random naval maps, on top of the sea fill.
 * Each map is compared with the same seed generated without them: the fill
 * stays, the islets are the only new land, they close no way a ship sails,
 * keep clear of land, channels and docks, and what they and the clusters
 * hold is as the design says.
 */
import { describe, expect, it } from "vitest";
import { HEAVY_TIMEOUT } from "../../timeouts.ts";
import { generateMapWithInfo } from "../../../src/core/map/generate.ts";
import type {
  GenerateInfo,
  MapSize,
  WaterMode,
} from "../../../src/core/map/generate.ts";
import {
  DEFAULT_GEN_CONFIG,
  SCATTER_AVOID,
} from "../../../src/core/map/gen/config.ts";
import { findNamedMap, namedConfig } from "../../../src/core/map/named.ts";
import { isPickup } from "../../../src/core/game/site-state.ts";
import { validateMap } from "../../../src/core/map/types.ts";
import type { GameMap, MapObject } from "../../../src/core/map/types.ts";

const SEA_PICKUPS = [
  "flotsam",
  "sea-chest",
  "castaway",
  "message-in-a-bottle",
] as const;
const ISLET_LOOT = ["resource-pile", "treasure-chest", "campfire"];

const NONE = {
  ...DEFAULT_GEN_CONFIG.sea.scatter,
  drift: 0,
  islets: 0,
  clusters: 0,
};

function pair(
  seed: number,
  size: MapSize,
  water: WaterMode,
): {
  map: GameMap;
  info: GenerateInfo;
  plain: GameMap;
} {
  const { map, info } = generateMapWithInfo(seed, { size, water });
  const plain = generateMapWithInfo(seed, {
    size,
    water,
    config: { sea: { scatter: NONE } },
  }).map;
  return { map, info, plain };
}

const typeOf = (o: MapObject): string => String(o.data["type"] ?? o.kind);
const cheb = (a: number, b: number, w: number): number =>
  Math.max(
    Math.abs((a % w) - (b % w)),
    Math.abs(Math.floor(a / w) - Math.floor(b / w)),
  );

/** 4-connected pieces of water (a ship's sea is 4-connected, NAVAL 2.1). */
function waterLabels(map: GameMap): Int32Array {
  const w = map.width;
  const label = new Int32Array(map.cells.length).fill(-1);
  let next = 0;
  for (let s = 0; s < map.cells.length; s++) {
    if (label[s] !== -1 || map.cells[s]?.terrain !== "water") continue;
    label[s] = next;
    const queue = [s];
    for (let k = 0; k < queue.length; k++) {
      const i = queue[k] ?? 0;
      const x = i % w;
      for (const j of [
        x > 0 ? i - 1 : -1,
        x < w - 1 ? i + 1 : -1,
        i - w,
        i + w,
      ]) {
        if (j < 0 || j >= map.cells.length || label[j] !== -1) continue;
        if (map.cells[j]?.terrain !== "water") continue;
        label[j] = next;
        queue.push(j);
      }
    }
    next++;
  }
  return label;
}

const CASES: ReadonlyArray<[WaterMode, MapSize, number]> = [
  ["coast", "M", 1],
  ["coast", "M", 3],
  ["inland", "M", 1],
  ["inland", "M", 2],
  ["islands", "M", 1],
  ["islands", "M", 2],
];

describe(
  "more on the open sea (bead bzc.203)",
  { timeout: HEAVY_TIMEOUT },
  () => {
    const maps = new Map<string, ReturnType<typeof pair>>();
    const get = (water: WaterMode, size: MapSize, seed: number) => {
      const k = `${water}${size}${seed}`;
      let m = maps.get(k);
      if (m === undefined) {
        m = pair(seed, size, water);
        maps.set(k, m);
      }
      return m;
    };

    it("raises only the islets out of the sea, closing no way a ship sails", () => {
      for (const [water, size, seed] of CASES) {
        const label = `${water} ${size} ${seed}`;
        const { map, info, plain } = get(water, size, seed);
        const sea = info.sea;
        expect(sea, label).toBeDefined();
        if (sea === undefined) continue;
        expect(validateMap(map), label).toEqual([]);
        const islets = new Set(sea.islets);
        const w = map.width;
        // The ground differs only on the islets: water before, land now.
        map.cells.forEach((cell, i) => {
          const was = plain.cells[i];
          if (islets.has(i)) {
            expect(was?.terrain, `${label} (${i % w},${i / w})`).toBe("water");
            expect(["sand", "wasteland"], label).toContain(cell.terrain);
          } else expect(cell.terrain, label).toBe(was?.terrain);
        });
        // Each islet: 1-4 cells, and no other land within two cells.
        const seen = new Set<number>();
        for (const s of sea.islets) {
          if (seen.has(s)) continue;
          const group = [s];
          seen.add(s);
          for (let k = 0; k < group.length; k++) {
            for (const j of sea.islets) {
              if (!seen.has(j) && cheb(group[k] ?? 0, j, w) <= 1) {
                seen.add(j);
                group.push(j);
              }
            }
          }
          expect(group.length, label).toBeLessThanOrEqual(4);
          const own = new Set(group);
          for (const i of group) {
            for (let dy = -2; dy <= 2; dy++) {
              for (let dx = -2; dx <= 2; dx++) {
                const x = (i % w) + dx;
                const y = Math.floor(i / w) + dy;
                if (x < 0 || y < 0 || x >= w || y >= map.height) continue;
                const j = y * w + x;
                if (own.has(j)) continue;
                expect(
                  map.cells[j]?.terrain,
                  `${label} by (${i % w},${i / w})`,
                ).toBe("water");
              }
            }
          }
        }
        // Every piece of water stays one piece (less its islets).
        const before = waterLabels(plain);
        const after = waterLabels(map);
        const into = new Map<number, Set<number>>();
        for (let i = 0; i < map.cells.length; i++) {
          const b = before[i] ?? -1;
          if (b < 0 || islets.has(i)) continue;
          const set = into.get(b) ?? new Set<number>();
          set.add(after[i] ?? -1);
          into.set(b, set);
        }
        for (const set of into.values()) expect(set.size, label).toBe(1);
        // Clear of the straits' channels and the starts' docks.
        const keep = [
          ...sea.straits.flatMap((s) => s.channel),
          ...sea.docks.filter((d) => d >= 0),
        ];
        for (const i of sea.islets)
          for (const k of keep)
            expect(cheb(i, k, w), `${label} islet by ${k}`).toBeGreaterThan(2);
      }
    });

    it("adds clusters, islets and drift: about double the sea's things", () => {
      for (const [water, size, seed] of CASES) {
        const label = `${water} ${size} ${seed}`;
        const { map, info, plain } = get(water, size, seed);
        const sea = info.sea;
        if (sea === undefined) continue;
        const w = map.width;
        const islets = new Set(sea.islets);
        const wet = (o: MapObject): boolean =>
          map.cells[o.y * w + o.x]?.terrain === "water";
        const things = (m: GameMap, isle: ReadonlySet<number>): number =>
          m.objects.filter(
            (o) =>
              o.kind !== "monster" &&
              o.kind !== "boat" &&
              (m.cells[o.y * w + o.x]?.terrain === "water" ||
                isle.has(o.y * w + o.x)),
          ).length;
        const now = things(map, islets);
        const was = things(plain, new Set());
        expect(now, label).toBeGreaterThanOrEqual(was * 1.4);
        if (water !== "coast") {
          expect(sea.isletCount, label).toBeGreaterThanOrEqual(2);
          expect(sea.clusters, label).toBeGreaterThanOrEqual(1);
          expect(sea.drift, label).toBeGreaterThanOrEqual(8);
        }
        // What is new on the water: sea pickups at sea, land pickups on the
        // islets. (The later stages number their things after the new ones,
        // so by place; the loose things ashore may move with the loot.)
        const key = (o: MapObject): string =>
          `${o.kind}:${typeOf(o)}:${o.x},${o.y}`;
        const old = new Set(plain.objects.map(key));
        const added = map.objects.filter(
          (o) => !old.has(key(o)) && (wet(o) || islets.has(o.y * w + o.x)),
        );
        for (const o of added) {
          const at = o.y * w + o.x;
          if (o.kind === "monster") {
            expect(wet(o), `${label} ${o.id}`).toBe(true);
            continue;
          }
          expect(isPickup(o), `${label} ${o.id}`).toBe(true);
          if (islets.has(at)) {
            expect(ISLET_LOOT, `${label} ${o.id}`).toContain(typeOf(o));
            expect(Number(o.data["value"]), label).toBeLessThan(1500);
          } else {
            expect(wet(o), `${label} ${o.id}`).toBe(true);
            expect(SEA_PICKUPS as readonly string[], label).toContain(
              typeOf(o),
            );
          }
        }
        // A cluster: one sea guard, two or three sea pickups (a Sea Chest
        // among them) in its zone of control, beside its rock.
        const byId = new Map(map.objects.map((o) => [o.id, o]));
        const clusters = added.filter(
          (o) =>
            o.kind === "monster" &&
            Array.isArray(o.data["guards"]) &&
            (o.data["guards"] as string[]).some(
              (id) => typeOf(byId.get(id) as MapObject) === "sea-chest",
            ),
        );
        expect(clusters.length, label).toBe(sea.clusters);
        for (const g of clusters) {
          const held = (g.data["guards"] as string[]).map(
            (id) => byId.get(id) as MapObject,
          );
          expect(held.length, label).toBeGreaterThanOrEqual(2);
          expect(held.length, label).toBeLessThanOrEqual(3);
          let value = 0;
          for (const p of held) {
            expect(wet(p), `${label} ${p.id}`).toBe(true);
            expect(cheb(g.y * w + g.x, p.y * w + p.x, w), label).toBe(1);
            const rock = sea.islets.some((i) => cheb(i, p.y * w + p.x, w) <= 1);
            expect(rock, `${label} ${p.id} by its rock`).toBe(true);
            value += Number(p.data["value"]);
          }
          expect(g.data["value"], label).toBe(value);
        }
        // Drift: loose flotsam and bottles, none hugging a shore.
        const guarded = new Set(
          map.objects.flatMap((o) =>
            o.kind === "monster" && Array.isArray(o.data["guards"])
              ? (o.data["guards"] as string[])
              : [],
          ),
        );
        const drift = added.filter(
          (o) => o.kind !== "monster" && wet(o) && !guarded.has(o.id),
        );
        expect(drift.length, label).toBe(sea.drift);
        for (const o of drift) {
          expect(["flotsam", "message-in-a-bottle"], label).toContain(
            typeOf(o),
          );
          for (let dy = -1; dy <= 1; dy++)
            for (let dx = -1; dx <= 1; dx++)
              expect(
                map.cells[(o.y + dy) * w + o.x + dx]?.terrain,
                `${label} ${o.id} off the shore`,
              ).toBe("water");
        }
      }
    });
  },
);

describe(
  "the naval named maps' open sea (bead bzc.203)",
  { timeout: HEAVY_TIMEOUT },
  () => {
    it("scatters the Tenfold Shore's sea, off every place its edits name", () => {
      const def = findNamedMap("tenfold-shore");
      expect(def).toBeDefined();
      if (def === undefined) return;
      const cfg = namedConfig(def);
      const scatter = cfg.sea?.scatter;
      expect(scatter?.awayDays).toBe(2);
      // Its drift three days out (bead bzc.242: its southern start reaches
      // far more open sea than the others).
      expect(scatter?.driftAwayDays).toBe(3);
      const { map, info } = generateMapWithInfo(def.seed, {
        size: def.size,
        players: def.players,
        activePlayers: def.players,
        decorations: false,
        settle: false,
        config: cfg,
        ...(def.gen?.water !== undefined ? { water: def.gen.water } : {}),
      });
      const sea = info.sea;
      expect(sea?.isletCount).toBeGreaterThanOrEqual(8);
      expect(sea?.clusters).toBeGreaterThanOrEqual(3);
      expect(sea?.drift).toBeGreaterThanOrEqual(20);
      const w = map.width;
      const avoid = scatter?.avoid ?? [];
      expect(avoid.length).toBeGreaterThan(0);
      for (const i of sea?.islets ?? []) {
        for (const [x, y] of avoid)
          expect(
            Math.max(Math.abs((i % w) - x), Math.abs(Math.floor(i / w) - y)),
            `islet (${i % w},${Math.floor(i / w)}) by an edit at (${x},${y})`,
          ).toBeGreaterThan(SCATTER_AVOID);
      }
    });

    it("leaves the Saltglass Isles' hand-placed bottles alone", () => {
      const def = findNamedMap("saltglass-isles");
      expect(def).toBeDefined();
      if (def === undefined) return;
      const scatter = namedConfig(def).sea?.scatter;
      expect(scatter?.driftWeights["message-in-a-bottle"]).toBeUndefined();
      expect(scatter?.clusterWeights["message-in-a-bottle"]).toBeUndefined();
      expect(scatter?.drift).toBe(DEFAULT_GEN_CONFIG.sea.scatter.drift);
    });
  },
);
