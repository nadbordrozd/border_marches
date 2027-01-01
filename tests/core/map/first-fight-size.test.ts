/**
 * Bead bzc.325.5 (MAP_COMPOSITION.md section 20.8): the three marked first
 * fights of a start cost the full day 1 army of whoever plays there about a
 * tenth, and none of them is lost, by the quick battle itself.
 */
import { describe, expect, it } from "vitest";
import { createBattleResolver } from "../../../src/core/battle/index.ts";
import { newGame, resolveFactions } from "../../../src/core/game/newGame.ts";
import type { SeatSetup } from "../../../src/core/game/newGame.ts";
import type { GameState } from "../../../src/core/game/index.ts";
import { registerSpells } from "../../../src/core/magic/index.ts";
import { startTownsOf } from "../../../src/core/map/fairness.ts";
import { firstOf } from "../../../src/core/map/first-fight-size.ts";
import { DEFAULT_GEN_CONFIG } from "../../../src/core/map/gen/config.ts";
import { generateMap } from "../../../src/core/map/generate.ts";
import { FIRST_FIGHT } from "../../../src/core/map/guard-roll.ts";
import { MATCH_MAPS, buildNamedMap } from "../../../src/core/map/named.ts";
import type { GameMap, MapObject } from "../../../src/core/map/types.ts";
import { HERO_CLASSES } from "../../../src/data/classes.ts";
import {
  FIRST_FIGHT_COUNTS,
  firstFightCount,
} from "../../../src/data/firstFights.ts";
import { guardCandidates } from "../../../src/data/guardPool.ts";
import { HERO_ROSTER } from "../../../src/data/players.ts";
import type { CreatureId, FactionId } from "../../../src/data/types.ts";
import { dayOne, priceAgainst } from "../../day-one.ts";
import { HEAVY_TIMEOUT } from "../../timeouts.ts";

registerSpells();

const FIGHTS = DEFAULT_GEN_CONFIG.litter.firstFights;
const CLASSES = Object.values(HERO_CLASSES);
const FACTIONS = [...new Set(CLASSES.map((c) => c.faction))];
const marked = (map: GameMap): MapObject[] =>
  map.objects.filter((o) => o.data[FIRST_FIGHT] === true);
const creatureOf = (o: MapObject): CreatureId =>
  o.data["creature"] as CreatureId;
const seat = (faction: FactionId | "random", i: number): SeatSetup => ({
  kind: i === 0 ? "human" : "ai",
  faction,
});
const mean = (xs: readonly number[]): number =>
  xs.reduce((a, b) => a + b, 0) / xs.length;
const factionAt = (s: GameState, townId: string): FactionId | undefined => {
  const owner = s.towns[townId]?.owner;
  return s.players.find((p) => p.id === owner)?.faction;
};

/** Every marked guard of a game stands at its start's faction's count. */
function checkGame(s: GameState, source: GameMap, label: string): number {
  let sized = 0;
  const was = new Map(source.objects.map((o) => [o.id, o]));
  for (const o of marked(s.map)) {
    const of = firstOf(o)!;
    const faction = factionAt(s, of.start);
    const count = Number(o.data["count"]);
    expect(s.monsters[o.id]?.count, `${label} ${o.id}`).toBe(count);
    if (faction === undefined) {
      expect(count, `${label} ${o.id}`).toBe(was.get(o.id)?.data["count"]);
      continue;
    }
    sized++;
    expect(count, `${label} ${o.id} for ${faction}`).toBe(
      firstFightCount(faction, creatureOf(o), of.rank),
    );
  }
  return sized;
}

describe("the first fights' counts", () => {
  it("name every creature a first fight may be, for every faction", () => {
    for (const faction of FACTIONS)
      FIGHTS.forEach((fight, rank) => {
        for (const tier of fight.tiers)
          for (const c of guardCandidates(tier, { gentle: true })) {
            const what = `${faction} v ${c.id}, fight ${rank + 1}`;
            const count = firstFightCount(faction, c.id, rank);
            expect(count, what).toBeGreaterThan(0);
            // Never fewer in a later fight.
            for (let r = 0; r < rank; r++)
              expect(count, what).toBeGreaterThanOrEqual(
                firstFightCount(faction, c.id, r) ?? 0,
              );
          }
      });
    expect(Object.keys(FIRST_FIGHT_COUNTS).sort()).toEqual(
      [...FACTIONS].sort(),
    );
  });
});

