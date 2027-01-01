/**
 * How long the computer player thinks, on built positions (bead
 * bzc.324.3): the middle of a game set up at once instead of played, one
 * whole turn of every player on each, in processor time. The simulation
 * tier: never part of `npx vitest run`.
 *
 *   node tests/sim/run.mjs ./tests/sim/ai-turns.ts [options]
 *
 *   --size XL --players 4 --difficulty hard
 *   --seeds 31,32        the maps
 *   --day 36             the day it is (the armies are that week's)
 *   --cold 0             no warm-up and only this player's turn: what a
 *                        player meets after loading a saved game. Run it in
 *                        a process of its own for every number.
 *   --rehearsed          with --cold: the turn is run once ahead, uncounted,
 *                        as the page does while the player plays
 *
 * A position: each player has seen the ground around its start, beaten the
 * weaker half of the stacks there, and has a main hero with the week's
 * army (attrition.ts), three scouts and a town half built.
 */
import { AdventureAi, rehearseTurn } from "../../src/core/ai/index.ts";
import { applyDifficulty } from "../../src/core/ai/difficulty.ts";
import type { Difficulty } from "../../src/core/ai/difficulty.ts";
import { matchState } from "../../src/core/ai/match.ts";
import { armyFv, stackFv } from "../../src/core/ai/strength.ts";
import { createBattleResolver } from "../../src/core/battle/index.ts";
import {
  aiStep,
  movementPoints,
  type GameState,
  type HeroState,
} from "../../src/core/game/index.ts";
import type { MapSize } from "../../src/core/map/generate.ts";
import { isPassable } from "../../src/core/map/types.ts";
import { townTree } from "../../src/data/factions.ts";
import type { BuildingDef } from "../../src/data/types.ts";
import { CLASSES, armyOf } from "./attrition.ts";
import type { ArmyKind } from "./attrition.ts";

/** A game's middle, made up: see the file comment. */
export function middleOf(
  seed: number,
  size: MapSize,
  players: number,
  difficulty: Difficulty,
  day: number,
): GameState {
  const s0 = applyDifficulty(matchState(seed, size, players), difficulty);
  const w = s0.map.width;
  const week = Math.min(7, Math.ceil(day / 7));
  const starts = s0.heroes.filter((h) => h.alive);
  const radius = Math.min(40, 12 + day / 1.5);
  const near = (x: number, y: number, h: HeroState): number =>
    Math.max(Math.abs(x - h.x), Math.abs(y - h.y));
  const taken = new Set<number>();
  const heroes: HeroState[] = [];
  let strongest = 0;
  starts.forEach((h, k) => {
    const cls = CLASSES.find((c) => c.id === h.heroClass);
    const side = armyOf(`week${week}` as ArmyKind, cls?.id ?? "", seed + k);
    const army = [...side.stacks.slice(0, 7), ...Array(7).fill(null)].slice(
      0,
      7,
    ) as HeroState["army"];
    const main: HeroState = {
      ...h,
      attack: side.hero.attack,
      defense: side.hero.defense,
      power: side.hero.power,
      lore: side.hero.lore,
      level: side.hero.level,
      skills: side.hero.skills,
      feats: side.hero.feats,
      pages: side.hero.pages,
      worn: side.hero.worn,
      mana: side.hero.mana,
      army,
    };
    strongest = Math.max(strongest, armyFv(army));
    taken.add(h.y * w + h.x);
    heroes.push(main);
    let scouts = 0;
    for (let r = 2; r < 12 && scouts < 3; r++) {
      const i = (h.y + (scouts % 2 === 0 ? r : -r)) * w + h.x + scouts - 1;
      const cell = s0.map.cells[i];
      if (cell === undefined || !isPassable(cell) || taken.has(i)) continue;
      if (s0.map.objects.some((o) => o.y * w + o.x === i)) continue;
      taken.add(i);
      heroes.push({
        ...h,
        id: `${h.id}-scout${scouts}`,
        x: i % w,
        y: Math.floor(i / w),
        army: [
          { ...(army[0] as { creature: never; count: number }), count: 3 },
          null,
          null,
          null,
          null,
          null,
          null,
        ],
      });
      scouts++;
    }
  });
  const beaten = (x: number, y: number, fv: number): boolean =>
    starts.some((h) => near(x, y, h) <= radius * 0.7) && fv < strongest * 0.5;
  const state: GameState = {
    ...s0,
    day,
    heroes,
    monsters: Object.fromEntries(
      Object.entries(s0.monsters).filter(
        ([, m]) => !beaten(m.x, m.y, stackFv(m.creature, m.count)),
      ),
    ),
    players: s0.players.map((p) => ({
      ...p,
      explored: p.explored.map((_, i) => {
        const h = starts.find((x) => x.owner === p.id);
        return h !== undefined && near(i % w, Math.floor(i / w), h) <= radius;
      }),
      resources: { gold: 9000, wood: 20, ore: 20, essence: 8 },
    })),
    towns: Object.fromEntries(
      Object.entries(s0.towns).map(([id, t]) => {
        if (t.owner === null) return [id, t];
        const tree = townTree(t.faction);
        const defs = Object.values(tree?.buildings ?? {}) as BuildingDef[];
        const built = defs.filter(
          (d) => t.buildings.includes(d.id) || (d.cost.gold ?? 0) <= 3000,
        );
        const dwellings = { ...t.dwellings };
        for (const d of built)
          if (d.dwelling !== undefined)
            dwellings[d.dwelling] = {
              available: 8,
              remainder: 0,
            };
        return [id, { ...t, buildings: built.map((d) => d.id), dwellings }];
      }),
    ),
  };
  for (const h of state.heroes) {
    h.maxMp = movementPoints(h);
    h.mp = h.maxMp;
  }
  return state;
}

