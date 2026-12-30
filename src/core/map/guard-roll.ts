/**
 * Guards drawn from every creature (bead bzc.184, MAP_COMPOSITION.md
 * section 12). The generator and the named maps place guards as before (the
 * stray roster sizes them); this last step decides which creature they are.
 * It moves nothing and draws only from streams of its own.
 *
 * - **Random maps** ({@link drawGuards}): every guard keeps its tier and its
 *   strength and takes any creature of that tier, the count scaled to fit.
 * - **Named maps** ({@link specifyGuards}, {@link rollGuards}): every guard
 *   is stated as a tier and a count ({@link GuardSpec}); the creature is
 *   rolled from the new game's seed.
 *
 * Bead bzc.261 (the user: "if you set the guardian to be a random creature
 * and only specify the tier and strength then it would come out more
 * diverse"): a guard is its tier and its strength, nothing more. The
 * creature is an even draw over the tier ({@link fitGuard}), less likely
 * the more often it already guards the map, and the count follows from the
 * strength.
 *
 * Thematic guards keep their creature: a site's own watch (a Haunted Mine's
 * Sextons, a Pirate Cove's Corsairs, a Walrus Rookery's walruses), the
 * Kraken of the Hold's strait, every bank but the wild ones
 * ({@link WILD_BANKS}) and their champions, the Warlord's Hold, and whatever
 * a named map's edit drew by creature.
 *
 * Neighbours differ (bead bzc.321.5): no two of the map's guards within
 * {@link GUARD_SPACING} cells of each other are the same creature, while
 * their tier has another ({@link assignCreatures}). A start's first fights
 * ({@link FIRST_FIGHT}, gen/litter.ts) are gentle creatures, at home on
 * their ground where they can be.
 *
 * A drawn stack of shooters is three quarters of the count its strength
 * asks for ({@link guardCount}, CREATURES_V3 3.6). The draw itself is the
 * same whether the creature drawn shoots or not.
 */
import { getCreature } from "../../data/creatures.ts";
import {
  ATTRITION,
  BANK_CHAMPIONS,
  CLASS_RING_FACTOR,
  GUARD_HOLDINGS,
  MARVEL_GUARD_TIER,
  PRIZE_GUARD_CLASSES,
  attritionCapFv,
  classFightValue,
  recruitWeek,
  type GuardHolding,
} from "../../data/guardClasses.ts";
import { HERO_CLASSES } from "../../data/classes.ts";
import {
  guardCandidates,
  guardCount,
  guardWeights,
  tierFightValue,
} from "../../data/guardPool.ts";
import { STRAY_HOMES } from "../../data/strays.ts";
import type { CreatureDef, CreatureId } from "../../data/types.ts";
import { createRng, deriveSeed, type Rng } from "../rng.ts";
import { guardedArtifacts, topTier } from "./artifact-tiers.ts";
import { DAY_MP, startTownsOf, travelCosts } from "./fairness.ts";
import { MOST_GUARDS } from "./gen/fortify.ts";
import { cellAt, type GameMap, type MapObject } from "./types.ts";

/** A guard as a named map states it. */
export interface GuardSpec {
  tier: number;
  /** Creatures of the tier's reference strength ({@link tierFightValue}). */
  count: number;
  /** It stands on the sea. */
  sea?: boolean;
  /** It guards a start's own area ({@link isTameGuard}). */
  tame?: boolean;
  /** It is one of a start's first fights ({@link isGentleGuard}). */
  gentle?: boolean;
  /** The start whose area a tame guard is in (its index, bead bzc.261). */
  home?: number;
  /** Least fight value (a strait's floor, a guard's least share of a prize). */
  min?: number;
  /** Most fight value (a guard sized by its prize stays in proportion). */
  max?: number;
}

export interface GuardDraw {
  creature: CreatureId;
  count: number;
  fv: number;
}

/**
 * No two map guards within this many cells (Chebyshev) of each other are
 * the same creature, while their tier has another (bead bzc.321.5).
 */
export const GUARD_SPACING = 12;
/** Times the draw goes over what still repeats a neighbour. */
const REPAIR_ROUNDS = 4;
/**
 * The mark (`data.firstFight`) of a start's first fights (bead bzc.321.5,
 * gen/litter.ts): never toughened, and drawn from the gentle creatures.
 */
