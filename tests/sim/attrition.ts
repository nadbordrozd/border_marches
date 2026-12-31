/**
 * Attrition against map guards (bead bzc.244, BALANCE.md section 16): a
 * real starting hero (level 1, its class's starting army and pages) or a
 * week 6 hero against a map guard built by the game's own guard rules, the
 * battle AI on both sides (as auto-combat plays it). The simulation tier:
 * never part of `npx vitest run`.
 *
 *   node tests/sim/run.mjs ./tests/sim/attrition.ts [options]
 *
 *   --mode report        the matchups of BALANCE.md 16 and 21 (default)
 *   --mode sweep         one army against guards of the given fight values
 *   --mode classes       prize class guards against week N armies (BALANCE.md 19)
 *   --classes rich,valuable   (classes mode; default: rich, valuable, strong, great)
 *   --weeks 1,2,3        (classes mode; default: each class's week and the one after)
 *   --class-weeks 3.5    (classes mode) a trial strength in recruit weeks
 *   --ring 2             (classes mode) the guard's ring
 *   --matchups weakest,mine-bought,mine-alone,mine-week1,mine-week2,marvel,marvel-week7   (report mode)
 *   --army start|bought|week1..week5|week6|week7   (sweep mode)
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
 * - `week7` (bead bzc.261): the same at {@link WEEK7_BUDGET} gold under a
 *   level {@link WEEK7_LEVEL} hero, half way from week 6 to week 8.
 * - `week1` to `week5` (bead bzc.250): the army on day 4 of week N, the
 *   middle of the week: the class's starting army and every creature the
 *   dwelling ledger's normal player (tests/sim/dwelling-ledger.ts: one
 *   building a day, recruits all it can afford, top tier first, 3000 gold
 *   a week for the rest of the town) has bought by then at current
 *   prices, under a hero of {@link WEEK_LEVEL} with the early stage's kit
 *   (the mid stage's from week 4); no losses carried.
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
import { ledgerRecruits } from "./dwelling-ledger.ts";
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
/** A week 7 army (bead bzc.261): half way from week 6 to week 8 (80,000, 18). */
export const WEEK7_BUDGET = 67_500;
export const WEEK7_LEVEL = 16;

type WeekKind = "week1" | "week2" | "week3" | "week4" | "week5";
export type ArmyKind = "start" | "bought" | WeekKind | "week6" | "week7";

/**
 * A week N army's hero level (bead bzc.250): the middle of the week on
 * ECONOMY.md 9's XP estimate (levels 4, 6, 9, 11 and about 14 at the ends
 * of weeks 1 to 5), which BALANCE.md 19.4 re-checked under attrition.
 */
export const WEEK_LEVEL: Readonly<Record<WeekKind, number>> = {
  week1: 2,
  week2: 5,
  week3: 7,
  week4: 10,
  week5: 12,
};

const weekOf = (kind: ArmyKind): number | undefined =>
  kind in WEEK_LEVEL ? Number(kind.slice(4)) : undefined;

export interface Side {
  faction: Faction;
  label: string;
  hero: ReturnType<typeof newHeroState>;
  stacks: GameBattleStack[];
}

