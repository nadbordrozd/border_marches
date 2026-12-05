/**
 * Bead bzc.181: the stronger guards must leave the computer heroes able to
 * expand. With its starting army and one week's tiers 1-3, a hero judges
 * the stacks near its town winnable (they are the starts' own and the weak
 * bottleneck guards), and the strongest guards not yet (the AI's oracle,
 * core/ai/strength.ts; no game is run).
 * Bead bzc.244 (attrition, BALANCE.md 16.4): guards near home cost losses
 * now, so the share within the AI's 30% loss bound fell to 69-92% (from
 * over 80%); most stay won outright and the AI still expands.
 */
import { describe, expect, it } from "vitest";
import { HEAVY_TIMEOUT } from "../../timeouts.ts";
import { FightOracle } from "../../../src/core/ai/strength.ts";
import { createBattleResolver } from "../../../src/core/battle/resolver.ts";
import { newGame } from "../../../src/core/game/index.ts";
import type { GameState } from "../../../src/core/game/index.ts";
import {
  DAY_MP,
  startTownsOf,
  travelCosts,
} from "../../../src/core/map/fairness.ts";
import { generateMap } from "../../../src/core/map/generate.ts";
import { getHeroClass } from "../../../src/data/classes.ts";
import { rosterOf } from "../../../src/data/factionCreatures.ts";
import type { CreatureId } from "../../../src/data/types.ts";

/** The AI hero (player 1) with its start army and `weeks` of tiers 1-3. */
function armed(seed: number, weeks: number): GameState {
  const map = generateMap(seed, { size: "M", activePlayers: 2, players: 2 });
  const state = newGame(map, {
    seed,
    players: [
      { kind: "human", faction: "humans" },
      { kind: "ai", faction: "humans" },
    ],
  });
  const hero = state.heroes.find((h) => h.owner === 1)!;
  const start = getHeroClass(hero.heroClass).startingArmy;
  const counts = new Map<CreatureId, number>(
    start.map((s) => [s.creature, s.count]),
  );
  for (const c of rosterOf("humans").filter((c) => c.tier <= 3)) {
    const id = c.id as CreatureId;
    counts.set(id, (counts.get(id) ?? 0) + c.growth * weeks);
  }
  hero.army = hero.army.map((_, i) => {
    const e = [...counts][i];
    return e === undefined ? null : { creature: e[0], count: e[1] };
  });
  return state;
}

describe(
  "the AI against the new guard curve (bzc.181)",
  { timeout: HEAVY_TIMEOUT },
  () => {
    it("judges the stacks near home winnable and the strongest not", () => {
      for (const seed of [1, 2]) {
        const state = armed(seed, 1);
        const hero = state.heroes.find((h) => h.owner === 1)!;
        const town = startTownsOf(state.map)[1]!;
        const days = travelCosts(state.map, town.x, town.y);
        const oracle = new FightOracle(createBattleResolver());
        const estimate = (id: string) =>
          oracle.estimate(state, {
            kind: "monster",
            objectId: id,
            heroId: hero.id,
          })!;
        const monsters = state.map.objects.filter((o) => o.kind === "monster");
        const near = monsters.filter(
          (o) => (days[o.y * state.map.width + o.x] ?? Infinity) <= DAY_MP,
        );
        expect(near.length, `seed ${seed}`).toBeGreaterThan(2);
        let won = 0;
        let winnable = 0;
        for (const m of near) {
          const e = estimate(m.id);
          if (e.win) won++;
          if (e.win && e.lossShare <= 0.3) winnable++;
        }
        expect(won / near.length, `seed ${seed}`).toBeGreaterThan(0.8);
        expect(winnable / near.length, `seed ${seed}`).toBeGreaterThan(0.65);
        const strong = monsters.filter((o) => Number(o.data["fv"]) > 20_000);
        expect(strong.length, `seed ${seed}`).toBeGreaterThan(0);
        for (const m of strong) expect(estimate(m.id).win, m.id).toBe(false);
      }
    });

    it("three weeks of tiers 1-3 still do not beat the strongest", () => {
      // The user's complaint behind bzc.181, re-checked after the creature
      // retune (bzc.191): the classes are in recruit weeks of the data.
      for (const seed of [1, 2]) {
        const state = armed(seed, 3);
        const hero = state.heroes.find((h) => h.owner === 1)!;
        const oracle = new FightOracle(createBattleResolver());
        const strong = state.map.objects.filter(
          (o) => o.kind === "monster" && Number(o.data["fv"]) > 20_000,
        );
        expect(strong.length, `seed ${seed}`).toBeGreaterThan(0);
        for (const m of strong) {
          const e = oracle.estimate(state, {
            kind: "monster",
            objectId: m.id,
            heroId: hero.id,
          })!;
          expect(e.win, m.id).toBe(false);
        }
      }
    });
  },
);
