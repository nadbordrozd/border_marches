/**
 * The starts' first fights (bead bzc.321.5, docs/design/MAP_COMPOSITION.md
 * section 20): by every start the same small guards, each over one pile,
 * within about a day's ride, so the first days hold a fight a starting army
 * barely wins, with losses, and a week's recruits win well. They are extra: every other guard keeps its strength.
 *
 * A step of the furnishing (gen/litter.ts), once the bottlenecks have
 * their guards. A fight stands in a nook: the guard's zone of control covers
 * every cell its pile can be taken from. The open ground by a start is
 * crowded and has next to no nook left (one in twenty starts), so the pile,
 * and the guard before it, may stand in a clearing cut a few cells deep into
 * a wood or a range. That never opens a way: a clearing touches open
 * ground only in front of its guard. The guard keeps off roads, corridors
 * and other guards' ground, and takes no free mine or pile from a start.
 */
import { guardCandidates, tierFightValue } from "../../../data/guardPool.ts";
import { recruitWeek } from "../../../data/guardClasses.ts";
import type { Rng } from "../../rng.ts";
import { DAY_MP, travelCosts } from "../fairness.ts";
import { FIRST_FIGHT } from "../guard-roll.ts";
import type { GameMap, MapObject, Obstacle } from "../types.ts";
import type { GenConfig } from "./config.ts";
import { ringOf } from "./guards.ts";

/** Half-width of the window a fight must leave a way past it in. */
const WINDOW = 6;
/** The most rocks beside a clearing that may turn to forest. */
const MOST_SOFT = 6;
/** The most cells of a clearing's lane, before its guard. */
const MOST_LANE = 3;
/** Cells between the guards of one start's fights, at least. */
const APART = 5;
/** The farthest a first fight may stand, in days ("about a day"). */
export const FIRST_FIGHT_DAYS = 1.2;
/** The furnishing's view of the map, shared with gen/litter.ts. */
export interface Furnishing {
  map: GameMap;
  starts: readonly MapObject[];
  /** Movement from each start to every cell. */
  costs: readonly Float64Array[];
  /** 1: open ground, footprints out. */
  ground: Uint8Array;
  /** 1: open ground, pickups and entrances out too. */
  walk: Uint8Array;
  /** 1: no pickup may stand here. */
  banned: Uint8Array;
  /** 1: under a guard's zone of control. */
  holding: Uint8Array;
  corridor: ReadonlySet<number>;
  objectAt: ReadonlyMap<number, MapObject>;
  /** The cells within `r` (1) of a cell, itself out. */
  around(i: number, r?: number): number[];
  /** Whether a guard may stand on a cell. */
  post(i: number): boolean;
  /** Whether a pickup may stand on a cell. */
  room(i: number): boolean;
  /** Whether a guard there takes a free prize from a start. */
  takesPrize(i: number): boolean;
  /** The clauses of `post` that hold for a cell still under a wood. */
  quietAt(i: number): boolean;
  /** Sets a cell's obstacle; returns what it was. */
  turn(i: number, obstacle: Obstacle): Obstacle;
  /** Places a pile, and a guard over what it holds. */
  putPile(i: number, pile: { data: Record<string, unknown> }): MapObject;
  putGuard(i: number, data: Record<string, unknown>): MapObject;
}

interface Spot {
  loot: number;
  guard: number;
  /** The open cell a hero comes from. */
  from: number;
  /** Cells of a wood or range to clear for them. */
  cut: number[];
  /** Rocks beside them that turn to forest. */
  soft: number[];
}

/**
 * Places the fights of `cfg.litter.firstFights` by every start; returns
 * their guards. `pile` rolls a pile of a resource.
 */
