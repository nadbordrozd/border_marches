/**
 * Guards drawn from every creature (bead bzc.184, MAP_COMPOSITION.md
 * section 12): random maps draw any creature of a guard's tier; named maps
 * state tier and count and a new game rolls the creature.
 */
import { existsSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { HEAVY_TIMEOUT } from "../../timeouts.ts";
import { runAutoBattle } from "../../../src/core/battle/auto.ts";
import { ability } from "../../../src/core/battle/registry.ts";
import { engineSetupFromGame } from "../../../src/core/battle/resolver.ts";
import "../../../src/core/battle/index.ts";
import { newGame } from "../../../src/core/game/newGame.ts";
import { generateMap } from "../../../src/core/map/generate.ts";
import {
  COUNT_SLACK,
  bankArtifacts,
  fitGuard,
  guardHolding,
  marvelLed,
  rollGuards,
  statedGuard,
  toughenGuards,
  toughenStack,
  toughenedFv,
  type GuardSpec,
  type GuardUses,
} from "../../../src/core/map/guard-roll.ts";
import {
  ATTRITION,
  attritionCapFv,
  MARVEL_GUARD_TIER,
  PRIZE_GUARD_CLASSES,
  classFightValue,
  recruitWeek,
} from "../../../src/data/guardClasses.ts";
import { firstOf } from "../../../src/core/map/first-fight-size.ts";
import { buildNamedMap, mapFingerprint } from "../../../src/core/map/named.ts";
import { startTownsOf, travelCosts } from "../../../src/core/map/fairness.ts";
import type { GameMap, MapObject } from "../../../src/core/map/types.ts";
import { createRng } from "../../../src/core/rng.ts";
import { PORTRAIT_ASSETS } from "../../../src/assets/manifest.ts";
import { creatureAsset } from "../../../src/render/map/scene.ts";
import { CREATURES, getCreature } from "../../../src/data/creatures.ts";
import {
  FLYING_ABILITY_IDS,
  FIRST_STRIKE_ABILITY_IDS,
  NO_RETALIATION_ABILITY_IDS,
  TAME_CASTER_TIER,
  TAME_MAX_SHOTS,
  TAME_MAX_SPEED,
  guardCandidates,
  guardCount,
  guardStrength,
  guardsSea,
  isGentleGuard,
  isSeaOnly,
  isTameGuard,
  tierFightValue,
} from "../../../src/data/guardPool.ts";
import { NAMED_MAPS } from "../../../src/data/named-maps.ts";
import type { CreatureId } from "../../../src/data/types.ts";

const ALL = Object.values(CREATURES);
const monsters = (map: GameMap): MapObject[] =>
  map.objects.filter((o) => o.kind === "monster");
const creatureOf = (o: MapObject): string => String(o.data["creature"]);
const fvOf = (o: MapObject): number =>
  Number(o.data["count"]) * getCreature(creatureOf(o)).fightValue;
/** The strength the stack stands for (shooters are three quarters of it). */
const strengthOf = (o: MapObject): number =>
  guardStrength(getCreature(creatureOf(o)), Number(o.data["count"]));
const atSea = (map: GameMap, o: MapObject): boolean =>
  map.cells[o.y * map.width + o.x]?.terrain === "water";
const random = (seed: number, diversify = true): GameMap =>
  generateMap(seed, {
    size: "M",
    players: 3,
    activePlayers: 3,
    water: "coast",
    config: { guards: { diversify } },
  });

describe("the guard pool", () => {
  it("holds every creature of the game by tier, on land or at sea", () => {
    const pooled = [1, 2, 3, 4, 5, 6].flatMap((t) => [
      ...guardCandidates(t),
      ...guardCandidates(t, { sea: true }),
    ]);
    expect([...new Set(pooled.map((c) => c.id))].sort()).toEqual(
      ALL.map((c) => c.id).sort(),
    );
  });

  it("puts on land no creature that lives only at sea (bzc.251)", () => {
    const seaOnly = ALL.filter(isSeaOnly).map((c) => c.id);
    // The swimming sea guardians; the Corsair sails and goes ashore.
    expect(seaOnly.sort()).toEqual(
      [
        "drowned-sailor",
        "giant-crab",
        "hammerhead",
        "jellyfish",
        "kraken",
        "sea-serpent",
        "siren",
      ].sort(),
    );
    for (const t of [1, 2, 3, 4, 5, 6]) {
      for (const tame of [false, true]) {
        const land = guardCandidates(t, { tame });
        expect(land.length, `tier ${t}`).toBeGreaterThan(0);
        for (const c of land) expect(isSeaOnly(c), c.id).toBe(false);
      }
    }
    // The swimming strays and the Corsair guard land and sea alike.
    const land = [1, 2, 3, 4, 5, 6].flatMap((t) =>
      guardCandidates(t).map((c) => c.id),
    );
    for (const id of [
      "bog-leech",
      "deep-sea-diver",
      "lagoon-lurker",
      "corsair",
    ]) {
      expect(land, id).toContain(id);
    }
  });

  it("puts on the sea only creatures that swim or sail", () => {
    for (const t of [1, 2, 3, 4, 5, 6]) {
      const sea = guardCandidates(t, { sea: true });
      expect(sea.length, `tier ${t}`).toBeGreaterThan(0);
      for (const c of sea) expect(guardsSea(c), c.id).toBe(true);
    }
  });

  it("keeps long shooters, early casters, flyers and the fast out of start areas", () => {
    for (const t of [1, 2, 3, 4, 5, 6]) {
      for (const c of guardCandidates(t, { tame: true })) {
        expect(isTameGuard(c), c.id).toBe(true);
        // Bead bzc.264: a short volley, Speed 7 and tier 4 casters pass.
        expect(c.shots, c.id).toBeLessThanOrEqual(TAME_MAX_SHOTS);
        expect(c.speed, c.id).toBeLessThanOrEqual(TAME_MAX_SPEED);
        if (c.caster !== undefined)
          expect(c.tier, c.id).toBeGreaterThanOrEqual(TAME_CASTER_TIER);
      }
    }
  });

  it("has a roster by every start long enough not to repeat (bzc.264)", () => {
    const tame = (t: number, sea = false): number =>
      guardCandidates(t, { tame: true, sea }).length;
    // Three on land in tier 2 before, two in tier 4.
    for (const t of [1, 2, 3, 4, 5]) {
      expect(tame(t), `tier ${t}`).toBeGreaterThanOrEqual(5);
    }
    expect(tame(3, true)).toBeGreaterThanOrEqual(2);
    // The first fights' creatures walk up and trade blows.
    for (const t of [1, 2, 3]) {
      const gentle = guardCandidates(t, { gentle: true });
      expect(gentle.length, `tier ${t}`).toBeGreaterThanOrEqual(3);
      for (const c of gentle) {
        expect(isGentleGuard(c) && isTameGuard(c), c.id).toBe(true);
        expect(c.shots, c.id).toBe(0);
        expect(c.caster, c.id).toBeUndefined();
      }
    }
  });

  it("keeps guards that cannot be answered out of start areas", () => {
    for (const c of ALL) {
      for (const id of c.abilities ?? []) {
        const def = ability(id);
        // Dirty Fighting needs another Horde native, which no guard has.
        if (id === "dirty-fighting") continue;
        expect(
          def.preventsRetaliation !== undefined,
          `${c.id}: ${id} (NO_RETALIATION_ABILITY_IDS)`,
        ).toBe(NO_RETALIATION_ABILITY_IDS.includes(id));
        expect(
          def.firstStrike === true,
          `${c.id}: ${id} (FIRST_STRIKE_ABILITY_IDS)`,
        ).toBe(FIRST_STRIKE_ABILITY_IDS.includes(id));
      }
    }
    const of = (place: { tame?: boolean; gentle?: boolean }): string[] =>
      [1, 2, 3, 4, 5, 6].flatMap((t) =>
        guardCandidates(t, place).map((c) => c.id),
      );
    for (const id of ["taffy-wrangler", "late-king", "banshee"]) {
      expect(of({ tame: true }), id).not.toContain(id);
    }
    // Bead bzc.264: a first strike still leaves its victim an answer.
    for (const id of ["notary", "lagoon-lurker"]) {
      expect(of({ tame: true }), id).toContain(id);
      expect(of({ gentle: true }), id).not.toContain(id);
    }
  });

  it("thins a shooting stack to three quarters, same draw", () => {
    const shooter = getCreature("crooner");
    expect(guardCount(shooter, 20)).toBe(15);
    expect(guardCount(shooter, 1)).toBe(1);
    expect(guardCount(getCreature("notary"), 20)).toBe(20);
    for (let seed = 0; seed < 80; seed++) {
      const s = statedGuard(createRng(seed), { tier: 2, count: 20 });
      const def = getCreature(s.creature);
      if (def.shots === 0) continue;
      expect(s.count, s.creature).toBeLessThan(20);
      expect(s.fv, s.creature).toBe(s.count * def.fightValue);
    }
  });

  it("knows every ability that flies over the battlefield", () => {
    for (const c of ALL) {
      for (const id of c.abilities ?? []) {
        expect(
          ability(id).teleportWalk === true,
          `${c.id}: ${id} (FLYING_ABILITY_IDS)`,
        ).toBe(FLYING_ABILITY_IDS.includes(id));
      }
    }
  });

  it("draws every creature as a neutral guard: sprite, portrait, fight", () => {
    for (const c of ALL) {
      const art = creatureAsset(c.id);
      expect(art.key, c.id).toBe(c.sprite);
      expect(c.plural.length, c.id).toBeGreaterThan(0);
      const face = PORTRAIT_ASSETS.find((p) => p.key === art.portrait);
      expect(face, `${c.id} portrait`).toBeDefined();
      expect(
        existsSync(new URL(`../../../public/${face?.path}`, import.meta.url)),
        `${c.id} portrait file`,
      ).toBe(true);
      // One small focused battle: the creature as a heroless neutral stack.
      const { result } = runAutoBattle(
        engineSetupFromGame({
          seed: 5,
          terrain: "grass",
          battle: { kind: "monster", objectId: "m", heroId: "h" },
          attacker: {
            owner: 0,
            hero: null,
            stacks: [{ creature: "squire", count: 20 }],
            defenseBonus: 0,
          },
          defender: {
            owner: null,
            hero: null,
            stacks: [{ creature: c.id as CreatureId, count: 3 }],
            defenseBonus: 0,
            faction: null,
          },
        }),
        { ai: "fast" },
      );
      expect(result.winner, c.id).not.toBeNull();
    }
  });

  // Bead bzc.261: "if you set the guardian to be a random creature and
  // only specify the tier and strength then it would come out more diverse".
  it("draws any creature of the tier, sized to the strength", () => {
    for (const tier of [1, 2, 3, 4, 5, 6]) {
      const spec: GuardSpec = { tier, count: 20 };
      const wanted = spec.count * tierFightValue(tier);
      const seen = new Set<string>();
      for (let seed = 0; seed < 200; seed++) {
        const s = statedGuard(createRng(seed), spec);
        const def = getCreature(s.creature);
        seen.add(def.id);
        expect(def.tier, s.creature).toBe(tier);
        // The count is the strength over the creature's fight value.
        const n = Math.round(wanted / def.fightValue);
        expect(s.count, s.creature).toBe(guardCount(def, n));
        expect(
          Math.abs(guardStrength(def, s.count) / wanted - 1),
          s.creature,
        ).toBeLessThan(0.08);
      }
      // Every creature of the tier comes up: no closeness pool.
      expect([...seen].sort(), `tier ${tier}`).toEqual(
        guardCandidates(tier)
          .map((c) => c.id)
          .sort(),
      );
    }
  });

  it("draws evenly: no faction weighting", () => {
    const pool = guardCandidates(3);
    const counts = new Map<string, number>();
    const draws = 100 * pool.length;
    for (let seed = 0; seed < draws; seed++) {
      const s = fitGuard(createRng(seed), 3, 6000);
      counts.set(s.creature, (counts.get(s.creature) ?? 0) + 1);
    }
    for (const c of pool) {
      expect(counts.get(c.id) ?? 0, c.id).toBeGreaterThan(70);
      expect(counts.get(c.id) ?? 0, c.id).toBeLessThan(130);
    }
  });

  it("shows a tier's roster before it repeats a creature on one map", () => {
    const pool = guardCandidates(3);
    const uses: GuardUses = new Map();
    const once = new Set<string>();
    let repeatsAlone = 0;
    for (let i = 0; i < pool.length; i++) {
      once.add(fitGuard(createRng(i), 3, 6000, { uses }).creature);
    }
    // Without the map's tally the same seeds repeat more.
    const alone = new Set<string>();
    for (let i = 0; i < pool.length; i++) {
      const c = fitGuard(createRng(i), 3, 6000).creature;
      if (alone.has(c)) repeatsAlone++;
      alone.add(c);
    }
    expect(once.size).toBeGreaterThanOrEqual(pool.length - 3);
    expect(once.size).toBeGreaterThan(pool.length - repeatsAlone);
    expect([...uses.values()].reduce((a, b) => a + b, 0)).toBe(pool.length);
  });

  it("leaves out only a creature whose lone stack misses the strength", () => {
    // One Orc Warboss's worth (2092): no lone T-Rex (3880), Rock Candy
    // Dragon or Beanstalk Giant, nor a Late King (1476).
    const fv = 2200;
    const seen = new Set<string>();
    for (let seed = 0; seed < 100; seed++) {
      const def = getCreature(fitGuard(createRng(seed), 6, fv).creature);
      seen.add(def.id);
      // The stack before a shooter's thinning.
      const n = Math.max(1, Math.round(fv / def.fightValue));
      expect(
        Math.abs((n * def.fightValue) / fv - 1),
        def.id,
      ).toBeLessThanOrEqual(COUNT_SLACK);
    }
    expect([...seen].sort()).toEqual([
      "dragonslayer",
      "ironclad",
      "orc-warboss",
    ]);
  });

  it("gives equal start-area guards by each start equal creatures", () => {
    const at = (id: string, x: number, home: number): MapObject => ({
      id,
      kind: "monster",
      x,
      y: 0,
      footprint: { w: 1, h: 1 },
      blocked: [],
      data: {
        creature: "ghoul",
        count: 30,
        roll: { tier: 2, count: 30, tame: true, home },
      },
    });
    const map = {
      width: 40,
      height: 1,
      seed: 3,
      cells: Array.from({ length: 40 }, () => ({
        terrain: "grass",
        obstacle: "none",
        road: false,
      })),
      // Start 0's three guards and start 1's, interleaved in the list and
      // too far apart to be neighbours (bead bzc.321.5).
      objects: [
        at("a0", 0, 0),
        at("a1", 1, 0),
        at("b0", 32, 1),
        at("a2", 3, 0),
        at("b1", 34, 1),
        at("b2", 35, 1),
      ],
    } as unknown as GameMap;
    for (const seed of [1, 2, 3, 4]) {
      const rolled = rollGuards(map, seed);
      const of = (id: string): string =>
        creatureOf(rolled.objects.find((o) => o.id === id) as MapObject);
      expect([of("b0"), of("b1"), of("b2")], `seed ${seed}`).toEqual([
        of("a0"),
        of("a1"),
        of("a2"),
      ]);
      // A start's own equal guards, side by side, are three creatures.
      expect(new Set([of("a0"), of("a1"), of("a2")]).size, `seed ${seed}`).toBe(
        3,
      );
      for (const id of ["a0", "a1", "a2"]) {
        expect(isTameGuard(getCreature(of(id))), id).toBe(true);
      }
    }
  });
});

describe("random maps", { timeout: HEAVY_TIMEOUT }, () => {
  // Bead bzc.244: the draw comes after the toughening, so the guards
  // before it are the plain map's, toughened.
  const plain = random(4, false);
  toughenGuards(plain);
  const map = random(4);

  it("draws the same map, and the same guards, from the same seed", () => {
    expect(JSON.stringify(random(4))).toBe(JSON.stringify(map));
  });

  it("changes nothing but creatures: same places, tiers and strengths", () => {
    expect(map.objects.map((o) => [o.id, o.x, o.y])).toEqual(
      plain.objects.map((o) => [o.id, o.x, o.y]),
    );
    const before = new Map(monsters(plain).map((o) => [o.id, o]));
    let strength = 0;
    let was = 0;
    for (const o of monsters(map)) {
      const b = before.get(o.id) as MapObject;
      expect(getCreature(creatureOf(o)).tier, o.id).toBe(
        getCreature(creatureOf(b)).tier,
      );
      expect(Number(o.data["fv"]), o.id).toBe(fvOf(o));
      // The guard before the draw is a stray stand-in at full count.
      expect(strengthOf(o) / fvOf(b), o.id).toBeGreaterThan(0.7);
      expect(strengthOf(o) / fvOf(b), o.id).toBeLessThan(1.35);
      if (atSea(map, o)) {
        expect(guardsSea(getCreature(creatureOf(o))), o.id).toBe(true);
      }
      strength += strengthOf(o);
      was += fvOf(b);
    }
    expect(Math.abs(strength / was - 1)).toBeLessThan(0.03);
  });

  it("is diverse: every faction guards, no creature dominates", () => {
    const list = monsters(map).map((o) => getCreature(creatureOf(o)));
    expect(new Set(list.map((c) => c.id)).size).toBeGreaterThan(40);
    const share = new Map<string, number>();
    for (const c of list) share.set(c.faction, (share.get(c.faction) ?? 0) + 1);
    for (const f of ["humans", "undead", "goblins", "candy", "dwarves"]) {
      expect(share.get(f) ?? 0, f).toBeGreaterThan(list.length * 0.03);
      expect(share.get(f) ?? 0, f).toBeLessThan(list.length * 0.25);
    }
    // Bead bzc.261: no creature guards much more than a tenth of the map
    // (the starts' areas draw from a short tame roster, MAP_COMPOSITION
    // 12.3).
    const counts = new Map<string, number>();
    for (const c of list) counts.set(c.id, (counts.get(c.id) ?? 0) + 1);
    for (const [id, n] of counts) {
      expect(n / list.length, id).toBeLessThan(0.13);
    }
  });

  it("gives every start's first day only tame guards", () => {
    const reach = startTownsOf(map).map((t) =>
      travelCosts(map, t.x, t.y, { gatesOpen: true, sail: true }),
    );
    const held = new Map(map.objects.map((o) => [o.id, o]));
    let near = 0;
    for (const o of monsters(map)) {
      // A site's own watch keeps its creature.
      const watch = (o.data["guards"] as string[]).some(
        (id) => held.get(id)?.data["guardCreature"] === creatureOf(o),
      );
      if (watch) continue;
      if (!reach.some((d) => (d[o.y * map.width + o.x] ?? Infinity) <= 1500))
        continue;
      near++;
      const def = getCreature(creatureOf(o));
      expect(isTameGuard(def), `${o.id} ${def.id}`).toBe(true);
    }
    expect(near).toBeGreaterThan(10);
  });
});

describe("named maps", { timeout: HEAVY_TIMEOUT }, () => {
  const keepers = buildNamedMap("keepers-toll");
  const stated = monsters(keepers).filter((o) => o.data["roll"] !== undefined);
  const creatures = (map: GameMap): string =>
    monsters(map)
      .map((o) => `${o.id}:${creatureOf(o)}x${String(o.data["count"])}`)
      .join(" ");

  it("states most guards by tier and count, thematic ones by creature", () => {
    expect(stated.length).toBeGreaterThan(monsters(keepers).length * 0.85);
    const kept = new Map(monsters(keepers).map((o) => [o.id, o]));
    for (const id of ["monster-74", "monster-75"]) {
      expect(kept.get(id)?.data["roll"], id).toBeUndefined();
      expect(creatureOf(kept.get(id) as MapObject), id).toBe("tin-titan");
    }
    // Bead bzc.244: the cleft's guard over a Marvel piece (tin titans
    // before) is stated in tier 6, as every Marvel's guard.
    expect(kept.get("monster-52")?.data["roll"]).toMatchObject({ tier: 6 });
    // Bead bzc.261: its treasure guard, 30% and more stronger, passes 60
    // creatures of tier 3 and stands in tier 4.
    expect(kept.get("monster-cap")?.data["roll"]).toMatchObject({
      tier: 4,
    });
  });

  it("previews the roll of the map's own seed", () => {
    expect(creatures(rollGuards(keepers, keepers.seed))).toBe(
      creatures(keepers),
    );
    // A game sizes the first fights to who plays there (bead bzc.325.5).
    const others = (map: GameMap): string =>
      creatures({
        ...map,
        objects: map.objects.filter((o) => firstOf(o) === undefined),
      });
    expect(others(newGame(keepers).map)).toBe(others(keepers));
  });

  it("rolls new creatures for each new game, from the game's seed", () => {
    const before = JSON.stringify(keepers);
    const a = newGame(keepers, { seed: 11 });
    const b = newGame(keepers, { seed: 12 });
    expect(creatures(a.map)).not.toBe(creatures(b.map));
    expect(creatures(newGame(keepers, { seed: 11 }).map)).toBe(
      creatures(a.map),
    );
    // The source map is untouched, and the game's monsters are the roll.
    expect(JSON.stringify(keepers)).toBe(before);
    for (const o of monsters(a.map)) {
      expect(a.monsters[o.id]?.creature, o.id).toBe(o.data["creature"]);
      expect(a.monsters[o.id]?.count, o.id).toBe(o.data["count"]);
    }
    // The layout's pin does not depend on what was drawn.
    expect(mapFingerprint(a.map)).toBe(mapFingerprint(b.map));
    expect(mapFingerprint(a.map)).toBe(mapFingerprint(keepers));
    // A save is the state as JSON: the creatures come back with it.
    const loaded = JSON.parse(JSON.stringify(a)) as typeof a;
    expect(creatures(loaded.map)).toBe(creatures(a.map));
  });

  it("keeps each rolled guard's tier and near its stated strength", () => {
    const game = newGame(keepers, { seed: 99 }).map;
    for (const o of monsters(game)) {
      const spec = o.data["roll"] as GuardSpec | undefined;
      if (spec === undefined) continue;
      expect(getCreature(creatureOf(o)).tier, o.id).toBe(spec.tier);
      // A first fight's count is its start's faction's (bead bzc.325.5).
      if (firstOf(o) !== undefined) continue;
      const ratio = strengthOf(o) / (spec.count * tierFightValue(spec.tier));
      expect(ratio, o.id).toBeGreaterThan(0.7);
      expect(ratio, o.id).toBeLessThan(1.3);
      if (spec.tame === true) {
        expect(isTameGuard(getCreature(creatureOf(o))), o.id).toBe(true);
      }
    }
  });
});

describe("attrition: guards toughened for what they hold (bzc.244)", () => {
  const thing = (
    id: string,
    kind: MapObject["kind"],
    data: Record<string, unknown> = {},
  ): MapObject => ({
    id,
    kind,
    x: 0,
    y: 0,
    footprint: { w: 1, h: 1 },
    blocked: [],
    data,
  });
  const things = [
    thing("pile", "pickup", { resource: "wood", amount: 8 }),
    thing("mine", "mine", { resource: "ore" }),
    thing("shrine", "site", { type: "stat-shrine" }),
    thing("sabre", "artifact", { artifact: "tin-sabre" }),
    thing("treaty", "artifact", { artifact: "the-unsigned-treaty" }),
  ];
  const byId = new Map(things.map((o) => [o.id, o]));
  const holding = (...ids: string[]): string =>
    guardHolding({ seed: 1 }, thing("g", "monster", { guards: ids }), byId);
  const legendary = PRIZE_GUARD_CLASSES.find((c) => c.id === "legendary");
  if (legendary === undefined) throw new Error("no legendary class");

  it("knows what a guard holds, the strongest thing first", () => {
    expect(holding()).toBe("loot");
    expect(holding("pile")).toBe("loot");
    expect(holding("pile", "mine")).toBe("mine");
    expect(holding("mine", "shrine")).toBe("treasure");
    expect(holding("sabre")).toBe("treasure");
    expect(holding("pile", "treaty")).toBe("marvel");
  });

  it("raises a guard by its factor or to its floor, below the first class", () => {
    // The floor: a starting army barely beats the weakest guard.
    expect(toughenedFv("loot", 500, 0)).toBe(
      Math.round(ATTRITION.loot.floorWeeks * recruitWeek()),
    );
    // The factor.
    expect(toughenedFv("mine", 1600, 1)).toBe(1600 * ATTRITION.mine.factor);
    // Graduated: the same guard is stronger over a mine, over treasure.
    expect(toughenedFv("mine", 1200, 1)).toBeGreaterThan(
      toughenedFv("loot", 1200, 1),
    );
    expect(toughenedFv("treasure", 1200, 1)).toBeGreaterThan(
      toughenedFv("mine", 1200, 1),
    );
    // Never past the cap at its ring (3.9 recruit weeks, below the first
    // class), never weaker than it was.
    expect(toughenedFv("treasure", 5000, 0)).toBe(
      Math.round(attritionCapFv(0)),
    );
    const rich = PRIZE_GUARD_CLASSES.find((c) => c.id === "rich");
    expect(attritionCapFv(0)).toBeLessThan(classFightValue(rich!, 0));
    expect(toughenedFv("loot", 20_000, 0)).toBe(20_000);
    // A Marvel's guard: the Legendary class at least, in tier 6.
    expect(legendary.tiers).toEqual([MARVEL_GUARD_TIER, MARVEL_GUARD_TIER]);
    expect(toughenedFv("marvel", 1000, 2)).toBe(
      Math.round(classFightValue(legendary, 2)),
    );
  });

  it("moves up a tier past the most of one creature; a Marvel's to tier 6", () => {
    const squires = { creature: "squire", count: 20 };
    const t = toughenStack(squires, "treasure", { ring: 1 });
    // Bead bzc.261: 12,000 is 102 tier 2 creatures, 61 of tier 3.
    expect(getCreature(t.creature).tier).toBe(4);
    expect(t.count).toBeLessThanOrEqual(60);
    expect(t.fv).toBeGreaterThan(20 * getCreature("squire").fightValue * 3);
    const m = toughenStack(squires, "marvel", { ring: 2 });
    expect(getCreature(m.creature).tier).toBe(MARVEL_GUARD_TIER);
    // A site's own watch keeps its creature.
    const kept = toughenStack(squires, "treasure", { ring: 1, keep: true });
    expect(kept.creature).toBe("squire");
    expect(kept.count).toBeGreaterThan(60);
  });

  it("leads a bank's guard over a Marvel piece with tier 6", () => {
    const guard = [
      { creature: "groundskeeper", count: 20 },
      { creature: "rime-walrus", count: 6 },
    ];
    const led = marvelLed(guard, false);
    const tiers = led.map((s) => getCreature(s.creature).tier);
    expect(Math.max(...tiers)).toBe(MARVEL_GUARD_TIER);
    const fv = (l: typeof guard): number =>
      l.reduce((n, s) => n + s.count * getCreature(s.creature).fightValue, 0);
    expect(fv(led) / fv(guard)).toBeGreaterThan(0.9);
    expect(marvelLed(led, false)).toBe(led);
    const bank = thing("b", "bank", {
      prize: { artifacts: ["x"] },
      choices: [{ artifacts: ["y"] }],
    });
    expect(bankArtifacts(bank)).toEqual(["x", "y"]);
  });
});

describe(
  "sea creatures stay at sea (bzc.251)",
  { timeout: HEAVY_TIMEOUT },
  () => {
    /** Every stack on a land cell of a creature that lives only at sea. */
    const ashore = (map: GameMap, label: string): string[] => {
      const out: string[] = [];
      for (const o of map.objects) {
        if (atSea(map, o)) continue;
        const stacks: string[] = [];
        if (o.kind === "monster") stacks.push(creatureOf(o));
        for (const field of ["guard", "garrison"]) {
          const list = o.data[field];
          if (!Array.isArray(list)) continue;
          for (const s of list as Array<{ creature: string }>) {
            stacks.push(s.creature);
          }
        }
        for (const c of stacks) {
          if (isSeaOnly(getCreature(c))) out.push(`${label} ${o.id} ${c}`);
        }
      }
      return out;
    };

    it("guards no land cell of a named map with one, whatever the roll", () => {
      const found: string[] = [];
      for (const def of NAMED_MAPS) {
        const map = buildNamedMap(def.id);
        for (const seed of [map.seed, 1, 2, 3, 7, 11]) {
          found.push(...ashore(rollGuards(map, seed), `${def.id}/${seed}`));
        }
      }
      expect(found).toEqual([]);
    });

    it("guards no land cell of a random map with one", () => {
      const found: string[] = [];
      for (const seed of [1, 2, 3, 5]) {
        for (const water of ["coast", "islands"] as const) {
          const map = generateMap(seed, {
            size: "M",
            players: 3,
            activePlayers: 3,
            water,
          });
          found.push(...ashore(map, `${water}/${seed}`));
        }
      }
      expect(found).toEqual([]);
    });
  },
);
