/**
 * What the starts' first fights cost (beads bzc.325.4 and bzc.321.20,
 * MAP_COMPOSITION.md section 20.5): single battles of every hero class
 * against each creature a first fight may be, at each given strength, by the
 * engine and the battle AI Quick combat uses. The simulation tier: never
 * part of `npx vitest run`.
 *
 *   node tests/sim/run.mjs ./tests/sim/first-fights.ts [options]
 *
 *   --weeks 0.65,0.8     guard strengths in recruit weeks (default: the
 *                        config's first fights)
 *   --tiers 1,2,3        creature tiers (default 1, 2 and 3)
 *   --army start,recruits   (default both)
 *   --seeds 2            battlefields a pairing
 *   --by creature|class  rows (default creature)
 *   --chain 1            the config's fights one after another, with what the
 *                        one before left: what the whole first days cost
 *   --classes a,b        only these hero classes
 *
 * Armies: `start` is the class's own at level 1 with its pages; `recruits`
 * adds the town's militia and all its dwellings hold on day 1.
 */
import {
  runAutoBattle,
  engineSetupFromGame,
} from "../../src/core/battle/index.ts";
import { creatureFightValue } from "../../src/core/battle/index.ts";
import { registerSpells } from "../../src/core/magic/index.ts";
import type { BattleStack } from "../../src/core/game/battle.ts";
import { maxMana } from "../../src/core/game/effects.ts";
import type { HeroState } from "../../src/core/game/index.ts";
import {
  newFactionTown,
  startingMilitia,
} from "../../src/core/game/newGame.ts";
import { newHeroState } from "../../src/core/game/players.ts";
import { splitNeutralStack } from "../../src/core/game/progression.ts";
import { DEFAULT_GEN_CONFIG } from "../../src/core/map/gen/config.ts";
import { HERO_CLASSES, NAMED_HEROES } from "../../src/data/classes.ts";
import { getCreature } from "../../src/data/creatures.ts";
import { recruitWeek } from "../../src/data/guardClasses.ts";
import { guardCandidates, guardCount } from "../../src/data/guardPool.ts";
import type { CreatureDef, CreatureId } from "../../src/data/types.ts";
import { gameSetup, guardSide, heroSide } from "./armies.ts";
import type { Faction } from "./armies.ts";

registerSpells();

type ArmyKind = "start" | "recruits";

interface Side {
  faction: Faction;
  hero: HeroState;
  stacks: BattleStack[];
}

const CLASSES = Object.values(HERO_CLASSES);

function sideOf(classId: string, kind: ArmyKind): Side {
  const def = NAMED_HEROES.find((h) => h.heroClass === classId);
  const cls = CLASSES.find((c) => c.id === classId);
  if (def === undefined || cls === undefined) throw new Error(classId);
  const hero = newHeroState(`sim-${classId}`, def, 0, 0, 0);
  hero.mana = maxMana(hero);
  const stacks: BattleStack[] = [];
  const add = (creature: CreatureId, count: number): void => {
    if (count <= 0) return;
    const same = stacks.find((s) => s.creature === creature);
    if (same !== undefined) same.count += count;
    else stacks.push({ creature, count });
  };
  for (const s of cls.startingArmy) add(s.creature, s.count);
  if (kind === "recruits") {
    const town = newFactionTown("t", cls.faction, 0, "t");
    for (const s of startingMilitia(town)) add(s.creature, s.count);
    for (const [c, d] of Object.entries(town.dwellings))
      add(c as CreatureId, d?.available ?? 0);
  }
  return { faction: cls.faction as Faction, hero, stacks };
}

const fvOf = (stacks: readonly BattleStack[]): number =>
  stacks.reduce(
    (t, s) => t + s.count * creatureFightValue(getCreature(s.creature)),
    0,
  );

/** The guard of `weeks` strength as the map makes it (guard-roll.ts). */
const guardOf = (def: CreatureDef, weeks: number): number =>
  guardCount(
    def,
    Math.max(1, Math.round((weeks * recruitWeek()) / def.fightValue)),
  );

function fight(
  side: Side,
  def: CreatureDef,
  count: number,
  seed: number,
): { won: boolean; left: BattleStack[]; lost: number } {
  const guard = splitNeutralStack(count).map((n) => ({
    creature: def.id as CreatureId,
    count: n,
  }));
  const { result } = runAutoBattle(
    engineSetupFromGame(
      gameSetup(
        seed,
        heroSide(side.faction, side.hero, side.stacks, 0),
        guardSide(guard),
      ),
    ),
  );
  const won = result.winner === "attacker";
  const left = won
    ? result.stacks
        .filter((s) => s.side === "attacker" && s.count > 0)
        .map((s) => ({ creature: s.creatureId as CreatureId, count: s.count }))
    : [];
  return { won, left, lost: 1 - fvOf(left) / fvOf(side.stacks) };
}

