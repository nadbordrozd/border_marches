/**
 * Furnishing a finished map (bead bzc.181, docs/design/MAP_COMPOSITION.md
 * section 11). The user: "increase the amount of stuff on the map. e.g.
 * loose resource piles", "there should be more of [the guardians] and they
 * should be placed at most bottlenecks", "a group of resources, artifacts,
 * other pickupables grouped in a tight cluster and guarded by a single
 * strong guardian", "there are big areas with little in them".
 *
 * After everything else is placed, in this order:
 *
 * 1. Bottlenecks (src/core/map/chokepoints.ts): most get a guard. A dead
 *    end behind one, away from the starts, is filled with a tight cluster
 *    of piles, a chest and sometimes an artifact behind that one guard
 *    (raised to its class by what it holds); a way through gets a guard by
 *    distance, weak at the starts.
 * 2. First fights (gen/first-fights.ts, beads bzc.321.5, bzc.325.4): by
 *    every start the same three small guards in sight of its gate, over
 *    gold, a chest and a trinket.
 * 3. Loose things: resource piles beside the roads, by the mines and in
 *    nooks, with some chests and campfires.
 * 4. Empty patches: a stretch of open ground with too little on it gets
 *    piles until it has enough.
 *
 * It moves and renames nothing, so the generator runs it on its finished
 * map and a named map after its edits.
 *
 * Fairness: within `nearDays` of a start (and of no other start) every
 * start gets the same list of loose things, and no clusters.
 *
 * Every pickup is a wall until taken (bead bzc.49), so a pickup goes only
 * where the open cells round it stay joined without it, every pickup next
 * to it keeps a cell to be taken from, and never on a road, on an object,
 * in a town's yard, a pass or gap corridor or (on a naval map) on the
 * shore. With these, nothing is cut off. A guard is a fight, not a wall.
 */
import { isPickup } from "../../game/site-state.ts";
import { createRng, deriveSeed } from "../../rng.ts";
import type { Rng } from "../../rng.ts";
import {
  findChokepoints,
  guardedChoke,
  heldCells,
  openGround,
} from "../chokepoints.ts";
import type { Chokepoint } from "../chokepoints.ts";
import { DAY_MP, startTownsOf, travelCosts } from "../fairness.ts";
import { isPassable, objectCells } from "../types.ts";
import type { GameMap, MapObject, Obstacle } from "../types.ts";
import type { MapObjectRow } from "../../../data/mapObjects.ts";
import { rollContents, rollTrinket } from "./contents.ts";
import type { FirstPrize, GenConfig } from "./config.ts";
import { placeFirstFights } from "./first-fights.ts";
import { fortifyObjects } from "./fortify.ts";
import { guardTarget, ringOf, stackFor } from "./guards.ts";

const N8: ReadonlyArray<readonly [number, number]> = [
  [-1, -1],
  [0, -1],
  [1, -1],
  [-1, 0],
  [1, 0],
  [-1, 1],
  [0, 1],
  [1, 1],
];

/** Half-width of the window the local reach test looks at. */
const WINDOW = 4;
/** Most pickups within two cells of a new loose one. */
const CROWD = 3;

export interface FurnishReport {
  /** Pickups placed, by row id. */
  placed: Record<string, number>;
  /** Their cells. */
  cells: number[];
  /** Guards placed on bottlenecks (ways), by id. */
  ways: string[];
  /** Guards of dead-end clusters, by id. */
  clusters: string[];
  /** The starts' first fights, by id. */
  firstFights: string[];
}

type Thing = { row: MapObjectRow; data: Record<string, unknown> };

/**
 * A loose thing worth less than `limit` (the zone's free value, so it
 * may lie unguarded): a pile as large as that allows, else a pile instead.
 */
function freeThing(thing: Thing, limit: number): Thing | undefined {
  const unit = thing.row.unitValue;
  if (unit === undefined) return valueOf(thing) < limit ? thing : undefined;
  const most = Math.ceil((limit - thing.row.value) / unit.value) - 1;
  if (most < 1) return undefined;
  const amount = Number(thing.data[unit.field] ?? 0);
  if (amount <= most) return thing;
  return { row: thing.row, data: { ...thing.data, [unit.field]: most } };
}