export const FIRST_FIGHT = "firstFight";
/** How much likelier a first fight is a creature at home on its ground. */
export const FIRST_FIGHT_HOME = 4;

/** Guards within this many days of a start are start-area guards. */
export const TAME_DAYS = 1;
/** Every guard is worth at least this share of what it guards, if it was. */
export const GUARD_SHARE_FLOOR = 0.45;
/** And at most this share, if it was (classed guards are above it). */
export const GUARD_SHARE_CEILING = 1.3;

/** Banks with no keepers of their own: any creature guards them. */
export const WILD_BANKS: readonly string[] = ["landfall-wreck", "sealed-box"];

/**
 * A drawn creature's stack may miss the guard's strength by this share at
 * most: it only rules a creature out when the guard is one or two of it
 * (rounding a count of n misses by at most 1 / 2n), so a lone guard of
 * tier 6 is never three times its strength.
 */
export const COUNT_SLACK = 0.3;

/** How often each creature already guards the map (bead bzc.261). */
export type GuardUses = Map<string, number>;

const stackOf = (c: CreatureDef, count: number): GuardDraw => ({
  creature: c.id,
  count,
  fv: Math.round(count * c.fightValue),
});

/** The count of `c` worth about `fv`, inside the guard's bounds. */
const countOf = (
  c: CreatureDef,
  fv: number,
  bounds: { min?: number; max?: number },
): number => {
  const ceiling = Math.floor((bounds.max ?? Infinity) / c.fightValue);
  const floor = Math.ceil((bounds.min ?? 0) / c.fightValue);
  return Math.max(1, floor, Math.min(Math.round(fv / c.fightValue), ceiling));
};

/** Where a guard stands, and the bounds of its strength. */
export interface GuardGround {
  sea?: boolean;
  tame?: boolean;
  gentle?: boolean;
  terrain?: string;
  min?: number;
  max?: number;
}

/**
 * The creatures a guard of `tier` worth `fv` may be: every one of the tier
 * that can stand there, but for one whose stack cannot come within
 * {@link COUNT_SLACK} of the strength (unless none can).
 */
function fitPool(tier: number, fv: number, place: GuardGround): CreatureDef[] {
  const options = guardCandidates(tier, place).map((c) => ({
    c,
    off: Math.abs((countOf(c, fv, place) * c.fightValue) / fv - 1),
  }));
  const fit = options.filter((o) => o.off <= COUNT_SLACK);
  const best = Math.min(...options.map((o) => o.off));
  return (fit.length > 0 ? fit : options.filter((o) => o.off <= best)).map(
    (o) => o.c,
  );
}

/** The stack of `c` worth `fv` (a shooting one at three quarters of it). */
const stackWorth = (
  c: CreatureDef,
  fv: number,
  place: GuardGround,
): GuardDraw => stackOf(c, guardCount(c, countOf(c, fv, place)));

/**
 * A guard of `tier` worth `fv` (bead bzc.261): its creature is an even
 * draw over every creature of the tier that can stand there (land or sea;
 * a start's own area only tame ones), less likely the more often it
 * already guards the map (`uses`, counted here), and its count is the
 * strength over the creature's fight value (a shooting stack at three
 * quarters of it). Only a creature whose stack cannot come within
 * {@link COUNT_SLACK} of the strength is left out (unless none can).
 */
export function fitGuard(
  rng: Rng,
  tier: number,
  fv: number,
  place: GuardGround & { uses?: GuardUses } = {},
): GuardDraw {
  const pool = fitPool(tier, fv, place);
  // A start's own ignore the ground, so equal guards draw the same.
  const ground = place.tame === true ? undefined : place.terrain;
  const picked = rng.weighted(pool, guardWeights(pool, ground, place.uses));
  place.uses?.set(picked.id, (place.uses.get(picked.id) ?? 0) + 1);
  return stackWorth(picked, fv, place);
}

/**
 * The creature of a stated guard: its tier and strength (the count in
 * creatures of the tier's reference strength) drawn as any guard
 * ({@link fitGuard}).
 */
export function statedGuard(
  rng: Rng,
  spec: GuardSpec,
  terrain?: string,
  uses?: GuardUses,
): GuardDraw {
  return fitGuard(rng, spec.tier, spec.count * tierFightValue(spec.tier), {
    ...spec,
    ...(terrain !== undefined ? { terrain } : {}),
    ...(uses !== undefined ? { uses } : {}),
  });
}

