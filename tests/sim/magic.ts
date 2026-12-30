/**
 * What the magic is worth in simulated battles (bead bzc.317;
 * docs/design/BALANCE.md section 22). Part of the simulation tier, never of
 * `npx vitest run`.
 *
 * It plays one part (a slice of battles) at a time and writes a JSON line per
 * battle; tests/sim/pool.mjs bundles it, plays many parts at once and resumes
 * from the files that are there; tests/sim/magic-table.mjs reads them.
 *
 *   --what factions   whole heroes, every pairing of two factions, both sides
 *          spells     a hero with exactly one spell against the same battle
 *                     without it (variant "-"); no other book on the field
 *          shared     the same for the shared schools' spells
 *          double     the same against an army of twice the gold
 *          wonders    a whole hero with one wonder against the same without
 *          creatures  as factions, no heroes, one caster's page taken away
 *   --stage early|mid|late   --hero full|nobook   (factions)
 *   --of <faction>    whose spell, wonder or caster it is
 *   --v <id>          the spell or wonder; "-" plays the battle without
 *   --from 1000 --seeds 4    the block of seeds
 *   --own 1 --foe 1   army budgets times this
 *   --ai v2:early=0   the policy of both sides (battles.ts --a)
 *   --trace           print the battles (with --against <faction>, --as
 *                     attacker|defender to pick one)
 *   --has <faction>   only battles it is in, on either side (factions)
 *   --leans mixed     only battles of a might hero against a magic hero
 *   --lever <name>    changes every hero of one leaning (section 23.4):
 *                     might-stats | might-skills | might-feats takes from
 *                     might heroes what a magic hero has not (their Attack
 *                     and Defense by level, their army skills, their feats);
 *                     magic-second:<war|power>:<n> gives magic heroes one
 *                     more stat every n levels: Attack and Defense in turn,
 *                     or Power
 *   --out <file>      where the lines go (written whole at the end)
 *
 * Every battle is a function of (faction, opponent, side, seed, stage), so two
 * variants of one seed have the same armies and heroes.
 */
import { renameSync, writeFileSync } from "node:fs";
import { crashes, parsePolicy, play } from "./battles.ts";
import type { Played } from "./battles.ts";
import {
  FACTIONS,
  STAGES,
  STAGE_KITS,
  buildArmy,
  buildHero,
  gameSetup,
  heroLessSide,
  heroSide,
  withoutBook,
} from "./armies.ts";
import type { Faction, Stage } from "./armies.ts";
import type {
  BattleSetup,
  BattleSide as GameSide,
} from "../../src/core/game/battle.ts";
import type { HeroState } from "../../src/core/game/types.ts";
import { maxMana } from "../../src/core/game/effects.ts";
import { patternStat } from "../../src/core/game/hero.ts";
import { getHeroClass } from "../../src/data/classes.ts";
import { findSkill } from "../../src/data/skills.ts";
import {
  ARTIFACT_LIST,
  WORN_SLOTS,
  type WornArtifactDef,
} from "../../src/data/artifacts.ts";

/** One battle, seen from the side `f` plays. */
export interface Line {
  readonly f: Faction;
  readonly o: Faction;
  readonly side: "attacker" | "defender";
  readonly seed: number;
  readonly v: string;
  /** The heroes' leanings: own, other. */
  readonly lean: string;
  readonly power: number;
  readonly win: 0 | 1;
  /** Share of the starting fight value left: own, other. */
  readonly left: number;
  readonly foeLeft: number;
  readonly rounds: number;
  readonly limit: 0 | 1;
  readonly illegal: number;
  /** Hero acts in order, own and other ("*": from a scroll). */
  readonly acts: readonly string[];
  readonly foeActs: readonly string[];
}

const worn = ARTIFACT_LIST.filter(
  (a): a is WornArtifactDef => a.kind === "worn",
);
const isTome = (a: WornArtifactDef): boolean =>
  a.effects.some((e) => (e.kind as string) === "knows-faction-spells");

/** Takes the worn artifacts `out` picks off the hero. */
function strip(hero: HeroState, out: (a: WornArtifactDef) => boolean): void {
  hero.worn = hero.worn.map((id) => {
    const def = worn.find((a) => a.id === id);
    return def !== undefined && out(def) ? null : id;
  });
}

/** Army skills (the family of Onslaught and Bulwark). */
const isArmySkill = (id: string): boolean => findSkill(id)?.family === "army";

/** What `--lever` does to a hero of this leaning, in place. */
function pull(hero: HeroState, lean: Lean, lever: string): void {
  if (lean === "might") {
    if (lever === "might-stats") {
      // Attack and Defense as a magic class gains them: 3 in ten levels.
      const cls = getHeroClass(hero.heroClass);
      let kept = 0;
      for (let l = 2; l <= hero.level; l++) {
        const stat = patternStat(cls, l);
        if (stat !== "attack" && stat !== "defense") continue;
        if (kept + 1 <= ((l - 1) * 3) / 10) kept++;
        else hero[stat]--;
      }
    } else if (lever === "might-skills")
      hero.skills = hero.skills.filter((k) => !isArmySkill(k.id));
    else if (lever === "might-feats") hero.feats = [];
  } else if (lever.startsWith("magic-second:")) {
    // One stat more at every n-th level: Attack and Defense in turn, or Power.
    const [, what, every] = lever.split(":");
    const n = Math.floor(hero.level / Number(every));
    if (what === "power") hero.power += n;
    else {
      hero.attack += Math.ceil(n / 2);
      hero.defense += Math.floor(n / 2);
    }
  }
}

type Lean = "might" | "magic";
const leanOf = (bit: number): Lean => (bit % 2 === 0 ? "might" : "magic");

