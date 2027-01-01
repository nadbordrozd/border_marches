/**
 * How well a fight's price is foretold (bead bzc.321.28): single battles of
 * a faction's army against a map guard, each fought for real as Quick combat
 * fights it (the battle AI's full mode, the battle's own seed), beside what
 * each way of guessing says beforehand. The simulation tier: never part of
 * `npx vitest run`.
 *
 *   node tests/sim/run.mjs ./tests/sim/fight-price.ts [options]
 *
 *   --from 1             the first seed (guards, heroes, fields)
 *   --armies start,bought,week2,week4,week6
 *   --ratios 0.35,0.6,0.85   the guard's fight value over the army's
 *   --guards rigger:34,wolf-rider:70   these guards instead, in turn
 *   --classes 0,1        which hero classes (all twelve by default)
 *   --save file.json     also the fights of the player review's save
 *   --json file          the rows
 */
import { readFileSync, writeFileSync } from "node:fs";
import {
  createBattleResolver,
  engineSetupFromGame,
  gameResultFromEngine,
  runAutoBattle,
} from "../../src/core/battle/index.ts";
import type {
  BattleResolver,
  BattleSetup,
} from "../../src/core/game/battle.ts";
import { battleAftermath } from "../../src/core/game/aftermath.ts";
import { battleSetup } from "../../src/core/game/battle.ts";
import { fightPrice } from "../../src/core/game/fight-price.ts";
import { splitNeutralStack } from "../../src/core/game/progression.ts";
import type { GameState, HeroState } from "../../src/core/game/index.ts";
import { FightOracle, sidePower, stackFv } from "../../src/core/ai/strength.ts";
import { deriveSeed } from "../../src/core/rng.ts";
import { priceOdds } from "../../src/ui/fight-odds.ts";
import { battleOdds } from "../../src/ui/hints.ts";
import type { CreatureId } from "../../src/data/types.ts";
import { CLASSES, armyOf } from "./attrition.ts";
import type { ArmyKind } from "./attrition.ts";
import { armyFightValue, buildMapGuard, gameSetup } from "./armies.ts";
import { guardSide, heroSide } from "./armies.ts";

interface Case {
  readonly name: string;
  readonly hero: HeroState;
  readonly setup: BattleSetup;
}

interface Outcome {
  readonly win: boolean;
  readonly loss: number;
  /** CPU time of the call. */
  readonly ms: number;
}

/** What the core estimator says with this resolver. */
function priced(setup: BattleSetup, resolver: BattleResolver): Outcome {
  const before = process.cpuUsage();
  const { win, lossShare } = fightPrice([setup], resolver);
  const { user, system } = process.cpuUsage(before);
  return { win, loss: lossShare, ms: (user + system) / 1000 };
}

/** What the battle costs when Quick combat fights it. */
function fought(setup: BattleSetup): Outcome {
  const { result } = runAutoBattle(engineSetupFromGame(setup));
  const r = gameResultFromEngine(setup, result);
  const own = armyFightValue(setup.attacker.stacks);
  const back = battleAftermath(setup, r)?.back ?? [];
  let left = 0;
  setup.attacker.stacks.forEach((s, i) => {
    left += stackFv(s.creature, (r.attacker[i] ?? 0) + (back[i] ?? 0));
  });
  const win = r.winner === "attacker";
  return { win, loss: win ? 1 - left / own : 1, ms: 0 };
}

const WEEK: Readonly<Record<string, number>> = {
  start: 0,
  bought: 0,
  week1: 1,
  week2: 1,
  week3: 2,
  week4: 2,
  week5: 3,
  week6: 3,
};

function cases(opt: ReadonlyMap<string, string>): Case[] {
  const out: Case[] = [];
  const from = Number(opt.get("from") ?? "1");
  const armies = (opt.get("armies") ?? "start,bought,week2,week4,week6").split(
    ",",
  ) as ArmyKind[];
  const ratios = (opt.get("ratios") ?? "0.35,0.6,0.85").split(",").map(Number);
  const named = opt.get("guards")?.split(",");
  const only = opt.get("classes")?.split(",").map(Number);
  let seed = from;
  CLASSES.forEach((cls, i) => {
    if (only !== undefined && !only.includes(i)) return;
    armies.forEach((kind) => {
      const side = armyOf(kind, cls.id, seed);
      const ratio = ratios[seed % ratios.length] ?? 0.6;
      const fv = armyFightValue(side.stacks) * ratio;
      const [who, many] = named?.[seed % named.length]?.split(":") ?? [];
      const guard =
        who === undefined
          ? buildMapGuard(fv, seed, WEEK[kind] ?? 1)
          : splitNeutralStack(Number(many)).map((count) => ({
              creature: who as CreatureId,
              count,
            }));
      out.push({
        name: `${cls.id} ${kind} v ${guard.reduce((n, s) => n + s.count, 0)} ${guard[0]?.creature ?? "?"}`,
        hero: {
          ...side.hero,
          army: side.stacks.map((s) => ({ ...s })),
        },
        setup: gameSetup(
          deriveSeed(seed, "field"),
          heroSide(side.faction, side.hero, side.stacks, 0),
          guardSide(guard),
        ),
      });
      seed += 1;
    });
  });
  const save = opt.get("save");
  if (save !== undefined) {
    const state = (
      JSON.parse(readFileSync(save, "utf8")) as { state: GameState }
    ).state;
    const hero = state.heroes.find((h) => h.id === "hero-0") as HeroState;
    const armies: Array<[string, number]>[] = [
      [
        ["squire", 27],
        ["man-at-arms", 13],
        ["longbowman", 9],
      ],
      [
        ["squire", 45],
        ["man-at-arms", 20],
        ["longbowman", 20],
      ],
    ];
    const foes: Array<[string, number]> = [
      ["rigger", 34],
      ["gumshoe", 27],
      ["ghoul", 41],
      ["loan-shark", 32],
      ["groundskeeper", 11],
      ["winder", 49],
      ["orc-brute", 44],
    ];
    const monster = Object.values(state.monsters)[0];
    if (monster === undefined) throw new Error("no monster");
    for (const [k, army] of armies.entries())
      for (const [creature, count] of foes) {
        const me: HeroState = {
          ...hero,
          army: army.map(([c, n]) => ({
            creature: c as CreatureId,
            count: n,
          })),
        };
        const s: GameState = {
          ...state,
          heroes: state.heroes.map((h) => (h.id === me.id ? me : h)),
          monsters: {
            ...state.monsters,
            [monster.id]: {
              ...monster,
              creature: creature as CreatureId,
              count,
            },
          },
          pendingBattle: {
            kind: "monster",
            objectId: monster.id,
            heroId: me.id,
          },
        };
        const setup = battleSetup(s);
        if (setup !== null)
          out.push({
            name: `save army ${k + 1} v ${count} ${creature}`,
            hero: me,
            setup,
          });
      }
  }
  return out;
}