/** A creature standing for a tier before the roll (closest to its median). */
export function tierStandIn(tier: number, sea = false): CreatureDef {
  const ref = tierFightValue(tier);
  const list = guardCandidates(tier, { sea });
  return list.reduce((best, c) =>
    Math.abs(c.fightValue - ref) < Math.abs(best.fightValue - ref) ? c : best,
  );
}

export interface GuardContext {
  /** Whether an object is one of the starts' own. */
  own(o: MapObject): boolean;
  /** Whether a named map drew its creatures by hand: they stay. */
  fixed?(o: MapObject): boolean;
}

type Stacks = Array<{ creature: string; count: number }>;

/** One stack of the map whose creature is open to the draw. */
interface Slot {
  obj: MapObject;
  kind: "monster" | "bank" | "garrison";
  index: number;
  creature: string;
  count: number;
  fv: number;
  sea: boolean;
  tame: boolean;
  /** One of a start's first fights ({@link FIRST_FIGHT}). */
  gentle: boolean;
  /** The nearest start (its index; -1: none reaches it). */
  home: number;
  /** Least and most fight value (0 and Infinity: unbounded). */
  min: number;
  max: number;
  terrain: string;
}

/** Every stack of the map that may be any creature, in map order. */
function openSlots(map: GameMap, ctx: GuardContext): Slot[] {
  const byId = new Map(map.objects.map((o) => [o.id, o]));
  const reach = startTownsOf(map).map((t) =>
    travelCosts(map, t.x, t.y, { gatesOpen: true, sail: true }),
  );
  const near = (o: MapObject): boolean =>
    reach.some(
      (d) => (d[o.y * map.width + o.x] ?? Infinity) <= TAME_DAYS * DAY_MP,
    );
  const homeOf = (o: MapObject): number => {
    let home = -1;
    let best = Infinity;
    reach.forEach((d, i) => {
      const cost = d[o.y * map.width + o.x] ?? Infinity;
      if (cost < best) {
        best = cost;
        home = i;
      }
    });
    return home;
  };
  const slots: Slot[] = [];
  for (const o of map.objects) {
    if (ctx.fixed?.(o) === true) continue;
    const terrain = cellAt(map, o.x, o.y)?.terrain ?? "grass";
    const base = {
      obj: o,
      sea: terrain === "water",
      terrain,
      home: homeOf(o),
    };
    const add = (
      kind: Slot["kind"],
      index: number,
      s: { creature: string; count: number },
      tame: boolean,
      bounds: { min?: number; max?: number } = {},
    ): void => {
      slots.push({
        ...base,
        kind,
        index,
        creature: s.creature,
        count: s.count,
        fv: s.count * getCreature(s.creature).fightValue,
        tame,
        gentle: o.data[FIRST_FIGHT] === true,
        min: bounds.min ?? 0,
        max: bounds.max ?? Infinity,
      });
    };
    if (o.kind === "monster") {
      const creature = String(o.data["creature"]);
      const held = (o.data["guards"] as string[] | undefined) ?? [];
      const watch = held.some(
        (id) => byId.get(id)?.data["guardCreature"] === creature,
      );
      const kraken = o.data["holdStrait"] === true && creature === "kraken";
      if (watch || kraken) continue;
      const count = Number(o.data["count"]);
      const fv = count * getCreature(creature).fightValue;
      const value = Number(o.data["value"] ?? 0);
      const ceiling = Math.floor(value * GUARD_SHARE_CEILING);
      add("monster", 0, { creature, count }, ctx.own(o) || near(o), {
        min: Math.min(fv, Math.ceil(value * GUARD_SHARE_FLOOR)),
        ...(fv <= ceiling ? { max: ceiling } : {}),
      });
    } else if (o.kind === "town") {
      if (o.data["hold"] !== false || typeof o.data["start"] === "number")
        continue;
      const garrison = o.data["garrison"];
      if (!Array.isArray(garrison)) continue;
      // A garrison that near a start keeps the start's own rule (bzc.190).
      const tame = near(o);
      (garrison as Stacks).forEach((s, i) => add("garrison", i, s, tame));
    } else if (WILD_BANKS.includes(String(o.data["type"]))) {
      const guard = o.data["guard"];
      if (!Array.isArray(guard)) continue;
      const champion = BANK_CHAMPIONS[String(o.data["type"])];
      const tame = ctx.own(o) || near(o);
      (guard as Stacks).forEach((s, i) => {
        if (s.creature !== champion) add("bank", i, s, tame);
      });
    }
  }
  return slots;
}