const pct = (n: number): string => `${Math.round(100 * n)}%`;
const mean = (xs: readonly number[]): number =>
  xs.reduce((a, b) => a + b, 0) / Math.max(1, xs.length);

export function main(args: readonly string[]): number {
  const opt = (name: string, or: string): string => {
    const i = args.indexOf(`--${name}`);
    return i >= 0 ? (args[i + 1] ?? or) : or;
  };
  const config = DEFAULT_GEN_CONFIG.litter.firstFights;
  const nums = (s: string): number[] => s.split(",").map(Number);
  const seeds = Number(opt("seeds", "2"));
  const only = opt("classes", CLASSES.map((c) => c.id).join(",")).split(",");
  const gentle = (tier: number): CreatureDef[] =>
    guardCandidates(tier, { gentle: true });

  if (opt("chain", "") !== "") {
    console.log(
      "| class | army value | " +
        config.map((f, i) => `after ${i + 1} (${f.weeks})`).join(" | ") +
        " | runs that lost a fight |",
    );
    console.log(`|---|---|${config.map(() => "---|").join("")}---|`);
    for (const id of only) {
      const at: number[][] = config.map(() => []);
      let beaten = 0;
      const start = sideOf(id, "recruits");
      const full = fvOf(start.stacks);
      for (let seed = 1; seed <= seeds; seed++) {
        const side = { ...start, stacks: [...start.stacks] };
        let lostOne = false;
        config.forEach((f, i) => {
          if (lostOne) {
            at[i]?.push(0);
            return;
          }
          const pool = f.tiers.flatMap(gentle);
          const def = pool[(seed * 7 + i * 5) % pool.length] as CreatureDef;
          const r = fight(side, def, guardOf(def, f.weeks), seed * 10 + i);
          if (!r.won) lostOne = true;
          side.stacks = r.left;
          at[i]?.push(fvOf(r.left) / full);
        });
        if (lostOne) beaten++;
      }
      console.log(
        `| ${id} | ${Math.round(full)} | ${at.map((xs) => pct(mean(xs))).join(" | ")} | ${beaten} of ${seeds} |`,
      );
    }
    return 0;
  }

  const weeks = nums(opt("weeks", config.map((f) => f.weeks).join(",")));
  const armies = opt("army", "start,recruits").split(",") as ArmyKind[];
  const pool = nums(opt("tiers", "1,2,3")).flatMap(gentle);
  const byClass = opt("by", "creature") === "class";
  interface Hit {
    row: string;
    col: string;
    won: boolean;
    lost: number;
  }
  const hits: Hit[] = [];
  const cols = weeks.flatMap((w) => armies.map((a) => `${a} v ${w}`));
  for (const w of weeks)
    for (const a of armies)
      for (const id of only) {
        const side = sideOf(id, a);
        for (const def of pool)
          for (let seed = 1; seed <= seeds; seed++) {
            const r = fight(side, def, guardOf(def, w), seed);
            const row = byClass
              ? id
              : `${def.plural} (${def.tier}): ${weeks.map((x) => guardOf(def, x)).join(", ")}`;
            hits.push({ row, col: `${a} v ${w}`, won: r.won, lost: r.lost });
          }
      }
  console.log(
    `${hits.length} battles; each cell: won, mean share of the army's fight value lost when won, worst share lost`,
  );
  console.log(`| | ${cols.join(" | ")} |`);
  console.log(`|---|${cols.map(() => "---|").join("")}`);
  const line = (name: string, list: readonly Hit[]): void => {
    console.log(
      `| ${name} | ${cols
        .map((c) => {
          const at = list.filter((h) => h.col === c);
          const won = at.filter((h) => h.won);
          return `${pct(won.length / Math.max(1, at.length))}, ${pct(mean(won.map((h) => h.lost)))}, ${pct(Math.max(0, ...at.map((h) => h.lost)))}`;
        })
        .join(" | ")} |`,
    );
  };
  for (const row of [...new Set(hits.map((h) => h.row))])
    line(
      row,
      hits.filter((h) => h.row === row),
    );
  line("all", hits);
  return 0;
}
