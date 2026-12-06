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
import {
  guardCandidates,
  guardCount,
  guardWeights,
  tierFightValue,
} from "../../data/guardPool.ts";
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
  place: {
    sea?: boolean;
    tame?: boolean;
    terrain?: string;
    min?: number;
    max?: number;
    uses?: GuardUses;
  } = {},
): GuardDraw {
  const options = guardCandidates(tier, place).map((c) => {
    const count = countOf(c, fv, place);
    return { c, count, off: Math.abs((count * c.fightValue) / fv - 1) };
  });
  const fit = options.filter((o) => o.off <= COUNT_SLACK);
  const best = Math.min(...options.map((o) => o.off));
  const pool = fit.length > 0 ? fit : options.filter((o) => o.off <= best);
  // A start's own ignore the ground, so equal guards draw the same.
  const ground = place.tame === true ? undefined : place.terrain;
  const picked = rng.weighted(
    pool,
    guardWeights(
      pool.map((o) => o.c),
      ground,
      place.uses,
    ),
  );
  place.uses?.set(picked.c.id, (place.uses.get(picked.c.id) ?? 0) + 1);
  return stackOf(picked.c, guardCount(picked.c, picked.count));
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

/**
 * Draws a map's guards one by one (bead bzc.261): each creature drawn
 * counts against its next draw on the map ({@link GuardUses}). Start-area
 * guards stay fair: the k-th start-area guard of a tier and strength by
 * one start draws what the k-th such guard by every other start draws, so
 * equal starts meet equal guards, yet one start's equal guards differ.
 */
function guardDrawer(
  seed: number,
): (
  slot: Slot,
  strength: string,
  draw: (rng: Rng, uses: GuardUses) => GuardDraw,
) => GuardDraw {
  const uses: GuardUses = new Map();
  const tame = new Map<string, GuardDraw>();
  const rank = new Map<string, number>();
  return (slot, strength, fresh) => {
    let key = keyOf(slot);
    if (slot.tame) {
      const kind = `${strength}:${String(slot.sea)}`;
      const at = `${slot.home}:${kind}`;
      const k = rank.get(at) ?? 0;
      rank.set(at, k + 1);
      key = `tame:${kind}:${k}`;
      const kept = tame.get(key);
      if (kept !== undefined) {
        uses.set(kept.creature, (uses.get(kept.creature) ?? 0) + 1);
        return kept;
      }
    }
    const stack = fresh(createRng(deriveSeed(seed >>> 0, "guard", key)), uses);
    if (slot.tame) tame.set(key, stack);
    return stack;
  };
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

/**
 * A random map's guards, in place: each keeps its tier and strength and
 * takes any creature of the tier. Equal start-area guards draw the same.
 */
export function drawGuards(
  map: GameMap,
  seed: number,
  ctx: GuardContext,
): void {
  const draw = guardDrawer(seed);
  for (const s of openSlots(map, ctx)) {
    const tier = getCreature(s.creature).tier;
    const stack = draw(s, `${tier}:${Math.round(s.fv)}`, (rng, uses) =>
      fitGuard(rng, tier, s.fv, {
        sea: s.sea,
        tame: s.tame,
        terrain: s.terrain,
        min: s.min,
        max: s.max,
        uses,
      }),
    );
    put(s, stack);
  }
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
  let stated = false;
  const draw = guardDrawer(seed);
  const objects = map.objects.map((source) => {
    const list = statedSlots(map, source);
    if (list.length === 0) return source;
    stated = true;
    const copy: MapObject = { ...source };
    for (const { slot, spec } of list) {
      const stack = draw(slot, `${spec.tier}:${spec.count}`, (rng, uses) =>
        statedGuard(rng, spec, slot.terrain, uses),
      );
      // `put` replaces the copy's data, never the source's.
      put({ ...slot, obj: copy }, stack);
    }
    return copy;
  });
  return stated ? { ...map, objects } : map;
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