const keyOf = (s: Slot): string => `${s.kind}:${s.obj.id}:${s.index}`;

/** A slot with the tier and strength its creature is drawn for. */
interface Want {
  slot: Slot;
  tier: number;
  fv: number;
}

/** The ground a creature is at home on: a stray's, or its faction's. */
function atHome(c: CreatureDef, terrain: string): boolean {
  const stray = (
    STRAY_HOMES as Partial<Record<CreatureId, { terrain: readonly string[] }>>
  )[c.id];
  if (stray !== undefined) return stray.terrain.includes(terrain);
  return Object.values(HERO_CLASSES).some(
    (h) => h.faction === c.faction && h.nativeTerrain === terrain,
  );
}

const apart = (a: MapObject, b: MapObject): number =>
  Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y));

/**
 * The creature of every wanted guard, in the wants' order.
 *
 * Each is an even draw over its tier, less likely the more often it already
 * guards the map (bead bzc.261), from the creatures that no map guard
 * within {@link GUARD_SPACING} cells is (bead bzc.321.5; a bank's keepers
 * and a garrison do not show on the map and are not held to it). The first
 * fights draw first, then the other start-area guards (the shortest
 * rosters), then the rest. Where every creature of the roster is already
 * near, a guard takes the one whose twin is farthest, and a last pass
 * tries to settle those by changing one neighbour.
 *
 * Start-area guards stay fair: the k-th start-area guard of a tier and
 * strength by one start draws what the k-th such guard by every other start
 * draws, so equal starts meet equal guards, yet one start's equal guards
 * differ. A guard that would so repeat a neighbour draws for itself, from
 * the same tier and at the same strength.
 */
