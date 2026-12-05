/**
 * More on the open sea (bead bzc.203, docs/design/NAVAL.md 27). The user:
 * "On the sea there is not enough stuff. More flotsam and jetsam, small
 * islands, that kind of stuff. don't go overboard but significantly more
 * than now."
 *
 * After the sea fill (gen/sea.ts, NAVAL 8.6), three passes add to open
 * water, each from its own random stream, each counted per 100 sea cells
 * of a sea zone (`config.sea.scatter`):
 *
 * 1. **Guarded sea clusters**: a sea rock (1, 2 or 2x2 cells of grey rock,
 *    drawn as a reef rock in foam) with a Sea Chest and one or two more
 *    sea pickups round one sea guard; every pickup lies in the guard's zone
 *    of control, so reaching for any is a fight (RULES_V2 5.6, NAVAL 2.7).
 * 2. **Islets**: 1-4 cells of sand (a palm or two, open sand) or grey rock
 *    far out in open water; some of the sand ones hold a land pickup (a
 *    pile, a chest or a campfire) taken from a ship beside it (NAVAL 2.6).
 * 3. **Drift**: loose flotsam and messages in bottles spread over the
 *    water, off the shores and apart from each other (since bead bzc.242
 *    most of what floats: the user, "it is supposed to be resources").
 *
 * Every islet and cluster keeps `clearance` cells of water to any land,
 * reef or other islet, stands out of the channels, docks and their
 * surroundings, and lies `minDays` from every start: none can close a
 * strait, a dock or a way a ship needs, and open water stays open.
 */
import { MAP_OBJECT_ROW_BY_ID } from "../../../data/mapObjects.ts";
import type { MapObjectRow } from "../../../data/mapObjects.ts";
import type { SeaObjectTypeId } from "../../../data/sea-objects.ts";
import type { Rng } from "../../rng.ts";
import type { MapObject } from "../types.ts";
import { SCATTER_AVOID } from "./config.ts";
import type { SeaScatterConfig } from "./config.ts";
import { rollContents } from "./contents.ts";
import { chamferDistance, components, N4, N8 } from "./grid.ts";
import type { GuardStack } from "./guards.ts";
import { O, T, stageRng } from "./state.ts";
import type { GenState } from "./state.ts";

type Data = Record<string, unknown>;

/** What the sea stage lends the scatter (gen/sea.ts, `placeSea`). */
export interface ScatterContext {
  st: GenState;
  /** The sea zones, by id. */
  zones: ReadonlyArray<{ id: number; cells: number; tier: number }>;
  /** Sea zone of every cell (-1 off the seas); islets leave it. */
  zoneOf: Int32Array;
  isSea(i: number): boolean;
  /** Docks, channels and the cells round them: no object there. */
  reserved: Uint8Array;
  /** Sailing cost from the nearest start. */
  near: ArrayLike<number>;
  /** One day of movement. */
  day: number;
  /**
   * A sea object of `type` in zone `z` by the fill's own rules (a way round
   * it, a cell to visit it from, apart from the others), or undefined.
   */
  drop(
    rng: Rng,
    type: SeaObjectTypeId,
    z: number,
    fit: (e: number) => boolean,
  ): MapObject | undefined;
  /** A one-cell object of `row` with `data` on cell `e`, committed. */
  put(row: MapObjectRow, e: number, data: Data): MapObject;
  /** The sea row of a type. */
  row(type: SeaObjectTypeId): MapObjectRow;
  /** Seeded contents of a sea object (gen/sea-contents.ts). */
  contents(type: SeaObjectTypeId, rng: Rng, tier: number): Data;
  /** A sea guard about `value` worth at `cell` (sized as the fill's). */
  stack(rng: Rng, cell: number, value: number): GuardStack;
  /** Stands a guard of `ids` on `cell`; returns its id. */
  guard(cell: number, s: GuardStack, value: number, ids: string[]): string;
}

export interface ScatterReport {
  /** Cells of the islets and the clusters' rocks (row-major). */
  islets: number[];
  /** Islets placed (the clusters' rocks not counted). */
  isletCount: number;
  /** Guarded sea clusters placed. */
  clusters: number;
  /** Loose drift pickups placed. */
  drift: number;
}

type Shape = ReadonlyArray<readonly [number, number]>;

