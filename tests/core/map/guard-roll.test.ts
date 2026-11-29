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
  STATED_TOLERANCE,
  rollGuards,
  statedGuard,
  type GuardSpec,
} from "../../../src/core/map/guard-roll.ts";
import { buildNamedMap, mapFingerprint } from "../../../src/core/map/named.ts";
import { startTownsOf, travelCosts } from "../../../src/core/map/fairness.ts";
import type { GameMap, MapObject } from "../../../src/core/map/types.ts";
import { createRng } from "../../../src/core/rng.ts";
import { PORTRAIT_ASSETS } from "../../../src/assets/manifest.ts";
import { creatureAsset } from "../../../src/render/map/scene.ts";
import { CREATURES, getCreature } from "../../../src/data/creatures.ts";
import {
  FLYING_ABILITY_IDS,
  NO_ANSWER_ABILITY_IDS,
  guardCandidates,
  guardCount,
  guardStrength,
  guardsSea,
  isTameGuard,
  tierFightValue,
} from "../../../src/data/guardPool.ts";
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
  it("holds every creature of the game by tier", () => {
    const pooled = [1, 2, 3, 4, 5, 6].flatMap((t) => guardCandidates(t));
    expect(pooled.map((c) => c.id).sort()).toEqual(ALL.map((c) => c.id).sort());
  });

  it("puts on the sea only creatures that swim or sail", () => {
    for (const t of [1, 2, 3, 4, 5, 6]) {
      const sea = guardCandidates(t, { sea: true });
      expect(sea.length, `tier ${t}`).toBeGreaterThan(0);
      for (const c of sea) expect(guardsSea(c), c.id).toBe(true);
    }
  });

  it("keeps shooters, casters, flyers and the fast out of start areas", () => {
    for (const t of [1, 2, 3, 4, 5, 6]) {
      for (const c of guardCandidates(t, { tame: true })) {
        expect(isTameGuard(c), c.id).toBe(true);
        expect(c.shots, c.id).toBe(0);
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
          def.preventsRetaliation !== undefined || def.firstStrike === true,
          `${c.id}: ${id} (NO_ANSWER_ABILITY_IDS)`,
        ).toBe(NO_ANSWER_ABILITY_IDS.includes(id));
      }
    }
    for (const id of NO_ANSWER_ABILITY_IDS) {
      const def = ability(id);
      expect(
        def.preventsRetaliation !== undefined || def.firstStrike === true,
        id,
      ).toBe(true);
    }
    const tame = [1, 2, 3, 4, 5, 6].flatMap((t) =>
      guardCandidates(t, { tame: true }).map((c) => c.id),
    );
    for (const id of [
      "notary",
      "taffy-wrangler",
      "lagoon-lurker",
      "late-king",
    ]) {
      expect(tame, id).not.toContain(id);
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

  it("keeps the stated count unless a creature is far off the tier", () => {
    for (const tier of [1, 2, 3, 4, 5, 6]) {
      const spec: GuardSpec = { tier, count: 20 };
      const wanted = spec.count * tierFightValue(tier);
      for (let seed = 0; seed < 60; seed++) {
        const s = statedGuard(createRng(seed), spec);
        const def = getCreature(s.creature);
        const ratio = def.fightValue / tierFightValue(tier);
        if (Math.abs(ratio - 1) <= STATED_TOLERANCE) {
          expect(s.count, s.creature).toBe(guardCount(def, spec.count));
        }
        expect(
          Math.abs(guardStrength(def, s.count) / wanted - 1),
          s.creature,
        ).toBeLessThan(STATED_TOLERANCE + 0.06);
      }
    }
  });
});

describe("random maps", { timeout: HEAVY_TIMEOUT }, () => {
  const plain = random(4, false);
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

  it("is diverse: every faction guards, none and no creature dominates", () => {
    const list = monsters(map).map((o) => getCreature(creatureOf(o)));
    expect(new Set(list.map((c) => c.id)).size).toBeGreaterThan(40);
    const share = new Map<string, number>();
    for (const c of list) share.set(c.faction, (share.get(c.faction) ?? 0) + 1);
    for (const f of ["humans", "undead", "goblins", "candy", "dwarves"]) {
      expect(share.get(f) ?? 0, f).toBeGreaterThan(list.length * 0.03);
      expect(share.get(f) ?? 0, f).toBeLessThan(list.length * 0.25);
    }
    expect(share.get("neutral") ?? 0).toBeLessThan(list.length * 0.5);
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
    for (const id of ["monster-74", "monster-75", "monster-52"]) {
      expect(kept.get(id)?.data["roll"], id).toBeUndefined();
      expect(creatureOf(kept.get(id) as MapObject), id).toBe("tin-titan");
    }
    expect(kept.get("monster-cap")?.data["roll"]).toMatchObject({
      tier: 3,
    });
  });

  it("previews the roll of the map's own seed", () => {
    expect(creatures(rollGuards(keepers, keepers.seed))).toBe(
      creatures(keepers),
    );
    expect(creatures(newGame(keepers).map)).toBe(creatures(keepers));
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
      const ratio = strengthOf(o) / (spec.count * tierFightValue(spec.tier));
      expect(ratio, o.id).toBeGreaterThan(0.7);
      expect(ratio, o.id).toBeLessThan(1.3);
      if (spec.tame === true) {
        expect(isTameGuard(getCreature(creatureOf(o))), o.id).toBe(true);
      }
    }
  });
});
