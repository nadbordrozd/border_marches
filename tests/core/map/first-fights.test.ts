/**
 * Bead bzc.321.5 (MAP_COMPOSITION.md section 20): by every start two small
 * fights a starting army barely wins, and no creature twice side by side, as a
 * guard or in a dwelling.
 */
import { describe, expect, it } from "vitest";
import { HEAVY_TIMEOUT } from "../../timeouts.ts";
import type { HeroState } from "../../../src/core/game/index.ts";
import {
  newFactionTown,
  startingMilitia,
} from "../../../src/core/game/newGame.ts";
import { newHeroState } from "../../../src/core/game/players.ts";
import {
  DAY_MP,
  startTownsOf,
  travelCosts,
  zonesOfControl,
} from "../../../src/core/map/fairness.ts";
import { FIRST_FIGHT_DAYS } from "../../../src/core/map/gen/first-fights.ts";
import { DWELLING_TYPES } from "../../../src/core/map/gen/dwellings.ts";
import { generateMap } from "../../../src/core/map/generate.ts";
import type { MapSize, WaterMode } from "../../../src/core/map/generate.ts";
import {
  FIRST_FIGHT,
  GUARD_SPACING,
  rollGuards,
} from "../../../src/core/map/guard-roll.ts";
import { MATCH_MAPS, buildNamedMap } from "../../../src/core/map/named.ts";
import {
  DIRECTIONS_8,
  cellAt,
  isPassable,
  objectBlockedSet,
} from "../../../src/core/map/types.ts";
import type { GameMap, MapObject } from "../../../src/core/map/types.ts";
import { getHeroClass } from "../../../src/data/classes.ts";
import { getCreature } from "../../../src/data/creatures.ts";
import { isGentleGuard } from "../../../src/data/guardPool.ts";
import { HERO_ROSTER } from "../../../src/data/players.ts";
import { battleOdds } from "../../../src/ui/hints.ts";

const CASES: ReadonlyArray<[MapSize, WaterMode, number]> = [
  ["S", "none", 14],
  ["SM", "none", 10],
  ["M", "none", 5],
  ["M", "coast", 3],
  ["M", "islands", 3],
  ["L", "none", 1],
];
const random = CASES.flatMap(([size, water, seeds]) =>
  Array.from({ length: seeds }, (_, k) => ({
    label: `${size} ${water} ${k + 1}`,
    water,
    size,
    seed: k + 1,
  })),
);
const cache = new Map<string, GameMap>();
const mapOf = (c: (typeof random)[number]): GameMap => {
  let map = cache.get(c.label);
  if (map === undefined) {
    map = generateMap(c.seed, {
      size: c.size,
      water: c.water,
      activePlayers: 4,
    });
    cache.set(c.label, map);
  }
  return map;
};
const named = (): Array<{ label: string; map: GameMap }> =>
  MATCH_MAPS.map((def) => ({ label: def.id, map: buildNamedMap(def) }));

const guardsOf = (map: GameMap): MapObject[] =>
  map.objects.filter((o) => o.kind === "monster");
const firstFights = (map: GameMap): MapObject[] =>
  guardsOf(map).filter((o) => o.data[FIRST_FIGHT] === true);
const creatureOf = (o: MapObject): string => String(o.data["creature"]);
const apart = (a: MapObject, b: MapObject): number =>
  Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y));

/** One hero of every class of every faction, with its starting army. */
const heroes = Object.values(
  Object.fromEntries(
    HERO_ROSTER.map((def) => [
      getHeroClass(def.heroClass).id,
      newHeroState("h", def, 0, 0, 0),
    ]),
  ),
);

/** The hero with its town's militia and day 1 dwelling stock hired too. */
function withRecruits(h: HeroState): HeroState {
  const town = newFactionTown("t", getHeroClass(h.heroClass).faction, 0, "t");
  const more = [
    ...startingMilitia(town),
    ...Object.entries(town.dwellings).map(([creature, d]) => ({
      creature,
      count: d?.available ?? 0,
    })),
  ];
  return { ...h, army: [...h.army, ...more] as HeroState["army"] };
}