const ONE: Shape = [[0, 0]];
const ACROSS: Shape = [
  [0, 0],
  [1, 0],
];
const DOWN: Shape = [
  [0, 0],
  [0, 1],
];
const BLOCK: Shape = [
  [0, 0],
  [1, 0],
  [0, 1],
  [1, 1],
];
const ELLS: readonly Shape[] = [
  [
    [0, 0],
    [1, 0],
    [0, 1],
  ],
  [
    [0, 0],
    [1, 0],
    [1, 1],
  ],
  [
    [0, 0],
    [0, 1],
    [1, 1],
  ],
  [
    [1, 0],
    [0, 1],
    [1, 1],
  ],
];

/** Rock shapes (the rock islets, a cluster's rock) and their weights. */
const ROCKS: readonly Shape[] = [ONE, ACROSS, DOWN, BLOCK];
const ROCK_WEIGHTS = [3, 2, 2, 3];
/** A cluster's rock is mostly a big one: a lone stone reads as scenery. */
const CLUSTER_ROCK_WEIGHTS = [1, 2, 2, 5];
/**
 * Sand islet shapes and their weights: two cells or more, one of them a
 * palm and one open sand. (The map art draws no tree on a wood of one cell
 * with water all round, and a pickup covers a lone cell's sand.)
 */
const SANDS: readonly Shape[] = [ACROSS, DOWN, ...ELLS, BLOCK];
const SAND_WEIGHTS = [3, 3, 1, 1, 1, 1, 2];

/** An islet's land pickup, by row id and weight. */
const ISLET_LOOT: ReadonlyArray<readonly [string, number]> = [
  ["pickup-wood", 2],
  ["pickup-gold", 2],
  ["pickup-ore", 1],
  ["chest", 2],
  ["campfire", 1],
];

/** Share of rock islets among islets (the rest are sand). */
const ROCK_SHARE = 0.35;

/** Chance of a palm on each sand cell that holds no pickup. */
const PALM = 0.6;

/** Chance of a third pickup in a cluster. */
const THIRD = 0.4;

/**
 * Least cells between two drift pickups (Chebyshev; 4 until bead bzc.242
 * made room for 2.5 times the drift).
 */
const DRIFT_SPACING = 3;

/**
 * Per zone, how many of a thing at `rate` per 100 sea cells, rounded;
 * what rounding gave or took carries over to the next zone, so small zones
 * add up and a lone sea of two thirds of a cluster gets one.
 */
function perZone(
  zones: ScatterContext["zones"],
  rate: number,
): Map<number, number> {
  const out = new Map<number, number>();
  let carry = 0;
  for (const z of zones) {
    carry += (z.cells * rate) / 100;
    const n = Math.max(0, Math.round(carry));
    carry -= n;
    out.set(z.id, n);
  }
  return out;
}