export function main(args: readonly string[]): number {
  const opt = (name: string, fallback: string): string => {
    const i = args.indexOf(`--${name}`);
    return i < 0 ? fallback : (args[i + 1] ?? fallback);
  };
  const cpu = (): number => {
    const { user, system } = process.cpuUsage();
    return (user + system) / 1000;
  };
  const resolver = createBattleResolver();
  const all: number[] = [];
  const seeds = opt("seeds", "31,32").split(",").map(Number);
  const seat = opt("cold", "");
  const cold = seat !== "";
  // The first position is played once before anything counts: the first turns
  // of a fresh process take three times as long, and no game is that fresh
  // on day 36.
  const positions = cold ? seeds.slice(0, 1) : [seeds[0] ?? 31, ...seeds];
  for (const [i, seed] of positions.entries()) {
    const day = Number(opt("day", "36"));
    let state = middleOf(
      seed,
      opt("size", "XL") as MapSize,
      Number(opt("players", "4")),
      opt("difficulty", "hard") as Difficulty,
      day,
    );
    if (args.includes("--rehearsed")) {
      let longest = 0;
      const all0 = cpu();
      const ahead = rehearseTurn(state, resolver);
      for (let t = cpu(); ahead.next().done !== true; t = cpu())
        longest = Math.max(longest, cpu() - t);
      console.log(
        `rehearsal ${(cpu() - all0).toFixed(0)} ms, longest step ${longest.toFixed(0)}`,
      );
    }
    if (cold) state = { ...state, currentPlayer: Number(seat) };
    const ai = new AdventureAi();
    while (state.status === "playing" && state.day === day) {
      const player = state.currentPlayer;
      const t0 = cpu();
      const [p0, s0, b0] = [ai.planned(), ai.simCost, state.battles];
      let steps = 0;
      let deciding = 0;
      for (; steps < 200; steps++) {
        const step = aiStep(
          state,
          () => ({
            decide: (s, p) => {
              const d0 = cpu();
              const a = ai.decide(s, p);
              deciding += cpu() - d0;
              return a;
            },
          }),
          resolver,
        );
        state = step.state;
        if (step.outcome !== "continue") break;
      }
      const ms = cpu() - t0;
      if (i === 0 && !cold) continue;
      all.push(ms);
      console.log(
        `seed ${seed} p${player}: ${ms.toFixed(0)} ms, deciding ${deciding.toFixed(0)}, ${steps + 1} steps; counted: planning ${(ai.planned() - p0).toFixed(0)}, simulating ${(ai.simCost - s0).toFixed(0)}, ${state.battles - b0} fights`,
      );
      if (cold) break;
    }
  }
  all.sort((a, b) => a - b);
  console.log(
    `${all.length} turns: mean ${(all.reduce((a, b) => a + b, 0) / all.length).toFixed(0)} ms, most ${(all[all.length - 1] ?? 0).toFixed(0)} ms`,
  );
  return 0;
}
