/**
 * The starts' first fights (beads bzc.321.5 and bzc.325.4,
 * docs/design/MAP_COMPOSITION.md section 20): by every start the same small
 * guards, in sight of its gate, each over one good thing. The first is one
 * a starting army barely wins; the next ask for the town's first recruits.
 * They are extra: every other guard keeps its strength. What they are placed
 * at is the strength for a start nobody plays; a new game sizes them to each
 * player's faction (first-fight-size.ts).
 *
 * A step of the furnishing (gen/litter.ts), once the bottlenecks have
 * their guards. A fight stands in a nook: the guard's zone of control covers
 * every cell its prize can be taken from. The open ground by a start is
 * crowded and has next to no nook left (one in twenty starts), so one is
 * made: the prize, and the guard before it, stand in a clearing cut a few
 * cells deep into a wood or a range, or on open ground with a few trees
 * planted at the prize's back. Neither opens nor shuts a way: a clearing
 * touches open ground only in front of its guard, and a copse stands where
 * every cell round it stays joined. The guard keeps off roads, corridors
 * and other guards' ground, and takes no free mine or pile from a start (a
 * random map's loose pile in its reach moves a few cells aside).
 */
import { guardCandidates, tierFightValue } from "../../../data/guardPool.ts";
import { recruitWeek } from "../../../data/guardClasses.ts";
import type { Rng } from "../../rng.ts";
import { HERO_SIGHT } from "../../../data/hero.ts";
import { DAY_MP, travelCosts } from "../fairness.ts";
import { FIRST_OF, type FirstOf } from "../first-fight-size.ts";
import { FIRST_FIGHT } from "../guard-roll.ts";
import type { GameMap, MapObject, Obstacle } from "../types.ts";
import type { FirstPrize, GenConfig } from "./config.ts";
import { ringOf } from "./guards.ts";

/** Half-width of the window a fight must leave a way past it in. */
const WINDOW = 6;
/** The most rocks beside a clearing that may turn to forest. */
const MOST_SOFT = 6;
/** The most cells of a clearing's lane, before its guard. */
const MOST_LANE = 3;
/** The most movement a clearing may save a hero who beat its guard. */
const MOST_SHORT = 900;
/** Cells between the guards of one start's fights, at least and better. */
const APART = 3;
const ROOMY = 4;
/** The farthest from its start a first fight is looked for, in cells. */
const FAR = 16;
// What a spot costs in the choice, in movement points beside its ride:
/** out of the gate's first sight, and for each cell beyond it; */
const UNSEEN = 600;
const PER_CELL_UNSEEN = 400;
const PRIZE_UNSEEN = 100;
/** a planted tree, and a copse in front of its prize, which hides it; */
const PER_TREE = 60;
const HIDDEN = 250;
/** a loose pile that must move aside; */
const MOVES_PILE = 250;
/** two guards closer than {@link ROOMY}; */
const CLOSE = 300;
/** a guard no way leads past (it can be beaten, so it may stand so); */
const NO_WAY_PAST = 600;
/** and a fight left without a spot, the weakest last. */
const NO_ROOM = 8000;
/** The cheapest spots a fight is tried at. */
const MOST_TRIED = 80;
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
  /** Whether a first fight's guard may stand on an open cell. */
  post(i: number): boolean;
  /** Whether a pickup may stand on a cell. */
  room(i: number): boolean;
  /** Whether a guard holds what lies on a cell. */
  kept(i: number): boolean;
  /** Whether an unguarded resource pile that may be moved lies on a cell. */
  loose(i: number): boolean;
  /** The nearest cell a loose pile may move to, clear of `shut`, or -1. */
  roomFor(i: number, shut: ReadonlySet<number>): number;
  move(from: number, to: number): void;
  /** Whether a guard there takes more than `spare` free prizes from a start. */
  takesPrize(i: number, spare: number): boolean;
  /** The clauses of `post` that hold for a cell still under a wood. */
  quietAt(i: number): boolean;
  /** Sets a cell's obstacle; returns what it was. */
  turn(i: number, obstacle: Obstacle): Obstacle;
  /** Places a prize, and a guard over what it holds. */
  putPrize(i: number, prize: { data: Record<string, unknown> }): MapObject;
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
  /** The cell of a loose pile in the guard's reach, moved aside (-1: none). */
  pile: number;
  /** Open cells at the prize's back that are planted with trees. */
  plant: number[];
}