export function main(args: readonly string[]): number {
  const opt = new Map<string, string>();
  for (let i = 0; i < args.length; i += 2)
    opt.set((args[i] ?? "").replace(/^--/, ""), args[i + 1] ?? "");
  const full = createBattleResolver({ ai: "full" });
  const fast = createBattleResolver();
  const rows = cases(opt).map((c) => {
    const guess = new FightOracle(null).estimateSetup(c.setup);
    const other = { ...c.setup, seed: deriveSeed(c.setup.seed, "ai", "a") };
    const row = {
      name: c.name,
      word: battleOdds(c.hero, c.setup.defender.stacks).odds,
      ratio: sidePower(c.setup.attacker) / sidePower(c.setup.defender),
      real: fought(c.setup),
      // The interface's price; the computer's; that on another field; and
      // the computer's quick guess from fight values.
      full: priced(c.setup, full),
      fast: priced(c.setup, fast),
      otherField: priced(other, full),
      guess: { win: guess.win, loss: guess.lossShare, ms: 0 },
    };
    const p = (x: Outcome): string =>
      `${x.win ? "won " : "LOST"} ${String(Math.round(x.loss * 100)).padStart(3)}%`;
    console.log(
      [
        `${row.name.padEnd(46)} ${row.word.padEnd(6)} ${row.ratio.toFixed(2)}`,
        `real ${p(row.real)}`,
        `price ${p(row.full)} ${row.full.ms.toFixed(0)} ms`,
        `fast ${p(row.fast)} ${row.fast.ms.toFixed(0)} ms`,
        `other field ${p(row.otherField)}`,
        `guess ${p(row.guess)}`,
      ].join(" | "),
    );
    return row;
  });
  const mid = (xs: readonly number[], q = 0.5): number =>
    [...xs].sort((a, b) => a - b)[
      Math.min(xs.length - 1, Math.floor(xs.length * q))
    ] ?? 0;
  for (const k of ["guess", "full", "fast", "otherField"] as const) {
    const d = rows.map((r) => Math.abs(r[k].loss - r.real.loss) * 100);
    const ms = rows.map((r) => r[k].ms);
    console.log(
      `${k.padEnd(10)} ${(d.reduce((a, b) => a + b, 0) / d.length).toFixed(1)} points off on average, ${d.filter((x) => x > 15).length} of ${d.length} by more than 15, ${rows.filter((r) => r[k].win !== r.real.win).length} wrong winners; CPU median ${mid(ms).toFixed(0)}, 95% ${mid(ms, 0.95).toFixed(0)}, most ${Math.max(...ms).toFixed(0)} ms`,
    );
  }
  const spread = (of: (r: (typeof rows)[number]) => string): void => {
    for (const word of ["easy", "likely", "even", "risky", "deadly"]) {
      const of1 = rows.filter((r) => of(r) === word);
      if (of1.length === 0) continue;
      const l = of1.map((r) => Math.round(r.real.loss * 100));
      console.log(
        `  ${word.padEnd(6)} ${String(of1.length).padStart(3)} fights: cost ${Math.min(...l)} to ${Math.max(...l)}%, median ${mid(l)}%, lost ${of1.filter((r) => !r.real.win).length}`,
      );
    }
  };
  console.log("The word by fight value, and what the fights cost:");
  spread((r) => r.word);
  console.log("The word by price:");
  spread((r) =>
    priceOdds({
      win: r.full.win,
      lossShare: r.full.loss,
      lost: [],
      lossFv: 0,
      mana: 0,
      scrolls: [],
      rounds: 0,
    }),
  );
  const out = opt.get("json");
  if (out !== undefined) writeFileSync(out, JSON.stringify(rows, null, 1));
  return 0;
}