export function scatterSea(
  ctx: ScatterContext,
  cfg: SeaScatterConfig,
): ScatterReport {
  const { st, zoneOf } = ctx;
  const { g } = st;
  const out: ScatterReport = {
    islets: [],
    isletCount: 0,
    clusters: 0,
    drift: 0,
  };
  if (cfg.drift <= 0 && cfg.islets <= 0 && cfg.clusters <= 0) return out;
  const landDist = chamferDistance(g, (i) => st.terrain[i] !== T.water).dist;
  /** Cells within `clearance` of a new islet or rock. */
  const stamped = new Uint8Array(g.n);
  const stamp = (i: number, r: number, mask: Uint8Array): void => {
    for (let dy = -r; dy <= r; dy++) {
      for (let dx = -r; dx <= r; dx++) {
        const x = g.x(i) + dx;
        const y = g.y(i) + dy;
        if (g.inside(x, y)) mask[g.idx(x, y)] = 1;
      }
    }
  };
  const away = (i: number): boolean =>
    (ctx.near[i] ?? Infinity) >= cfg.awayDays * ctx.day;
  const driftAway = (i: number): boolean =>
    (ctx.near[i] ?? Infinity) >=
    Math.max(cfg.awayDays, cfg.driftAwayDays ?? 0) * ctx.day;
  const far = (i: number): boolean =>
    away(i) && (ctx.near[i] ?? Infinity) >= cfg.minDays * ctx.day;
  const home = (i: number): boolean =>
    st.zones[st.zone[i] ?? 0]?.role === "start";
  /** Open sea of zone `z` free of every object within `r` of `i`. */
  const clear = (i: number, r: number, z: number): boolean => {
    const x0 = g.x(i);
    const y0 = g.y(i);
    if (x0 < 2 || y0 < 2 || x0 >= g.w - 2 || y0 >= g.h - 2) return false;
    for (let dy = -r; dy <= r; dy++) {
      for (let dx = -r; dx <= r; dx++) {
        const j = g.idx(x0 + dx, y0 + dy);
        if (
          !ctx.isSea(j) ||
          (zoneOf[j] ?? -1) !== z ||
          (st.occupied[j] ?? 0) !== 0 ||
          (st.objBlocked[j] ?? 0) !== 0 ||
          ctx.reserved[j] === 1
        )
          return false;
      }
    }
    return true;
  };
  /** Where an islet or a cluster's rock may stand. */
  // Round a named map's edits (bead bzc.203): nothing of the scatter.
  const kept = new Uint8Array(g.n);
  for (const [x, y] of cfg.avoid ?? []) {
    if (g.inside(x, y)) stamp(g.idx(x, y), SCATTER_AVOID, kept);
  }
  const islet = (i: number, z: number): boolean =>
    (landDist[i] ?? 0) >= cfg.clearance &&
    stamped[i] !== 1 &&
    kept[i] !== 1 &&
    far(i) &&
    !home(i) &&
    clear(i, 2, z);
  const cellsOf = (z: number): number[] => {
    const cells: number[] = [];
    for (let i = 0; i < g.n; i++) {
      if ((zoneOf[i] ?? -1) === z && ctx.isSea(i)) cells.push(i);
    }
    return cells;
  };
  const shaped = (e: number, shape: Shape): number[] | undefined => {
    const cells: number[] = [];
    for (const [dx, dy] of shape) {
      const x = g.x(e) + dx;
      const y = g.y(e) + dy;
      if (!g.inside(x, y)) return undefined;
      cells.push(g.idx(x, y));
    }
    return cells;
  };
  /** Raise land out of the sea: it is no sea cell from here on. */
  const raise = (
    cells: readonly number[],
    ground: number,
    obstacle: (i: number) => number,
  ): void => {
    for (const i of cells) {
      st.terrain[i] = ground;
      st.obstacle[i] = obstacle(i);
      st.deep[i] = 0;
      st.occupied[i] = 1;
      zoneOf[i] = -1;
      if (st.seaPass !== undefined) st.seaPass[i] = 0;
      out.islets.push(i);
    }
    for (const i of cells) stamp(i, cfg.clearance, stamped);
  };
  /** Grey rock: a 2x2 block of mountain, else wood (drawn as reef rock). */
  const rock = (cells: readonly number[]): void =>
    raise(cells, T.wasteland, () =>
      cells.length === 4 ? O.mountain : O.forest,
    );
  const valueOf = (data: Data): number =>
    typeof data["value"] === "number" ? data["value"] : 0;

  // 1. Guarded sea clusters.
  const crng = stageRng(st, "sea-clusters");
  const clusterPlan = perZone(ctx.zones, cfg.clusters);
  const extras = (Object.keys(cfg.clusterWeights) as SeaObjectTypeId[]).filter(
    (t) => (cfg.clusterWeights[t] ?? 0) > 0,
  );
  for (const z of ctx.zones) {
    let left = clusterPlan.get(z.id) ?? 0;
    if (left === 0 || extras.length === 0) continue;
    const tier = Math.min(3, z.tier);
    for (const e of crng.shuffle(cellsOf(z.id))) {
      if (left === 0) break;
      const shape = crng.weighted(ROCKS, CLUSTER_ROCK_WEIGHTS);
      const stones = shaped(e, shape);
      if (stones === undefined || !stones.every((i) => islet(i, z.id)))
        continue;
      const set = new Set(stones);
      const beside = (i: number): boolean =>
        g.around(i, N8).some((j) => set.has(j));
      const open = (i: number): boolean =>
        !set.has(i) &&
        (landDist[i] ?? 0) >= 2 &&
        kept[i] !== 1 &&
        away(i) &&
        clear(i, 1, z.id);
      const spots = [
        ...new Set(stones.flatMap((s) => [...g.around(s, N4)])),
      ].filter(open);
      const want = crng.chance(THIRD) ? 3 : 2;
      let placed = false;
      for (const at of crng.shuffle(spots.sort((a, b) => a - b))) {
        const prizes = g
          .around(at, N8)
          .filter((j) => open(j) && beside(j))
          .sort((a, b) => a - b);
        if (prizes.length < want) continue;
        rock(stones);
        const types: SeaObjectTypeId[] = ["sea-chest"];
        while (types.length < want) {
          types.push(
            crng.weighted(
              extras,
              extras.map((t) => cfg.clusterWeights[t] ?? 0),
            ),
          );
        }
        const cells = crng.shuffle(prizes).slice(0, want);
        const ids: string[] = [];
        let value = 0;
        types.forEach((type, k) => {
          const row = ctx.row(type);
          const data: Data = {
            ...row.data,
            type,
            ...ctx.contents(type, crng, tier),
          };
          value += valueOf(data);
          ids.push(ctx.put(row, cells[k] ?? at, data).id);
        });
        ctx.guard(at, ctx.stack(crng, at, value), value, ids);
        out.clusters++;
        placed = true;
        break;
      }
      if (placed) left--;
    }
  }

  // 2. Islets: sand with a palm or two, or grey rock; some hold a pickup.
  const irng = stageRng(st, "sea-islets");
  const isletPlan = perZone(ctx.zones, cfg.islets);
  const loot = ISLET_LOOT.flatMap(([id, w]) => {
    const row = MAP_OBJECT_ROW_BY_ID[id];
    return row === undefined ? [] : [[row, w] as const];
  });
  for (const z of ctx.zones) {
    let left = isletPlan.get(z.id) ?? 0;
    if (left === 0) continue;
    for (const e of irng.shuffle(cellsOf(z.id))) {
      if (left === 0) break;
      const sand = !irng.chance(ROCK_SHARE);
      const rich = sand && loot.length > 0 && irng.chance(cfg.isletLoot);
      const shape = !sand
        ? irng.weighted(ROCKS, ROCK_WEIGHTS)
        : irng.weighted(SANDS, SAND_WEIGHTS);
      const cells = shaped(e, shape);
      if (cells === undefined || !cells.every((i) => islet(i, z.id))) continue;
      left--;
      out.isletCount++;
      if (!sand) {
        rock(cells);
        continue;
      }
      const prize = rich ? irng.pick(cells) : undefined;
      const others = cells.filter((i) => i !== prize);
      const palms = new Set(others.filter(() => irng.chance(PALM)));
      // At least one palm (no bare sandbar) and one cell of open sand (a
      // wood with water all round draws no tree).
      if (palms.size === 0) palms.add(others[0] ?? e);
      if (prize === undefined && palms.size === cells.length)
        palms.delete(others[others.length - 1] ?? e);
      raise(cells, T.sand, (i) => (palms.has(i) ? O.forest : O.none));
      if (prize === undefined) continue;
      const row = irng.weighted(
        loot.map(([r]) => r),
        loot.map(([, w]) => w),
      );
      const data: Data = { ...row.data, type: row.type };
      for (const [k, [lo, hi, step]] of Object.entries(row.rolls ?? {})) {
        data[k] = irng.int(Math.round(lo / step), Math.round(hi / step)) * step;
      }
      // Ring 1 contents: a plain chest, never an artifact.
      Object.assign(data, rollContents(row.type, irng, 1));
      if (typeof data["value"] !== "number") {
        const unit = row.unitValue;
        data["value"] =
          row.value + (unit ? Number(data[unit.field] ?? 0) * unit.value : 0);
      }
      st.occupied[prize] = 0;
      ctx.put(row, prize, data);
    }
  }

  // 3. Drift: loose flotsam and bottles, off the shores and apart.
  const drng = stageRng(st, "sea-drift");
  const driftPlan = perZone(ctx.zones, cfg.drift);
  const types = Object.keys(cfg.driftWeights) as SeaObjectTypeId[];
  const weights = types.map((t) => cfg.driftWeights[t] ?? 0);
  const spaced = new Uint8Array(g.n);
  if (types.length > 0 && weights.some((w) => w > 0)) {
    for (const z of ctx.zones) {
      const n = driftPlan.get(z.id) ?? 0;
      for (let k = 0; k < n; k++) {
        const type = drng.weighted(types, weights);
        const obj = ctx.drop(
          drng,
          type,
          z.id,
          (e) =>
            (landDist[e] ?? 0) >= 2 &&
            spaced[e] !== 1 &&
            kept[e] !== 1 &&
            driftAway(e) &&
            g.around(e, N8).length === 8 &&
            g.around(e, N8).every((j) => ctx.isSea(j)),
        );
        if (obj === undefined) continue;
        out.drift++;
        stamp(g.idx(obj.x, obj.y), DRIFT_SPACING - 1, spaced);
      }
    }
  }
  return out;
}