/** Every hero class: two per faction (might and magic). */
export const CLASSES = Object.values(HERO_CLASSES).filter((c) =>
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

/** The army of `kind` for a hero class (see the file comment). */
export function armyOf(kind: ArmyKind, classId: string, seed: number): Side {
  const cls = getHeroClass(classId);
  const faction = cls.faction as Faction;
  if (kind === "week6" || kind === "week7") {
    const late = kind === "week7";
    const hero = buildHero(
      faction,
      late ? WEEK7_LEVEL : WEEK6_LEVEL,
      seed,
      cls.leaning === "magic" ? "magic" : "might",
      STAGE_KITS.mid,
    );
    return {
      faction,
      label: cls.id,
      hero,
      stacks: buildArmy(faction, late ? WEEK7_BUDGET : WEEK6_BUDGET, seed),
    };
  }
  const week = weekOf(kind);
  if (week !== undefined) {
    const hero = buildHero(
      faction,
      WEEK_LEVEL[kind as WeekKind],
      seed,
      cls.leaning === "magic" ? "magic" : "might",
      week >= 4 ? STAGE_KITS.mid : STAGE_KITS.early,
    );
    const stacks: GameBattleStack[] = [];
    for (const s of cls.startingArmy) addStack(stacks, s.creature, s.count);
    const bought = ledgerRecruits(faction, "normal", 7 * (week - 1) + 4);
    for (const c of rosterOf(faction)) {
      const n = bought.get(c.id) ?? 0;
      if (n > 0) addStack(stacks, c.id as CreatureId, n);
    }
    return { faction, label: cls.id, hero, stacks };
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
  /**
   * As fortify raises a classed guard (bead bzc.250): its own jitter round
   * the 8.3 target is kept (0.9-1.12), and a classed guard that holds no
   * Legendary artifact is not toughened. The Marvel matchup leaves both
   * out, as sections 16-18 measured it.
   */
  asFortify?: boolean;
  /** The class's strength in recruit weeks, if not the data's (a trial). */
  weeks?: number;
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
  const found = PRIZE_GUARD_CLASSES.find((x) => x.id === rule.cls);
  const c =
    found !== undefined && rule.weeks !== undefined
      ? { ...found, weeks: rule.weeks }
      : found;
  const fortified = rule.asFortify === true;
  if (c !== undefined) {
    const target = guardTarget(rule.value, rule.ring);
    const jitter = fortified
      ? Math.min(1.12, Math.max(0.9, stack.fv / target))
      : 1;
    stack = raiseStack(seed, stack, c, classFightValue(c, rule.ring) * jitter);
  }
  const classed = c !== undefined && rule.holds !== "marvel";
  if (!before && !(fortified && classed)) {
    stack = toughenStack(stack, rule.holds, {
      ring: rule.ring,
    });
  }
  const tier = getCreature(stack.creature).tier;
  const drawn = fitGuard(rng, tier, stack.fv, { tame: rule.tame });
  return splitNeutralStack(drawn.count).map((count) => ({
    creature: drawn.creature as CreatureId,
    count,
  }));
}

const MARVEL_GUARD: GuardRule = {
  name: "marvel",
  value: 15_000,
  ring: 2,
  holds: "marvel",
  tame: false,
  cls: "legendary",
};

/**
 * The week each prize class is meant for (bead bzc.250, MAP_COMPOSITION
 * 11.1's "who takes it"). Bead bzc.261 (BALANCE.md 21): the week N + 1
 * army beats it losing 20-35% of its fight value, the week N army is
 * mauled or beaten (bead bzc.250 had it a week earlier).
 */
export const CLASS_WEEK: Readonly<Record<string, number>> = {
  rich: 2,
  valuable: 3,
  strong: 4,
  great: 5,
};

/**
 * The four matchups of BALANCE.md 16, and bead bzc.261's (BALANCE.md 21):
 * a mine against week 1 and week 2 armies, a Marvel against week 7's.
 */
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
  // Bead bzc.261: a mine needs the start and about two weeks of recruits.
  "mine-week1": {
    army: "week1",
    guard: { name: "mine", value: 1800, ring: 1, holds: "mine", tame: false },
  },
  "mine-week2": {
    army: "week2",
    guard: { name: "mine", value: 1800, ring: 1, holds: "mine", tame: false },
  },
  // A Marvel's guard: the Legendary class, a few days out.
  marvel: {
    army: "week6",
    guard: MARVEL_GUARD,
  },
  "marvel-week7": {
    army: "week7",
    guard: MARVEL_GUARD,
  },
};

interface Tally {
  games: number;
  wins: number;
  lost: number;
  heroFv: number;
  guardFv: number;
  rounds: number;
  /** Experience won: the guard's health (all of it dies in a win). */
  xp: number;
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
    xp: 0,
  };
  const pct = (n: number, d: number): string =>
    d === 0 ? "   -" : `${Math.round((100 * n) / d)}%`.padStart(4);
  for (const cls of CLASSES) {
    const row: Tally = { ...all, games: 0, wins: 0, lost: 0 };
    row.heroFv = 0;
    row.guardFv = 0;
    row.rounds = 0;
    row.xp = 0;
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
      if (r.won) {
        row.wins++;
        row.xp += guard.reduce(
          (t, s) => t + s.count * CREATURES[s.creature].hp,
          0,
        );
      }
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
    `${label.padEnd(12)} ${"ALL".padEnd(14)} army ${String(Math.round(all.heroFv / all.games)).padStart(6)}  guard ${String(Math.round(all.guardFv / all.games)).padStart(6)}  win ${pct(all.wins, all.games)}  lost ${pct(all.lost, all.games)}  rounds ${(all.rounds / all.games).toFixed(1)}  xp ${all.wins === 0 ? "-" : Math.round(all.xp / all.wins)}  (${all.games} battles)`,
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
  if (opt.get("mode") === "classes") {
    const ids = (opt.get("classes") ?? Object.keys(CLASS_WEEK).join(",")).split(
      ",",
    );
    for (const id of ids) {
      const meant = CLASS_WEEK[id];
      const c = PRIZE_GUARD_CLASSES.find((x) => x.id === id);
      if (meant === undefined || c === undefined)
        throw new Error(`no class ${id}`);
      const weeks = (opt.get("weeks") ?? `${meant},${meant + 1}`)
        .split(",")
        .map(Number);
      const ring = Number(opt.get("ring") ?? 2);
      // A prize in the middle of the class's band.
      const next = PRIZE_GUARD_CLASSES[PRIZE_GUARD_CLASSES.indexOf(c) + 1];
      const value = Math.round(
        (c.minValue + (next?.minValue ?? c.minValue * 1.4)) / 2,
      );
      const rule: GuardRule = {
        name: `class-${id}`,
        value,
        ring,
        holds: "treasure",
        tame: false,
        cls: id,
        asFortify: true,
        ...(opt.has("class-weeks")
          ? { weeks: Number(opt.get("class-weeks")) }
          : {}),
      };
      for (const w of weeks) {
        const army = `week${w}` as ArmyKind;
        run(army, (seed) => mapGuard(rule, seed), seeds, from, `${id}@w${w}`);
      }
    }
    return 0;
  }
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
