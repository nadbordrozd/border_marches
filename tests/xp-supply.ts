/**
 * Dev script (bead bzc.262): the early XP supply of a main hero, measured
 * statically on the maps (no battles, no simulation). For every start of
 * every named map and of three random seeds per size, a greedy tour from
 * the start town takes the nearest XP it may take, walking the map's own
 * paths at one starting hero's day (1500 movement points, fairness.ts
 * DAY_MP), and reports what it holds by day 2 and the ends of weeks 1, 2,
 * 4 and 8 (weeks 4 and 8 leave out enemy heroes and towns, so they are a
 * floor), with the levels that XP makes on the game's curve. See docs/design/ECONOMY.md section 9.
 *
 *   node tests/xp-supply.ts [--guard-scale 1.3] [--fixed-scale 1] [--uncapped] [--each]
 *
 * The tour's rules:
 * - A guard (a neutral stack, a bank's or a guarded site's keepers) pays
 *   its creatures' HP (RULES_V2 1.12), times `--guard-scale` (1.3: bead
 *   bzc.261 raises guard strength by about that much). It may be fought
 *   when its strength (guardPool.ts guardStrength) is at most 1.3 times the
 *   fight value of a main hero's army at that time (BALANCE.md 19.1: about
 *   4050 on day 1 with a first purchase, 5210 on day 4, 9576 on day 11,
 *   47,600 from day 42),
 *   the ratio at which BALANCE.md 19.2 finds a class's own week winning.
 * - Attrition (BALANCE.md 19.4): at most ceil(4 x days / 7) fights, and at
 *   least 2, by a time (`--uncapped` lifts it).
 * - Fixed XP: a chest taken as XP, a learning stone, a sphinx's XP, the
 *   Sirens' Rock, a bank's or a box's or an event's XP prize, as the map
 *   holds them.
 * - A guard's zone of control is a wall until the guard is beaten: what it
 *   guards opens after the fight.
 */
import { generateMap } from "../src/core/map/generate.ts";
import type { MapSize } from "../src/core/map/generate.ts";
import { MATCH_MAPS, buildNamedMap } from "../src/core/map/named.ts";
import { rollGuards } from "../src/core/map/guard-roll.ts";
import { DAY_MP, startTownsOf, travelCosts } from "../src/core/map/fairness.ts";
import { isNavalMap } from "../src/core/game/naval.ts";
import { levelForXp } from "../src/core/game/progression.ts";
import { getCreature } from "../src/data/creatures.ts";
import { guardStrength } from "../src/data/guardPool.ts";
import { SPHINX_XP } from "../src/data/objectTypes.ts";
import { SIRENS_ROCK_XP } from "../src/data/sea-objects.ts";
import { DIRECTIONS_8, inBounds } from "../src/core/map/types.ts";
import type { GameMap, MapObject } from "../src/core/map/types.ts";

const args = process.argv.slice(2);
const value = (name: string): string | undefined => {
  const k = args.indexOf(name);
  return k >= 0 ? args[k + 1] : undefined;
};
const GUARD_SCALE = Number(value("--guard-scale") ?? "1.3");
const CAPPED = !args.includes("--uncapped");
const EACH = args.includes("--each");
/**
 * Times the fixed XP the maps hold, to try a scale before changing it
 * (bead bzc.262 tried 2 and kept 1, ECONOMY.md 9.3).
 */
const FIXED_SCALE = Number(value("--fixed-scale") ?? "1");
const SIZES: readonly MapSize[] = ["S", "SM", "M", "L", "XL"];
const SEEDS = [1, 2, 3];
/** The windows reported, in days of walking. */
const WINDOWS = [2, 7, 14, 28, 56] as const;

/** A main hero's army fight value by day (BALANCE.md 19.1), interpolated. */
const ARMY: ReadonlyArray<readonly [number, number]> = [
  [0, 4050],
  [3, 5210],
  [10, 9576],
  [17, 15_428],
  [24, 23_405],
  [31, 30_113],
  [41, 47_600],
];
function armyFv(t: number): number {
  for (let i = 1; i < ARMY.length; i++) {
    const [t1, v1] = ARMY[i] as readonly [number, number];
    const [t0, v0] = ARMY[i - 1] as readonly [number, number];
    if (t <= t1) return v0 + ((v1 - v0) * (t - t0)) / (t1 - t0);
  }
  return (ARMY[ARMY.length - 1] as readonly [number, number])[1];
}
const fightCap = (t: number): number =>
  CAPPED ? Math.max(2, Math.ceil((4 * t) / 7)) : Infinity;

interface Stack {
  creature: string;
  count: number;
}

interface Target {
  obj: MapObject;
  /** Guard XP (HP of the keepers), before the guard scale. */
  guardXp: number;
  /** Strength of the keepers (0: none). */
  strength: number;
  /** Fixed XP of the prize. */
  fixedXp: number;
  monster: boolean;
}

