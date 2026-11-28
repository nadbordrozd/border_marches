/**
 * Focused creature measurements for docs/design/CREATURES_V3.md (bead
 * border_marches-bzc.180): stack-versus-stack duels and army-versus-guard
 * fights through the real battle engine. No adventure map, no whole games.
 * Deterministic: every battle runs from a fixed obstacle seed.
 *
 *   node tools/sim/run-ts.mjs tools/balance/duels.ts [options]
 *
 *   --rules current,proposed   which roster to measure (default both)
 *   --section roster,values,tiers,peers,armies,guards   (default all but
 *                              roster)
 *   --seeds 3                  obstacle seeds per duel and side order
 *   --detail                   every duel of the tier ladder by creature
 *
 * `current` reads src/data; `proposed` is the prototype of
 * tools/balance/proposal.ts (nothing in the game changes).
 */
import { fight } from "./fight.ts";
import type { Army, Fought, Loss, Policy } from "./fight.ts";
import { proposedRules } from "./proposal.ts";
import {
  FACTIONS,
  SHORT,
  currentRules,
  fightValue,
  weekValue,
} from "./units.ts";
import type { Faction, Rules, Unit } from "./units.ts";

const args = process.argv.slice(2);
function option(name: string, fallback: string): string {
  const i = args.indexOf(`--${name}`);
  return i >= 0 ? (args[i + 1] ?? fallback) : fallback;
}
const SECTIONS = option("section", "values,tiers,peers,armies,guards").split(
  ",",
);
const RULES = option("rules", "current,proposed").split(",");
const SEEDS = Array.from(
  { length: Number(option("seeds", "3")) },
  (_, i) => 11 + 17 * i,
);
const DETAIL = args.includes("--detail");

const mean = (xs: readonly number[]): number =>
  xs.reduce((a, b) => a + b, 0) / Math.max(1, xs.length);
const pct = (x: number): string => `${Math.round(100 * x)}`;
const signed = (x: number): string =>
  `${x >= 0 ? "+" : "-"}${Math.round(Math.abs(100 * x))}`;

function table(head: readonly string[], rows: readonly string[][]): void {
  console.log(`| ${head.join(" | ")} |`);
  console.log(`|${head.map(() => " --- ").join("|")}|`);
  for (const row of rows) console.log(`| ${row.join(" | ")} |`);
  console.log("");
}

// ---------------------------------------------------------------------------
// Rosters

function rosterSection(rules: Rules): void {
  console.log(`### Roster (${rules.id})\n`);
  for (const f of FACTIONS) {
    table(
      [
        SHORT[f],
        "HP",
        "Atk",
        "Def",
        "Dmg",
        "Speed",
        "Shots",
        "Growth",
        "Gold eq.",
        "FV",
        "Abilities (trait last)",
      ],
      rules
        .roster(f)
        .map((u, i) => [
          `${i + 1} ${u.stats.id}`,
          `${u.stats.hp}`,
          `${u.stats.attack}`,
          `${u.stats.defense}`,
          `${u.stats.damage}`,
          `${u.stats.speed}`,
          `${u.stats.shots ?? 0}`,
          `${u.growth}`,
          `${u.price}`,
          `${fightValue(u)}`,
          u.stats.abilities.join(", "),
        ]),
    );
  }
}

// ---------------------------------------------------------------------------
// Duels

let limitDuels = 0;
let duelCount = 0;

/**
 * One week of `a` against one week of `b`, one stack each, both side
 * orders: the winner's share of value left, positive when `a` wins.
 */
function duel(
  rules: Rules,
  a: Unit,
  b: Unit,
  policy: Policy = "brawl",
): number {
  const army = (u: Unit): Army => ({
    faction: null,
    hero: null,
    stacks: [{ unit: u, count: u.growth }],
  });
  const both = { attacker: policy, defender: policy };
  const scores: number[] = [];
  for (const seed of SEEDS) {
    const ab = fight(rules, army(a), army(b), both, seed);
    const ba = fight(rules, army(b), army(a), both, seed);
    scores.push(ab.leftHp.attacker - ab.leftHp.defender);
    scores.push(ba.leftHp.defender - ba.leftHp.attacker);
    duelCount += 2;
    limitDuels += Number(ab.limit) + Number(ba.limit);
  }
  return mean(scores);
}