function assignCreatures(
  wants: readonly Want[],
  seed: number,
  fixed: readonly MapObject[],
): CreatureDef[] {
  const uses: GuardUses = new Map();
  const chosen: Array<CreatureDef | undefined> = wants.map(() => undefined);
  const pools = wants.map((w) => fitPool(w.tier, w.fv, w.slot));
  const shown = (i: number): boolean => wants[i]?.slot.kind === "monster";
  const objOf = (i: number): MapObject => (wants[i] as Want).slot.obj;
  // The guards round each: other wants by index, kept ones by creature.
  const beside: number[][] = wants.map(() => []);
  const kept: Array<Array<{ creature: string; far: number }>> = wants.map(
    () => [],
  );
  wants.forEach((_, i) => {
    if (!shown(i)) return;
    for (let j = i + 1; j < wants.length; j++) {
      if (!shown(j) || apart(objOf(i), objOf(j)) > GUARD_SPACING) continue;
      beside[i]?.push(j);
      beside[j]?.push(i);
    }
    for (const o of fixed) {
      const far = apart(objOf(i), o);
      if (far <= GUARD_SPACING)
        kept[i]?.push({ creature: String(o.data["creature"]), far });
    }
  });
  /** The nearest guard of creature `c` round `i` (Infinity: none). */
  const twin = (i: number, c: CreatureDef): number =>
    Math.min(
      Infinity,
      ...(beside[i] ?? []).flatMap((j) =>
        chosen[j]?.id === c.id ? [apart(objOf(i), objOf(j))] : [],
      ),
      ...(kept[i] ?? []).flatMap((k) => (k.creature === c.id ? [k.far] : [])),
    );
  const give = (i: number, c: CreatureDef): void => {
    const was = chosen[i];
    if (was !== undefined) uses.set(was.id, (uses.get(was.id) ?? 1) - 1);
    chosen[i] = c;
    uses.set(c.id, (uses.get(c.id) ?? 0) + 1);
  };
  /** Draws one creature for all of `group` (its members' pools are equal). */
  const draw = (group: readonly number[], key: string): void => {
    const first = group[0];
    if (first === undefined) return;
    const pool = pools[first] ?? [];
    const free = pool.filter((c) =>
      group.every((i) => twin(i, c) === Infinity),
    );
    if (free.length === 0) {
      // One by one; alone, the creature whose twin is farthest.
      if (group.length > 1) {
        group.forEach((i, k) => draw([i], `${key}:${k}`));
        return;
      }
      const far = Math.max(...pool.map((c) => twin(first, c)));
      give(first, pool.find((c) => twin(first, c) === far) as CreatureDef);
      return;
    }
    const slot = (wants[first] as Want).slot;
    // A start's own ignore the ground, so equal guards draw the same; a
    // first fight leans to what is at home where its starts lie.
    const weights = guardWeights(
      free,
      slot.tame ? undefined : slot.terrain,
      uses,
    ).map((w, k) => {
      const c = free[k] as CreatureDef;
      const home = group.filter(
        (i) => slot.gentle && atHome(c, (wants[i] as Want).slot.terrain),
      ).length;
      return w * (1 + ((FIRST_FIGHT_HOME - 1) * home) / group.length);
    });
    const rng = createRng(deriveSeed(seed >>> 0, "guard", key));
    const c = rng.weighted(free, weights);
    // Two of the group near each other (starts side by side) must differ.
    const later: number[] = [];
    for (const i of group) {
      if (twin(i, c) === Infinity) give(i, c);
      else later.push(i);
    }
    later.forEach((i, k) => draw([i], `${key}:${k}`));
  };

  // The start-area guards, by tier, strength and rank round their start.
  const groups = new Map<string, number[]>();
  const rank = new Map<string, number>();
  wants.forEach(({ slot, tier, fv }, i) => {
    if (!slot.tame) return;
    const kind = `${tier}:${Math.round(fv)}:${String(slot.sea)}:${String(slot.gentle)}`;
    const at = `${slot.home}:${kind}`;
    const k = rank.get(at) ?? 0;
    rank.set(at, k + 1);
    const key = `tame:${kind}:${k}`;
    groups.set(key, [...(groups.get(key) ?? []), i]);
  });
  for (const gentle of [true, false])
    for (const [key, group] of groups)
      if (wants[group[0] as number]?.slot.gentle === gentle) draw(group, key);
  wants.forEach(({ slot }, i) => {
    if (!slot.tame) draw([i], keyOf(slot));
  });

  // What still repeats: another creature, or the neighbours that are it
  // give way, each to a creature none of its own neighbours is.
  for (let round = 0; round < REPAIR_ROUNDS; round++) {
    let left = false;
    wants.forEach((_, i) => {
      const now = chosen[i];
      if (!shown(i) || now === undefined || twin(i, now) === Infinity) return;
      left = true;
      const pool = [...(pools[i] ?? [])].sort(
        (a, b) => (uses.get(a.id) ?? 0) - (uses.get(b.id) ?? 0),
      );
      for (const c of pool) {
        if (kept[i]?.some((k) => k.creature === c.id) === true) continue;
        const twins = (beside[i] ?? []).filter((j) => chosen[j]?.id === c.id);
        const moved: Array<[number, CreatureDef]> = [];
        for (const j of twins) {
          const other = (pools[j] ?? []).find(
            (d) => d.id !== c.id && twin(j, d) === Infinity,
          );
          if (other === undefined) break;
          moved.push([j, chosen[j] as CreatureDef]);
          give(j, other);
        }
        if (moved.length === twins.length) {
          give(i, c);
          return;
        }
        for (const [j, was] of moved) give(j, was);
      }
    });
    if (!left) break;
  }
  return chosen as CreatureDef[];
}

/** Puts a drawn stack into its object (data replaced, never mutated). */
function put(slot: Slot, stack: GuardDraw): void {
  const o = slot.obj;
  if (slot.kind === "monster") {
    o.data = { ...o.data, ...stack };
    return;
  }
  const field = slot.kind === "bank" ? "guard" : "garrison";
  const list = [...(o.data[field] as Stacks)];
  list[slot.index] = { creature: stack.creature, count: stack.count };
  o.data = { ...o.data, [field]: list };
}

/** The map guards no draw changes: the slots' objects are not among them. */
const keptGuards = (
  objects: readonly MapObject[],
  wants: readonly Want[],
): MapObject[] => {
  const open = new Set(wants.map((w) => w.slot.obj.id));
  return objects.filter((o) => o.kind === "monster" && !open.has(o.id));
};

/**
 * A random map's guards, in place: each keeps its tier and strength and
 * takes any creature of the tier. Equal start-area guards draw the same.
 */