/** The first fights by each start: the nearest start's. */
function byStart(map: GameMap): MapObject[][] {
  const starts = startTownsOf(map);
  const costs = starts.map((t) => travelCosts(map, t.x, t.y));
  const out: MapObject[][] = starts.map(() => []);
  for (const o of firstFights(map)) {
    const d = costs.map((c) => c[o.y * map.width + o.x] ?? Infinity);
    out[d.indexOf(Math.min(...d))]?.push(o);
  }
  return out;
}

/** The pairs of `list` within the spacing that are one creature. */
const twins = (list: readonly MapObject[]): Array<[MapObject, MapObject]> =>
  list.flatMap((a, i) =>
    list
      .slice(i + 1)
      .flatMap((b): Array<[MapObject, MapObject]> =>
        creatureOf(a) === creatureOf(b) && apart(a, b) <= GUARD_SPACING
          ? [[a, b]]
          : [],
      ),
  );

describe("a start's first fights", { timeout: HEAVY_TIMEOUT }, () => {
  it("stand by every start, on random maps of every size and named ones", () => {
    let starts = 0;
    let full = 0;
    const count = (label: string, map: GameMap): void => {
      byStart(map).forEach((list, k) => {
        starts++;
        if (list.length === 2) full++;
        expect(list.length, `${label} start ${k}`).toBeLessThanOrEqual(2);
      });
    };
    for (const c of random) count(c.label, mapOf(c));
    // A start walled in by its own guards may lack the room for both.
    expect(starts).toBeGreaterThan(80);
    expect(full / starts).toBeGreaterThan(0.93);
    for (const { label, map } of named())
      for (const list of byStart(map)) expect(list.length, label).toBe(2);
  });

  it("are barely won by a starting army, well with the first recruits", () => {
    expect(heroes.length).toBeGreaterThanOrEqual(12);
    const check = (label: string, map: GameMap): void => {
      for (const o of firstFights(map)) {
        const def = getCreature(creatureOf(o));
        expect(isGentleGuard(def), `${label} ${def.id}`).toBe(true);
        const foe = [{ creature: def.id, count: Number(o.data["count"]) }];
        for (const h of heroes) {
          const what = `${label} ${o.id}: ${def.id} for ${h.heroClass}`;
          // 0.9 is the border of "Risky" and "An even fight".
          const alone = battleOdds(h, foe).ratio;
          expect(alone, what).toBeGreaterThan(0.72);
          expect(alone, what).toBeLessThan(1.08);
          expect(battleOdds(withRecruits(h), foe).odds, what).toBe("likely");
        }
      }
    };
    for (const c of random) check(c.label, mapOf(c));
    // A named map rolls its guards anew for each game.
    for (const { label, map } of named())
      for (const seed of [1, 2, 3]) check(label, rollGuards(map, seed));
  });

  it("hold a pile in plain sight, a day's ride out past no other fight", () => {
    const check = (label: string, map: GameMap): void => {
      const w = map.width;
      const byId = new Map(map.objects.map((o) => [o.id, o]));
      const small = new Set(firstFights(map).map((o) => o.id));
      const strong = zonesOfControl({
        ...map,
        objects: map.objects.filter((o) => !small.has(o.id)),
      });
      const rides = startTownsOf(map).map((t) =>
        travelCosts(map, t.x, t.y, { avoid: strong }),
      );
      for (const o of firstFights(map)) {
        const held = (o.data["guards"] as string[]).map((id) => byId.get(id));
        expect(held.length, `${label} ${o.id}`).toBe(1);
        const pile = held[0] as MapObject;
        expect(pile.data["type"], o.id).toBe("resource-pile");
        expect(apart(pile, o), o.id).toBe(1);
        // Every open cell beside the pile is the guard's ground.
        const blocked = objectBlockedSet(map);
        for (const [dx, dy] of DIRECTIONS_8) {
          const [x, y] = [pile.x + dx, pile.y + dy];
          const cell = cellAt(map, x, y);
          if (cell === undefined || !isPassable(cell)) continue;
          if (blocked.has(y * w + x)) continue;
          expect(
            Math.max(Math.abs(x - o.x), Math.abs(y - o.y)),
            `${label} ${o.id}: open side ${x},${y}`,
          ).toBeLessThanOrEqual(1);
        }
        const ride = Math.min(...rides.map((d) => d[o.y * w + o.x]!));
        // The last cells of a clearing come on top of the day.
        expect(ride, `${label} ${o.id}`).toBeLessThan(
          FIRST_FIGHT_DAYS * DAY_MP + 900,
        );
      }
    };
    for (const c of random) check(c.label, mapOf(c));
    for (const { label, map } of named()) check(label, map);
  });

  it("are the same for every start: strength and pile", () => {
    for (const c of random.filter((r) => r.size !== "L")) {
      const map = mapOf(c);
      const byId = new Map(map.objects.map((o) => [o.id, o]));
      const of = (o: MapObject): string => {
        const pile = byId.get((o.data["guards"] as string[])[0] ?? "");
        return `${String(pile?.data["resource"])} ${String(pile?.data["amount"])}`;
      };
      const kinds = new Set(firstFights(map).map(of));
      expect(kinds.size, c.label).toBeLessThanOrEqual(2);
    }
  });

  it("leave every other guard as strong as it was", () => {
    for (const c of random.filter((r) => r.size === "SM").slice(0, 4)) {
      const without = generateMap(c.seed, {
        size: c.size,
        activePlayers: 4,
        config: { litter: { firstFights: [] }, guards: { diversify: false } },
      });
      const plain = generateMap(c.seed, {
        size: c.size,
        activePlayers: 4,
        config: { guards: { diversify: false } },
      });
      const strong = (m: GameMap): string[] =>
        guardsOf(m)
          .filter((o) => o.data[FIRST_FIGHT] !== true)
          .map((o) => `${o.x},${o.y}:${creatureOf(o)}x${o.data["count"]}`);
      expect(strong(plain), c.label).toEqual(strong(without));
    }
  });
});

