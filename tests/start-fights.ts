/**
 * Dev script (bead bzc.321.5): the fights near each start, measured
 * statically on generated maps (no battles, no simulation). For every start
 * of random maps of each size and of the named maps it counts the guards
 * (monsters on the map) and rates each with the map card's own estimate
 * (src/ui/hints.ts battleOdds) for every playable hero class:
 *
 * - `start`: the class's starting army;
 * - `bought`: that army, the start town's militia and all the creatures its
 *   dwellings hold on day 1, which is the week 1 recruits a player can have
 *   on the first day without building anything.
 *
 * How often a guard or a dwelling repeats within 12 cells. And what the
 * player sees from the start town's gate before the first step (bead
 * bzc.325.4): the fair fights (at least "An even fight" for every class
 * with its first recruits) in first sight that are reached past no harder
 * guard, how far they are, and what they hold. The marked first fights stand
 * at the counts of a game (bead bzc.325.5): the factions take turns at the
 * starts, and each start's own are rated by the quick battle for both its
 * classes with their whole first day's army (day-one.ts).
 *
 *   node tests/sim/run.mjs ./tests/start-fights.ts [--seeds 8] [--only S,M] [--players 2,3,4] [--sight 1] [--json file]
 *
 * `--sight 1` prints the first sight only. See docs/design/MAP_COMPOSITION.md
 * section 20.
 */
import { writeFileSync } from "node:fs";
import { generateMap } from "../src/core/map/generate.ts";
import type {
  MapSize,
  PlayerCount,
  WaterMode,
} from "../src/core/map/generate.ts";
import { MATCH_MAPS, buildNamedMap } from "../src/core/map/named.ts";
import {
  DAY_MP,
  startTownsOf,
  travelCosts,
  zonesOfControl,
} from "../src/core/map/fairness.ts";
import { firstOf, sizeFirstFights } from "../src/core/map/first-fight-size.ts";
import type { GameMap, MapObject } from "../src/core/map/types.ts";
import type { CreatureId, FactionId } from "../src/data/types.ts";
import { dayOne, priceAgainst } from "./day-one.ts";
import { newHeroState } from "../src/core/game/players.ts";
import { newFactionTown, startingMilitia } from "../src/core/game/newGame.ts";
import type { GameState, HeroState } from "../src/core/game/index.ts";
import { createBattleResolver } from "../src/core/battle/index.ts";
import { registerSpells } from "../src/core/magic/index.ts";
import { HERO_ROSTER } from "../src/data/players.ts";
import { getHeroClass } from "../src/data/classes.ts";
import { inSight } from "../src/core/game/state.ts";
import { HERO_SIGHT, TOWN_SIGHT } from "../src/data/hero.ts";
import { priceOdds } from "../src/ui/fight-odds.ts";
import { battleOdds } from "../src/ui/hints.ts";
import type { ArmyLike, Odds } from "../src/ui/hints.ts";

registerSpells();