export function drawGuards(
  map: GameMap,
  seed: number,
  ctx: GuardContext,
): void {
  const wants = openSlots(map, ctx).map((slot): Want => ({
    slot,
    tier: getCreature(slot.creature).tier,
    fv: slot.fv,
  }));
  const creatures = assignCreatures(
    wants,
    seed,
    keptGuards(map.objects, wants),
  );
  wants.forEach(({ slot, fv }, i) => {
    put(slot, stackWorth(creatures[i] as CreatureDef, fv, slot));
  });
}

/**
 * States every open guard of a named map as a tier and a count, in place
 * (`data.roll` of a monster, `data.guardRoll` of a bank, null for a kept
 * stack, and `data.garrisonRoll` of a town). The creatures in the data are
 * left for {@link rollGuards}.
 */
export function specifyGuards(map: GameMap, ctx: GuardContext): void {
  for (const s of openSlots(map, ctx)) {
    const tier = getCreature(s.creature).tier;
    const spec: GuardSpec = {
      tier,
      count: Math.max(1, Math.round(s.fv / tierFightValue(tier))),
      ...(s.sea ? { sea: true } : {}),
      ...(s.tame ? { tame: true, home: s.home } : {}),
      ...(s.gentle ? { gentle: true } : {}),
      ...(s.min > 0 ? { min: s.min } : {}),
      ...(Number.isFinite(s.max) ? { max: s.max } : {}),
    };
    const o = s.obj;
    if (s.kind === "monster") {
      o.data = { ...o.data, roll: spec };
      continue;
    }
    const field = s.kind === "bank" ? "guardRoll" : "garrisonRoll";
    const stacks = o.data[s.kind === "bank" ? "guard" : "garrison"] as Stacks;
    const list =
      (o.data[field] as Array<GuardSpec | null> | undefined)?.slice() ??
      stacks.map((): GuardSpec | null => null);
    list[s.index] = spec;
    o.data = { ...o.data, [field]: list };
  }
}

/** The stated stacks of an object, by where they are put. */
function statedSlots(
  map: GameMap,
  o: MapObject,
): Array<{ slot: Slot; spec: GuardSpec }> {
  const terrain = cellAt(map, o.x, o.y)?.terrain ?? "grass";
  const out: Array<{ slot: Slot; spec: GuardSpec }> = [];
  const add = (
    kind: Slot["kind"],
    index: number,
    spec: GuardSpec | null | undefined,
  ): void => {
    if (spec === null || spec === undefined) return;
    out.push({
      spec,
      slot: {
        obj: o,
        kind,
        index,
        creature: "",
        count: spec.count,
        fv: 0,
        sea: spec.sea === true,
        tame: spec.tame === true,
        gentle: spec.gentle === true,
        home: spec.home ?? -1,
        min: spec.min ?? 0,
        max: spec.max ?? Infinity,
        terrain,
      },
    });
  };
  add("monster", 0, o.data["roll"] as GuardSpec | undefined);
  for (const [kind, field] of [
    ["bank", "guardRoll"],
    ["garrison", "garrisonRoll"],
  ] as const) {
    const list = o.data[field] as Array<GuardSpec | null> | undefined;
    list?.forEach((spec, i) => add(kind, i, spec));
  }
  return out;
}

/**
 * The map of a new game: every stated guard takes a creature drawn from
 * `seed`. Equal start-area guards draw the same. Returns the map itself
 * when it states no guard, else a copy (the source is not changed).
 */
export function rollGuards(map: GameMap, seed: number): GameMap {
  const copies = new Map<string, MapObject>();
  const wants = map.objects.flatMap((source) => {
    const list = statedSlots(map, source);
    if (list.length === 0) return [];
    // `put` replaces the copy's data, never the source's.
    const obj: MapObject = { ...source };
    copies.set(source.id, obj);
    return list.map(({ slot, spec }): Want => ({
      slot: { ...slot, obj },
      tier: spec.tier,
      fv: spec.count * tierFightValue(spec.tier),
    }));
  });
  if (wants.length === 0) return map;
  const creatures = assignCreatures(
    wants,
    seed,
    keptGuards(map.objects, wants),
  );
  wants.forEach(({ slot, fv }, i) => {
    put(slot, stackWorth(creatures[i] as CreatureDef, fv, slot));
  });
  return { ...map, objects: map.objects.map((o) => copies.get(o.id) ?? o) };
}

