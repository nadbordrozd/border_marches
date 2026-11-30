/**
 * Artifacts by tier on the map (bead bzc.202, MAP_COMPOSITION section 17).
 * The user: "You should have a tier ranking of artifacts and should have
 * the most powerful ones guarded by the strongest guardian. there should
 * be clusters of resources and artifacts, sometimes more than one
 * artifact, guarded by a strong guardian."
 *
 * On random maps of every size and water mode and on the named maps: a
 * Minor artifact may lie free; a Major one has a guard; a Grand or
 * Legendary one a guard of its tier's class (Legendary: the strongest),
 * and no Legendary one lies within two days of a start. The start areas
 * keep their guards' balance (the strange thing near home, a cursed Wonder,
 * and on a named map the Wonders of a start's first two days, keep the
 * guards they were given). Random maps have guarded clusters of several
 * things, some with two artifacts.
 */
import { describe, expect, it } from "vitest";
import { HEAVY_TIMEOUT } from "../../timeouts.ts";
import { isPickup } from "../../../src/core/game/site-state.ts";
import { tierPlacements } from "../../../src/core/map/artifact-tiers.ts";
import type { TierPlacement } from "../../../src/core/map/artifact-tiers.ts";
import {
  DAY_MP,
  startTownsOf,
  travelCosts,
} from "../../../src/core/map/fairness.ts";
import { generateMap } from "../../../src/core/map/generate.ts";
import type { MapSize, WaterMode } from "../../../src/core/map/generate.ts";
import { NAMED_MAPS, buildNamedMap } from "../../../src/core/map/named.ts";
import type { GameMap } from "../../../src/core/map/types.ts";
import { getCreature } from "../../../src/data/creatures.ts";
import {
  LEGENDARY_MIN_DAYS,
  classFightValue,
  tierGuardClass,
} from "../../../src/data/guardClasses.ts";
import { guardStrength } from "../../../src/data/guardPool.ts";

/**
 * Least share of its class's strength a guard keeps: a guard within 0.88
 * of its class is left as it is, its own jitter may be 0.9, and the
 * creature drawn for it (bzc.184) may be 15 % weaker (named maps 20 %).
 */
const SLACK = 0.88 * 0.9 * 0.8;

/** Days from the nearest start (gates open), for every cell. */
function nearestDays(map: GameMap): (x: number, y: number) => number {
  const costs = startTownsOf(map).map((t) =>
    travelCosts(map, t.x, t.y, { gatesOpen: true, sail: map.naval === true }),
  );
  return (x, y) =>
    Math.min(...costs.map((c) => c[y * map.width + x] ?? Infinity)) / DAY_MP;
}

/** What breaks the tier rules on `map` (empty: none). */
function tierProblems(
  map: GameMap,
  authored: (p: TierPlacement) => boolean = () => false,
): string[] {
  const days = nearestDays(map);
  const out: string[] = [];
  for (const p of tierPlacements(map)) {
    const at = `${p.object.id} (${p.artifact}, tier ${p.tier})`;
    const d = days(p.object.x, p.object.y);
    if (p.tier >= 2 && p.guard === undefined && !p.ownGuard)
      out.push(`${at} lies unguarded`);
    if (p.tier === 4 && d < LEGENDARY_MIN_DAYS)
      out.push(`${at} ${d.toFixed(1)} days out`);
    const need = tierGuardClass(p.tier);
    if (need === undefined || p.guard === undefined || authored(p)) continue;
    const g = p.guard;
    const strength = guardStrength(
      getCreature(String(g.data["creature"])),
      Number(g.data["count"]),
    );
    const want = classFightValue(need, Number(g.data["ring"] ?? 2));
    if (strength < want * SLACK)
      out.push(`${at}: ${g.id} ${Math.round(strength)} < ${need.id}`);
  }
  return out;
}

/** Guarded clusters: one guard over two or more pickups. */
function clusters(map: GameMap): { all: number; art: number; twoArt: number } {
  const byId = new Map(map.objects.map((o) => [o.id, o]));
  let all = 0;
  let art = 0;
  let twoArt = 0;
  for (const m of map.objects) {
    if (m.kind !== "monster" || !Array.isArray(m.data["guards"])) continue;
    const things = (m.data["guards"] as string[])
      .map((id) => byId.get(id))
      .filter((o) => o !== undefined && isPickup(o));
    if (things.length < 2) continue;
    all++;
    const n = things.filter((o) => o?.kind === "artifact").length;
    if (n >= 1) art++;
    if (n >= 2) twoArt++;
  }
  return { all, art, twoArt };
}

describe("artifacts by tier (bzc.202)", { timeout: HEAVY_TIMEOUT }, () => {
  const random: Array<[MapSize, WaterMode, number[]]> = [
    ["S", "none", [1, 2, 3]],
    ["M", "none", [1, 2]],
    ["M", "coast", [1]],
    ["M", "inland", [1]],
    ["M", "islands", [1]],
    ["L", "none", [1]],
  ];

  it("random maps: each tier lies under the guard it asks for", () => {
    for (const [size, water, seeds] of random) {
      for (const seed of seeds) {
        const map = generateMap(seed, { size, water });
        // The start areas keep their guards' balance: the one Grand thing
        // there is the strange thing near home, a cursed Wonder.
        const strange = (p: TierPlacement): boolean =>
          p.tier === 3 && p.object.data["strange"] === true;
        expect(tierProblems(map, strange), `${size} ${water} ${seed}`).toEqual(
          [],
        );
        // Every tier is there (Legendary on most maps).
        const tiers = new Set(tierPlacements(map).map((p) => p.tier));
        expect(tiers.has(3), `${size} ${water} ${seed}`).toBe(true);
      }
    }
  });

  it("random maps: guarded clusters, some with two artifacts", () => {
    // Least per map: clusters, with an artifact, with two (summed over
    // the seeds for two).
    const least: Partial<Record<MapSize, [number, number, number]>> = {
      S: [4, 2, 1],
      M: [15, 8, 2],
      L: [50, 25, 8],
    };
    for (const [size, water, seeds] of random) {
      if (water !== "none") continue;
      const [all, art, two] = least[size] ?? [0, 0, 0];
      let twoArt = 0;
      for (const seed of seeds) {
        const c = clusters(generateMap(seed, { size }));
        expect(c.all, `${size} ${seed}`).toBeGreaterThanOrEqual(all);
        expect(c.art, `${size} ${seed}`).toBeGreaterThanOrEqual(art);
        twoArt += c.twoArt;
      }
      expect(twoArt, size).toBeGreaterThanOrEqual(two * seeds.length);
    }
  });

  it("named maps: each tier lies under the guard it asks for", () => {
    for (const def of NAMED_MAPS) {
      const map = buildNamedMap(def);
      const days = nearestDays(map);
      // A named map's first two days keep their balance as authored: a
      // Grand artifact there keeps its drawn guard (no Legendary one lies
      // there at all). The builder measures them before the streams and
      // lakes, which make some ways a little longer.
      const authored = (p: TierPlacement): boolean =>
        p.tier === 3 && days(p.object.x, p.object.y) <= 2.5;
      expect(tierProblems(map, authored), def.id).toEqual([]);
    }
  });
});