const keyOf = (s: Spot): string => `${s.guard}:${s.loot}:${s.from}`;

/**
 * Places the fights of `cfg.litter.firstFights` by every start; returns
 * their guards. `prize` rolls what one of them holds.
 */
export function placeFirstFights<P extends { data: Record<string, unknown> }>(
  f: Omit<Furnishing, "putPrize"> & {
    putPrize(i: number, prize: P): MapObject;
  },
  cfg: GenConfig,
  rng: Rng,
  prize: (rng: Rng, holds: FirstPrize) => P | undefined,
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

  /** Whether a hero steps between two cells: no corner is cut. */
  const steps = (a: number, b: number): boolean =>
    cheb(a, b) === 1 &&
    ground[a] === 1 &&
    ground[b] === 1 &&
    corners(a, b).some((c) => ground[c] === 1);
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
   * well without it, and with `plant` under trees: every mountain in a
   * block of two by two. Undefined when that would leave a wall cell alone,
   * a tree among rock, or two walls joined by a corner.
   */
  const softened = (
    cut: readonly number[],
    plant: readonly number[],
  ): number[] | undefined => {
    const gone = new Set(cut);
    const wood = new Set(plant);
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
    const is = (i: number): boolean => wood.has(i) || (wall(i) && !gone.has(i));
    const touched = [...cut, ...soft, ...plant];
    const ok = [...new Set(touched.flatMap((c) => [c, ...around(c)]))].every(
      (i) =>
        !is(i) ||
        (around(i).some((j) => straight(i, j) && is(j)) &&
          (rock(i) || around(i).some((j) => is(j) && !rock(j))) &&
          around(i).every(
            (j) =>
              straight(i, j) ||
              !is(j) ||
              corners(i, j).some((c) => is(c)) ||
              !(
                wood.has(i) ||
                wood.has(j) ||
                corners(i, j).some((c) => gone.has(c))
              ),
          )),
    );
    return ok ? [...soft] : undefined;
  };

  /**
   * The cells to plant so that the prize at `c` is taken only past the
   * guard at `g`: the open ones at its back. Undefined when one of them is
   * no place for a tree.
   */
  const planted = (c: number, g: number): number[] | undefined => {
    const home = map.zones?.[c];
    const trees = around(c).filter((j) => ground[j] === 1 && cheb(j, g) > 1);
    return trees.every(
      (i) =>
        inside(i) &&
        walk[i] === 1 &&
        f.banned[i] !== 1 &&
        f.holding[i] !== 1 &&
        !f.corridor.has(i) &&
        map.zones?.[i] === home &&
        !around(i).some((j) => f.objectAt.has(j)) &&
        !(map.naval === true && around(i).some((j) => water(j))),
    )
      ? trees
      : undefined;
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
          around(l).every(
            // Nor another guard's prize, which it would open a way to.
            (j) => ground[j] !== 1 || (cheb(j, i) <= 1 && !f.kept(j)),
          ),
        )
      )
        out.push({ from: i, lane });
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
  const spotsBy = (k: number, reach: (i: number) => number): Spot[] => {
    const out: Spot[] = [];
    const t = starts[k] as MapObject;
    const gate = t.y * w + t.x;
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
              ((f.objectAt.has(j) && !f.loose(j)) ||
                f.holding[j] === 1 ||
                map.zones?.[j] !== home)),
        )
      )
        return;
      const piles = zone.filter((j) => ground[j] === 1 && f.objectAt.has(j));
      if (piles.length > 1) return;
      for (const c of around(g)) {
        if (!inside(c) || lane.includes(c)) continue;
        // Behind the guard, where every way to it goes through its ground.
        const plant = planted(c, g);
        if (plant === undefined) continue;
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
        // Nor a short way past its guard, to far ground or a harder guard's.
        if (
          cut.some((i) =>
            around(i).some(
              (j) =>
                ground[j] === 1 &&
                f.holding[j] !== 1 &&
                reach(j) - reach(from) > MOST_SHORT,
            ),
          )
        )
          continue;
        const soft = cut.length + plant.length > 0 ? softened(cut, plant) : [];
        if (soft === undefined) continue;
        out.push({
          loot: c,
          guard: g,
          from,
          cut,
          soft,
          plant,
          pile: piles[0] ?? -1,
        });
      }
    };
    for (let g = 0; g < n; g++) {
      if (!inside(g) || cheb(g, gate) > FAR) continue;
      if (!wall(g)) {
        if (!f.post(g)) continue;
        const from = around(g, 2)
          .filter(
            (i) =>
              cheb(i, g) === 2 &&
              walk[i] === 1 &&
              around(g).some((c) => steps(i, c) && steps(c, g)),
          )
          .reduce((a, b) => (a >= 0 && reach(a) <= reach(b) ? a : b), -1);
        if (from >= 0) add(g, from, []);
      } else if (f.quietAt(g))
        for (const { from, lane } of lanes(g)) add(g, from, lane);
    }
    return out;
  };

  /**
   * The open ground round the guard's zone of control that is joined
   * without this fight stays joined with it, in a window, and no corridor
   * lies under it: a way past.
   */
  const leavesWay = (s: Spot): boolean => {
    if ([s.guard, ...around(s.guard)].some((i) => f.corridor.has(i)))
      return false;
    const shut = new Set([s.guard, ...around(s.guard), s.loot, ...s.plant]);
    const front = around(s.guard, 2).find((i) => walk[i] === 1);
    if (front === undefined) return false;
    const now = roam(front, s.guard, new Set());
    const ring = around(s.guard, 2).filter((i) => !shut.has(i) && now.has(i));
    const first = ring[0];
    if (first === undefined) return false;
    const then = roam(first, s.guard, shut);
    return ring.every((i) => then.has(i));
  };

  /**
   * Cells a start walks to with every pickup (and `also`) a wall; `kept`:
   * and past no guard but the first fights.
   */
  const walked = (
    start: MapObject,
    also: readonly number[],
    kept = false,
  ): number => {
    const walls = new Set([...also, ...(kept ? held : [])]);
    for (let i = 0; i < n; i++)
      if (ground[i] === 1 && walk[i] !== 1) {
        if (
          f.objectAt.get(i)?.kind === "pickup" ||
          f.objectAt.get(i)?.kind === "artifact"
        )
          walls.add(i);
      }
    const d = travelCosts(map, start.x, start.y, {
      avoid: walls,
      gatesOpen: true,
    });
    let count = 0;
    for (const v of d) if (Number.isFinite(v)) count++;
    return count;
  };

  // The fights, rolled once for every start.
  const fights = cfg.litter.firstFights.flatMap((fight, rank) => {
    const tier = rng.pick(fight.tiers);
    const reward = prize(rng, fight.holds);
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
    return [
      { rank, from: fight.from, holds: fight.holds, reward, stand, count },
    ];
  });
  // Reached without another fight first (a first fight may lie on the way).
  const held = new Set<number>();
  for (let i = 0; i < n; i++) if (f.holding[i] === 1) held.add(i);

  /** Changes the ground for a spot; returns what puts it back. */
  const dig = (s: Spot): (() => void) => {
    const changed = [...s.cut, ...s.soft, ...s.plant];
    const was = changed.map((i, j) =>
      f.turn(i, j < s.cut.length ? "none" : "forest"),
    );
    return () => changed.forEach((i, j) => f.turn(i, was[j] ?? "none"));
  };
  /** The cells a fight at a spot takes up, and those beside them. */
  const taken = (s: Spot): Set<number> =>
    new Set([s.guard, s.loot, ...s.plant].flatMap((i) => [i, ...around(i)]));
  /**
   * Whether a spot shuts nothing in: every cell walked to before still is,
   * past no harder guard than before, the clearing's too, and no free prize falls to the guard.
   */
  const harmless = (s: Spot, start: MapObject): boolean => {
    const more = s.cut.length - s.plant.length - 1;
    // Trees may leave ground behind a harder guard; a clearing does not.
    const kept = [false, ...(s.plant.length > 0 ? [true] : [])];
    const open = kept.map((g) => walked(start, [], g));
    const undo = dig(s);
    const ok =
      kept.every(
        (g, i) => walked(start, [s.loot], g) === (open[i] ?? 0) + more,
      ) &&
      !f.takesPrize(s.guard, s.pile < 0 ? 0 : 1) &&
      (s.pile < 0 || f.roomFor(s.pile, taken(s)) >= 0);
    undo();
    return ok;
  };

  /** Cells a guard at `g` stands outside the start's first sight (0: in it). */
  const unseen = (t: MapObject, g: number): number => {
    const far = Math.hypot((g % w) - t.x, Math.floor(g / w) - t.y);
    return Math.max(
      0,
      Math.ceil(far - Math.sqrt(HERO_SIGHT * (HERO_SIGHT + 1))),
    );
  };
  starts.forEach((t, k) => {
    const ride = travelCosts(map, t.x, t.y, { avoid: held });
    const reach = (i: number): number => ride[i] ?? Infinity;
    const refused = new Set<string>();
    const mine: number[] = [];
    /** How badly a spot suits a fight meant to stand `from` out. */
    const off = (s: Spot, from: number, way: boolean): number => {
      const hid = unseen(t, s.guard);
      return (
        Math.abs(reach(s.from) - from) +
        (hid > 0 ? UNSEEN + PER_CELL_UNSEEN * hid : 0) +
        (way ? 0 : NO_WAY_PAST) +
        PER_TREE * s.plant.length +
        (s.pile < 0 ? 0 : MOVES_PILE) +
        (s.plant.some((i) => i > s.loot + 1) ? HIDDEN : 0) +
        (hid === 0 && unseen(t, s.loot) > 0 ? PRIZE_UNSEEN : 0)
      );
    };
    /** Places a fight at a spot. */
    const place = (fight: (typeof fights)[number], s: Spot): void => {
      dig(s);
      if (s.pile >= 0) f.move(s.pile, f.roomFor(s.pile, taken(s)));
      // Every start's trinket is another one of the same worth.
      const held =
        fight.holds === "trinket"
          ? (prize(rng, fight.holds) ?? fight.reward)
          : fight.reward;
      const o = f.putPrize(s.loot, { ...held, data: { ...held.data } });
      placed.push(
        f.putGuard(s.guard, {
          creature: fight.stand.id,
          count: fight.count,
          fv: fight.count * fight.stand.fightValue,
          ring: ringOf(nearest(s.guard)),
          value: Number(o.data["value"]),
          guards: [o.id],
          [FIRST_FIGHT]: true,
          [FIRST_OF]: { start: t.id, rank: fight.rank } satisfies FirstOf,
        }),
      );
      mine.push(s.guard);
    };
    /** The best spots for `todo` together (undefined: no room for one). */
    const plan = (todo: typeof fights): Array<Spot | undefined> => {
      const spots = spotsBy(k, reach)
        .filter(
          (s) =>
            !refused.has(keyOf(s)) &&
            !mine.some((m) => cheb(m, s.guard) < APART),
        )
        .map((s) => ({ s, way: leavesWay(s) }));
      const lists = todo.map((fight) =>
        spots
          .map(({ s, way }) => ({ s, off: off(s, fight.from, way) }))
          .sort(
            (x, y) =>
              x.off - y.off || x.s.guard - y.s.guard || x.s.loot - y.s.loot,
          )
          .slice(0, MOST_TRIED),
      );
      /** The cheapest choice for the fights from `i` on beside `there`. */
      const best = (
        i: number,
        there: readonly number[],
      ): { off: number; at: Array<Spot | undefined> } => {
        const list = lists[i];
        if (list === undefined) return { off: 0, at: [] };
        const none = best(i + 1, there);
        let out = {
          off: NO_ROOM * (todo.length - i) + none.off,
          at: [undefined, ...none.at],
        } as {
          off: number;
          at: Array<Spot | undefined>;
        };
        for (const o of list) {
          if (o.off >= out.off) break;
          if (there.some((g) => cheb(g, o.s.guard) < APART)) continue;
          const next = best(i + 1, [...there, o.s.guard]);
          const tight = [...mine, ...there].some(
            (g) => cheb(g, o.s.guard) < ROOMY,
          );
          const sum = o.off + (tight ? CLOSE : 0) + next.off;
          if (sum < out.off) out = { off: sum, at: [o.s, ...next.at] };
        }
        return out;
      };
      return best(0, []).at;
    };
    const sound = new Set<string>();
    let todo = fights;
    while (todo.length > 0) {
      const at = plan(todo);
      // One that would shut something in is refused before any is placed.
      const bad = at.find((s) => {
        if (s === undefined || sound.has(keyOf(s))) return false;
        if (!harmless(s, t)) return true;
        sound.add(keyOf(s));
        return false;
      });
      if (bad !== undefined) {
        refused.add(keyOf(bad));
        continue;
      }
      const [fight, ...later] = todo;
      const spot = at[0];
      if (fight !== undefined && spot !== undefined) place(fight, spot);
      // The ground has changed for the others.
      sound.clear();
      todo = later;
    }
  });
  return placed;
}
