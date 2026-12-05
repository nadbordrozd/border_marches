/**
 * Stronger guards on valuable things (bead bzc.181,
 * docs/design/MAP_COMPOSITION.md section 11): raises a placed guard to its
 * class (src/data/guardClasses.ts) in numbers and creature tier. It never
 * weakens a guard, draws only from a stream of its own (seeded by the guard
 * itself, so equal guards stay equal) and moves nothing, so the generator
 * runs it on what it has placed and a named map after its edits.
 *
 * Exempt: the starts' own (start zones, the start kit, the starts'
 * clusters and first straits: {@link FortifyContext.exempt}), from the
 * classes by value. A guard also rises to the class its strongest
 * artifact's tier asks for (bead bzc.202, TIER_GUARD_CLASS), but for those
 * {@link FortifyContext.keepsTier} keeps as they are.
 */
import { getCreature } from "../../../data/creatures.ts";
import {
  BANK_CHAMPIONS,
  BANK_CHAMPION_SHARE,
  BANK_GUARD_CLASSES,
  NEUTRAL_GARRISON_FACTOR,
  PASS_GUARD_CLASSES,
  PRIZE_GUARD_CLASSES,
  WAY_CAP,
  WAY_OBJECTS,
  classFightValue,
  guardClassOf,
  type GuardClass,
} from "../../../data/guardClasses.ts";
import { BANK_GUARD_SHARE } from "../../../data/objectTypes.ts";
import { SEA_GUARD_IDS } from "../../../data/sea.ts";
import { GUARD_CREATURE_IDS, STRAY_HOMES } from "../../../data/strays.ts";
import { createRng, deriveSeed } from "../../rng.ts";
import { tierClassOf } from "../artifact-tiers.ts";
import type { MapObject, Terrain } from "../types.ts";
import { guardTarget, type GuardStack } from "./guards.ts";
import { navalPoolsOn } from "./naval-pools.ts";

/** Most creatures of one map guard before a higher tier takes over. */
export const MOST_GUARDS = 60;

/** How far a hand-drawn guard grows towards its class, at most. */
export const AUTHORED_GROWTH = 2.5;

/** A guard within this share of its class's strength is left as it is. */
const CLOSE_ENOUGH = 0.88;

export interface FortifyContext {
  /** The map's seed. */
  seed: number;
  /** Guards and banks left as they are (the starts' own). */
  exempt(obj: MapObject): boolean;
  /** Ground under an object (strays of it are preferred). */
  terrain(obj: MapObject): Terrain;
  /** Whether the object stands on the sea. */
  atSea(obj: MapObject): boolean;
  /**
   * A guard or bank a named map drew by hand: it keeps its creatures and
   * only grows, at most {@link AUTHORED_GROWTH} times over.
   */
  authored?(obj: MapObject): boolean;
  /**
   * The ground a hero walks (gates open), to find the prize guards that
   * stand in a way ({@link WAY_OBJECTS}); `from` is a start's cell.
   */
  ground?: {
    width: number;
    height: number;
    open(cell: number): boolean;
    from: number;
  };
  /**
   * Guards that do not rise for their artifacts' tiers either (bead
   * bzc.202: a random map's start areas, a named map's first two days, kept
   * as balanced). Default: none.
   */
  keepsTier?(obj: MapObject): boolean;
  /** Whether the map is naval (a bare Mystery Bag's pool; default: the generation's). */
  naval?: boolean;
  /**
   * A guard that stands in a way (raised no further than {@link WAY_CAP})
   * holds an artifact whose tier asks for more (bead bzc.202): trade its
   * artifacts above Major for lower ones, in place, and say whether it did.
   * Without it, or when it does not, the tier wins.
   */
  demote?(guard: MapObject, byId: ReadonlyMap<string, MapObject>): boolean;
}

