/**
 * Attrition against map guards (bead bzc.244, BALANCE.md section 16): a
 * real starting hero (level 1, its class's starting army and pages) or a
 * week 6 hero against a map guard built by the game's own guard rules, the
 * battle AI on both sides (as auto-combat plays it). The simulation tier:
 * never part of `npx vitest run`.
 *
 *   node tests/sim/run.mjs ./tests/sim/attrition.ts [options]
 *
 *   --mode report        the four matchups of BALANCE.md 16 (default)
 *   --mode sweep         one army against guards of the given fight values
 *   --matchups weakest,mine-bought,mine-alone,marvel   (report mode)
 *   --army start|bought|week6   (sweep mode)
 *   --fv 1800,2400       guard fight values (sweep mode)
 *   --tier 2             guard tier (sweep mode; default: the generator's)
 *   --seeds 3            seeds per hero class (12 classes: two per faction)
 *   --from 1000          the first seed
 *
 * Armies:
 *
 * - `start`: a named hero of the class at level 1 with its class's
 *   starting army and starting pages, full mana.
 * - `bought`: the same, plus one week 1 town purchase: a week's growth of
 *   the faction's tiers 1 and 2 (what every ECONOMY.md 8.2 path buys on
 *   days 1 and 2, about 1700 gold).
 * - `week6`: a seeded faction army of {@link WEEK6_BUDGET} gold
 *   (tests/sim/armies.ts buildArmy) under a level 14 hero with the mid
 *   stage's kit (between BALANCE.md's week 4 and week 8 stages).
 *
 * Guards are the map's: the generator's stack for the prize
 * (guardTarget, stackFor), raised to its class (fortify), toughened by
 * what it holds (guard-roll toughen) and drawn as any creature of its tier
 * (fitGuard; a start's own area draws tame creatures), deployed as the
 * game deploys a map guard (splitNeutralStack). `--before` leaves out the
 * toughening (the guards before bead bzc.244, but the Legendary class as
 * it is now).
 */
import {
  activeStack,
  applyAction,
  chooseAiAction,
  createBattle,
  creatureFightValue,
  engineSetupFromGame,
} from "../../src/core/battle/index.ts";
import type { BattleState } from "../../src/core/battle/index.ts";
import { registerSpells } from "../../src/core/magic/index.ts";
import type { BattleStack as GameBattleStack } from "../../src/core/game/battle.ts";
import { newHeroState } from "../../src/core/game/players.ts";
import { maxMana } from "../../src/core/game/effects.ts";
import { splitNeutralStack } from "../../src/core/game/progression.ts";
import { fitGuard, toughenStack } from "../../src/core/map/guard-roll.ts";
import { guardTarget, stackFor } from "../../src/core/map/gen/guards.ts";
import { raiseStack } from "../../src/core/map/gen/fortify.ts";
import { createRng, deriveSeed } from "../../src/core/rng.ts";
import {
  HERO_CLASSES,
  NAMED_HEROES,
  getHeroClass,
} from "../../src/data/classes.ts";
import { CREATURES, getCreature } from "../../src/data/creatures.ts";
import { rosterOf } from "../../src/data/factionCreatures.ts";
import {
  PRIZE_GUARD_CLASSES,
  classFightValue,
  type GuardHolding,
} from "../../src/data/guardClasses.ts";
import type { CreatureId } from "../../src/data/types.ts";
import {
  FACTIONS,
  STAGE_KITS,
  buildArmy,
  buildHero,
  gameSetup,
  guardSide,
  heroSide,
} from "./armies.ts";
import type { Faction } from "./armies.ts";

registerSpells();

/** A week 6 army's budget: between week 4 (30,000) and week 8 (80,000). */
export const WEEK6_BUDGET = 55_000;
export const WEEK6_LEVEL = 14;

type ArmyKind = "start" | "bought" | "week6";

interface Side {
  faction: Faction;
  label: string;
  hero: ReturnType<typeof newHeroState>;
  stacks: GameBattleStack[];
}

/** Every hero class: two per faction (might and magic). */
const CLASSES = Object.values(HERO_CLASSES).filter((c) =>
  (FACTIONS as readonly string[]).includes(c.faction),
);

function addStack(
  stacks: GameBattleStack[],
  creature: CreatureId,
  count: number,
): void {
  const same = stacks.find((s) => s.creature === creature);
  if (same !== undefined) same.count += count;
  else stacks.push({ creature, count });
}

