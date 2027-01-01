/**
 * The counts of the starts' first fights (bead bzc.325.5,
 * MAP_COMPOSITION.md section 20.8): single quick battles of a full day 1
 * army (tests/day-one.ts) against each creature a first fight may be, priced
 * as the game prices a fight (fight-price.ts). The simulation tier: never
 * part of `npx vitest run`.
 *
 *   node tests/sim/run.mjs ./tests/sim/first-fight-counts.ts [options]
 *
 *   --mode check   (default) what each faction loses to each of its first
 *                  fights: at the generator's strength, and at the table's
 *                  counts. About a minute for one field.
 *   --mode fit     works the table of src/data/firstFights.ts out anew and
 *                  prints it. About ten minutes.
 *   --army day1    or `free`: the hero's own and the town's militia, nothing
 *                  bought
 *   --fields 1     (check) battles of each pairing, each on another field
 *                  with another hero
 *   --jobs 4       processes
 *   --json file    the battles
 *   --from file    the battles of an earlier run, not fought again
 */
import { spawn } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createBattleResolver } from "../../src/core/battle/index.ts";
import { registerSpells } from "../../src/core/magic/index.ts";
import { DEFAULT_GEN_CONFIG } from "../../src/core/map/gen/config.ts";
import { HERO_CLASSES } from "../../src/data/classes.ts";
import { firstFightCount } from "../../src/data/firstFights.ts";
import { recruitWeek } from "../../src/data/guardClasses.ts";
import { guardCandidates } from "../../src/data/guardPool.ts";
import { HERO_ROSTER } from "../../src/data/players.ts";
import type { CreatureDef, FactionId } from "../../src/data/types.ts";
import { dayOne, freeArmy, priceAgainst } from "../day-one.ts";

registerSpells();

const FIGHTS = DEFAULT_GEN_CONFIG.litter.firstFights;
const CLASSES = Object.values(HERO_CLASSES);
const FACTIONS = [...new Set(CLASSES.map((c) => c.faction))];
/** What each fight should cost a day 1 army: a tenth over the three. */
const WANT = [0.08, 0.11, 0.14] as const;
/** And what its dearest quarter of battles may cost on average. */
const MOST = 0.2;
/** The strengths tried for the table, in recruit weeks. */
const TRIED = [0.6, 0.75, 0.9, 1.05, 1.2, 1.35, 1.5, 1.7, 1.9];
/** Heroes a class at each. */
const HEROES = 4;

const gentle = (tiers: readonly number[]): CreatureDef[] =>
  tiers.flatMap((t) => guardCandidates(t, { gentle: true }));
const countAt = (c: CreatureDef, weeks: number): number =>
  Math.max(1, Math.round((weeks * recruitWeek()) / c.fightValue));

interface Job {
  faction: FactionId;
  heroClass: string;
  hero: number;
  creature: CreatureDef["id"];
  count: number;
  /** A fight's place, or -1 in a fit. */
  rank: number;
  when: "before" | "after";
}
interface Row extends Job {
  win: boolean;
  loss: number;
}

function jobs(mode: string, fields: number): Job[] {
  const out: Job[] = [];
  for (const faction of FACTIONS) {
    const own = CLASSES.filter((c) => c.faction === faction);
    if (mode === "fit") {
      for (const c of gentle([...new Set(FIGHTS.flatMap((f) => f.tiers))]))
        for (const w of TRIED)
          for (const cls of own)
            for (let hero = 0; hero < HEROES; hero++)
              out.push({
                faction,
                heroClass: cls.id,
                hero,
                creature: c.id,
                count: countAt(c, w),
                rank: -1,
                when: "after",
              });
      continue;
    }
    FIGHTS.forEach((f, rank) =>
      gentle(f.tiers).forEach((c, i) => {
        const was = countAt(c, f.weeks);
        const now = firstFightCount(faction, c.id, rank) ?? was;
        for (let field = 0; field < fields; field++) {
          // The two classes take turns.
          const cls = own[(i + rank + field) % own.length];
          if (cls === undefined) return;
          for (const [when, count] of [
            ["before", was],
            ["after", now],
          ] as const)
            out.push({
              faction,
              heroClass: cls.id,
              hero: (i + (field >> 1)) % HEROES,
              creature: c.id,
              count,
              rank,
              when,
            });
        }
      }),
    );
  }
  return out;
}

const pct = (n: number): string => `${Math.round(100 * n)}%`;
const mean = (xs: readonly number[]): number =>
  xs.reduce((a, b) => a + b, 0) / Math.max(1, xs.length);

/**
 * The losses at rising strengths made to rise (pool adjacent violators),
 * then the strength at which they reach `want`.
 */
function strengthFor(
  points: ReadonlyArray<{ count: number; loss: number }>,
  want: number,
): number {
  const pools: Array<{ counts: number[]; losses: number[] }> = [];
  for (const p of points) {
    pools.push({ counts: [p.count], losses: [p.loss] });
    for (;;) {
      const b = pools.at(-1);
      const a = pools.at(-2);
      if (a === undefined || b === undefined) break;
      if (mean(a.losses) <= mean(b.losses)) break;
      a.counts.push(...b.counts);
      a.losses.push(...b.losses);
      pools.pop();
    }
  }
  const line = pools.map((p) => ({ n: mean(p.counts), loss: mean(p.losses) }));
  const k = line.findIndex((p) => p.loss >= want);
  const hi = line[k];
  const lo = line[k - 1];
  if (hi === undefined) return line.at(-1)?.n ?? 1;
  if (lo === undefined) return hi.n;
  return lo.n + ((want - lo.loss) / (hi.loss - lo.loss)) * (hi.n - lo.n);
}