function valuesSection(rules: Rules): void {
  console.log(`### Week values (${rules.id})\n`);
  console.log(
    "Fight value of one week of growth / price of that week in gold / fight value per 1000 gold.\n",
  );
  const rows = [0, 1, 2, 3, 4, 5].map((t) => [
    `T${t + 1}`,
    ...FACTIONS.map((f) => {
      const u = rules.roster(f)[t] as Unit;
      const gold = u.price * u.growth;
      return `${weekValue(u)} / ${gold} / ${Math.round((1000 * weekValue(u)) / gold)}`;
    }),
  ]);
  rows.push([
    "all",
    ...FACTIONS.map((f) => {
      const r = rules.roster(f);
      const value = r.reduce((s, u) => s + weekValue(u), 0);
      const gold = r.reduce((s, u) => s + u.price * u.growth, 0);
      return `${value} / ${gold} / ${Math.round((1000 * value) / gold)}`;
    }),
  ]);
  table(["tier", ...FACTIONS.map((f) => SHORT[f])], rows);
}

function tiersSection(rules: Rules): void {
  console.log(`### Tier ladder (${rules.id})\n`);
  console.log(
    "One week of tier N+1 against one week of tier N: the winner's share of its value left, negative when the lower tier wins. Target: positive everywhere (CREATURES_V3.md 5.3).\n",
  );
  const own: number[][] = [];
  const rows = [1, 2, 3, 4, 5].map((t) => {
    const cells = FACTIONS.map((f) => {
      const r = rules.roster(f);
      return duel(rules, r[t] as Unit, r[t - 1] as Unit);
    });
    own.push(cells);
    // Every faction's tier N+1 against every faction's tier N.
    const all: number[] = [];
    for (const f of FACTIONS)
      for (const g of FACTIONS)
        all.push(
          duel(
            rules,
            rules.roster(f)[t] as Unit,
            rules.roster(g)[t - 1] as Unit,
          ),
        );
    return [
      `T${t + 1} v T${t}`,
      ...cells.map(signed),
      signed(mean(all)),
      `${all.filter((x) => x > 0).length}/${all.length}`,
    ];
  });
  table(
    ["pair", ...FACTIONS.map((f) => SHORT[f]), "any v any mean", "higher wins"],
    rows,
  );
  const flat = own.flat();
  console.log(
    `Inversions (same faction, the lower tier wins): ${flat.filter((x) => x <= 0).length} of ${flat.length}. Mean ${signed(mean(flat))}, from ${signed(Math.min(...flat))} to ${signed(Math.max(...flat))}.\n`,
  );
  if (!DETAIL) return;
  for (const f of FACTIONS) {
    const r = rules.roster(f);
    for (let t = 1; t < 6; t++) {
      const a = r[t] as Unit;
      const b = r[t - 1] as Unit;
      console.log(
        `  ${a.growth} ${a.stats.id} v ${b.growth} ${b.stats.id}: ${signed(duel(rules, a, b))}`,
      );
    }
  }
  console.log("");
}

function peersSection(rules: Rules): void {
  console.log(`### Same tier across factions (${rules.id})\n`);
  console.log(
    "Each faction's week of a tier against the other four factions' weeks of it, mean signed share left (0 = even).\n",
  );
  const totals = FACTIONS.map(() => [] as number[]);
  const rows = [0, 1, 2, 3, 4, 5].map((t) => [
    `T${t + 1}`,
    ...FACTIONS.map((f, i) => {
      const scores = FACTIONS.filter((g) => g !== f).map((g) =>
        duel(rules, rules.roster(f)[t] as Unit, rules.roster(g)[t] as Unit),
      );
      const m = mean(scores);
      (totals[i] as number[]).push(m);
      return signed(m);
    }),
  ]);
  rows.push(["mean", ...totals.map((x) => signed(mean(x)))]);
  table(["tier", ...FACTIONS.map((f) => SHORT[f])], rows);
}

// ---------------------------------------------------------------------------
// Whole armies

function weeks(
  rules: Rules,
  faction: Faction,
  tiers: number,
  count: number,
  hero: Army["hero"],
): Army {
  return {
    faction,
    hero,
    stacks: rules
      .roster(faction)
      .slice(0, tiers)
      .map((unit) => ({ unit, count: Math.round(unit.growth * count) })),
  };
}