/**
 * What a map guard holds (bead bzc.244, guardClasses.ts ATTRITION): the
 * strongest of its things. A Legendary artifact is a `marvel`; any other
 * artifact, a site, a dwelling or a bank is `treasure`; a mine is a
 * `mine`; loose resources, chests and nothing at all (a way's or a
 * bottleneck's guard) are `loot`.
 */
export function guardHolding(
  map: Pick<GameMap, "seed" | "naval">,
  guard: MapObject,
  byId: ReadonlyMap<string, MapObject>,
): GuardHolding {
  const tier = topTier(guardedArtifacts(map, guard, byId));
  if (tier === 4) return "marvel";
  if (tier > 0) return "treasure";
  let rank = 0;
  for (const id of (guard.data["guards"] as string[] | undefined) ?? []) {
    const o = byId.get(id);
    if (o === undefined || o.kind === "pickup") continue;
    rank = Math.max(
      rank,
      GUARD_HOLDINGS.indexOf(o.kind === "mine" ? "mine" : "treasure"),
    );
  }
  return GUARD_HOLDINGS[rank] ?? "loot";
}

/**
 * The fight value of a guard of `fv` once toughened for what it holds:
 * its holding's factor times its own (the GAME_DESIGN 8.3 guard of its
 * prize, 0.75 x value x ring factor, so equal guards stay equal) or its
 * holding's floor, whichever is stronger, but no more than the cap at its
 * ring ({@link attritionCapFv}, 3 recruit weeks: a guard below every class
 * never outgrows the classed ones, so a start's own gold mine and a way's
 * guard stay below them) and never weaker than it was; a Marvel's guard at
 * least the Legendary class at its ring (ring 1 when unknown, as for a named
 * map's hand-drawn guard).
 */
export function toughenedFv(
  holding: GuardHolding,
  fv: number,
  ring = 1,
): number {
  const a = ATTRITION[holding];
  const r = Math.min(Math.max(0, ring), CLASS_RING_FACTOR.length - 1);
  const legendary = PRIZE_GUARD_CLASSES.find((c) => c.id === "legendary");
  const tough = Math.max(fv * a.factor, a.floorWeeks * recruitWeek());
  return Math.round(
    Math.max(
      fv,
      Math.min(tough, attritionCapFv(r)),
      holding === "marvel" && legendary !== undefined
        ? classFightValue(legendary, r)
        : 0,
    ),
  );
}

/**
 * A guard stack toughened for what it holds: its fight value per
 * {@link toughenedFv}, in creatures of its tier, a
 * higher tier when the count would pass {@link MOST_GUARDS}, and at least
 * {@link MARVEL_GUARD_TIER} for a Marvel's; `keep` keeps the creature (a
 * site's own watch, a named map's guard drawn by creature). Never weaker.
 */
export function toughenStack(
  stack: { creature: string; count: number },
  holding: GuardHolding,
  place: { ring?: number; sea?: boolean; keep?: boolean } = {},
): GuardDraw {
  const def = getCreature(stack.creature);
  const had = stack.count * def.fightValue;
  const fv = toughenedFv(holding, had, place.ring);
  const sea = place.sea === true;
  let c = def;
  if (place.keep !== true) {
    const least = holding === "marvel" ? MARVEL_GUARD_TIER : 1;
    let tier = Math.max(def.tier, least);
    while (
      tier < MARVEL_GUARD_TIER &&
      fv / tierFightValue(tier) > MOST_GUARDS &&
      guardCandidates(tier + 1, { sea }).length > 0
    )
      tier++;
    if (tier !== def.tier && guardCandidates(tier, { sea }).length > 0)
      c = tierStandIn(tier, sea);
  }
  const count = Math.max(1, Math.round(fv / c.fightValue));
  if (c === def && count <= stack.count) return stackOf(def, stack.count);
  return stackOf(c, count);
}

/**
 * Bead bzc.244: every map guard below its class, and every bank's guard
 * below its class, toughened for what it holds ({@link toughenStack};
 * a bank holds `treasure`), in
 * place, before a game's guards are drawn ({@link drawGuards}) or stated
 * ({@link specifyGuards}). A classed guard (gen/fortify.ts marks it
 * `guardClass`) keeps its class's strength, though a Marvel's still
 * stands in tier 6, and so does a bank's over a Marvel piece
 * ({@link marvelLed}). The Hold's Kraken and the neutral towns'
 * garrisons stay as they are.
 */