function armyOf(kind: ArmyKind, classId: string, seed: number): Side {
  const cls = getHeroClass(classId);
  const faction = cls.faction as Faction;
  if (kind === "week6") {
    const hero = buildHero(
      faction,
      WEEK6_LEVEL,
      seed,
      cls.leaning === "magic" ? "magic" : "might",
      STAGE_KITS.mid,
    );
    return {
      faction,
      label: cls.id,
      hero,
      stacks: buildArmy(faction, WEEK6_BUDGET, seed),
    };
  }
  const defs = NAMED_HEROES.filter((h) => h.heroClass === cls.id);
  const def = defs[seed % defs.length] ?? defs[0];
  if (def === undefined) throw new Error(`no hero of ${cls.id}`);
  const hero = newHeroState(`sim-${cls.id}`, def, 0, 0, 0);
  hero.mana = maxMana(hero);
  const stacks: GameBattleStack[] = [];
  for (const s of cls.startingArmy) addStack(stacks, s.creature, s.count);
  if (kind === "bought") {
    for (const c of rosterOf(faction)) {
      if (c.tier <= 2) addStack(stacks, c.id as CreatureId, c.growth);
    }
  }
  return { faction, label: cls.id, hero, stacks };
}

const fvOf = (stacks: readonly GameBattleStack[]): number =>
  stacks.reduce(
    (t, s) => t + s.count * creatureFightValue(CREATURES[s.creature]),
    0,
  );

/** A guard as the map makes it (see the file comment). */
export interface GuardRule {
  name: string;
  /** Prize value and ring (distance from the nearest start). */
  value: number;
  ring: number;
  /** What it holds (guard-roll's toughen). */
  holds: GuardHolding;
  /** A start's own area: tame creatures only. */
  tame: boolean;
  /** The prize class it is raised to, if any. */
  cls?: string;
}

/** Without bead bzc.244's toughening (--before: the old guards). */
let before = false;

function mapGuard(rule: GuardRule, seed: number): GameBattleStack[] {
  const rng = createRng(deriveSeed(seed, `attrition:${rule.name}`));
  let stack: { creature: string; count: number; fv: number } = stackFor(
    rng,
    guardTarget(rule.value, rule.ring),
    { ring: rule.ring },
  );
  const c = PRIZE_GUARD_CLASSES.find((x) => x.id === rule.cls);
  if (c !== undefined) {
    stack = raiseStack(seed, stack, c, classFightValue(c, rule.ring));
  }
  if (!before) {
    stack = toughenStack(stack, rule.holds, {
      ring: rule.ring,
    });
  }
  const tier = getCreature(stack.creature).tier;
  const drawn = fitGuard(rng, tier, stack.fv, {
    tame: rule.tame,
    count: stack.count,
  });
  return splitNeutralStack(drawn.count).map((count) => ({
    creature: drawn.creature as CreatureId,
    count,
  }));
}

/** The four matchups of BALANCE.md 16. */
export const MATCHUPS: Readonly<
  Record<string, { army: ArmyKind; guard: GuardRule }>
> = {
  // The weakest guard a start meets: a prize just worth guarding in a
  // start zone (FREE_VALUE.start), within a day of home.
  weakest: {
    army: "start",
    guard: { name: "weakest", value: 1600, ring: 0, holds: "loot", tame: true },
  },
  // A typical mine guard: an Ore Pit a day or two out (past a start's
  // own area: any creature of its tier).
  "mine-bought": {
    army: "bought",
    guard: { name: "mine", value: 1800, ring: 1, holds: "mine", tame: false },
  },
  "mine-alone": {
    army: "start",
    guard: { name: "mine", value: 1800, ring: 1, holds: "mine", tame: false },
  },
  // A Marvel's guard: the Legendary class, a few days out.
  marvel: {
    army: "week6",
    guard: {
      name: "marvel",
      value: 15_000,
      ring: 2,
      holds: "marvel",
      tame: false,
      cls: "legendary",
    },
  },
};

interface Tally {
  games: number;
  wins: number;
  lost: number;
  heroFv: number;
  guardFv: number;
  rounds: number;
}

const policy = (s: BattleState): ReturnType<typeof chooseAiAction> =>
  chooseAiAction(s);