/** Cells reached from `from` over `open` ground, never entering `shut`. */
function flood(
  ground: NonNullable<FortifyContext["ground"]>,
  shut: ReadonlySet<number>,
): Uint8Array {
  const { width: w, height: h, open, from } = ground;
  const walk = (i: number): boolean => !shut.has(i) && open(i);
  const seen = new Uint8Array(w * h);
  seen[from] = 1;
  const queue = [from];
  for (let q = 0; q < queue.length; q++) {
    const i = queue[q] as number;
    const x = i % w;
    const y = (i - x) / w;
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        const nx = x + dx;
        const ny = y + dy;
        if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
        const j = ny * w + nx;
        if (seen[j] === 1 || !walk(j)) continue;
        // A diagonal step needs one of its two sides open.
        if (dx !== 0 && dy !== 0 && !open(y * w + nx) && !open(ny * w + x))
          continue;
        seen[j] = 1;
        queue.push(j);
      }
    }
  }
  return seen;
}

/**
 * Objects other than its own that a guard's zone of control (the 3x3 round
 * it) cuts off from `ground.from`; `before` is the flood with no guard.
 */
function cutOff(
  ground: NonNullable<FortifyContext["ground"]>,
  before: Uint8Array,
  guard: MapObject,
  objects: Iterable<MapObject>,
): number {
  const { width: w, height: h } = ground;
  const shut = new Set<number>();
  for (let dy = -1; dy <= 1; dy++) {
    for (let dx = -1; dx <= 1; dx++) {
      const x = guard.x + dx;
      const y = guard.y + dy;
      if (x >= 0 && y >= 0 && x < w && y < h) shut.add(y * w + x);
    }
  }
  if (shut.has(ground.from)) return 0;
  const after = flood(ground, shut);
  const held = new Set((guard.data["guards"] as string[] | undefined) ?? []);
  let n = 0;
  for (const o of objects) {
    if (o.kind === "monster" || held.has(o.id)) continue;
    const i = o.y * w + o.x;
    if (before[i] === 1 && after[i] !== 1 && !shut.has(i)) n++;
  }
  return n;
}

const clamp = (v: number, lo: number, hi: number): number =>
  Math.min(hi, Math.max(lo, v));

/** The class a map guard belongs to (undefined: it stays as it is). */
export function guardClass(monster: MapObject): GuardClass | undefined {
  // A bottleneck's guard is sized by distance alone (gen/litter.ts).
  if (monster.data["choke"] === true) return undefined;
  const value = Number(monster.data["value"] ?? 0);
  const way = monster.data["pass"] === true || monster.data["strait"] === true;
  return guardClassOf(way ? PASS_GUARD_CLASSES : PRIZE_GUARD_CLASSES, value);
}

/**
 * A stack of at least about `fv` fight value and tier `c.tiers[0]`: more of
 * the same creature where its tier is high enough (and the count stays
 * reasonable, or the creature is `keep`), else a guard creature of the
 * class's tiers, of the ground first.
 */
export function raiseStack(
  seed: number,
  stack: GuardStack,
  c: GuardClass,
  fv: number,
  place: { terrain?: Terrain; sea?: boolean; keep?: boolean } = {},
): GuardStack {
  const def = getCreature(stack.creature);
  const [lo, hi] = c.tiers;
  if ((def.tier >= lo || place.keep === true) && stack.fv >= fv * CLOSE_ENOUGH)
    return stack;
  const of = (id: string, count: number): GuardStack => ({
    creature: id,
    count,
    fv: Math.round(count * getCreature(id).fightValue),
  });
  const same = Math.max(stack.count, Math.round(fv / def.fightValue));
  const roster: readonly string[] =
    place.sea === true ? SEA_GUARD_IDS : GUARD_CREATURE_IDS;
  const ownKind = !roster.includes(stack.creature);
  if (
    place.keep === true ||
    (def.tier >= lo && (ownKind || same <= MOST_GUARDS))
  ) {
    return of(stack.creature, same);
  }
  const count = (id: string): number =>
    Math.max(1, Math.round(fv / getCreature(id).fightValue));
  const fits = (id: string): boolean =>
    count(id) >= 5 && count(id) <= MOST_GUARDS;
  const band = roster.filter((id) => {
    const t = getCreature(id).tier;
    return t >= lo && t <= hi && fits(id);
  });
  const home = band.filter((id) => {
    if (place.sea === true || place.terrain === undefined) return false;
    const h = STRAY_HOMES[id as keyof typeof STRAY_HOMES];
    return h?.terrain.includes(place.terrain) === true;
  });
  const above = roster.filter((id) => getCreature(id).tier >= lo);
  const pool = home.length > 0 ? home : band.length > 0 ? band : above;
  if (pool.length === 0) return of(stack.creature, same);
  const rng = createRng(
    deriveSeed(seed, `fortify:${stack.creature}:${stack.count}:${c.id}`),
  );
  const id = rng.pick(pool);
  const out = of(id, count(id));
  return out.fv > stack.fv ? out : stack;
}