describe("no creature twice side by side", { timeout: HEAVY_TIMEOUT }, () => {
  it("among the guards, but where a tier has no other near", () => {
    let guards = 0;
    let repeats = 0;
    for (const c of random) {
      const map = mapOf(c);
      const list = guardsOf(map);
      const byId = new Map(map.objects.map((o) => [o.id, o]));
      // A site's own watch and the Hold's strait keep their creature.
      const kept = (o: MapObject): boolean =>
        o.data["holdStrait"] === true ||
        ((o.data["guards"] as string[] | undefined) ?? []).some(
          (id) => byId.get(id)?.data["guardCreature"] === creatureOf(o),
        );
      const pairs = twins(list).filter(([a, b]) => !kept(a) && !kept(b));
      guards += list.length;
      repeats += pairs.length;
      // Small maps never need to; none ever stands next to its like.
      if (c.size === "S" || c.size === "SM")
        expect(
          pairs.map(([a, b]) => `${a.id} ${b.id} ${creatureOf(a)}`),
          c.label,
        ).toEqual([]);
      for (const [a, b] of pairs)
        expect(apart(a, b), `${c.label} ${creatureOf(a)}`).toBeGreaterThan(5);
    }
    // Before: 25 to 59 guards in a hundred had their like within 12 cells.
    expect(repeats / guards).toBeLessThan(0.02);
  });

  it("among a named map's guards, whatever a new game rolls", () => {
    for (const { label, map } of named()) {
      for (const seed of [map.seed, 5]) {
        const list = guardsOf(rollGuards(map, seed));
        const pairs = twins(list).filter(
          ([a, b]) =>
            a.data["roll"] !== undefined && b.data["roll"] !== undefined,
        );
        expect(pairs.length / list.length, `${label} ${seed}`).toBeLessThan(
          0.06,
        );
        for (const [a, b] of pairs)
          expect(apart(a, b), `${label} ${creatureOf(a)}`).toBeGreaterThan(5);
      }
    }
  });

  it("among the outposts, huts and lodges", () => {
    let all = 0;
    let repeats = 0;
    for (const c of random) {
      const list = mapOf(c).objects.filter(
        (o) =>
          DWELLING_TYPES.includes(String(o.data["type"])) &&
          typeof o.data["creature"] === "string",
      );
      all += list.length;
      repeats += twins(list).length;
      for (const o of list) {
        const def = getCreature(creatureOf(o));
        if (o.data["type"] === "faction-outpost")
          expect(o.data["faction"], o.id).toBe(def.faction);
      }
    }
    // A lone hut stray of tier 3 has no other to turn to.
    expect(all).toBeGreaterThan(200);
    expect(repeats / all).toBeLessThan(0.04);
  });
});