function printTable(rows: readonly Row[]): void {
  for (const faction of FACTIONS) {
    console.log(`  ${faction.includes("-") ? `"${faction}"` : faction}: {`);
    for (const c of gentle([1, 2, 3])) {
      const own = rows.filter(
        (r) => r.faction === faction && r.creature === c.id,
      );
      const points = [...new Set(own.map((r) => r.count))]
        .sort((a, b) => a - b)
        .map((count) => {
          const losses = own
            .filter((r) => r.count === count)
            .map((r) => r.loss)
            .sort((a, b) => b - a);
          const dear = losses.slice(0, Math.ceil(losses.length / 4));
          return { count, loss: mean(losses), dear: mean(dear) };
        });
      const most = strengthFor(
        points.map((p) => ({ count: p.count, loss: p.dear })),
        MOST,
      );
      const at = FIGHTS.map((f, rank) =>
        f.tiers.includes(c.tier)
          ? String(
              Math.round(
                Math.min(most, strengthFor(points, WANT[rank] ?? 0.1)),
              ),
            )
          : "null",
      );
      const key = c.id.includes("-") ? `"${c.id}"` : c.id;
      console.log(`    ${key}: [${at.join(", ")}],`);
    }
    console.log("  },");
  }
}

function printCheck(rows: readonly Row[]): void {
  const cell = (list: readonly Row[]): string => {
    const lost = list.filter((r) => !r.win).length;
    const losses = list.map((r) => r.loss);
    return `${pct(mean(losses))} (${pct(Math.min(...losses))}-${pct(Math.max(...losses))})${lost > 0 ? `, ${lost} of ${list.length} lost` : ""}`;
  };
  const cols = (["before", "after"] as const).flatMap((when) =>
    FIGHTS.map((_, rank) => ({ when, rank })),
  );
  console.log(
    `${rows.length} battles; share of the army's fight value lost: mean (least-most)`,
  );
  console.log(
    `| faction | ${cols.map((c) => `${c.when}: fight ${c.rank + 1}`).join(" | ")} |`,
  );
  console.log(`|---|${cols.map(() => "---|").join("")}`);
  for (const f of [...FACTIONS, "all"])
    console.log(
      `| ${f} | ${cols
        .map(({ when, rank }) =>
          cell(
            rows.filter(
              (r) =>
                (f === "all" || r.faction === f) &&
                r.when === when &&
                r.rank === rank,
            ),
          ),
        )
        .join(" | ")} |`,
    );
  const now = rows.filter((r) => r.when === "after");
  const inside = now.filter((r) => r.win && r.loss >= 0.05 && r.loss <= 0.2);
  console.log(
    `after: ${inside.length} of ${now.length} cost 5 to 20%; the dearest:`,
  );
  for (const r of [...now].sort((a, b) => b.loss - a.loss).slice(0, 8))
    console.log(
      `  ${r.heroClass} v ${r.count} ${r.creature} (fight ${r.rank + 1}): ${pct(r.loss)}`,
    );
}

export async function main(args: readonly string[]): Promise<number> {
  const opt = (name: string, or: string): string => {
    const i = args.indexOf(`--${name}`);
    return i >= 0 ? (args[i + 1] ?? or) : or;
  };
  const mode = opt("mode", "check");
  const army = opt("army", "day1");
  const n = Number(opt("jobs", "4"));
  const fields = Number(opt("fields", "1"));
  const out = opt("out", "");
  if (out !== "") {
    const part = Number(opt("part", "0"));
    const resolver = createBattleResolver({ ai: "full" });
    const rows = jobs(mode, fields).flatMap((j, k): Row[] => {
      if (k % n !== part) return [];
      const defs = HERO_ROSTER.filter((d) => d.heroClass === j.heroClass);
      const def = defs[j.hero % defs.length];
      if (def === undefined) throw new Error(j.heroClass);
      const state = army === "free" ? freeArmy(def) : dayOne(def);
      const p = priceAgainst(state, j.creature, j.count, k, resolver);
      return [{ ...j, win: p.win, loss: p.lossShare }];
    });
    writeFileSync(out, JSON.stringify(rows));
    return 0;
  }
  const show = (rows: readonly Row[]): number => {
    if (mode === "fit") printTable(rows);
    else printCheck(rows);
    return 0;
  };
  const from = opt("from", "");
  if (from !== "") return show(JSON.parse(readFileSync(from, "utf8")) as Row[]);
  const dir = mkdtempSync(join(tmpdir(), "first-fights-"));
  try {
    const files = Array.from({ length: n }, (_, k) => join(dir, `${k}.json`));
    const codes = await Promise.all(
      files.map(
        (file, k) =>
          new Promise<number>((done) => {
            const child = spawn(
              process.execPath,
              [
                "tests/sim/run.mjs",
                "./tests/sim/first-fight-counts.ts",
                ...["--mode", mode, "--army", army, "--jobs", String(n)],
                ...["--fields", String(fields)],
                ...["--part", String(k), "--out", file],
              ],
              { stdio: "inherit" },
            );
            child.on("close", (code) => done(code ?? 1));
          }),
      ),
    );
    if (codes.some((c) => c !== 0)) return 1;
    const rows = files.flatMap(
      (f) => JSON.parse(readFileSync(f, "utf8")) as Row[],
    );
    const json = opt("json", "");
    if (json !== "") writeFileSync(json, JSON.stringify(rows));
    return show(rows);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}