const hpOf = (stacks: readonly Stack[]): number =>
  stacks.reduce((n, s) => n + getCreature(s.creature).hp * s.count, 0);
const strengthOf = (stacks: readonly Stack[]): number =>
  stacks.reduce(
    (n, s) => n + guardStrength(getCreature(s.creature), s.count),
    0,
  );

function targetOf(o: MapObject): Target | null {
  const d = o.data;
  if (o.kind === "monster") {
    const s = [{ creature: String(d["creature"]), count: Number(d["count"]) }];
    return {
      obj: o,
      guardXp: hpOf(s),
      strength: strengthOf(s),
      fixedXp: 0,
      monster: true,
    };
  }
  const type = String(d["type"] ?? "");
  const guard = (d["guard"] as Stack[] | undefined)?.filter(
    (s) => s !== null && typeof s.creature === "string",
  );
  let fixedXp = 0;
  if (d["chest"] === true || type === "sea-chest") {
    fixedXp = typeof d["xp"] === "number" ? (d["xp"] as number) : 0;
  } else if (type === "learning-stone")
    fixedXp = 1000; // sites.ts
  else if (type === "sphinx") fixedXp = d["gift"] === "xp" ? SPHINX_XP : 0;
  else if (type === "sirens-rock") fixedXp = SIRENS_ROCK_XP;
  const prize = d["prize"] as { xp?: number } | undefined;
  if (prize?.xp !== undefined) fixedXp += prize.xp;
  if (fixedXp === 0 && (guard === undefined || guard.length === 0)) {
    return null;
  }
  // Banks and guarded sites pay their keepers' XP even when the prize is
  // gold (a fight is a fight).
  return {
    obj: o,
    guardXp: guard === undefined ? 0 : hpOf(guard),
    strength: guard === undefined ? 0 : strengthOf(guard),
    fixedXp,
    monster: false,
  };
}

/** XP by window for one start: [guard XP (scaled), fixed XP, fights]. */
function tour(
  map: GameMap,
  start: MapObject,
): Array<{ guard: number; fixed: number; fights: number }> {
  const w = map.width;
  const sail = isNavalMap(map);
  const targets = map.objects
    .map(targetOf)
    .filter((t): t is Target => t !== null);
  const zocCount = new Int32Array(w * map.height);
  const zocOf = (o: MapObject): number[] => {
    const out = [o.y * w + o.x];
    for (const [dx, dy] of DIRECTIONS_8) {
      if (inBounds(map, o.x + dx, o.y + dy)) {
        out.push((o.y + dy) * w + o.x + dx);
      }
    }
    return out;
  };
  for (const t of targets) {
    if (t.monster)
      for (const i of zocOf(t.obj)) zocCount[i] = (zocCount[i] ?? 0) + 1;
  }
  const left = new Set(targets);
  let pos = start.y * w + start.x;
  let mp = 0;
  let fights = 0;
  let guardXp = 0;
  let fixedXp = 0;
  const out = WINDOWS.map(() => ({ guard: 0, fixed: 0, fights: 0 }));
  const budget = Math.max(...WINDOWS) * DAY_MP;
  for (;;) {
    const avoid = new Set<number>();
    zocCount.forEach((n, i) => {
      if (n > 0) avoid.add(i);
    });
    avoid.delete(pos);
    const dist = travelCosts(map, pos % w, Math.floor(pos / w), {
      avoid,
      sail,
    });
    const reach = (cells: readonly number[]): [number, number] => {
      let best = Infinity;
      let at = -1;
      for (const c of cells) {
        const v = dist[c] ?? Infinity;
        if (v < best) {
          best = v;
          at = c;
        }
      }
      return [best, at];
    };
    let pick: Target | undefined;
    let pickCost = Infinity;
    let pickAt = -1;
    const t = mp / DAY_MP;
    for (const g of left) {
      const fight = g.strength > 0;
      if (fight && fights >= fightCap(t)) continue;
      if (fight && g.strength > 1.3 * armyFv(t)) continue;
      const o = g.obj;
      let cells: number[];
      if (g.monster) {
        // Step into the zone of control from a cell just outside it.
        cells = [];
        for (let dy = -2; dy <= 2; dy++) {
          for (let dx = -2; dx <= 2; dx++) {
            if (Math.max(Math.abs(dx), Math.abs(dy)) !== 2) continue;
            if (inBounds(map, o.x + dx, o.y + dy)) {
              cells.push((o.y + dy) * w + o.x + dx);
            }
          }
        }
      } else {
        // Its own cell or any cell next to it or to its footprint.
        const base: Array<[number, number]> = [
          [o.x, o.y],
          ...(o.blocked as Array<[number, number]>),
        ];
        cells = [];
        for (const [bx, by] of base) {
          cells.push(by * w + bx);
          for (const [dx, dy] of DIRECTIONS_8) {
            if (inBounds(map, bx + dx, by + dy)) {
              cells.push((by + dy) * w + bx + dx);
            }
          }
        }
      }
      const [c, at] = reach(cells);
      const cost = g.monster ? c + 100 : c;
      if (cost < pickCost) {
        pick = g;
        pickCost = cost;
        pickAt = at;
      }
    }
    if (pick === undefined || pickCost === Infinity) {
      // Nothing it may take now: wait for tomorrow's army and fights.
      mp = (Math.floor(t) + 1) * DAY_MP;
      if (mp >= budget) break;
      continue;
    }
    if (mp + pickCost > budget) break;
    mp += pickCost;
    pos = pickAt;
    left.delete(pick);
    if (pick.monster) {
      for (const i of zocOf(pick.obj)) zocCount[i] = (zocCount[i] ?? 0) - 1;
    }
    if (pick.strength > 0) fights++;
    guardXp += pick.guardXp * GUARD_SCALE;
    fixedXp += pick.fixedXp;
    const days = mp / DAY_MP;
    WINDOWS.forEach((win, k) => {
      if (days <= win) {
        out[k] = { guard: Math.round(guardXp), fixed: fixedXp, fights };
      }
    });
  }
  return out;
}