/** A thing's value, as the generator values it. */
function valueOf(thing: Thing): number {
  const set = thing.data["value"];
  if (typeof set === "number") return set;
  const unit = thing.row.unitValue;
  return (
    thing.row.value +
    (unit ? Number(thing.data[unit.field] ?? 0) * unit.value : 0)
  );
}

/**
 * Furnishes `map` in place. `corridors`: cells kept clear of pickups;
 * `freeBelow`: the value below which a loose thing on a cell may lie
 * unguarded (the zone's free value).
 */
export function furnishMap(
  map: GameMap,
  cfg: GenConfig,
  corridors: Iterable<number> = [],
  freeBelow: (cell: number) => number = () => 1000,
): FurnishReport {
  const lc = cfg.litter;
  const report: FurnishReport = {
    placed: {},
    cells: [],
    ways: [],
    clusters: [],
    firstFights: [],
  };
  const starts = startTownsOf(map);
  if (!lc.enabled || starts.length === 0) return report;
  const w = map.width;
  const h = map.height;
  const n = w * h;
  const naval = map.naval === true;
  const inside = (x: number, y: number): boolean =>
    x >= 0 && y >= 0 && x < w && y < h;
  const around = (i: number, r = 1): number[] => {
    const x = i % w;
    const y = (i - x) / w;
    const out: number[] = [];
    for (let dy = -r; dy <= r; dy++) {
      for (let dx = -r; dx <= r; dx++) {
        if ((dx !== 0 || dy !== 0) && inside(x + dx, y + dy))
          out.push((y + dy) * w + x + dx);
      }
    }
    return out;
  };
  const cheb = (a: number, b: number): number =>
    Math.max(
      Math.abs((a % w) - (b % w)),
      Math.abs(Math.floor(a / w) - Math.floor(b / w)),
    );

  // The ground: what a hero walks with every pickup and entrance a wall.
  const ground = new Uint8Array(n);
  map.cells.forEach((c, i) => {
    if (isPassable(c)) ground[i] = 1;
  });
  const walk = ground.slice();
  /** Cells no pickup may stand on. */
  const banned = new Uint8Array(n);
  const ban = (i: number, r: number): void => {
    banned[i] = 1;
    for (const j of around(i, r)) banned[j] = 1;
  };
  const pickupAt = new Set<number>();
  const entrances = new Set<number>();
  const objectAt = new Map<number, MapObject>();
  /** Cells no guard's zone of control may reach. */
  const quiet = new Uint8Array(n);
  /** Shore cells of a naval map: only a first fight's guard may reach them. */
  const shore = new Uint8Array(n);
  const towns: number[] = [];
  const monsters: number[] = [];
  for (const o of map.objects) {
    const e = o.y * w + o.x;
    for (const [x, y] of objectCells(o)) {
      banned[y * w + x] = 1;
      objectAt.set(y * w + x, o);
    }
    for (const [x, y] of o.blocked) {
      walk[y * w + x] = 0;
      ground[y * w + x] = 0;
    }
    const exit = o.data["exit"];
    if (Array.isArray(exit)) {
      const x = (exit[1] as number) * w + (exit[0] as number);
      ban(x, 1);
      quiet[x] = 1;
    }
    if (o.data["type"] === "one-way-waystone") quiet[e] = 1;
    if (o.kind === "monster") monsters.push(e);
    else if (o.kind === "gate") ban(e, 1);
    else if (o.kind === "town") {
      towns.push(e);
      ban(e, 3);
      quiet[e] = 1;
      for (const [x, y] of o.blocked) ban(y * w + x, 1);
    } else if (o.kind === "hero-start") quiet[e] = 1;
    else if (o.kind === "buried") banned[e] = 1;
    else if (isPickup(o)) {
      walk[e] = 0;
      pickupAt.add(e);
    } else {
      walk[e] = 0;
      entrances.add(e);
    }
  }
  const corridor = new Set(corridors);
  for (let i = 0; i < n; i++) {
    if (ground[i] !== 1 || map.cells[i]?.road === true) banned[i] = 1;
    // Nothing loose lies in a stream (bead bzc.182).
    if (map.cells[i]?.stream === true) banned[i] = 1;
    // A naval map's shore keeps its landings and docks.
    if (naval && around(i).some((j) => map.cells[j]?.terrain === "water")) {
      banned[i] = 1;
      shore[i] = 1;
    }
  }

  /** The open cells round `c` stay joined, in a window, without it. */
  const joinedWithout = (c: number): boolean => {
    const cx = c % w;
    const cy = (c - cx) / w;
    const open = (x: number, y: number): boolean =>
      inside(x, y) &&
      Math.abs(x - cx) <= WINDOW &&
      Math.abs(y - cy) <= WINDOW &&
      (y !== cy || x !== cx) &&
      walk[y * w + x] === 1;
    const ring = around(c).filter((j) => walk[j] === 1);
    const first = ring[0];
    if (first === undefined) return false;
    const seen = new Set<number>([first]);
    const stack = [first];
    while (stack.length > 0) {
      const i = stack.pop() as number;
      const x = i % w;
      const y = (i - x) / w;
      for (const [dx, dy] of N8) {
        if (!open(x + dx, y + dy)) continue;
        const j = (y + dy) * w + x + dx;
        if (seen.has(j)) continue;
        if (dx !== 0 && dy !== 0 && !open(x + dx, y) && !open(x, y + dy))
          continue;
        seen.add(j);
        stack.push(j);
      }
    }
    if (!ring.every((j) => seen.has(j))) return false;
    // The new pickup and every pickup next to it keep an open cell to be
    // taken from, and every entrance next to it two approaches; one at
    // least of either joined to the rest. A step counts only past an open
    // corner (`c` is a wall now).
    return [c, ...around(c)].every((p) => {
      const need = p === c || pickupAt.has(p) ? 1 : entrances.has(p) ? 2 : 0;
      if (need === 0) return true;
      const sides = around(p).filter((q) => {
        if (q === c || walk[q] !== 1) return false;
        const a = Math.floor(q / w) * w + (p % w);
        const b = Math.floor(p / w) * w + (q % w);
        if (a === q || a === p) return true;
        const corner = (k: number): boolean =>
          k !== c && ground[k] === 1 && !pickupAt.has(k);
        return corner(a) || corner(b);
      });
      return sides.length >= need && sides.some((q) => seen.has(q));
    });
  };
  const crowded = (c: number): boolean =>
    around(c, 2).filter((j) => pickupAt.has(j)).length > CROWD;
  /** Whether a pickup may stand on `c` (crowding aside). */
  const room = (c: number): boolean =>
    banned[c] !== 1 && walk[c] === 1 && !corridor.has(c) && joinedWithout(c);
  const fits = (c: number): boolean => !crowded(c) && room(c);

  // Reach, days and ring from the starts.
  const costs = starts.map((t) =>
    travelCosts(map, t.x, t.y, { gatesOpen: true, sail: naval }),
  );
  const nearest = (i: number): number =>
    costs.reduce((m, c) => Math.min(m, c[i] ?? Infinity), Infinity);
  const near = lc.nearDays * DAY_MP;
  // Nothing is added behind a shut gate: a gated valley holds what its
  // key opens.
  const shut = starts.map((t) => travelCosts(map, t.x, t.y, { sail: naval }));
  for (let i = 0; i < n; i++)
    if (!shut.some((c) => Number.isFinite(c[i] ?? Infinity))) {
      banned[i] = 1;
      if (ground[i] === 1) quiet[i] = 1;
    }
  /**
   * Mines and loot the starts reach without a fight (a new guard near the
   * starts never takes any of them away).
   */
  const prizes = map.objects
    .filter((o) => o.kind === "mine" || o.kind === "pickup")
    .map((o) => o.y * w + o.x);
  const freePrizes = (holding: Uint8Array): number => {
    const avoid = new Set<number>();
    for (let i = 0; i < n; i++) if (holding[i] === 1) avoid.add(i);
    return starts.reduce((sum, t) => {
      const d = travelCosts(map, t.x, t.y, { avoid, sail: naval });
      return sum + prizes.filter((c) => (d[c] ?? Infinity) <= near).length;
    }, 0);
  };
  /** Start whose own ground a cell is, -1 far from all, -2 between. */
  const region = new Int8Array(n).fill(-2);
  for (let i = 0; i < n; i++) {
    const d = costs.map((c) => c[i] ?? Infinity);
    if (!d.some((v) => Number.isFinite(v))) continue;
    const close = d.flatMap((v, k) => (v <= near ? [k] : []));
    if (close.length === 0) region[i] = -1;
    else if (close.length === 1) region[i] = close[0] as number;
  }

  // Ids continue each prefix's numbering.
  const counters = new Map<string, number>();
  for (const o of map.objects) {
    const m = /^(.*)-(\d+)$/.exec(o.id);
    if (m === null) continue;
    const p = m[1] ?? "";
    counters.set(p, Math.max(counters.get(p) ?? 0, Number(m[2])));
  }
  const ids = new Set(map.objects.map((o) => o.id));
  const nextId = (prefix: string): string => {
    let k = counters.get(prefix) ?? 0;
    let id: string;
    do id = `${prefix}-${++k}`;
    while (ids.has(id));
    counters.set(prefix, k);
    ids.add(id);
    return id;
  };

  const put = (c: number, thing: Thing): MapObject => {
    const x = c % w;
    const obj: MapObject = {
      id: nextId(thing.row.id),
      kind: thing.row.kind,
      x,
      y: (c - x) / w,
      footprint: { w: 1, h: 1 },
      blocked: [],
      data: { ...thing.data, value: valueOf(thing) },
    };
    map.objects.push(obj);
    objectAt.set(c, obj);
    walk[c] = 0;
    banned[c] = 1;
    pickupAt.add(c);
    report.cells.push(c);
    report.placed[thing.row.id] = (report.placed[thing.row.id] ?? 0) + 1;
    return obj;
  };
  /** Takes back the last pickups `put` placed (they stood on open ground). */
  const unput = (obj: MapObject): void => {
    const c = obj.y * w + obj.x;
    map.objects.splice(map.objects.indexOf(obj), 1);
    objectAt.delete(c);
    walk[c] = 1;
    banned[c] = 0;
    pickupAt.delete(c);
    report.cells.splice(report.cells.lastIndexOf(c), 1);
    const type = obj.id.replace(/-\d+$/, "");
    report.placed[type] = (report.placed[type] ?? 1) - 1;
  };

  const rowOf = (id: string): MapObjectRow | undefined =>
    cfg.objects.table.find((r) => r.id === id);
  const roll = (rng: Rng, row: MapObjectRow, tier = 0): Thing => {
    const data: Record<string, unknown> = { ...row.data, type: row.type };
    for (const [k, [lo, hi, step]] of Object.entries(row.rolls ?? {}))
      data[k] = rng.int(Math.round(lo / step), Math.round(hi / step)) * step;
    return { row, data: { ...data, ...rollContents(row.type, rng, tier) } };
  };
  const pile = (rng: Rng, resource?: string): Thing | undefined => {
    const rows = Object.entries(lc.pileWeights).flatMap(([r, weight]) => {
      const row = rowOf(`pickup-${r}`);
      return row !== undefined && (resource === undefined || r === resource)
        ? [{ row, weight }]
        : [];
    });
    if (rows.length === 0) return undefined;
    const pick = rng.weighted(
      rows,
      rows.map((r) => r.weight),
    );
    return roll(rng, pick.row);
  };
  const extra = (rng: Rng): Thing | undefined => {
    const rows = lc.extraRows.flatMap((id) => rowOf(id) ?? []);
    return rows.length === 0 ? undefined : roll(rng, rng.pick(rows));
  };

  // Guards.
  const guards: MapObject[] = [];
  const bc = lc.bottlenecks;
  const crng = createRng(deriveSeed(map.seed, "furnish:bottlenecks"));
  const chokes = bc.share > 0 ? crng.shuffle(findChokepoints(map)) : [];
  /**
   * Whether a guard on `g` keeps off towns, guards and quiet open cells;
   * a start's first fight may stand a cell nearer its town, and by a shore.
   */
  const quietAt = (
    g: number,
    open: (i: number) => boolean,
    first = false,
  ): boolean =>
    !towns.some(
      (t) => cheb(t, g) <= cfg.objects.guardTownClearance - (first ? 1 : 0),
    ) &&
    !monsters.some((m) => cheb(m, g) <= 1) &&
    [g, ...around(g)].every(
      (j) => !open(j) || (quiet[j] !== 1 && (first || shore[j] !== 1)),
    );
  /** Whether a guard may stand on `g` (its zone of control included). */
  const post = (g: number, first = false): boolean =>
    ground[g] === 1 &&
    !objectAt.has(g) &&
    !pickupAt.has(g) &&
    quietAt(g, () => true, first);
  const placeGuard = (g: number, data: Record<string, unknown>): MapObject => {
    const x = g % w;
    const obj: MapObject = {
      id: nextId("monster"),
      kind: "monster",
      x,
      y: (g - x) / w,
      footprint: { w: 1, h: 1 },
      blocked: [],
      data,
    };
    map.objects.push(obj);
    objectAt.set(g, obj);
    monsters.push(g);
    banned[g] = 1;
    return obj;
  };
  const addGuard = (
    rng: Rng,
    g: number,
    value: number,
    ring: number,
    held: string[],
    data: Record<string, unknown>,
  ): MapObject => {
    const target =
      guardTarget(value, ring) *
      (1 + rng.float(-cfg.guards.jitter, cfg.guards.jitter));
    const s = stackFor(rng, Math.max(cfg.guards.minFightValue, target), {
      ring,
      terrain: map.cells[g]?.terrain ?? "grass",
    });
    const obj = placeGuard(g, {
      creature: s.creature,
      count: s.count,
      fv: s.fv,
      ring,
      value,
      guards: held,
      ...data,
    });
    guards.push(obj);
    return obj;
  };
  const held = new Set<string>();
  for (const o of map.objects) {
    const g = o.data["guards"];
    if (o.kind === "monster" && Array.isArray(g))
      for (const id of g) held.add(String(id));
  }
  /**
   * Fills the dead end behind `c` with a tight cluster behind a guard on
   * `g`, the farthest cells first. False when it holds too little.
   */
  const cluster = (
    rng: Rng,
    c: Chokepoint,
    g: number,
    ring: number,
  ): boolean => {
    const behind = c.behind.filter((i) => cheb(i, g) >= 2);
    if (behind.length < 3 || c.behind.length > bc.deadEnd) return false;
    if (region[g] !== -1) return false;
    const there = c.behind.flatMap((i) => objectAt.get(i) ?? []);
    if (there.some((o) => o.kind === "monster" || o.kind === "town"))
      return false;
    // Loose pickups already there join the cluster.
    const loot = there.filter((o) => isPickup(o) && !held.has(o.id));
    const want = rng.int(...bc.things);
    const things: Thing[] = [];
    const artifactRow = rowOf("loose-artifact");
    if (artifactRow !== undefined && rng.chance(bc.artifact))
      things.push(roll(rng, artifactRow, Math.min(2, ring)));
    const chest = rowOf("chest");
    if (chest !== undefined && rng.chance(bc.chest))
      things.push(roll(rng, chest));
    while (loot.length + things.length < want) {
      const p = pile(rng);
      if (p === undefined) break;
      things.push(p);
    }
    // Only cells the guard's zone of control seals: no way to them or to
    // a cell beside them goes round it.
    const avoid = new Set([g, ...around(g)]);
    const home = starts[0] as MapObject;
    const round = travelCosts(map, home.x, home.y, {
      avoid,
      gatesOpen: true,
      sail: naval,
    });
    const sealed = (i: number): boolean =>
      [i, ...around(i)].every(
        (j) => avoid.has(j) || !Number.isFinite(round[j] ?? Infinity),
      );
    if (loot.some((o) => !sealed(o.y * w + o.x))) return false;
    const order = behind
      .filter(sealed)
      .sort((a, b) => cheb(b, g) - cheb(a, g) || a - b);
    if (order.length < 2) return false;
    const ids: string[] = loot.map((o) => o.id);
    let value = loot.reduce((s, o) => s + Number(o.data["value"] ?? 0), 0);
    const added: MapObject[] = [];
    for (const cell of order) {
      const thing = things[0];
      if (thing === undefined) break;
      if (!room(cell)) continue;
      things.shift();
      const o = put(cell, thing);
      added.push(o);
      ids.push(o.id);
      value += Number(o.data["value"] ?? 0);
    }
    if (ids.length < 2) {
      // Too little for a cluster: what went in comes out again, so no
      // artifact is left lying unguarded (bead bzc.202).
      for (const o of added) unput(o);
      return false;
    }
    for (const o of added) held.add(o.id);
    const m = addGuard(rng, g, value, ring, ids, {});
    hold(m);
    report.clusters.push(m.id);
    return true;
  };
  const holding = heldCells(map);
  const openCells = openGround(map);
  const hold = (m: MapObject): void => {
    for (const j of [m.y * w + m.x, ...around(m.y * w + m.x)]) holding[j] = 1;
  };
  let free = freePrizes(holding);
  /** Whether a guard at `g` near the starts takes free prizes away. */
  const takesPrize = (g: number, spare = 0): boolean => {
    // A cell of a clearing had no way to it when the ways were measured.
    if (![g, ...around(g, 4)].some((i) => nearest(i) <= near)) return false;
    const next = holding.slice();
    for (const j of [g, ...around(g)]) next[j] = 1;
    return freePrizes(next) < free - spare;
  };

  // 1. Bottlenecks.
  for (const c of chokes) {
    if (guardedChoke(map, c, holding, openCells)) continue;
    const days = nearest(c.cell);
    if (!Number.isFinite(days)) continue;
    const g = [c.cell, ...around(c.cell)]
      .filter((i) => post(i))
      .sort((a, b) => cheb(a, c.cell) - cheb(b, c.cell) || a - b)[0];
    if (g === undefined) continue;
    const ring = ringOf(days);
    const rng = createRng(deriveSeed(map.seed, `furnish:choke:${c.cell}`));
    if (c.behind.length > 0 && cluster(rng, c, g, ring)) continue;
    if (!rng.chance(bc.share) || takesPrize(g)) continue;
    const value = bc.values[Math.min(ring, bc.values.length - 1)] ?? 0;
    const m = addGuard(rng, g, value, ring, [], { choke: true });
    hold(m);
    report.ways.push(m.id);
  }
  if (cfg.guards.fortify) {
    // The clusters' guards rise to their classes by what they hold; a
    // way's guard has no class.
    fortifyObjects(
      guards,
      {
        seed: map.seed,
        exempt: (o) => o.data["choke"] === true,
        terrain: (o) => map.cells[o.y * w + o.x]?.terrain ?? "grass",
        atSea: () => false,
      },
      new Map(map.objects.map((o) => [o.id, o])),
    );
  }
  // 2. First fights, before the loose things take the room by the starts.
  const turn = (i: number, obstacle: Obstacle): Obstacle => {
    const cell = map.cells[i];
    if (cell === undefined) return "none";
    const was = cell.obstacle;
    cell.obstacle = obstacle;
    ground[i] = walk[i] = openCells[i] = obstacle === "none" ? 1 : 0;
    banned[i] = obstacle === "none" ? 0 : 1;
    return was;
  };
  const prize = (rng: Rng, holds: FirstPrize): Thing | undefined => {
    if (holds === "chest") {
      const row = rowOf("chest");
      return row === undefined ? undefined : roll(rng, row);
    }
    if (holds !== "trinket") return pile(rng, holds);
    const row = rowOf("loose-artifact");
    const taken = new Set(map.objects.map((o) => o.data["artifact"]));
    let got = rollTrinket(rng);
    // One the map does not hold yet, where there is one.
    for (let k = 0; k < 8 && taken.has(got["artifact"]); k++)
      got = rollTrinket(rng);
    return row === undefined
      ? undefined
      : { row, data: { ...row.data, type: row.type, ...got } };
  };
  const first = placeFirstFights(
    {
      map,
      starts,
      costs,
      ground,
      walk,
      banned,
      holding,
      corridor,
      objectAt,
      around,
      post: (g) => post(g, true),
      room,
      loose: (i) => {
        const o = objectAt.get(i);
        return (
          lc.movePiles && o?.data["type"] === "resource-pile" && !held.has(o.id)
        );
      },
      roomFor: (i, shut) => {
        const zone = map.zones?.[i];
        const cells = around(i, 6).filter(
          (c) =>
            !shut.has(c) &&
            holding[c] !== 1 &&
            map.zones?.[c] === zone &&
            around(c).some((j) => walk[j] === 1 && holding[j] !== 1) &&
            fits(c),
        );
        return cells.reduce(
          (a, c) => (a < 0 || cheb(c, i) < cheb(a, i) ? c : a),
          -1,
        );
      },
      move: (from, to) => {
        const o = objectAt.get(from);
        if (o === undefined) return;
        o.x = to % w;
        o.y = (to - o.x) / w;
        objectAt.delete(from);
        objectAt.set(to, o);
        const k = prizes.indexOf(from);
        if (k >= 0) prizes[k] = to;
        pickupAt.delete(from);
        pickupAt.add(to);
        walk[from] = 1;
        walk[to] = 0;
        banned[from] = 0;
        banned[to] = 1;
      },
      kept: (i) => held.has(objectAt.get(i)?.id ?? ""),
      takesPrize,
      quietAt: (g) => quietAt(g, (i) => ground[i] === 1, true),
      turn,
      putPrize: put,
      putGuard: (g, data) => {
        const m = placeGuard(g, data);
        hold(m);
        for (const id of data["guards"] as string[]) held.add(id);
        free = freePrizes(holding);
        return m;
      },
    },
    cfg,
    createRng(deriveSeed(map.seed, "furnish:first-fights")),
    prize,
  );
  report.firstFights.push(...first.map((m) => m.id));

  // Loose things keep out of the new guards' zones of control.
  for (const m of monsters) ban(m, 1);
  // A start's own ground is what it walks to without a fight.
  const zoc = new Set<number>();
  for (let i = 0; i < n; i++) if (holding[i] === 1) zoc.add(i);
  const walked = starts.map((t) =>
    travelCosts(map, t.x, t.y, { avoid: zoc, sail: naval }),
  );
  for (let i = 0; i < n; i++) {
    const k = region[i] ?? -2;
    if (k >= 0 && !((walked[k]?.[i] ?? Infinity) <= near)) region[i] = -2;
  }

  // 3. Loose things: where they lie.
  const byRoad = (i: number): boolean =>
    around(i).some((j) => map.cells[j]?.road === true);
  const nook = (i: number): boolean =>
    !byRoad(i) && around(i).filter((j) => ground[j] !== 1).length >= 3;
  const all = Array.from({ length: n }, (_, i) => i).filter(
    (i) => banned[i] !== 1 && region[i] !== -2,
  );

  /** Puts a loose thing unguarded on `c`, if one that small fits. */
  const drop = (c: number, thing: Thing): boolean => {
    const free = freeThing(thing, freeBelow(c));
    if (free === undefined) return false;
    put(c, free);
    return true;
  };

  /**
   * Places up to `count` things on `cells`, apart from each other where
   * there is room, some with a second beside; returns how many went in.
   */
  const spread = (
    rng: Rng,
    cells: readonly number[],
    things: () => Thing | undefined,
    count: number,
    pairs: number,
  ): number => {
    const order = rng.shuffle([...cells]);
    let placed = 0;
    // The starts' lists (no seconds) must all find room.
    for (const gap of pairs > 0 ? [lc.spacing, 2] : [lc.spacing, 2, 0]) {
      for (const c of order) {
        if (placed >= count) return placed;
        if (
          !fits(c) ||
          (gap > 0 && around(c, gap).some((j) => pickupAt.has(j)))
        )
          continue;
        const thing = things();
        if (thing === undefined) return placed;
        if (!drop(c, thing)) continue;
        placed++;
        if (placed < count && rng.chance(pairs)) {
          const beside = rng.shuffle(around(c)).find((j) => fits(j));
          const second = beside === undefined ? undefined : things();
          if (beside !== undefined && second !== undefined) {
            if (drop(beside, second)) placed++;
          }
        }
      }
    }
    return placed;
  };

  // The starts' own ground: the same things for every start.
  const srng = createRng(deriveSeed(map.seed, "furnish:start"));
  const list: Thing[] = [];
  for (let k = 0; k < lc.start.piles; k++) {
    const p = pile(srng);
    if (p !== undefined) list.push(p);
  }
  for (let k = 0; k < lc.start.extras; k++) {
    const p = extra(srng);
    if (p !== undefined) list.push(p);
  }
  starts.forEach((_, k) => {
    const rng = createRng(deriveSeed(map.seed, `furnish:start:${k}`));
    const mine = all.filter((i) => region[i] === k);
    const open = mine.filter((i) => byRoad(i) || nook(i));
    let next = 0;
    const things = (): Thing | undefined => {
      const t = list[next];
      if (t === undefined) return undefined;
      next++;
      return { row: t.row, data: { ...t.data } };
    };
    spread(rng, open, things, list.length, 0.3);
    if (next < list.length) spread(rng, mine, things, list.length - next, 0);
  });

  // Farther out: by the mines, then by area.
  const far = all.filter((i) => region[i] === -1);
  let open = 0;
  for (let i = 0; i < n; i++) if (region[i] === -1 && ground[i] === 1) open++;
  const mrng = createRng(deriveSeed(map.seed, "furnish:mines"));
  for (const o of map.objects.filter((m) => m.kind === "mine")) {
    const e = o.y * w + o.x;
    if (region[e] !== -1) continue;
    const resource = String(o.data["resource"]);
    const spots = around(e, 3).filter(
      (i) => region[i] === -1 && banned[i] !== 1,
    );
    let left = mrng.int(lc.minePiles[0], lc.minePiles[1]);
    for (const c of mrng.shuffle(spots)) {
      if (left <= 0) break;
      if (!fits(c)) continue;
      const p = pile(mrng, resource);
      if (p === undefined) break;
      if (drop(c, p)) left--;
    }
  }
  const per = (rate: number): number => Math.round((open * rate) / 100);
  const road = createRng(deriveSeed(map.seed, "furnish:roads"));
  spread(
    road,
    far.filter(byRoad),
    () => pile(road),
    per(lc.roadside),
    lc.pairs,
  );
  const nrng = createRng(deriveSeed(map.seed, "furnish:nooks"));
  const nooks = far.filter(nook);
  spread(nrng, nooks, () => pile(nrng), per(lc.nooks), lc.pairs);
  const xrng = createRng(deriveSeed(map.seed, "furnish:extras"));
  spread(xrng, nooks, () => extra(xrng), per(lc.extras), 0);

  // 4. Empty patches: every open window has enough on it.
  const frng = createRng(deriveSeed(map.seed, "furnish:patches"));
  for (const patch of lc.patches) {
    const { side, open: least, things } = patch;
    for (let y0 = 0; y0 + side <= h; y0++) {
      for (let x0 = 0; x0 + side <= w; x0++) {
        let passable = 0;
        let there = 0;
        const cells: number[] = [];
        for (let y = y0; y < y0 + side; y++) {
          for (let x = x0; x < x0 + side; x++) {
            const i = y * w + x;
            passable += ground[i] as number;
            const o = objectAt.get(i);
            if (o !== undefined && o.x === x && o.y === y) there++;
            cells.push(i);
          }
        }
        if (passable < least || there >= things) continue;
        // The emptiest spots first: farthest from what is there.
        const spots = frng.shuffle(cells.filter((i) => banned[i] !== 1));
        for (const gap of [3, 2, 1, 0]) {
          for (const c of spots) {
            if (there >= things) break;
            if (!fits(c)) continue;
            if (gap > 0 && around(c, gap).some((j) => objectAt.has(j)))
              continue;
            const p = frng.chance(0.15) ? extra(frng) : pile(frng);
            if (p === undefined) break;
            if (drop(c, p)) there++;
          }
        }
      }
    }
  }
  return report;
}