function armiesSection(rules: Rules): void {
  console.log(
    `### A week of all six against a week of all six (${rules.id})\n`,
  );
  console.log(
    "No heroes, the battle AI (fast mode) on both sides, both side orders. Each cell: the row faction's mean signed share left.\n",
  );
  let limits = 0;
  let total = 0;
  const net = new Map<string, number>();
  for (let i = 0; i < FACTIONS.length; i++) {
    for (let j = i + 1; j < FACTIONS.length; j++) {
      const f = FACTIONS[i] as Faction;
      const g = FACTIONS[j] as Faction;
      const scores: number[] = [];
      for (const seed of SEEDS) {
        for (const flip of [false, true]) {
          const a = weeks(rules, flip ? g : f, 6, 1, null);
          const d = weeks(rules, flip ? f : g, 6, 1, null);
          const r = fight(
            rules,
            a,
            d,
            { attacker: "ai", defender: "ai" },
            seed,
            "fast",
          );
          const s = r.leftHp.attacker - r.leftHp.defender;
          scores.push(flip ? -s : s);
          total++;
          limits += Number(r.limit);
        }
      }
      net.set(`${f}:${g}`, mean(scores));
      net.set(`${g}:${f}`, -mean(scores));
    }
  }
  table(
    ["", ...FACTIONS.map((f) => SHORT[f]), "mean"],
    FACTIONS.map((f) => [
      SHORT[f],
      ...FACTIONS.map((g) =>
        f === g ? "-" : signed(net.get(`${f}:${g}`) as number),
      ),
      signed(
        mean(
          FACTIONS.filter((g) => g !== f).map(
            (g) => net.get(`${f}:${g}`) as number,
          ),
        ),
      ),
    ]),
  );
  console.log(`Battles ending at the round limit: ${limits} of ${total}.\n`);
}

// ---------------------------------------------------------------------------
// Army against guard

const STAGES = [
  {
    id: "early",
    tiers: 4,
    weeks: 1,
    hero: { attack: 2, defense: 2 },
    guards: ["gremlin", "whipping-boy", "crooner", "bog-leech"],
  },
  {
    id: "mid",
    tiers: 5,
    weeks: 2,
    hero: { attack: 4, defense: 4 },
    guards: ["winder", "groundskeeper", "gumshoe", "sexton"],
  },
  {
    id: "late",
    tiers: 6,
    weeks: 4,
    hero: { attack: 7, defense: 7 },
    guards: ["fire-eater", "rime-walrus", "tin-titan", "beanstalk-giant"],
  },
] as const;
const RATIOS = [0.5, 1] as const;

interface GuardFight {
  readonly faction: Faction;
  readonly stage: string;
  readonly guard: string;
  readonly ratio: number;
  readonly ai: Fought;
  readonly careful: Fought;
}

/** Value lost as a share: a defeat loses the whole army. */
function lost(r: Fought): number {
  return r.winner === "attacker" ? 1 - r.left.attacker : 1;
}

function guardFights(rules: Rules): GuardFight[] {
  const out: GuardFight[] = [];
  for (const faction of FACTIONS) {
    for (const stage of STAGES) {
      const army = weeks(rules, faction, stage.tiers, stage.weeks, stage.hero);
      const value = army.stacks.reduce(
        (t, s) => t + s.count * fightValue(s.unit),
        0,
      );
      for (const guard of stage.guards) {
        const unit = rules.neutral(guard);
        for (const ratio of RATIOS) {
          const shooter = (unit.stats.shots ?? 0) > 0;
          const n = Math.max(
            1,
            Math.round(
              ((ratio * value) / fightValue(unit)) *
                (shooter ? rules.shooterGuardScale : 1),
            ),
          );
          const k = Math.min(n, 3);
          const enemy: Army = {
            faction: null,
            hero: null,
            stacks: Array.from({ length: k }, (_, i) => ({
              unit,
              count: Math.floor(n / k) + (i < n % k ? 1 : 0),
            })),
          };
          const seed = SEEDS[0] as number;
          out.push({
            faction,
            stage: stage.id,
            guard,
            ratio,
            ai: fight(
              rules,
              army,
              enemy,
              { attacker: "ai", defender: "ai" },
              seed,
            ),
            careful: fight(
              rules,
              army,
              enemy,
              { attacker: "careful", defender: "ai" },
              seed,
            ),
          });
        }
      }
    }
  }
  return out;
}