interface Row {
  map: string;
  player: number;
  windows: Array<{ guard: number; fixed: number; fights: number }>;
}

const rows: Row[] = [];
function measure(label: string, map: GameMap): void {
  for (const t of startTownsOf(map)) {
    rows.push({
      map: label,
      player: Number(t.data["start"]),
      windows: tour(map, t),
    });
  }
}

for (const def of MATCH_MAPS) {
  measure(def.id, rollGuards(buildNamedMap(def), def.seed));
}
for (const size of SIZES) {
  for (const seed of SEEDS)
    measure(`${size}${seed}`, generateMap(seed, { size }));
}

const q = (xs: number[], p: number): number => {
  const s = [...xs].sort((a, b) => a - b);
  return s[Math.min(s.length - 1, Math.floor(p * (s.length - 1) + 0.5))] ?? 0;
};
if (EACH) {
  console.log(
    "| map | start | " +
      WINDOWS.map((d) => `day ${d} guard / fixed / fights`).join(" | ") +
      " |",
  );
  for (const r of rows) {
    console.log(
      `| ${r.map} | ${r.player} | ${r.windows.map((x) => `${x.guard} / ${x.fixed} / ${x.fights}`).join(" | ")} |`,
    );
  }
}
console.log(
  `guard scale ${GUARD_SCALE}, ${CAPPED ? "attrition cap" : "uncapped"}, ${rows.length} starts`,
);
console.log(
  `| by day | guard XP p10 / median / p90 / max | fixed XP median / p90 / max | total (fixed x ${FIXED_SCALE}) p10 / median / p90 / max | fights median |`,
);
WINDOWS.forEach((d, k) => {
  const g = rows.map((r) => r.windows[k]?.guard ?? 0);
  const f = rows.map((r) => r.windows[k]?.fixed ?? 0);
  const n = rows.map((r) => r.windows[k]?.fights ?? 0);
  const all = g.map((x, i) => x + FIXED_SCALE * (f[i] ?? 0));
  console.log(
    `| ${d} | ${q(g, 0.1)} / ${q(g, 0.5)} / ${q(g, 0.9)} / ${Math.max(...g)} | ${q(f, 0.5)} / ${q(f, 0.9)} / ${Math.max(...f)} | ${q(all, 0.1)} / ${q(all, 0.5)} / ${q(all, 0.9)} / ${Math.max(...all)} | ${q(n, 0.5)} |`,
  );
});
console.log(
  "| by day | level, no fixed XP p10 / median / p90 | level, all of it p10 / median / p90 / max | starts at 1, 2, 3, 4, 5+ |",
);
WINDOWS.forEach((d, k) => {
  const at = (r: Row): { guard: number; fixed: number } =>
    r.windows[k] ?? { guard: 0, fixed: 0 };
  const g = rows.map((r) => levelForXp(at(r).guard));
  const all = rows.map((r) =>
    levelForXp(at(r).guard + FIXED_SCALE * at(r).fixed),
  );
  const count = [1, 2, 3, 4, 5].map(
    (l) => all.filter((x) => (l === 5 ? x >= 5 : x === l)).length,
  );
  console.log(
    `| ${d} | ${q(g, 0.1)} / ${q(g, 0.5)} / ${q(g, 0.9)} | ${q(all, 0.1)} / ${q(all, 0.5)} / ${q(all, 0.9)} / ${Math.max(...all)} | ${count.join(", ")} |`,
  );
});
