/**
 * Beads bzc.321.5 and bzc.325.4 (MAP_COMPOSITION.md section 20): from the
 * gate of every start fair fights in sight, each over something worth having,
 * the weakest for a starting army alone and the others for its first
 * recruits; and no creature twice side by side, as a guard or in a dwelling.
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
import type {
  MapSize,
  PlayerCount,
  WaterMode,
} from "../../../src/core/map/generate.ts";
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
import { artifactTier } from "../../../src/data/artifacts.ts";
import { HERO_SIGHT } from "../../../src/data/hero.ts";
import { inSight } from "../../../src/core/game/state.ts";
import { getHeroClass } from "../../../src/data/classes.ts";
import { getCreature } from "../../../src/data/creatures.ts";
import { isGentleGuard } from "../../../src/data/guardPool.ts";
import { HERO_ROSTER } from "../../../src/data/players.ts";
import { battleOdds } from "../../../src/ui/hints.ts";

/** The review's good start and its bad one (player review 3), then seeds. */
const CASES: ReadonlyArray<
  [MapSize, WaterMode, PlayerCount | undefined, readonly number[]]
> = [
  ["M", "none", 2, [77001, 88123, 1, 2]],
  ["S", "none", undefined, seedsTo(10)],
  ["S", "none", 3, seedsTo(4)],
  ["SM", "none", undefined, seedsTo(6)],
  ["SM", "none", 4, seedsTo(4)],
  ["M", "none", undefined, seedsTo(4)],
  ["M", "coast", undefined, seedsTo(3)],
  ["M", "inland", undefined, seedsTo(2)],
  ["M", "islands", undefined, seedsTo(3)],
  ["L", "none", undefined, [1]],
];
function seedsTo(n: number): number[] {
  return Array.from({ length: n }, (_, k) => k + 1);
}
const random = CASES.flatMap(([size, water, players, seeds]) =>
  seeds.map((seed) => ({
    label: `${size} ${water} ${players ?? "all"} ${seed}`,
    water,
    size,
    players,
    seed,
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
      ...(c.players === undefined ? {} : { players: c.players }),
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

/** The fights a start has, and what each holds. */
const FIGHTS = 3;
const kindOf = (prize: MapObject | undefined): string =>
  prize?.data["chest"] === true
    ? "chest"
    : prize?.data["artifact"] !== undefined
      ? "trinket"
      : String(prize?.data["resource"]);
const recruited = heroes.map(withRecruits);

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
        if (list.length === FIGHTS) full++;
        expect(list.length, `${label} start ${k}`).toBeLessThanOrEqual(FIGHTS);
      });
    };
    for (const c of random) count(c.label, mapOf(c));
    // A small island or a start walled in may lack the room for all.
    expect(starts).toBeGreaterThan(80);
    expect(full / starts).toBeGreaterThan(0.85);
    for (const { label, map } of named())
      for (const list of byStart(map))
        expect(list.length, label).toBeGreaterThanOrEqual(2);
  });

  it("are seen from the gate, in front of any harder guard", () => {
    /** Per start: the fights in first sight, and those within 8 cells. */
    const looks: Array<{ label: string; seen: number; near: number }> = [];
    const look = (label: string, map: GameMap): void => {
      const w = map.width;
      const guards = guardsOf(map);
      const fair = new Set(
        guards.filter((g) => {
          const foe = [
            { creature: creatureOf(g), count: Number(g.data["count"]) },
          ];
          return recruited.every((h) => battleOdds(h, foe).ratio >= 0.9);
        }),
      );
      const harder = zonesOfControl({
        ...map,
        objects: map.objects.filter((o) => !fair.has(o)),
      });
      for (const t of startTownsOf(map)) {
        const ride = travelCosts(map, t.x, t.y, { avoid: harder });
        const open = [...fair].filter(
          (g) => (ride[g.y * w + g.x] ?? Infinity) <= 1.5 * DAY_MP,
        );
        looks.push({
          label: `${label} at ${t.x},${t.y}`,
          seen: open.filter((g) => inSight(g.x - t.x, g.y - t.y, HERO_SIGHT))
            .length,
          near: open.filter((g) => apart(g, t) <= 8).length,
        });
      }
    };
    const share = (ok: (l: (typeof looks)[number]) => boolean): number =>
      looks.filter(ok).length / looks.length;
    for (const c of random.filter(
      (r) => r.water === "none" || r.water === "coast",
    ))
      look(c.label, mapOf(c));
    // A start hemmed in by harder guards may have none (one in thirty).
    expect(share((l) => l.seen >= 1)).toBeGreaterThan(0.95);
    expect(share((l) => l.near >= 2)).toBeGreaterThan(0.95);
    // Before: 3% of the starts had three in sight, 15% had none.
    expect(share((l) => l.seen >= 2)).toBeGreaterThan(0.9);
    expect(share((l) => l.seen >= 3)).toBeGreaterThan(0.7);
    expect(share((l) => l.near >= 3)).toBeGreaterThan(0.9);
    // Seas leave a start less ground.
    looks.length = 0;
    for (const c of random.filter(
      (r) => r.water === "inland" || r.water === "islands",
    ))
      look(c.label, mapOf(c));
    expect(share((l) => l.seen >= 1)).toBeGreaterThan(0.85);
    expect(share((l) => l.seen >= 2)).toBeGreaterThan(0.6);
    // The named maps, as drawn.
    looks.length = 0;
    for (const { label, map } of named()) look(label, map);
    for (const l of looks) expect(l.seen, l.label).toBeGreaterThanOrEqual(1);
    expect(share((l) => l.seen >= 2)).toBeGreaterThan(0.9);
  });

  it("rise from one for a starting army to two for its first recruits", () => {
    expect(heroes.length).toBeGreaterThanOrEqual(12);
    const check = (label: string, map: GameMap): void => {
      const byId = new Map(map.objects.map((o) => [o.id, o]));
      for (const o of firstFights(map)) {
        const def = getCreature(creatureOf(o));
        expect(isGentleGuard(def), `${label} ${def.id}`).toBe(true);
        const foe = [{ creature: def.id, count: Number(o.data["count"]) }];
        const kind = kindOf(byId.get((o.data["guards"] as string[])[0] ?? ""));
        heroes.forEach((h, i) => {
          const what = `${label} ${o.id}: ${def.id} for ${h.heroClass}`;
          const alone = battleOdds(h, foe).ratio;
          const helped = battleOdds(recruited[i] as HeroState, foe).odds;
          if (kind === "gold") {
            // 0.9 is the border of "Risky" and "An even fight".
            expect(alone, what).toBeGreaterThan(0.8);
            expect(alone, what).toBeLessThan(1.2);
            expect(helped, what).toBe("likely");
          } else {
            expect(alone, what).toBeLessThan(0.9);
            expect(["likely", "even"], what).toContain(helped);
          }
        });
      }
    };
    for (const c of random) check(c.label, mapOf(c));
    // A named map rolls its guards anew for each game.
    for (const { label, map } of named())
      for (const seed of [1, 2, 3]) check(label, rollGuards(map, seed));
  });

  it("hold one good thing behind them, a day's ride out past no other fight", () => {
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
        const pile = held[0] as MapObject;
        expect(["gold", "chest", "trinket"], o.id).toContain(kindOf(pile));
        expect(held, o.id).toHaveLength(1);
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

  it("are the same for every start: strength and prize", () => {
    for (const c of random.filter((r) => r.size !== "L")) {
      const map = mapOf(c);
      const byId = new Map(map.objects.map((o) => [o.id, o]));
      const of = (o: MapObject): string => {
        const p = byId.get((o.data["guards"] as string[])[0] ?? "");
        const what = kindOf(p);
        // The trinkets differ, so a map has more of them to find.
        return what === "trinket"
          ? what
          : `${what} ${String(p?.data["amount"])}`;
      };
      const kinds = new Set(firstFights(map).map(of));
      expect(kinds.size, c.label).toBeLessThanOrEqual(FIGHTS);
      for (const o of firstFights(map)) {
        const p = byId.get((o.data["guards"] as string[])[0] ?? "");
        const id = p?.data["artifact"];
        if (typeof id === "string")
          expect(artifactTier(id), `${c.label} ${id}`).toBeLessThanOrEqual(2);
      }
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