export function placeFirstFights<P extends { data: Record<string, unknown> }>(
  f: Omit<Furnishing, "putPile"> & {
    putPile(i: number, pile: P): MapObject;
  },
  cfg: GenConfig,
  rng: Rng,
  pile: (rng: Rng, resource: string) => P | undefined,
): MapObject[] {
  const { map, starts, costs, ground, walk, around } = f;
  const w = map.width;
  const n = w * map.height;
  const most = FIRST_FIGHT_DAYS * DAY_MP;
  const placed: MapObject[] = [];
  const cheb = (a: number, b: number): number =>
    Math.max(
      Math.abs((a % w) - (b % w)),
      Math.abs(Math.floor(a / w) - Math.floor(b / w)),
    );
  const nearest = (i: number): number =>
    costs.reduce((m, c) => Math.min(m, c[i] ?? Infinity), Infinity);
  const wall = (i: number): boolean =>
    map.cells[i]?.obstacle === "forest" ||
    map.cells[i]?.obstacle === "mountain";
  const water = (i: number): boolean => map.cells[i]?.terrain === "water";
  /** The two cells beside a diagonal step. */
  const corners = (i: number, j: number): [number, number] => [
    Math.floor(j / w) * w + (i % w),
    Math.floor(i / w) * w + (j % w),
  ];

  /** Off the map's edge by two cells, so every neighbour is on it. */
  const inside = (i: number): boolean => {
    const x = i % w;
    const y = (i - x) / w;
    return x > 1 && y > 1 && x < w - 2 && y < map.height - 2;
  };
  const straight = (a: number, b: number): boolean =>
    a % w === b % w || Math.floor(a / w) === Math.floor(b / w);
  /**
   * The rocks round `cut` that must turn to forest for the walls to stand
   * well without it: every mountain in a block of two by two. Undefined
   * when that would leave a wall cell alone, a tree among rock, or two
   * walls joined by a corner.
   */
  const softened = (cut: readonly number[]): number[] | undefined => {
    const gone = new Set(cut);
    const rock = (i: number): boolean =>
      map.cells[i]?.obstacle === "mountain" && !gone.has(i) && !soft.has(i);
    const soft = new Set<number>();
    const block = (i: number): boolean =>
      [-1, 1].some((dx) =>
        [-w, w].some((dy) => rock(i + dx) && rock(i + dy) && rock(i + dx + dy)),
      );
    // A rock that softens may leave the next without its block.
    for (let more = true, round = 0; more && round < 4; round++) {
      more = false;
      for (const c of [...gone, ...soft])
        for (const i of around(c))
          if (rock(i) && !block(i)) {
            soft.add(i);
            more = true;
          }
    }
    if (soft.size > MOST_SOFT) return undefined;
    const is = (i: number): boolean => wall(i) && !gone.has(i);
    const ok = [...new Set([...cut, ...soft].flatMap((c) => around(c)))].every(
      (i) =>
        !is(i) ||
        (around(i).some((j) => straight(i, j) && is(j)) &&
          (rock(i) || around(i).some((j) => is(j) && !rock(j))) &&
          around(i).every(
            (j) =>
              straight(i, j) ||
              !is(j) ||
              corners(i, j).some((c) => is(c)) ||
              !corners(i, j).some((c) => gone.has(c)),
          )),
    );
    return ok ? [...soft] : undefined;
  };

  /**
   * The ways a guard in the wall at `g` is walked to: none to cut when open
   * ground lies beside it, else up to {@link MOST_LANE} cells straight in
   * from open ground, which touch no other ground than what they lead from.
   */
  const lanes = (g: number): Array<{ from: number; lane: number[] }> => {
    const out: Array<{ from: number; lane: number[] }> = [];
    for (const step of [-w, 1, w, -1]) {
      const lane: number[] = [];
      let i = g + step;
      while (inside(i) && wall(i) && lane.length < MOST_LANE) {
        lane.push(i);
        i += step;
      }
      if (ground[i] !== 1 || walk[i] !== 1) continue;
      if (
        lane.every((l) =>
          around(l).every((j) => ground[j] !== 1 || cheb(j, i) <= 1),
        )
      )
        out.push({ from: i, lane });
    }
    return out;
  };

  const spotsBy = (k: number, reach: (i: number) => number): Spot[] => {
    const out: Spot[] = [];
    const add = (g: number, from: number, lane: readonly number[]): void => {
      if (reach(from) > most) return;
      if ((costs[k]?.[from] ?? Infinity) > nearest(from)) return;
      const home = map.zones?.[from];
      const dug = wall(g);
      const zone = [g, ...around(g)];
      if (
        zone.some(
          (j) =>
            map.cells[j]?.road === true ||
            (ground[j] === 1 &&
              (f.objectAt.has(j) ||
                f.holding[j] === 1 ||
                map.zones?.[j] !== home)),
        )
      )
        return;
      for (const c of around(g)) {
        if (!inside(c) || lane.includes(c)) continue;
        // Behind the guard, where every way to it goes through its ground.
        if (around(c).some((j) => ground[j] === 1 && cheb(j, g) > 1)) continue;
        if (lane.some((j) => cheb(j, c) <= 1 && cheb(j, g) > 1)) continue;
        const digs = wall(c);
        if (digs ? !straight(c, g) : !f.room(c)) continue;
        const cut = [...lane, ...(dug ? [g] : []), ...(digs ? [c] : [])];
        if (cut.some((i) => f.corridor.has(i) || map.zones?.[i] !== home))
          continue;
        // A clearing never makes a new landing.
        if (
          map.naval === true &&
          cut.some((i) => around(i).some((j) => water(j)))
        )
          continue;
        const soft = cut.length > 0 ? softened(cut) : [];
        if (soft === undefined) continue;
        out.push({ loot: c, guard: g, from, cut, soft });
      }
    };
    for (let g = 0; g < n; g++) {
      if (!inside(g)) continue;
      if (!wall(g)) {
        if (!f.post(g)) continue;
        const from = around(g, 2)
          .filter((i) => cheb(i, g) === 2 && walk[i] === 1)
          .reduce((a, b) => (a >= 0 && reach(a) <= reach(b) ? a : b), -1);
        if (from >= 0) add(g, from, []);
      } else if (f.quietAt(g))
        for (const { from, lane } of lanes(g)) add(g, from, lane);
    }
    return out;
  };

  /** The window's cells round `g` walked to from `from`, `shut` aside. */
  const roam = (
    from: number,
    g: number,
    shut: ReadonlySet<number>,
  ): Set<number> => {
    const open = (i: number): boolean => walk[i] === 1 && !shut.has(i);
    const seen = new Set([from]);
    const stack = [from];
    while (stack.length > 0) {
      const i = stack.pop() as number;
      for (const j of around(i)) {
        if (seen.has(j) || !open(j) || cheb(j, g) > WINDOW) continue;
        // No corner is cut between two walls.
        if (!corners(i, j).some((c) => walk[c] === 1)) continue;
        seen.add(j);
        stack.push(j);
      }
    }
    return seen;
  };
  /**
   * The open ground round the guard's zone of control that is joined
   * without this fight stays joined with it, in a window, and no corridor
   * lies under it: a way past.
   */
  const leavesWay = (s: Spot): boolean => {
    if ([s.guard, ...around(s.guard)].some((i) => f.corridor.has(i)))
      return false;
    const shut = new Set([s.guard, ...around(s.guard), s.loot]);
    const front = around(s.guard, 2).find((i) => walk[i] === 1);
    if (front === undefined) return false;
    const now = roam(front, s.guard, new Set());
    const ring = around(s.guard, 2).filter((i) => !shut.has(i) && now.has(i));
    const first = ring[0];
    if (first === undefined) return false;
    const then = roam(first, s.guard, shut);
    return ring.every((i) => then.has(i));
  };

  /** Cells a start walks to with every pickup (and `also`) a wall. */
  const walked = (start: MapObject, also: readonly number[]): number => {
    const avoid = new Set(also);
    for (let i = 0; i < n; i++)
      if (ground[i] === 1 && walk[i] !== 1) {
        if (
          f.objectAt.get(i)?.kind === "pickup" ||
          f.objectAt.get(i)?.kind === "artifact"
        )
          avoid.add(i);
      }
    const d = travelCosts(map, start.x, start.y, { avoid, gatesOpen: true });
    let count = 0;
    for (const v of d) if (Number.isFinite(v)) count++;
    return count;
  };

  // The fights, rolled once for every start.
  const fights = cfg.litter.firstFights.flatMap((fight) => {
    const tier = rng.pick(fight.tiers);
    const reward = pile(rng, fight.pile);
    if (reward === undefined) return [];
    const ref = tierFightValue(tier);
    // Its creature is drawn with the map's other guards (guard-roll.ts).
    const stand = guardCandidates(tier, { gentle: true }).reduce((a, b) =>
      Math.abs(b.fightValue - ref) < Math.abs(a.fightValue - ref) ? b : a,
    );
    const count = Math.max(
      1,
      Math.round((fight.weeks * recruitWeek()) / stand.fightValue),
    );
    return [{ from: fight.from, reward, stand, count }];
  });
  // Reached without another fight first (a first fight may lie on the way).
  const avoid = new Set<number>();
  for (let i = 0; i < n; i++) if (f.holding[i] === 1) avoid.add(i);

  /** Changes the ground for a spot; false, and undone, when it cuts. */
  const cleared = (s: Spot, start: MapObject): boolean => {
    const open = walked(start, []);
    const changed = [...s.cut, ...s.soft];
    const was = changed.map((i, j) =>
      f.turn(i, j < s.cut.length ? "none" : "forest"),
    );
    // Every cell walked to before still is, the clearing's too.
    if (
      walked(start, [s.loot]) === open + s.cut.length - 1 &&
      !f.takesPrize(s.guard)
    )
      return true;
    changed.forEach((i, j) => f.turn(i, was[j] ?? "none"));
    return false;
  };

  starts.forEach((t, k) => {
    const ride = travelCosts(map, t.x, t.y, { avoid });
    const reach = (i: number): number => ride[i] ?? Infinity;
    const refused = new Set<string>();
    fights.forEach((fight, nth) => {
      const spots = spotsBy(k, reach);
      const last = nth === fights.length - 1;
      const order = spots
        .map((s) => ({
          ...s,
          off:
            Math.abs(reach(s.from) - fight.from) +
            (leavesWay(s) ? 0 : most) +
            // Never the only room there is for the next fight.
            (last || spots.some((o) => cheb(o.guard, s.guard) >= APART)
              ? 0
              : 2 * most),
        }))
        .sort((a, b) => a.off - b.off || a.guard - b.guard || a.loot - b.loot);
      for (const s of order) {
        const key = `${s.guard}:${s.loot}:${s.from}`;
        if (refused.has(key)) continue;
        if (!cleared(s, t)) {
          refused.add(key);
          continue;
        }
        const o = f.putPile(s.loot, {
          ...fight.reward,
          data: { ...fight.reward.data },
        });
        placed.push(
          f.putGuard(s.guard, {
            creature: fight.stand.id,
            count: fight.count,
            fv: fight.count * fight.stand.fightValue,
            ring: ringOf(nearest(s.guard)),
            value: Number(o.data["value"]),
            guards: [o.id],
            [FIRST_FIGHT]: true,
          }),
        );
        return;
      }
    });
  });
  return placed;
}
