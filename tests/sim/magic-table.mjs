/**
 * Tables of what tests/sim/pool.mjs played (bead bzc.317).
 *
 *   node tests/sim/magic-table.mjs factions <tag>[+<tag>] ... [--pairs] [--acts]
 *   node tests/sim/magic-table.mjs worth <tag>[+<tag>] ... [--what spells]
 *        [--from 1000 --to 1015] [--foes]
 *
 * `a+b` pools two tags; several tags are printed one after another. Errors
 * are one standard error. `worth` compares each variant with the same
 * battles without it (variant "-"):
 *   win      the rise in the win rate, in points
 *   field    the rise in (own share of the army left - the enemy's), points
 *   kills    the rise in the share of the enemy army destroyed, points
 *   casts    its casts a battle
 */
/* global process, console */
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";

const args = process.argv.slice(2);
const mode = args.shift();
const flags = new Map();
const tags = [];
for (let i = 0; i < args.length; i++) {
  if (!args[i].startsWith("--")) tags.push(args[i]);
  else if (args[i + 1] !== undefined && !args[i + 1].startsWith("--"))
    flags.set(args[i].slice(2), args[++i]);
  else flags.set(args[i].slice(2), "yes");
}
const from = Number(flags.get("from") ?? 0);
const to = Number(flags.get("to") ?? 1e9);

/** The lines of a tag's parts of one kind, with stage and hero mode. */
function read(tag, what) {
  const out = [];
  for (const t of tag.split("+")) {
    const dir = join(".orchestration/sim", t);
    for (const name of readdirSync(dir)) {
      if (!name.endsWith(".jsonl") || !name.startsWith(`${what}_`)) continue;
      const [, stage, hero, , , block] = name.replace(".jsonl", "").split("_");
      const scale = name.replace(".jsonl", "").split("_")[6] ?? "";
      for (const l of readFileSync(join(dir, name), "utf8").split("\n")) {
        if (l === "") continue;
        const x = JSON.parse(l);
        if (x.seed < from || x.seed > to) continue;
        out.push({ ...x, stage, hero, scale, block });
      }
    }
  }
  return out;
}

const group = (xs, key) => {
  const m = new Map();
  for (const x of xs) {
    const k = key(x);
    if (!m.has(k)) m.set(k, []);
    m.get(k).push(x);
  }
  return m;
};
const mean = (xs) => xs.reduce((a, b) => a + b, 0) / xs.length;
const se = (xs) => {
  const m = mean(xs);
  return Math.sqrt(
    xs.reduce((a, x) => a + (x - m) ** 2, 0) /
      Math.max(1, xs.length - 1) /
      xs.length,
  );
};
const rate = (xs) =>
  `${(100 * mean(xs)).toFixed(0).padStart(3)}±${(100 * se(xs)).toFixed(1)}`;
const swing = (xs) =>
  `${(100 * mean(xs)).toFixed(1).padStart(6)} ±${(100 * se(xs)).toFixed(1).padStart(4)}`;
const FACTIONS = [
  "humans",
  "undead",
  "goblins",
  "candy",
  "dwarves",
  "lost-world",
];

if (mode === "factions")
  for (const tag of tags) {
    const all = read(tag, "factions");
    console.log(
      `\n${tag}: ${all.length} battles, illegal ${all.reduce((a, x) => a + x.illegal, 0)}`,
    );
    console.log(
      `${"".padEnd(14)}${FACTIONS.map((f) => f.padEnd(10)).join("")}attacker  magic v might  rounds  at limit`,
    );
    const cells = group(all, (x) => `${x.stage} ${x.hero}`);
    for (const [k, xs] of cells) {
      const wins = FACTIONS.map((f) =>
        xs
          .filter((x) => x.f === f || x.o === f)
          .map((x) => (x.f === f ? x.win : 1 - x.win)),
      );
      const mixed = xs
        .filter((x) => x.lean === "magic might" || x.lean === "might magic")
        .map((x) => (x.lean === "magic might" ? x.win : 1 - x.win));
      console.log(
        `${k.padEnd(14)}${wins.map((w) => rate(w).padEnd(10)).join("")}${rate(xs.map((x) => x.win)).padEnd(10)}${rate(mixed).padEnd(15)}${mean(xs.map((x) => x.rounds)).toFixed(1)}    ${rate(xs.map((x) => x.limit))}`,
      );
      if (flags.has("pairs"))
        for (const [p, ys] of group(xs, (x) => [x.f, x.o].sort().join(" v "))) {
          const a = p.split(" v ")[0];
          const w = ys.map((x) => (x.f === a ? x.win : 1 - x.win));
          const m = mean(w);
          if (m < 0.3 || m > 0.7) console.log(`    ${p}: ${rate(w)}`);
        }
      if (flags.has("acts"))
        for (const f of FACTIONS) {
          const n = new Map();
          let sides = 0;
          for (const x of xs)
            for (const [who, acts] of [
              [x.f, x.acts],
              [x.o, x.foeActs],
            ]) {
              if (who !== f) continue;
              sides++;
              for (const id of acts) n.set(id, (n.get(id) ?? 0) + 1);
            }
          console.log(
            `    ${f}: ${[...n]
              .sort((a, b) => b[1] - a[1])
              .slice(0, Number(flags.get("acts")) || 14)
              .map(([id, c]) => `${id} ${(c / sides).toFixed(2)}`)
              .join(", ")}`,
          );
        }
    }
  }
else if (mode === "worth")
  for (const tag of tags) {
    const what = flags.get("what") ?? "spells";
    const all = read(tag, what);
    console.log(
      `\n${tag}: ${all.length} battles, illegal ${all.reduce((a, x) => a + x.illegal, 0)}`,
    );
    console.log(
      `${"".padEnd(44)}n    without  win          field         kills         casts  power`,
    );
    const key = (x) => `${x.f} ${x.stage} ${x.scale}`;
    const id = (x) => `${key(x)} ${x.o} ${x.side} ${x.seed}`;
    const base = new Map(all.filter((x) => x.v === "-").map((x) => [id(x), x]));
    const show = (name, xs) => {
      const p = xs.flatMap((x) => {
        const b = base.get(id(x));
        return b === undefined ? [] : [[x, b]];
      });
      if (p.length === 0) return;
      const d = (g) => swing(p.map(([x, b]) => g(x) - g(b)));
      const v = xs[0].v;
      console.log(
        `${name.padEnd(44)}${String(p.length).padEnd(5)}${rate(p.map(([, b]) => b.win)).padEnd(9)}${d((x) => x.win)} ${d((x) => x.left - x.foeLeft)} ${d((x) => -x.foeLeft)}   ${mean(xs.map((x) => x.acts.filter((a) => a === v).length)).toFixed(2)}   ${mean(xs.map((x) => x.power)).toFixed(1)}`,
      );
    };
    const vs = all.filter((x) => x.v !== "-");
    for (const [k, xs] of group(vs, (x) =>
      flags.has("pool") ? `${x.v} ${x.stage}` : `${key(x)} ${x.v}`,
    )) {
      show(k, xs);
      if (flags.has("foes"))
        for (const [o, ys] of group(xs, (x) => x.o)) show(`    v ${o}`, ys);
    }
  }
else {
  console.error("usage: node tests/sim/magic-table.mjs factions|worth <tag>");
  process.exitCode = 2;
}