/** The better of the two ways of fighting: what good play loses. */
function goodPlay(g: GuardFight): number {
  return Math.min(lost(g.ai), lost(g.careful));
}

function guardsSection(rules: Rules): void {
  const all = guardFights(rules);
  console.log(`### Losses against guards (${rules.id})\n`);
  console.log(
    "Share of army fight value lost (%), mean of four guard types. `auto` = the game's AI plays the army; `good` = the better of the AI and the cautious script, fight by fight. Guard fight value = ratio x army fight value.\n",
  );
  const rows: string[][] = [];
  for (const stage of STAGES) {
    for (const ratio of RATIOS) {
      const cell = (f: Faction | null): string => {
        const set = all.filter(
          (g) =>
            g.stage === stage.id &&
            g.ratio === ratio &&
            (f === null || g.faction === f),
        );
        return `${pct(mean(set.map((g) => lost(g.ai))))} / ${pct(mean(set.map(goodPlay)))}`;
      };
      rows.push([`${stage.id} ${ratio}`, ...FACTIONS.map(cell), cell(null)]);
    }
  }
  table(["auto / good", ...FACTIONS.map((f) => SHORT[f]), "all"], rows);
  const defeats = all.filter(
    (g) => g.ai.winner !== "attacker" && g.careful.winner !== "attacker",
  );
  console.log(
    `Fights lost by both ways of playing: ${defeats.length} of ${all.length}. Fights won without losing anything (good play): ${all.filter((g) => goodPlay(g) < 0.005).length}.\n`,
  );

  console.log(
    "By guard type (all factions, ratios pooled), and the guard's share of the losses of good play:\n",
  );
  const guardRows: string[][] = [];
  for (const stage of STAGES) {
    for (const guard of stage.guards) {
      const set = all.filter((g) => g.guard === guard);
      guardRows.push([
        `${stage.id} ${guard}`,
        pct(mean(set.filter((g) => g.ratio === 0.5).map(goodPlay))),
        pct(mean(set.filter((g) => g.ratio === 1).map(goodPlay))),
      ]);
    }
  }
  table(["guard", "ratio 0.5", "ratio 1.0"], guardRows);

  console.log(
    "What does the damage (good play; share of all value taken, gross of healing):\n",
  );
  const cause = (f: Faction): string[] => {
    const sum: Loss = { melee: 0, retaliation: 0, shot: 0, other: 0 };
    for (const g of all.filter((x) => x.faction === f)) {
      const r = lost(g.ai) <= lost(g.careful) ? g.ai : g.careful;
      sum.melee += r.attackerLoss.melee;
      sum.retaliation += r.attackerLoss.retaliation;
      sum.shot += r.attackerLoss.shot;
      sum.other += r.attackerLoss.other;
    }
    const total = sum.melee + sum.retaliation + sum.shot + sum.other;
    return [
      SHORT[f],
      pct(sum.melee / total),
      pct(sum.retaliation / total),
      pct(sum.shot / total),
      pct(sum.other / total),
    ];
  };
  table(
    ["faction", "guard attacks", "retaliation", "guard shots", "area, burns"],
    FACTIONS.map(cause),
  );
}

// ---------------------------------------------------------------------------

const started = Date.now();
for (const id of RULES) {
  const rules = id === "proposed" ? proposedRules() : currentRules();
  console.log(`## Rules: ${rules.id}\n`);
  if (SECTIONS.includes("roster")) rosterSection(rules);
  if (SECTIONS.includes("values")) valuesSection(rules);
  if (SECTIONS.includes("tiers")) tiersSection(rules);
  if (SECTIONS.includes("peers")) peersSection(rules);
  if (SECTIONS.includes("armies")) armiesSection(rules);
  if (SECTIONS.includes("guards")) guardsSection(rules);
}
console.log(
  `Duel battles: ${duelCount}, of them ${limitDuels} at the round limit.`,
);
console.error(`done in ${Math.round((Date.now() - started) / 1000)} s`);
