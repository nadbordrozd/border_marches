/**
 * Plays the parts of a magic measurement (tests/sim/magic.ts) in a few
 * processes at once and resumes from the parts already on disk (bead
 * bzc.317).
 *
 *   node tests/sim/pool.mjs <tag> <what> [--stage early,mid] [--hero full]
 *        [--of humans,...] [--v id,...|-] [--from 1000] [--blocks 5]
 *        [--seeds 4] [--procs 5] [--own 1] [--foe 1] [--ai v2]
 *        [--root <checkout>]
 *
 * <tag> names the state of the rules under test: the first run of a tag
 * bundles the source of --root (default this checkout) into
 * .orchestration/sim/<tag>/magic.mjs, and later runs of the tag play that
 * bundle, so editing the source does not disturb a run. A part is one block
 * of seeds of one stage, hero mode, faction and spell; its file is
 * .orchestration/sim/<tag>/<part>.jsonl. When others use the processor only
 * three processes run. --bundle <tag> plays another tag's bundle (the same
 * rules under another --ai). --has, --leans and --lever go to every part and are
 * not in its name: give each a tag of its own with --bundle.
 */
/* global process, console, setTimeout */
import { spawn } from "node:child_process";
import { existsSync, mkdirSync } from "node:fs";
import { cpus } from "node:os";
import { join, resolve } from "node:path";
import { build } from "vite";

const [tag, what, ...rest] = process.argv.slice(2);
if (tag === undefined || what === undefined) {
  console.error("usage: node tests/sim/pool.mjs <tag> <what> [options]");
  process.exit(2);
}
const opt = new Map();
for (let i = 0; i < rest.length; i += 2) opt.set(rest[i].slice(2), rest[i + 1]);
const list = (k, d) => (opt.get(k) ?? d).split(",");
const num = (k, d) => Number(opt.get(k) ?? d);

const dir = resolve(".orchestration/sim", tag);
mkdirSync(dir, { recursive: true });
const home = join(dir, "..", opt.get("bundle") ?? tag);
const bundle = join(home, "magic.mjs");
if (!existsSync(bundle)) {
  const root = resolve(opt.get("root") ?? ".");
  await build({
    root,
    configFile: false,
    logLevel: "error",
    publicDir: false,
    build: {
      ssr: join(root, "tests/sim/magic.ts"),
      outDir: home,
      emptyOutDir: false,
      minify: false,
      rollupOptions: { output: { entryFileNames: "magic.mjs" } },
    },
  });
}

const parts = [];
const own = opt.get("own") ?? "1";
const foe = opt.get("foe") ?? "1";
for (let b = 0; b < num("blocks", 5); b++)
  for (const stage of list("stage", "mid"))
    for (const hero of list("hero", "full"))
      for (const of of list("of", "all"))
        for (const v of list("v", "-")) {
          const from = num("from", 1000) + b * num("seeds", 4);
          const args = [
            ...["--what", what, "--stage", stage, "--hero", hero, "--v", v],
            ...["--from", from, "--seeds", num("seeds", 4)],
            ...["--own", own, "--foe", foe, "--ai", opt.get("ai") ?? "v2"],
            ...(of === "all" ? [] : ["--of", of]),
            ...["has", "leans", "lever"].flatMap((k) =>
              opt.has(k) ? [`--${k}`, opt.get(k)] : [],
            ),
          ].map(String);
          const scale = own === "1" && foe === "1" ? "" : `_${own}x${foe}`;
          const name = `${what}_${stage}_${hero}_${of}_${v === "-" ? "none" : v}_${from}${scale}`;
          parts.push({ name, args });
        }
const todo = parts.filter((p) => !existsSync(join(dir, `${p.name}.jsonl`)));
console.log(`${tag}: ${todo.length} of ${parts.length} parts to play`);
const t0 = Date.now();
/** The processor time all cores spent idle, and in all, since the last call. */
let last = [0, 0];
function idleShare() {
  let idle = 0;
  let all = 0;
  for (const { times } of cpus()) {
    idle += times.idle;
    all += times.user + times.nice + times.sys + times.irq + times.idle;
  }
  const share = (idle - last[0]) / Math.max(1, all - last[1]);
  last = [idle, all];
  return share;
}
idleShare();
let running = 0;
let done = 0;
let bad = 0;
await new Promise((finish) => {
  const next = () => {
    if (todo.length === 0 && running === 0) return finish();
    // Under load from others (a load average alone also counts processes
    // that wait for the disk) no more than three play.
    const most = running >= 3 && idleShare() < 0.2 ? 3 : num("procs", 5);
    while (running < most && todo.length > 0) {
      const p = todo.shift();
      const child = spawn(
        process.execPath,
        [
          "-e",
          `import(${JSON.stringify(bundle)}).then((m) => process.exit(m.main(process.argv.slice(1))))`,
          "--",
          ...p.args,
          "--out",
          join(dir, `${p.name}.jsonl`),
        ],
        { stdio: ["ignore", "ignore", "inherit"] },
      );
      running++;
      child.on("exit", (code) => {
        running--;
        done++;
        if (code !== 0) {
          bad++;
          console.log(`${p.name}: exit ${code}`);
        }
        next();
      });
    }
    if (running > 0 && running < most && todo.length > 0) setTimeout(next, 5e3);
  };
  next();
});
console.log(
  `${tag}: ${done} parts in ${Math.round((Date.now() - t0) / 1000)} s, ${bad} bad`,
);
process.exit(bad > 0 ? 1 : 0);