describe("a new game", { timeout: HEAVY_TIMEOUT }, () => {
  const map = generateMap(3, { size: "SM", players: 4, activePlayers: 4 });

  it("sizes each start's own first fights to its faction, and no other guard", () => {
    for (let k = 0; k < FACTIONS.length; k++) {
      const players = [0, 1, 2, 3].map((i) =>
        seat(FACTIONS[(k + i) % FACTIONS.length] as FactionId, i),
      );
      const s = newGame(map, { players });
      expect(checkGame(s, map, FACTIONS[k] ?? "")).toBe(marked(map).length);
      const others = (m: GameMap): unknown[] =>
        m.objects
          .filter((o) => o.kind === "monster" && o.data[FIRST_FIGHT] !== true)
          .map((o) => [o.id, o.data["creature"], o.data["count"]]);
      expect(others(s.map)).toEqual(others(map));
    }
    // Two of one faction meet the same strength, two factions do not.
    expect(firstFightCount("undead", "goblin", 0)).toBeLessThan(
      firstFightCount("candy", "goblin", 0) ?? 0,
    );
  });

  it("knows a faction that was drawn, and leaves an open start alone", () => {
    const players = [0, 1, 2].map((i) => seat("random", i));
    for (const seed of [1, 2, 3]) {
      const s = newGame(map, { seed, players });
      expect(s.players.map((p) => p.faction)).toEqual(
        resolveFactions(players, seed).map((p) => p.faction),
      );
      const sized = checkGame(s, map, `seed ${seed}`);
      expect(sized).toBeGreaterThan(0);
      expect(sized).toBeLessThan(marked(map).length);
    }
  });

  it("does so on the named maps, whatever creatures it rolls", () => {
    for (const def of MATCH_MAPS) {
      const named = buildNamedMap(def);
      const n = startTownsOf(named).length;
      const players = Array.from({ length: n }, (_, i) => seat("random", i));
      const s = newGame(named, { seed: 5, players });
      expect(checkGame(s, named, def.id), def.id).toBe(marked(s.map).length);
    }
  });
});

describe("what the first fights cost", { timeout: HEAVY_TIMEOUT }, () => {
  it("is about a tenth of a full day 1 army, and never the fight", () => {
    const resolver = createBattleResolver({ ai: "full" });
    const maps = [1, 2, 4].map((seed) =>
      generateMap(seed, { size: "S", players: 2 }),
    );
    const all: number[][] = FIGHTS.map(() => []);
    for (const faction of FACTIONS) {
      const own: number[] = [];
      maps.forEach((map, m) => {
        const s = newGame(map, {
          players: [seat(faction, 0), seat("random", 1)],
        });
        for (const o of marked(s.map)) {
          const of = firstOf(o)!;
          if (s.towns[of.start]?.owner !== 0) continue;
          for (const cls of CLASSES.filter((c) => c.faction === faction)) {
            const heroes = HERO_ROSTER.filter((d) => d.heroClass === cls.id);
            const price = priceAgainst(
              dayOne(heroes[m % heroes.length]!),
              creatureOf(o),
              Number(o.data["count"]),
              10 * m + of.rank,
              resolver,
            );
            const what = `${cls.id} v ${String(o.data["count"])} ${creatureOf(o)}`;
            expect(price.win, what).toBe(true);
            expect(price.lossShare, what).toBeLessThan(0.35);
            own.push(price.lossShare);
            all[of.rank]?.push(price.lossShare);
          }
        }
      });
      // At the generator's strength: the Candy Kingdom 3%, the Goblins 3%.
      expect(mean(own), faction).toBeGreaterThan(0.05);
      expect(mean(own), faction).toBeLessThan(0.2);
    }
    const [first, second, third] = all.map(mean) as [number, number, number];
    expect(first).toBeLessThan(second);
    expect(second).toBeLessThan(third);
  });
});
