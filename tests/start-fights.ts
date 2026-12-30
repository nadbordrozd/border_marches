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
 * And how often a guard or a dwelling repeats within 12 cells.
 *
 *   node tests/sim/run.mjs ./tests/start-fights.ts [--seeds 8] [--only S,M] [--json file]
 *
 * See docs/design/MAP_COMPOSITION.md section 20.
 */
import { writeFileSync } from "node:fs";
import { generateMap } from "../src/core/map/generate.ts";
import type { MapSize, WaterMode } from "../src/core/map/generate.ts";
import { MATCH_MAPS, buildNamedMap } from "../src/core/map/named.ts";
import { DAY_MP, startTownsOf, travelCosts } from "../src/core/map/fairness.ts";
import type { GameMap, MapObject } from "../src/core/map/types.ts";
import { newHeroState } from "../src/core/game/players.ts";
import { newFactionTown, startingMilitia } from "../src/core/game/newGame.ts";
import type { HeroState } from "../src/core/game/index.ts";
import { HERO_ROSTER } from "../src/data/players.ts";
import { getHeroClass } from "../src/data/classes.ts";
import { battleOdds } from "../src/ui/hints.ts";
import type { ArmyLike, Odds } from "../src/ui/hints.ts";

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
    { size: "M", water: "islands" },
  ];
  const ONLY = value("--only")?.split(",");
  const SPACING = 12;
  const ODDS: readonly Odds[] = ["easy", "likely", "even", "risky", "deadly"];

  interface Side {
    faction: string;
    start: HeroState;
    bought: HeroState;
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
    });
  }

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
  const twinRows: Array<{
    label: string;
    guards: number;
    twins: number;
    huts: number;
    hutTwins: number;
  }> = [];

  function measure(label: string, map: GameMap): void {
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
    const label = water === "none" ? size : `${size} ${water}`;
    for (const seed of SEEDS) {
      const t0 = performance.now();
      const map = generateMap(seed, { size, water, activePlayers: 4 });
      (times[label] ??= []).push(performance.now() - t0);
      measure(label, map);
    }
  }
  for (const def of MATCH_MAPS) measure(def.id, buildNamedMap(def));

  const mean = (xs: number[]): number =>
    xs.reduce((a, b) => a + b, 0) / Math.max(1, xs.length);
  const f = (n: number): string => n.toFixed(1);
  const labels = [...new Set(rows.map((r) => r.label))];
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
    writeFileSync(file, JSON.stringify({ rows, twinRows }));
  return 0;
}