export function main(): number {
  const args = process.argv.slice(2);
  const value = (name: string): string | undefined => {
    const k = args.indexOf(name);
    return k >= 0 ? args[k + 1] : undefined;
  };
  const SEEDS = Array.from(
    { length: Number(value("--seeds") ?? "8") },
    (_, k) => k + 1,
  );
  const CASES: ReadonlyArray<{ size: MapSize; water: WaterMode }> = [
    { size: "S", water: "none" },
    { size: "SM", water: "none" },
    { size: "M", water: "none" },
    { size: "L", water: "none" },
    { size: "XL", water: "none" },
    { size: "M", water: "coast" },
    { size: "M", water: "inland" },
    { size: "M", water: "islands" },
  ];
  const PLAYERS = value("--players")
    ?.split(",")
    .map((n) => Number(n) as PlayerCount);
  const ONLY = value("--only")?.split(",");
  const SIGHT_ONLY = value("--sight") !== undefined;
  const SPACING = 12;
  const ODDS: readonly Odds[] = ["easy", "likely", "even", "risky", "deadly"];

  interface Side {
    faction: string;
    start: HeroState;
    bought: HeroState;
    /** With a dwelling built too: the whole first day (day-one.ts). */
    day: GameState;
  }

  /** One hero of every class, with its two armies. */
  const sides: Side[] = [];
  for (const def of HERO_ROSTER) {
    const faction = getHeroClass(def.heroClass).faction;
    if (sides.some((s) => s.start.heroClass === def.heroClass)) continue;
    const start = newHeroState("h", def, 0, 0, 0);
    const town = newFactionTown("t", faction, 0, "t");
    const more = [
      ...startingMilitia(town),
      ...Object.entries(town.dwellings).map(([creature, d]) => ({
        creature,
        count: d?.available ?? 0,
      })),
    ];
    sides.push({
      faction,
      start,
      bought: { ...start, army: [...start.army, ...more] as HeroState["army"] },
      day: dayOne(def),
    });
  }
  const resolver = createBattleResolver({ ai: "full" });
  const prices = new Map<string, Odds>();
  /** The word for a guard by its price, the worse of a faction's classes. */
  const priced = (faction: string, creature: string, count: number): Odds => {
    const key = `${faction} ${creature} ${count}`;
    let odds = prices.get(key);
    if (odds === undefined) {
      const words = sides
        .filter((s) => s.faction === faction)
        .map((s) =>
          ODDS.indexOf(
            priceOdds(
              priceAgainst(s.day, creature as CreatureId, count, 1, resolver),
            ),
          ),
        );
      odds = ODDS[Math.max(...words)] as Odds;
      prices.set(key, odds);
    }
    return odds;
  };

  const cheb = (a: MapObject, b: MapObject): number =>
    Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y));
  const creatureOf = (o: MapObject): string => String(o.data["creature"]);

  interface Row {
    label: string;
    /** Guards within a day's ride, and those reached without another fight. */
    day: number;
    open: number;
    /** Of the day's guards, the share of each rating (all classes). */
    start: Record<Odds, number>;
    bought: Record<Odds, number>;
    /** Fewest guards a class rates an even fight or better. */
    winStart: number;
    winBought: number;
    /** Of those, reached without another fight first. */
    winOpen: number;
    /** Guards marked as first fights. */
    first: number;
    /** Day guards with the same creature within 12 cells, of all day guards. */
    twins: number;
  }
  const rows: Row[] = [];
  /** A start's fair fights from its gate. */
  interface Sight {
    label: string;
    /** In first sight, and those past no harder guard. */
    seen: number;
    open: number;
    /** Past no harder guard within 8 and 12 cells. */
    near: number;
    wide: number;
    /** Rides (movement) to the first three. */
    rides: number[];
    /** What those in sight hold. */
    holds: string[];
    /** Guards in sight that are no fair fight. */
    hard: number;
  }
  const sights: Sight[] = [];
  const twinRows: Array<{
    label: string;
    guards: number;
    twins: number;
    huts: number;
    hutTwins: number;
  }> = [];

  const factions = [...new Set(sides.map((s) => s.faction))];
  let games = 0;
  function measure(label: string, source: GameMap): void {
    // Every start is played, the factions taking turns (bead bzc.325.5).
    const first = games++;
    const seats = new Map(
      startTownsOf(source).map((t, k) => [
        t.id,
        factions[(first + k) % factions.length] as FactionId,
      ]),
    );
    const map = sizeFirstFights(source, (id) => seats.get(id));
    const w = map.width;
    const guards = map.objects.filter((o) => o.kind === "monster");
    const huts = map.objects.filter((o) =>
      ["faction-outpost", "stray-hut", "caretaker-lodge"].includes(
        String(o.data["type"]),
      ),
    );
    const repeats = (o: MapObject, list: readonly MapObject[]): boolean =>
      list.some(
        (g) =>
          g !== o && creatureOf(g) === creatureOf(o) && cheb(g, o) <= SPACING,
      );
    twinRows.push({
      label,
      guards: guards.length,
      twins: guards.filter((g) => repeats(g, guards)).length,
      huts: huts.length,
      hutTwins: huts.filter((g) => repeats(g, huts)).length,
    });
    const held = new Map<number, MapObject[]>();
    for (const g of guards)
      for (let dy = -1; dy <= 1; dy++)
        for (let dx = -1; dx <= 1; dx++) {
          const i = (g.y + dy) * w + g.x + dx;
          held.set(i, [...(held.get(i) ?? []), g]);
        }
    const byId = new Map(map.objects.map((o) => [o.id, o]));
    const fair = new Set(
      guards.filter((g) => {
        const foe = [
          { creature: creatureOf(g), count: Number(g.data["count"]) },
        ];
        // A first fight is meant for the whole first day of who plays there.
        const home = seats.get(firstOf(g)?.start ?? "");
        if (home !== undefined)
          return ODDS.indexOf(priced(home, creatureOf(g), foe[0]!.count)) <= 2;
        return sides.every(
          (s) => ODDS.indexOf(battleOdds(s.bought, foe).odds) <= 2,
        );
      }),
    );
    const hardZone = zonesOfControl({
      ...map,
      objects: map.objects.filter((o) => !fair.has(o)),
    });
    for (const t of startTownsOf(map)) {
      const ride = travelCosts(map, t.x, t.y, { avoid: hardZone });
      const seen = (g: MapObject): boolean =>
        inSight(g.x - t.x, g.y - t.y, HERO_SIGHT) ||
        inSight(g.x - t.x, g.y - t.y, TOWN_SIGHT);
      const open = [...fair]
        .map((g) => ({ g, ride: ride[g.y * w + g.x] ?? Infinity }))
        .filter((f) => f.ride < 2 * DAY_MP)
        .sort((a, b) => a.ride - b.ride);
      sights.push({
        label,
        seen: [...fair].filter(seen).length,
        open: open.filter((f) => seen(f.g)).length,
        near: open.filter((f) => cheb(f.g, t) <= 8).length,
        wide: open.filter((f) => cheb(f.g, t) <= 12).length,
        rides: open.slice(0, 3).map((f) => f.ride),
        holds: open
          .filter((f) => seen(f.g))
          .flatMap((f) => {
            const held = (f.g.data["guards"] as string[] | undefined) ?? [];
            return held.length === 0
              ? ["the way"]
              : held.map((id) =>
                  String(
                    (byId.get(id)?.data["chest"] === true
                      ? "chest"
                      : byId.get(id)?.data["resource"]) ??
                      byId.get(id)?.data["type"] ??
                      byId.get(id)?.kind,
                  ),
                );
          }),
        hard: guards.filter((g) => !fair.has(g) && seen(g)).length,
      });
    }
    if (SIGHT_ONLY) return;
    for (const t of startTownsOf(map)) {
      const cost = travelCosts(map, t.x, t.y);
      const free = travelCosts(map, t.x, t.y, { avoid: new Set(held.keys()) });
      const near = guards.filter(
        (g) => (cost[g.y * w + g.x] ?? Infinity) <= DAY_MP,
      );
      /** A cell just outside its zone of control is reached in peace. */
      const open = (g: MapObject): boolean => {
        for (let dy = -2; dy <= 2; dy++)
          for (let dx = -2; dx <= 2; dx++) {
            const x = g.x + dx;
            const y = g.y + dy;
            if (x < 0 || y < 0 || x >= w || y >= map.height) continue;
            if ((free[y * w + x] ?? Infinity) <= DAY_MP) return true;
          }
        return false;
      };
      const tally = (): Record<Odds, number> =>
        Object.fromEntries(ODDS.map((o) => [o, 0])) as Record<Odds, number>;
      const row: Row = {
        label,
        day: near.length,
        open: near.filter(open).length,
        start: tally(),
        bought: tally(),
        winStart: Infinity,
        winBought: Infinity,
        winOpen: Infinity,
        first: near.filter((g) => g.data["firstFight"] !== undefined).length,
        twins: near.filter((g) => repeats(g, guards)).length,
      };
      for (const s of sides) {
        let a = 0;
        let b = 0;
        let c = 0;
        for (const g of near) {
          const foe: ArmyLike[] = [
            { creature: creatureOf(g), count: Number(g.data["count"]) },
          ];
          const x = battleOdds(s.start, foe).odds;
          const y = battleOdds(s.bought, foe).odds;
          row.start[x] += 1 / sides.length;
          row.bought[y] += 1 / sides.length;
          if (ODDS.indexOf(x) <= 2) a++;
          if (ODDS.indexOf(y) <= 2) {
            b++;
            if (open(g)) c++;
          }
        }
        row.winStart = Math.min(row.winStart, a);
        row.winBought = Math.min(row.winBought, b);
        row.winOpen = Math.min(row.winOpen, c);
      }
      rows.push(row);
    }
  }

  const times: Record<string, number[]> = {};
  for (const { size, water } of CASES) {
    if (ONLY !== undefined && !ONLY.includes(size)) continue;
    for (const players of PLAYERS ?? [undefined]) {
      const label = [
        size,
        ...(water === "none" ? [] : [water]),
        ...(players === undefined ? [] : [`${players} players`]),
      ].join(" ");
      for (const seed of SEEDS) {
        const t0 = performance.now();
        const map = generateMap(seed, {
          size,
          water,
          activePlayers: 4,
          ...(players === undefined ? {} : { players }),
        });
        (times[label] ??= []).push(performance.now() - t0);
        measure(label, map);
      }
    }
  }
  for (const def of MATCH_MAPS) measure(def.id, buildNamedMap(def));

  const mean = (xs: number[]): number =>
    xs.reduce((a, b) => a + b, 0) / Math.max(1, xs.length);
  const f = (n: number): string => n.toFixed(1);
  const labels = [...new Set(sights.map((r) => r.label))];
  const share = (n: number, d: number): string =>
    `${((100 * n) / Math.max(1, d)).toFixed(0)}%`;
  console.log(
    "First sight: fair fights (even or better for every class with its first recruits), past no harder guard",
  );
  console.log(
    "| maps | starts | in sight with 0 / 1 / 2 / 3+ | mean in sight | mean within 8 cells | within 12 | starts with 3+ within 8 | days to the 1st / 2nd / 3rd, median | worst 1st | harder guards in sight |",
  );
  console.log("|---|---|---|---|---|---|---|---|---|---|");
  const days = (list: Sight[], k: number): number[] =>
    list.map((s) => (s.rides[k] ?? Infinity) / DAY_MP).sort((a, b) => a - b);
  const sightLine = (label: string, list: Sight[]): void => {
    const with_ = (n: number): number =>
      list.filter((s) => (n < 3 ? s.open === n : s.open >= 3)).length;
    const mid = (k: number): string => {
      const d = days(list, k);
      return (d[d.length >> 1] ?? Infinity).toFixed(2);
    };
    console.log(
      `| ${label} | ${list.length} | ${[0, 1, 2, 3].map(with_).join(" / ")} | ${f(mean(list.map((s) => s.open)))} | ${f(mean(list.map((s) => s.near)))} | ${f(mean(list.map((s) => s.wide)))} | ${share(list.filter((s) => s.near >= 3).length, list.length)} | ${[0, 1, 2].map(mid).join(" / ")} | ${(days(list, 0).at(-1) ?? Infinity).toFixed(2)} | ${f(mean(list.map((s) => s.hard)))} |`,
    );
  };
  for (const l of labels)
    sightLine(
      l,
      sights.filter((s) => s.label === l),
    );
  sightLine("all", sights);
  const holds = new Map<string, number>();
  for (const h of sights.flatMap((s) => s.holds))
    holds.set(h, (holds.get(h) ?? 0) + 1);
  const held = [...holds.values()].reduce((a, b) => a + b, 0);
  console.log(
    `\nHeld by the fair fights in sight: ${[...holds]
      .sort((a, b) => b[1] - a[1])
      .map(([k, n]) => `${k} ${share(n, held)}`)
      .join(", ")}`,
  );
  console.log(
    `ms a map: ${Object.entries(times)
      .map(([l, t]) => `${l} ${mean(t).toFixed(0)}`)
      .join(", ")}\n`,
  );
  if (SIGHT_ONLY) return 0;
  console.log(
    `${sides.length} hero classes; guards within ${DAY_MP} movement of a start; mean per start`,
  );
  console.log(
    "| maps | starts | guards | open | start army: easy/likely/even/risky/deadly | bought: easy/likely/even/risky/deadly | starts with 0 / 1 / 2+ winnable, start army | bought | bought, no other fight first | first fights min-max | same creature within 12, near starts |",
  );
  console.log("|---|---|---|---|---|---|---|---|---|---|---|");
  const line = (label: string, list: Row[]): void => {
    const split = (k: "winStart" | "winBought" | "winOpen"): string =>
      [
        list.filter((r) => r[k] === 0).length,
        list.filter((r) => r[k] === 1).length,
        list.filter((r) => r[k] >= 2).length,
      ].join(" / ");
    const odds = (k: "start" | "bought"): string =>
      ODDS.map((o) => f(mean(list.map((r) => r[k][o])))).join(" / ");
    const total = list.reduce((n, r) => n + r.day, 0);
    const twins = list.reduce((n, r) => n + r.twins, 0);
    console.log(
      `| ${label} | ${list.length} | ${f(mean(list.map((r) => r.day)))} | ${f(mean(list.map((r) => r.open)))} | ${odds("start")} | ${odds("bought")} | ${split("winStart")} | ${split("winBought")} | ${split("winOpen")} | ${Math.min(...list.map((r) => r.first))}-${Math.max(...list.map((r) => r.first))} | ${((100 * twins) / Math.max(1, total)).toFixed(0)}% |`,
    );
  };
  for (const l of labels)
    line(
      l,
      rows.filter((r) => r.label === l),
    );
  line("all", rows);
  console.log(
    "\n| maps | guards a map | same creature within 12 | outposts, huts and lodges a map | same within 12 | ms a map |",
  );
  console.log("|---|---|---|---|---|---|");
  for (const l of labels) {
    const list = twinRows.filter((r) => r.label === l);
    const sum = (k: "guards" | "twins" | "huts" | "hutTwins"): number =>
      list.reduce((n, r) => n + r[k], 0);
    console.log(
      `| ${l} | ${f(sum("guards") / list.length)} | ${((100 * sum("twins")) / Math.max(1, sum("guards"))).toFixed(0)}% | ${f(sum("huts") / list.length)} | ${sum("hutTwins")} of ${sum("huts")} | ${times[l] ? f(mean(times[l] ?? [])) : "-"} |`,
    );
  }
  const file = value("--json");
  if (file !== undefined)
    writeFileSync(file, JSON.stringify({ rows, twinRows, sights }));
  return 0;
}