export interface BankStack {
  creature: string;
  count: number;
}

const totalFv = (stacks: readonly BankStack[]): number =>
  stacks.reduce((s, x) => s + x.count * getCreature(x.creature).fightValue, 0);

/**
 * A bank's guard raised to its class: the bank's champion takes its share
 * of the strength and the rest of the guard grows to fill the remainder,
 * in at most three stacks.
 */
export function raiseBank(
  type: string,
  value: number,
  guard: readonly BankStack[],
  authored = false,
): readonly BankStack[] {
  const c = guardClassOf(BANK_GUARD_CLASSES, value);
  if (c === undefined || guard.length === 0) return guard;
  const now = totalFv(guard);
  // The bank's own nudge round its 60% share is kept.
  const nudge = clamp(now / (value * BANK_GUARD_SHARE), 0.9, 1.1);
  const target = Math.min(
    classFightValue(c, 2) * nudge,
    authored ? AUTHORED_GROWTH * now : Infinity,
  );
  if (now >= target * CLOSE_ENOUGH) return guard;
  const champion = authored ? undefined : BANK_CHAMPIONS[type];
  let rest = guard.filter((s) => s.creature !== champion);
  let led: BankStack | undefined;
  if (champion !== undefined) {
    const each = getCreature(champion).fightValue;
    const had = guard
      .filter((s) => s.creature === champion)
      .reduce((n, s) => n + s.count, 0);
    // With nothing else to grow, the champion is the whole guard.
    const share = rest.length > 0 ? BANK_CHAMPION_SHARE[c.id] : 1;
    led = {
      creature: champion,
      count: Math.max(had, 1, Math.round((target * share) / each)),
    };
    // Three stacks at most: the weakest other gives way.
    if (rest.length > 2) {
      rest = [...rest].sort((a, b) => totalFv([b]) - totalFv([a])).slice(0, 2);
    }
  }
  const restNow = totalFv(rest);
  const left = target - (led === undefined ? 0 : totalFv([led]));
  const grow = restNow > 0 ? Math.max(0, left) / restNow : 0;
  const grown = rest.map((s) => ({
    creature: s.creature,
    count: Math.max(1, Math.round(s.count * grow)),
  }));
  // The champion stands last, behind the bank's own.
  return led === undefined ? grown : [...grown, led];
}