function fight(
  side: Side,
  guard: GameBattleStack[],
  seed: number,
): { won: boolean; lost: number; rounds: number } {
  let state = createBattle(
    engineSetupFromGame(
      gameSetup(
        seed,
        heroSide(side.faction, side.hero, side.stacks, 0),
        guardSide(guard),
      ),
    ),
  ).state;
  let start = 0;
  for (const s of state.stacks)
    if (s.owner === "attacker" && !s.summoned)
      start += s.count * creatureFightValue(s.creature);
  let n = 0;
  while (state.winner === null && n++ < 5000) {
    if (activeStack(state) === undefined) break;
    state = applyAction(state, policy(state)).state;
  }
  let left = 0;
  for (const s of state.stacks)
    if (s.owner === "attacker" && !s.summoned && s.count > 0)
      left += s.count * creatureFightValue(s.creature);
  return {
    won: state.winner === "attacker",
    lost: 1 - left / Math.max(1, start),
    rounds: state.round,
  };
}

function run(
  army: ArmyKind,
  guardOf: (seed: number) => GameBattleStack[],
  seeds: number,
  from: number,
  label: string,
): void {
  const all: Tally = {
    games: 0,
    wins: 0,
    lost: 0,
    heroFv: 0,
    guardFv: 0,
    rounds: 0,
  };
  const pct = (n: number, d: number): string =>
    d === 0 ? "   -" : `${Math.round((100 * n) / d)}%`.padStart(4);
  for (const cls of CLASSES) {
    const row: Tally = { ...all, games: 0, wins: 0, lost: 0 };
    row.heroFv = 0;
    row.guardFv = 0;
    row.rounds = 0;
    const guards: string[] = [];
    for (let i = 0; i < seeds; i++) {
      const seed = from + i;
      const side = armyOf(army, cls.id, seed);
      const guard = guardOf(seed);
      const r = fight(side, guard, seed);
      row.games++;
      row.heroFv += fvOf(side.stacks);
      row.guardFv += fvOf(guard);
      row.rounds += r.rounds;
      if (r.won) row.wins++;
      // The share of the army's fight value lost (a defeat loses it all).
      row.lost += r.won ? r.lost : 1;
      const g = guard[0];
      guards.push(
        `${guard.reduce((t, s) => t + s.count, 0)} ${g?.creature ?? "-"}`,
      );
    }
    for (const k of Object.keys(all) as Array<keyof Tally>) all[k] += row[k];
    console.log(
      `${label.padEnd(12)} ${cls.id.padEnd(14)} army ${String(Math.round(row.heroFv / row.games)).padStart(6)}  guard ${String(Math.round(row.guardFv / row.games)).padStart(6)}  win ${pct(row.wins, row.games)}  lost ${pct(row.lost, row.games)}  rounds ${(row.rounds / row.games).toFixed(1)}  ${guards.join(", ")}`,
    );
  }
  console.log(
    `${label.padEnd(12)} ${"ALL".padEnd(14)} army ${String(Math.round(all.heroFv / all.games)).padStart(6)}  guard ${String(Math.round(all.guardFv / all.games)).padStart(6)}  win ${pct(all.wins, all.games)}  lost ${pct(all.lost, all.games)}  rounds ${(all.rounds / all.games).toFixed(1)}  (${all.games} battles)`,
  );
}

function parseArgs(args: readonly string[]): Map<string, string> {
  const out = new Map<string, string>();
  for (let i = 0; i < args.length; i++) {
    const a = args[i] ?? "";
    if (a.startsWith("--")) out.set(a.slice(2), args[i + 1] ?? "");
  }
  return out;
}

export function main(args: readonly string[]): number {
  const opt = parseArgs(args);
  const seeds = Number(opt.get("seeds") ?? 3);
  const from = Number(opt.get("from") ?? 1000);
  before = opt.has("before");
  if ((opt.get("mode") ?? "report") === "sweep") {
    const army = (opt.get("army") ?? "start") as ArmyKind;
    const tier = opt.get("tier");
    const tame = !opt.has("wild");
    for (const fv of (opt.get("fv") ?? "1800").split(",").map(Number)) {
      run(
        army,
        (seed) => {
          const rng = createRng(deriveSeed(seed, `sweep:${fv}`));
          const t =
            tier !== undefined
              ? Number(tier)
              : getCreature(stackFor(rng, fv, { ring: 0 }).creature).tier;
          const g = fitGuard(rng, t, fv, { tame });
          return splitNeutralStack(g.count).map((count) => ({
            creature: g.creature as CreatureId,
            count,
          }));
        },
        seeds,
        from,
        `${army}@${fv}`,
      );
    }
    return 0;
  }
  const names = (opt.get("matchups") ?? Object.keys(MATCHUPS).join(",")).split(
    ",",
  );
  for (const name of names) {
    const m = MATCHUPS[name];
    if (m === undefined) throw new Error(`no matchup ${name}`);
    run(m.army, (seed) => mapGuard(m.guard, seed), seeds, from, name);
  }
  return 0;
}
