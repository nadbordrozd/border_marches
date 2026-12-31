/* global console, process, setTimeout */
// What integrate.sh asks about a run of the tests (bead
// border_marches-bzc.321.18). With the lid closed the Mac sleeps for a quarter
// of an hour and wakes for minutes. A test's limit is a time on the clock,
// which runs on through the sleep, so whatever was running "times out".
//
//   node rerun.mjs tests <output>     of a vitest run that failed: its failed
//                                     files, one per line
//   node rerun.mjs screens <output>   of a browser gate (tests/ui/run.mjs) that
//                                     failed: --only=<its failed checks>
//   node rerun.mjs workers            how many test files to run at once
//
// The first two exit with 1 and say why when a failure was anything else than
// a limit that ran out or, in the gate, a browser that died. Output they do
// not understand counts as such a failure.
import { readFileSync } from "node:fs";
import { cpus } from "node:os";

const stop = (why) => {
  console.error(why);
  process.exit(1);
};
const numberIn = (text, pattern) => Number(pattern.exec(text)?.[1] ?? 0);

/**
 * The files of a vitest run in which every failure is the limit of a test or
 * of a hook. A beforeAll or afterAll that ran out of time fails its suite (its
 * describe block or file), as a file that crashed does.
 */
function timedOutFiles(text) {
  if (/^⎯+ Unhandled Errors|^ +Errors +\d/m.test(text))
    stop("an error was not handled");
  const suites = numberIn(text, /^⎯+ Failed Suites (\d+)/m);
  const failed = [];
  const files = new Set();
  // Tests that failed in the same way stand together above one error.
  let above = 0;
  for (const line of text.split("\n")) {
    const name = /^ FAIL {2}(\S+) (?:>|\[) /.exec(line);
    if (name !== null) {
      failed.push(line);
      files.add(name[1]);
      above++;
    } else if (above > 0) {
      // The suites come first.
      const limit =
        failed.length <= suites
          ? /^Error: Hook timed out in \d+ms\.$/
          : /^Error: (Test|Hook) timed out in \d+ms\.$/;
      if (!limit.test(line))
        stop(`not a timeout: ${failed.at(-1).trim()}: ${line}`);
      above = 0;
    }
  }
  // The run's own count must agree, or something was not understood.
  if (
    failed.length === 0 ||
    above > 0 ||
    failed.length !== suites + numberIn(text, /^ +Tests +(\d+) failed/m) ||
    files.size !== numberIn(text, /^ *Test Files +(\d+) failed/m)
  )
    stop("the failures listed are not those counted");
  return [...files];
}

/**
 * What the browser checks say when Chrome did not start, died or gave no
 * answer, or when the whole check passed its limit (tests/ui/harness.mjs;
 * its limits count only the time awake). "timed out waiting for the main
 * menu" is not among them: that may be the game's fault.
 */
const BROWSER =
  /the browser went away|: no answer in \d+ ms|^Chrome (did not start|ended at once)|^no connection to the page|^passed its \d+ s limit/;

/** The checks of a gate whose every failure is the browser's. */
function browserDied(text) {
  const names = [];
  for (const [, name, log] of text.matchAll(/^FAIL {2}(\S+) .*; see (.+)$/gm)) {
    // The gate's line names only the first fault; the check's last line all.
    let faults;
    try {
      const last = readFileSync(log, "utf8").trimEnd().split("\n").at(-1);
      faults = JSON.parse(last).failures;
    } catch {
      stop(`${name} ended without a summary`);
    }
    const other = faults?.find((f) => !BROWSER.test(f));
    if (!faults?.length || other !== undefined)
      stop(`not the browser: ${name}: ${other}`);
    names.push(name);
  }
  const [, passed, all] =
    /^FAIL: ui \w+, (\d+) of (\d+) checks passed/m.exec(text) ?? [];
  if (names.length === 0 || names.length !== all - passed)
    stop("the failures listed are not those counted");
  return [`--only=${names.join(",")}`];
}

/**
 * As many as there are idle processors, at least 2, at most VITEST_MAX_WORKERS
 * or one less than all. As in tests/sim/pool.mjs it is the time spent idle that
 * counts: a load average also has the processes that wait for the disk.
 */
async function workers() {
  const times = () => {
    let idle = 0;
    let all = 0;
    for (const { times: t } of cpus()) {
      idle += t.idle;
      all += t.user + t.nice + t.sys + t.irq + t.idle;
    }
    return { idle, all };
  };
  const from = times();
  await new Promise((r) => setTimeout(r, 1000));
  const to = times();
  const share = (to.idle - from.idle) / Math.max(1, to.all - from.all);
  const most =
    Number.parseInt(process.env.VITEST_MAX_WORKERS ?? "") || cpus().length - 1;
  return Math.max(
    1,
    Math.min(most, Math.max(2, Math.floor(share * cpus().length))),
  );
}

const [what, output] = process.argv.slice(2);
if (what === "workers") console.log(await workers());
else if (what === "tests" || what === "screens") {
  const text = readFileSync(output, "utf8");
  const again = what === "tests" ? timedOutFiles(text) : browserDied(text);
  console.log(again.join("\n"));
} else stop("usage: node rerun.mjs tests|screens <output> | workers");