/** Raises every guard and bank of `objects` to its class, in place. */
export function fortifyObjects(
  objects: readonly MapObject[],
  ctx: FortifyContext,
  byId: ReadonlyMap<string, MapObject> = new Map(objects.map((o) => [o.id, o])),
): void {
  const { ground } = ctx;
  const reach =
    ground === undefined ? undefined : flood(ground, new Set<number>());
  const way = PRIZE_GUARD_CLASSES.findIndex((c) => c.id === WAY_CAP);
  const where = { seed: ctx.seed, naval: ctx.naval ?? navalPoolsOn() };
  const rank = (c: GuardClass | undefined): number =>
    c === undefined ? -1 : PRIZE_GUARD_CLASSES.indexOf(c);
  for (const o of objects) {
    if (o.kind === "monster") {
      // By the value it holds (the starts' own: never), and by the
      // strongest artifact it holds (bead bzc.202; but keepsTier).
      let c = ctx.exempt(o) ? undefined : guardClass(o);
      let need =
        ctx.keepsTier?.(o) === true ? undefined : tierClassOf(where, o, byId);
      if (c === undefined && need === undefined) continue;
      // A prize guard that stands in a way is raised no further than
      // WAY_CAP (passes and straits have classes of their own). Its
      // artifacts above that may trade down (ctx.demote); else the tier
      // wins.
      const pass = c !== undefined && !PRIZE_GUARD_CLASSES.includes(c);
      if (
        !pass &&
        Math.max(rank(c), rank(need)) > way &&
        ground !== undefined &&
        reach !== undefined &&
        cutOff(ground, reach, o, byId.values()) >= WAY_OBJECTS
      ) {
        if (rank(need) > way && ctx.demote?.(o, byId) === true) {
          // What it holds is worth less now: its class by value again.
          need = tierClassOf(where, o, byId);
          c = ctx.exempt(o) ? undefined : guardClass(o);
        }
        if (rank(c) > way) c = PRIZE_GUARD_CLASSES[way] as GuardClass;
      }
      // A tier's class is a floor even for a hand-drawn guard.
      const byTier = need !== undefined && rank(need) >= rank(c);
      if (byTier) c = need;
      if (c === undefined) continue;
      // Bead bzc.244: a classed guard keeps its class's strength when a
      // game's guards are toughened (guard-roll.ts toughenGuards).
      o.data = { ...o.data, guardClass: c.id };
      const creature = String(o.data["creature"]);
      const value = Number(o.data["value"]);
      const ring = Number(o.data["ring"] ?? 2);
      const stack: GuardStack = {
        creature,
        count: Number(o.data["count"]),
        fv: Number(o.data["fv"]),
      };
      // The guard's own jitter round the 8.3 target is kept.
      const jitter = clamp(stack.fv / guardTarget(value, ring), 0.9, 1.12);
      const held = (o.data["guards"] as string[] | undefined) ?? [];
      // A site's own watch (a Haunted Mine's Sextons) only grows, and so
      // does a hand-drawn guard (at most AUTHORED_GROWTH times, unless an
      // artifact's tier asks for more).
      const authored = ctx.authored?.(o) === true;
      const keep =
        authored ||
        held.some((id) => byId.get(id)?.data["guardCreature"] === creature);
      const target = Math.min(
        classFightValue(c, ring) * jitter,
        authored && !byTier ? AUTHORED_GROWTH * stack.fv : Infinity,
      );
      const s = raiseStack(ctx.seed, stack, c, target, {
        terrain: ctx.terrain(o),
        sea: ctx.atSea(o),
        keep,
      });
      if (s === stack) continue;
      o.data = { ...o.data, creature: s.creature, count: s.count, fv: s.fv };
      continue;
    }
    if (o.kind !== "bank" || ctx.exempt(o)) continue;
    const guard = o.data["guard"];
    if (!Array.isArray(guard)) continue;
    const bc = guardClassOf(BANK_GUARD_CLASSES, Number(o.data["value"] ?? 0));
    if (bc !== undefined) o.data = { ...o.data, guardClass: bc.id };
    const raised = raiseBank(
      String(o.data["type"]),
      Number(o.data["value"] ?? 0),
      guard as BankStack[],
      ctx.authored?.(o) === true,
    );
    if (raised !== guard) o.data = { ...o.data, guard: raised };
  }
}

/**
 * Neutral towns (never a start, an open start or the Hold) get
 * {@link NEUTRAL_GARRISON_FACTOR} times their garrison, in place. Run once
 * on a map.
 */
export function strengthenGarrisons(objects: readonly MapObject[]): void {
  for (const o of objects) {
    if (o.kind !== "town" || o.data["hold"] !== false) continue;
    if (typeof o.data["start"] === "number") continue;
    const garrison = o.data["garrison"];
    if (!Array.isArray(garrison)) continue;
    o.data = {
      ...o.data,
      garrison: (garrison as BankStack[]).map((s) => ({
        creature: s.creature,
        count: Math.round(s.count * NEUTRAL_GARRISON_FACTOR),
      })),
      fv: Math.round(Number(o.data["fv"] ?? 0) * NEUTRAL_GARRISON_FACTOR),
    };
  }
}
