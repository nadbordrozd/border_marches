/* global console, process */
// Runs the browser checks against one dev server, at most three browsers at
// once (bead border_marches-bzc.321.2):
//
//   npm run ui:gate      the checks that must pass before a change that shows
//                        is published (tools/orchestration/integrate.sh)
//   npm run ui:all       every browser check
//   ... -- --only=towns  some of them, by the start of their names
//   ... -- --out=<dir>   default .orchestration/ui/gate or .../all
//
// One line per check; its full output and screenshots are in the out folder
// (<name>.log, <name>/). Exits non-zero when a check failed. Nothing is run
// twice to make it pass.
//
// Not in either list, by the standing rule against simulations: parts that
// play days or whole battles. They stay behind options of their own:
//   browser-check --play        AI turns for days and a whole auto-combat
//   map-view-check --ai         one AI turn
//   map-view-check --battle     a quick combat and the victory screen
//   fx-check --battle           an auto-resolved battle
//   screens-check --only=battle-result,battle-result-split   the same
// aim-frames-check measures frame times: run it alone, on a quiet machine.
import { execFileSync, spawn } from "node:child_process";
import { mkdirSync, openSync, readFileSync, rmSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { startServer } from "./server.mjs";

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(HERE, "../..");
const AT_ONCE = 3;
const SIZES = ["1280x800", "1920x1080", "1024x768t"];

/** One check: its name, its file, its options. The longest come first. */
const tour = (parts) =>
  SIZES.flatMap((size) =>
    parts.map((part) => [
      `tour-${part}-${size}`,
      "screens-check",
      `--part=${part}`,
      `--size=${size}`,
    ]),
  );
const TOUR = tour(["hero", "towns", "visits", "menu", "battle"]);
/** Checks that both lists run whole. */
const BOTH = [
  // Every picture of everything there is.
  ["gallery", "gallery-check"],
  ["naval-battle", "naval-battle-check"],
  ["browser", "browser-check"],
  // The audit against a page of known faults.
  ["audit", "audit-check"],
  // The build that is published, not the dev server's sources.
  ["load", "load-check", "--kbps=0", "--latency=0"],
];
const SMALL = "--size=1024x768t";
const GATE = [
  // A finger's own ways: taps, drags, the result, texts at their longest.
  ["tablet-setup-map-town", "tablet-check", "--only=setup,map,town", SMALL],
  ["tablet-battle", "tablet-check", "--only=battle", SMALL],
  ["tablet-hero", "tablet-check", "--only=hero", SMALL],
  ...TOUR,
  // The tavern, the recruiting yard and a dwelling's window, every faction.
  [
    "town-rooms",
    "town-check",
    "--part=rooms",
    "--size=1440x900,1280x800,1024x768t",
  ],
  // Twelve stacks that all touch: marks, turn order, forecast, extra turn.
  ["crowded-battle", "crowded-battle-check", "--size=1280x800,1024x768t"],
  // A click on a figure means it, beside its head the hex behind; Step back.
  ["click-means", "click-means-check", "--size=1280x800,1024x768t"],
  // A guarded thing says so, and a find is shown, worn, swapped or kept.
  ["discovery", "discovery-check", "--size=1280x800,1024x768t"],
  ["fight-price", "fight-price-check", "--size=1280x800,1024x768t"],
  // The level-up, and the map's side panel on the first day and with six of all.
  ["realm", "realm-check", "--size=1440x900,1024x768t"],
  // The torn map with one, half and all its pieces, and a rumour's ring.
  ["treasure", "treasure-check", "--size=1280x800,1920x1080,1024x768t"],
  // After a battle: the level, the spoils, where a beaten hero is, what next.
  [
    "battle-result",
    "battle-result-check",
    "--only=level,hero,defeat-hero,retreat",
    "--size=1280x800,1024x768t",
  ],
  [
    "casting-mouse",
    "casting-check",
    "--only=area,two,map-aim",
    "--size=1280x800",
  ],
  ["casting-touch", "casting-check", "--only=damage,item,map-seal", SMALL],
  ...BOTH,
];
/** Every check in full: more sizes, every flow, every painted town. */
const ALL = [
  ["town", "town-check"],
  ["town-rooms", "town-check", "--part=rooms"],
  ["tablet-setup-map-town", "tablet-check", "--only=setup,map,town"],
  ["tablet-battle", "tablet-check", "--only=battle"],
  ["tablet-hero", "tablet-check", "--only=hero"],
  ["casting", "casting-check"],
  ["crowded-battle", "crowded-battle-check"],
  ["click-means", "click-means-check"],
  ["battle-result", "battle-result-check"],
  ["discovery", "discovery-check"],
  ["fight-price", "fight-price-check"],
  ["treasure", "treasure-check"],
  ["fx", "fx-check"],
  ["map-view", "map-view-check"],
  ["aim-frames", "aim-frames-check"],
  ...TOUR,
  ["objects-browser", "objects-browser-check"],
  ["mine-biomes", "mine-biomes-check"],
  ["owner-flag", "owner-flag-check"],
  ["harbour", "harbour-check"],
  ["naval", "naval-check"],
  ["sea-objects", "sea-objects-check"],
  ["water", "water-check"],
  ...BOTH,
];

const flags = {};
let set = "";
for (const a of process.argv.slice(2)) {
  const m = /^--([a-z]+)=(.*)$/.exec(a);
  if (m) flags[m[1]] = m[2];
  else set = a;
}
if (set !== "gate" && set !== "all") {
  console.error("usage: node tests/ui/run.mjs gate|all [--only=] [--out=]");
  process.exit(2);
}
const only = flags.only?.split(",");
const jobs = (set === "gate" ? GATE : ALL).filter(
  ([name]) => only === undefined || only.some((o) => name.startsWith(o)),
);
const OUT = resolve(flags.out ?? join(ROOT, ".orchestration/ui", set));
rmSync(OUT, { recursive: true, force: true });
mkdirSync(OUT, { recursive: true });

const DIST = join(OUT, "dist");
const running = new Set();
for (const signal of ["SIGINT", "SIGTERM"])
  process.on(signal, () => {
    // Each check stops its own browser.
    for (const child of running) child.kill("SIGTERM");
    process.exit(130);
  });

const seconds = (from) => Math.round((Date.now() - from) / 1000);
/** The summary a check ends with, or null when it did not get that far. */
function summaryOf(log) {
  const last = readFileSync(log, "utf8").trimEnd().split("\n").at(-1) ?? "";
  try {
    return JSON.parse(last);
  } catch {
    return null;
  }
}

async function check(url, [name, file, ...options]) {
  const from = Date.now();
  const log = join(OUT, `${name}.log`);
  const fd = openSync(log, "w");
  // load-check serves the build itself; its --url is a site to measure.
  const where =
    file === "load-check"
      ? [`--dist=${DIST}`]
      : [`--url=${url}`, `--out=${join(OUT, name)}`];
  const child = spawn(
    process.execPath,
    [join(HERE, `${file}.mjs`), ...where, ...options],
    { cwd: ROOT, stdio: ["ignore", fd, fd] },
  );
  running.add(child);
  const code = await new Promise((r) => child.once("exit", r));
  running.delete(child);
  const sum = summaryOf(log);
  const ok = code === 0 && sum?.ok === true;
  const faults = sum?.failures ?? [`ended with ${code} and no summary`];
  const left = sum?.skipped?.length
    ? `, skipped: ${sum.skipped.join("; ")}`
    : "";
  const more = faults.length > 1 ? ` (and ${faults.length - 1} more)` : "";
  console.log(
    ok
      ? `ok    ${name}  ${seconds(from)} s, ${sum.shots ?? 0} screens${left}`
      : `FAIL  ${name}  ${seconds(from)} s: ${faults[0]}${more}; see ${log}`,
  );
  return ok;
}

const from = Date.now();
if (jobs.some(([, file]) => file === "load-check"))
  // A process of its own: a build leaves this one set to production.
  execFileSync(
    process.execPath,
    [
      join(ROOT, "node_modules/vite/bin/vite.js"),
      "build",
      "--outDir",
      DIST,
      "--emptyOutDir",
      "--logLevel",
      "error",
    ],
    { cwd: ROOT, stdio: "inherit" },
  );
const server = await startServer();
const queue = [...jobs];
let failed = 0;
await Promise.all(
  Array.from({ length: AT_ONCE }, async () => {
    for (let job = queue.shift(); job !== undefined; job = queue.shift())
      if (!(await check(server.url, job))) failed++;
  }),
);
await server.close();
console.log(
  `${failed === 0 ? "ok" : "FAIL"}: ui ${set}, ${jobs.length - failed} of ${jobs.length} checks passed in ${seconds(from)} s; screenshots and logs in ${OUT}`,
);
process.exit(failed === 0 ? 0 : 1);