export function toughenGuards(
  map: GameMap,
  ctx: Pick<GuardContext, "fixed"> = {},
): void {
  const byId = new Map(map.objects.map((o) => [o.id, o]));
  for (const o of map.objects) {
    const classed = typeof o.data["guardClass"] === "string";
    if (o.kind === "monster") {
      // A start's first fights stay as small as they were placed.
      if (o.data[FIRST_FIGHT] === true) continue;
      const creature = String(o.data["creature"]);
      if (o.data["holdStrait"] === true && creature === "kraken") continue;
      const holding = guardHolding(map, o, byId);
      if (classed && holding !== "marvel") continue;
      const held = (o.data["guards"] as string[] | undefined) ?? [];
      const watch = held.some(
        (id) => byId.get(id)?.data["guardCreature"] === creature,
      );
      const count = Number(o.data["count"]);
      // A strait's guard is sized without its ring: the starts' first
      // straits share one stack (gen/sea.ts) at cells of different rings.
      const ring = o.data["strait"] === true ? undefined : o.data["ring"];
      // A classed Marvel's guard keeps its class's strength, at least the
      // Legendary class's (one a named map keeps as balanced, bead bzc.202
      // keepsTier, may have less).
      const s = toughenStack({ creature, count }, holding, {
        ...(typeof ring === "number" ? { ring } : {}),
        sea: cellAt(map, o.x, o.y)?.terrain === "water",
        // A Marvel's guard stands in tier 6 even when drawn by hand.
        keep: watch || (holding !== "marvel" && ctx.fixed?.(o) === true),
      });
      if (s.creature === creature && s.count === count) continue;
      o.data = { ...o.data, creature: s.creature, count: s.count, fv: s.fv };
      continue;
    }
    if (o.kind !== "bank") continue;
    const guard = o.data["guard"];
    if (!Array.isArray(guard) || guard.length === 0) continue;
    let stacks = guard as Stacks;
    const fv = stacks.reduce(
      (t, x) => t + x.count * getCreature(x.creature).fightValue,
      0,
    );
    if (fv <= 0) continue;
    // As a treasure guard at the ring a bank's class is sized at (fortify).
    const want = toughenedFv("treasure", fv, 2);
    if (!classed && want > fv) {
      stacks = stacks.map((x) => ({
        creature: x.creature,
        count: Math.max(1, Math.round((x.count * want) / fv)),
      }));
    }
    if (topTier(bankArtifacts(o)) === 4) {
      stacks = marvelLed(stacks, cellAt(map, o.x, o.y)?.terrain === "water");
    }
    if (stacks !== guard) o.data = { ...o.data, guard: stacks };
  }
}

/** Every artifact a bank may give: its prize's and its choices'. */
export function bankArtifacts(bank: MapObject): string[] {
  const of = (p: unknown): string[] => {
    const list = (p as { artifacts?: unknown } | undefined)?.artifacts;
    return Array.isArray(list)
      ? list.filter((a): a is string => typeof a === "string")
      : [];
  };
  const choices = bank.data["choices"];
  return [
    ...of(bank.data["prize"]),
    ...(Array.isArray(choices) ? choices.flatMap(of) : []),
  ];
}

/**
 * A bank's guard over a Legendary artifact (a Marvel piece) led by tier 6
 * (bead bzc.244, with bzc.245): unless a stack already is, its strongest
 * stack turns into tier 6 creatures of the same fight value (at least
 * one). The same list when nothing changes.
 */
export function marvelLed(stacks: Stacks, sea: boolean): Stacks {
  const fvOf = (x: { creature: string; count: number }): number =>
    x.count * getCreature(x.creature).fightValue;
  if (stacks.some((x) => getCreature(x.creature).tier >= MARVEL_GUARD_TIER))
    return stacks;
  if (guardCandidates(MARVEL_GUARD_TIER, { sea }).length === 0) return stacks;
  const lead = tierStandIn(MARVEL_GUARD_TIER, sea);
  let top = 0;
  stacks.forEach((x, i) => {
    if (fvOf(x) > fvOf(stacks[top] ?? x)) top = i;
  });
  return stacks.map((x, i) =>
    i === top
      ? {
          creature: lead.id,
          count: Math.max(1, Math.round(fvOf(x) / lead.fightValue)),
        }
      : x,
  );
}