/**
 * The shallows round the islets (bead bzc.203): `markDeep` leaves only the
 * eight cells round a piece of land shallow, so a lone islet sat in a square
 * of pale water. Each islet (8-connected group of `islets`) gets a rounded,
 * lopsided blob of shallow water instead: a cell is shallow when it lies
 * within a radius of its (nudged) middle that wavers with the angle (a
 * lopsided swell, a slanted stretch, a three-lobed ripple) and a little from cell to cell; the
 * eight cells round the land stay shallow as `markDeep` left them.
 * It only turns deep water shallow; deep pieces left smaller than `minDeep`
 * turn shallow too, as in `markDeep`. Draws from its own stream.
 */
export function roundShallows(
  st: GenState,
  islets: readonly number[],
  minDeep: number,
): void {
  if (islets.length === 0) return;
  const { g } = st;
  const rng = stageRng(st, "sea-shallows");
  const isle = new Set(islets);
  const seen = new Set<number>();
  for (const s of islets) {
    if (seen.has(s)) continue;
    const group = [s];
    seen.add(s);
    for (let k = 0; k < group.length; k++) {
      for (const j of g.around(group[k] ?? 0, N8)) {
        if (isle.has(j) && !seen.has(j)) {
          seen.add(j);
          group.push(j);
        }
      }
    }
    // The blob's shape: its middle nudged, a base radius, a lopsided swell
    // (one wave round), a slanted stretch (two waves round: an oval) and a
    // ripple (three waves round), all seeded.
    const mx = group.reduce((n, i) => n + g.x(i), 0) / group.length;
    const my = group.reduce((n, i) => n + g.y(i), 0) / group.length;
    const cx = mx + rng.float(-0.5, 0.5);
    const cy = my + rng.float(-0.5, 0.5);
    // Measured from the middle, so a long islet gets an oval, not a box.
    const span = Math.max(
      ...group.map((i) => Math.hypot(g.x(i) - mx, g.y(i) - my)),
    );
    const base = span + rng.float(1.5, 2.1);
    const swell = rng.float(0.8, 1.3);
    const swellAt = rng.float(0, 2 * Math.PI);
    const stretch = rng.float(0.3, 0.6);
    const stretchAt = rng.float(0, Math.PI);
    const ripple = rng.float(0.2, 0.45);
    const rippleAt = rng.float(0, 2 * Math.PI);
    const reach = 6;
    const x0 = Math.min(...group.map((i) => g.x(i))) - reach;
    const x1 = Math.max(...group.map((i) => g.x(i))) + reach;
    const y0 = Math.min(...group.map((i) => g.y(i))) - reach;
    const y1 = Math.max(...group.map((i) => g.y(i))) + reach;
    for (let y = Math.max(0, y0); y <= Math.min(g.h - 1, y1); y++) {
      for (let x = Math.max(0, x0); x <= Math.min(g.w - 1, x1); x++) {
        const i = g.idx(x, y);
        if (st.terrain[i] !== T.water || (st.deep[i] ?? 0) === 0) continue;
        // A little grain per cell, so no edge runs straight for long.
        const grain = rng.float(-0.35, 0.35);
        const a = Math.atan2(y - cy, x - cx);
        const r =
          base +
          swell * Math.cos(a - swellAt) +
          stretch * Math.cos(2 * (a - stretchAt)) +
          ripple * Math.cos(3 * a - rippleAt) +
          grain;
        if (Math.hypot(x - cx, y - cy) <= r) st.deep[i] = 0;
      }
    }
  }
  // Deep water cut into slivers is shallow (as markDeep).
  const parts = components(g, (i) => (st.deep[i] ?? 0) === 1, 8);
  parts.cells.forEach((cells) => {
    if (cells.length < minDeep) for (const i of cells) st.deep[i] = 0;
  });
}