interface Args {
  readonly what: string;
  readonly stage: Stage;
  readonly hero: string;
  readonly v: string;
  readonly own: number;
  readonly foe: number;
  readonly lever: string;
}

/** `f`'s side of the battle (`main`: the side the variant is about). */
function sideOf(
  a: Args,
  f: Faction,
  seed: number,
  lean: Lean,
  owner: number,
  main: boolean,
): { side: GameSide; power: number } {
  const { budget, level, maxTier } = STAGES[a.stage];
  const scale = main ? a.own : a.foe;
  const army = buildArmy(f, Math.round(budget * scale), seed, maxTier);
  if (a.hero === "none")
    return { side: heroLessSide(f, army, owner), power: 0 };
  const hero = buildHero(f, level, seed, lean, STAGE_KITS[a.stage]);
  pull(hero, lean, a.lever);
  if (a.what === "wonders" && main) {
    strip(hero, (d) => d.grade === "wonder");
    const def = worn.find((d) => d.id === a.v);
    if (def !== undefined)
      hero.worn[WORN_SLOTS.findIndex((s) => s === def.slot)] = def.id;
    hero.mana = maxMana(hero);
  } else if (a.what !== "factions" && a.what !== "wonders") {
    // One spell, or none: no scroll, and no tome that lends others.
    strip(hero, isTome);
    withoutBook(hero);
    if (main && a.v !== "-") {
      hero.pages = [a.v];
      hero.mana = maxMana(hero);
    }
  } else if (a.hero === "nobook") withoutBook(hero);
  const side = heroSide(f, hero, army, owner);
  return { side, power: side.hero?.profile?.power ?? 0 };
}

export function main(args: readonly string[]): number {
  const opt = new Map<string, string>();
  args.forEach((k, i) => {
    if (k.startsWith("--")) opt.set(k.slice(2), args[i + 1] ?? "");
  });
  const get = (k: string, d: string): string => opt.get(k) ?? d;
  const a: Args = {
    what: get("what", "factions"),
    stage: get("stage", "mid") as Stage,
    hero: get("hero", "full"),
    v: get("v", "-"),
    own: Number(get("own", "1")),
    foe: Number(get("foe", "1")),
    lever: get("lever", ""),
  };
  const mixed = get("leans", "all") === "mixed";
  const from = Number(get("from", "1000"));
  const seeds = Number(get("seeds", "4"));
  const trace = opt.has("trace");
  const v2 = parsePolicy(get("ai", "v2"));
  const lines: string[] = [];
  let illegal = 0;
  const battle = (
    f: Faction,
    o: Faction,
    side: Line["side"],
    seed: number,
  ): void => {
    // As the report mode of battles.ts: the attacker is seeded with `seed`,
    // the defender with `seed + 7777`; all four leanings within four seeds.
    const att = side === "attacker";
    const la = leanOf(seed);
    const ld = leanOf(seed >> 1);
    const mine = sideOf(
      a,
      f,
      att ? seed : seed + 7777,
      att ? la : ld,
      att ? 1 : 2,
      true,
    );
    const other = sideOf(
      a,
      o,
      att ? seed + 7777 : seed,
      att ? ld : la,
      att ? 2 : 1,
      false,
    );
    const setup: BattleSetup = gameSetup(
      seed,
      (att ? mine : other).side,
      (att ? other : mine).side,
    );
    const r: Played = play(setup, { attacker: v2, defender: v2 }, trace);
    const foe = att ? "defender" : "attacker";
    illegal += r.illegal;
    if (trace)
      console.log(
        `== ${f} ${side} v ${o}, seed ${seed}, ${a.v}: ${r.winner} (${r.reason}), round ${r.rounds}; left ${(r.left[side] / r.start[side]).toFixed(2)} v ${(r.left[foe] / r.start[foe]).toFixed(2)}`,
      );
    const line: Line = {
      f,
      o,
      side,
      seed,
      v: a.v,
      lean: att ? `${la} ${ld}` : `${ld} ${la}`,
      power: mine.power,
      win: r.winner === side ? 1 : 0,
      left: +(r.left[side] / r.start[side]).toFixed(4),
      foeLeft: +(r.left[foe] / r.start[foe]).toFixed(4),
      rounds: r.rounds,
      limit: r.reason === "roundLimit" ? 1 : 0,
      illegal: r.illegal,
      acts: r.acts[side],
      foeActs: r.acts[foe],
    };
    lines.push(JSON.stringify(line));
  };
  const of = opt.get("of") as Faction | undefined;
  const against = opt.get("against");
  const has = opt.get("has");
  const as = opt.get("as");
  for (let seed = from; seed < from + seeds; seed++) {
    if (mixed && leanOf(seed) === leanOf(seed >> 1)) continue;
    for (const f of FACTIONS) {
      if (of !== undefined && f !== of) continue;
      for (const o of FACTIONS) {
        if (o === f || (against !== undefined && o !== against)) continue;
        if (has !== undefined && f !== has && o !== has) continue;
        // In "factions" each ordered pairing once; else `f` on both sides.
        for (const side of a.what === "factions"
          ? (["attacker"] as const)
          : (["attacker", "defender"] as const))
          if (as === undefined || as === side) battle(f, o, side, seed);
      }
    }
  }
  for (const [k, n] of crashes) console.error(`${k} threw ${n} times`);
  const out = opt.get("out");
  if (out !== undefined) {
    writeFileSync(`${out}.part`, `${lines.join("\n")}\n`);
    renameSync(`${out}.part`, out);
  }
  return illegal > 0 || crashes.size > 0 ? 1 : 0;
}
