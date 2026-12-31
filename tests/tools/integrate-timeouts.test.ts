/**
 * Timeouts in the integrator (bead border_marches-bzc.321.18): a Mac that
 * sleeps lets healthy tests run out of time. Only the files that timed out run
 * again; a real failure stops the publishing at once, also on a rerun; a
 * timeout never counts as a pass. The checks are stand-ins that print what
 * vitest 5.1 and tests/ui/run.mjs print.
 */
import { spawnSync } from "node:child_process";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { HEAVY_TIMEOUT } from "../timeouts.ts";
import { makeRepo } from "./integrate-repo.ts";

const TIMEOUT = "Error: Test timed out in 300000ms.";
const WRONG = "AssertionError: expected 1 to be 2 // Object.is equality";

/** A failed vitest run: the tests above each error, and what else it says. */
function vitest(errors: [string[], string][], more = "", failed?: number) {
  const names = errors.flatMap(([tests]) => tests);
  const files = new Set(names.map((n) => n.split(" > ")[0]));
  return [
    " RUN  v5.1.0 /somewhere",
    "",
    `⎯⎯⎯⎯⎯⎯⎯ Failed Tests ${names.length} ⎯⎯⎯⎯⎯⎯⎯`,
    ...errors.flatMap(([tests, error]) => [
      "",
      ...tests.map((t) => ` FAIL  ${t}`),
      error,
      " ❯ tests/a.test.ts:172:3",
      "    170|   });",
      "",
      "⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[1/4]⎯",
    ]),
    more,
    "",
    ` Test Files  ${files.size} failed | 308 passed (312)`,
    `      Tests  ${failed ?? names.length} failed | 4298 passed (4302)`,
    "",
  ].join("\n");
}
const slow = (...files: string[]): string =>
  vitest(
    files.map((f) => [[`tests/${f}.test.ts > maps > are valid`], TIMEOUT]),
  );

let repo: ReturnType<typeof makeRepo>;
beforeEach(() => {
  // Run n of a check prints says/<check>-<n>, and fails when it is there.
  repo = makeRepo(`
CHECK_UNIT="bash check.sh unit"
FOCUSED_TEST_CMD="bash check.sh focused"
CHECK_BUILD="bash check.sh build"
CHECK_UI="bash check.sh ui"
CHECK_UI_SOME="bash check.sh ui"
INTEGRATE_STEPS="focused unit build ui"
`);
  repo.put(
    "check.sh",
    `name=$1; shift
n=$(($(grep -c "^$name" ran.txt 2>/dev/null) + 1))
echo "$name \${VITEST_MAX_WORKERS:--} $*" >> ran.txt
! cat "says/$name-$n" 2>/dev/null
`,
  );
});
afterEach(() => repo.remove());

/** The runs of one check, without the number of workers. */
const runs = (ran: string[], name: string): string[] =>
  ran
    .filter((l) => l.startsWith(`${name} `))
    .map((l) => l.split(" ").slice(2).join(" "));

describe("integrate.sh after timeouts", { timeout: HEAVY_TIMEOUT }, () => {
  it("runs only the files that timed out again, until they pass", () => {
    repo.put("says/unit-1", slow("a", "b", "c", "d"));
    repo.put("says/unit-2", slow("b", "d"));
    const r = repo.integrate(["docs/a.md"], { VITEST_MAX_WORKERS: "4" });
    expect(runs(r.ran, "unit")).toEqual([
      "",
      "tests/a.test.ts tests/b.test.ts tests/c.test.ts tests/d.test.ts",
      "tests/b.test.ts tests/d.test.ts",
    ]);
    expect(runs(r.ran, "build")).toHaveLength(1);
    expect(r.code).toBe(0);
    expect(r.said).toMatch(
      /PUBLISHED HEAD=stand-in \(4 files rerun after timeouts\)/,
    );
    const workers = r.ran.map((l) => Number(l.split(" ")[1]));
    expect(workers[0]).toBeGreaterThanOrEqual(2);
    expect(workers[0]).toBeLessThanOrEqual(4);
    expect(workers.slice(1, 3)).toEqual([2, 2]);
  });

  it("does the same for the focused tests, and counts a file once", () => {
    repo.put("says/focused-1", slow("a"));
    repo.put("says/unit-1", slow("a"));
    const r = repo.integrate([], { VITEST_MAX_WORKERS: "1" }, [
      "tests/a.test.ts",
      "tests/b.test.ts",
    ]);
    expect(runs(r.ran, "focused")).toEqual([
      "tests/a.test.ts tests/b.test.ts",
      "tests/a.test.ts",
    ]);
    expect(r.ran.slice(0, 4).map((l) => l.split(" ")[1])).toEqual(
      Array(4).fill("1"),
    );
    expect(r.said).toMatch(/PUBLISHED .*\(1 file rerun after timeouts\)/);
  });

  it("fails at once when one failure is real", () => {
    repo.put(
      "says/unit-1",
      vitest([
        [["tests/a.test.ts > maps"], TIMEOUT],
        [["tests/b.test.ts > sums"], WRONG],
      ]),
    );
    const r = repo.integrate([]);
    expect(r.ran).toHaveLength(1);
    expect(r.code).toBe(3);
    expect(r.said).toMatch(/FAIL unit/);
  });

  it("fails as soon as a rerun shows a real failure", () => {
    repo.put("says/unit-1", slow("a", "b"));
    repo.put("says/unit-2", vitest([[["tests/a.test.ts > maps"], WRONG]]));
    const r = repo.integrate([]);
    expect(r.ran).toHaveLength(2);
    expect(r.code).toBe(3);
    expect(r.said).toMatch(/FAIL unit: .*tests\/a\.test\.ts.*rerun\.out/);
  });

  it("gives up as TIMEOUT after six reruns, and publishes nothing", () => {
    for (let n = 1; n <= 9; n++) repo.put(`says/unit-${n}`, slow("a"));
    const r = repo.integrate([]);
    expect(r.ran).toHaveLength(7);
    expect(r.code).toBe(5);
    expect(r.said).toMatch(/TIMEOUT unit: .*tests\/a\.test\.ts/);
    expect(r.said).not.toMatch(/PUBLISHED|FAIL/);
  });

  const DIED = "Page.captureScreenshot: no answer in 30000 ms (looking at map)";
  /** What the gate prints, and the logs it names. */
  const gate = (n: number, faults: Record<string, string[]>): void => {
    const lines = Object.entries(faults).map(([name, failures]) => {
      const log = join(repo.root, `says/${name}-${n}.log`);
      const last = JSON.stringify({ ok: false, failures });
      repo.put(`says/${name}-${n}.log`, `- a line\n${last}\n`);
      const more =
        failures.length > 1 ? ` (and ${failures.length - 1} more)` : "";
      return `FAIL  ${name}  80 s: ${failures[0]}${more}; see ${log}`;
    });
    repo.put(
      `says/ui-${n}`,
      `ok    load  4 s, 0 screens\n${lines.join("\n")}\nFAIL: ui gate, ${30 - lines.length} of 30 checks passed in 900 s; screenshots and logs in /x\n`,
    );
  };

  it("runs the screen checks again whose browser died", () => {
    gate(1, {
      "tablet-hero": [DIED],
      gallery: ["the browser went away (waiting for gallery)", DIED],
    });
    const r = repo.integrate(["src/a.ts"]);
    expect(runs(r.ran, "ui")).toEqual(["", "--only=tablet-hero,gallery"]);
    expect(r.said).toMatch(
      /PUBLISHED .*\(2 browser checks rerun after timeouts\)/,
    );
  });

  it("does so twice at most", () => {
    for (let n = 1; n <= 4; n++) gate(n, { gallery: [DIED] });
    const r = repo.integrate(["src/a.ts"]);
    expect(runs(r.ran, "ui")).toHaveLength(3);
    expect(r.code).toBe(5);
    expect(r.said).toMatch(/TIMEOUT ui/);
  });

  it("fails at once for a fault of the screen behind a dead browser", () => {
    gate(1, { gallery: [DIED, "map 1280x800: outside: button"] });
    const r = repo.integrate(["src/a.ts"]);
    expect(r.said).toMatch(/FAIL ui/);
    expect(runs(r.ran, "ui")).toHaveLength(1);
    expect(r.code).toBe(3);
  });
});

describe("rerun.mjs tests", { timeout: HEAVY_TIMEOUT }, () => {
  const ask = (text: string) => {
    repo.put("says/out", text);
    const r = spawnSync(
      process.execPath,
      [
        join(import.meta.dirname, "../../tools/orchestration/rerun.mjs"),
        "tests",
        join(repo.root, "says/out"),
      ],
      { encoding: "utf8" },
    );
    return r.status === 0 ? r.stdout.trim().split("\n") : null;
  };

  it("names a file once, also when tests share one error", () => {
    const both = ["tests/a.test.ts > case 1", "tests/a.test.ts > case 2"];
    const text = vitest([
      [both, TIMEOUT],
      [["tests/a.test.ts > other"], TIMEOUT],
    ]);
    expect(ask(text)).toEqual(["tests/a.test.ts"]);
  });

  it("takes a hook that timed out for a test that did", () => {
    const hook = "Error: Hook timed out in 10000ms.";
    const each = vitest([[["tests/a.test.ts > maps"], hook]]);
    expect(ask(each)).toEqual(["tests/a.test.ts"]);
    // As vitest prints a file's own beforeAll and a describe block's.
    const all = (error: string) => `
⎯⎯⎯⎯⎯⎯ Failed Suites 2 ⎯⎯⎯⎯⎯⎯⎯

 FAIL  tests/b.test.ts [ tests/b.test.ts ]
${hook}
 FAIL  tests/c.test.ts > group
${error}
`;
    const alone = `${all(hook)}
 Test Files  2 failed (2)
      Tests  2 skipped (2)
`;
    expect(ask(alone)).toEqual(["tests/b.test.ts", "tests/c.test.ts"]);
    const both = (error: string) =>
      all(error) + each.replace("Test Files  1", "Test Files  3");
    expect(ask(both(hook))).toEqual([
      "tests/b.test.ts",
      "tests/c.test.ts",
      "tests/a.test.ts",
    ]);
    expect(ask(both(WRONG))).toBeNull();
  });

  it("takes everything else for a real failure", () => {
    const one: [string[], string][] = [[["tests/a.test.ts > maps"], TIMEOUT]];
    const suite =
      "⎯⎯⎯⎯⎯⎯ Failed Suites 1 ⎯⎯⎯⎯⎯⎯⎯\n\n FAIL  tests/c.test.ts [ tests/c.test.ts ]\nError: Test timed out in 5ms.";
    const unhandled =
      "⎯⎯⎯⎯⎯⎯ Unhandled Errors ⎯⎯⎯⎯⎯⎯\nError: [vitest-pool]: Worker forks emitted error.";
    expect(ask(vitest(one))).toEqual(["tests/a.test.ts"]);
    expect(ask(vitest(one, suite))).toBeNull();
    expect(ask(vitest(one, unhandled))).toBeNull();
    expect(ask(vitest(one, "     Errors  1 error"))).toBeNull();
    // One failure more was counted than is listed.
    expect(ask(vitest(one, "", 2))).toBeNull();
    // An assertion that only speaks of a timeout; a killed run; nothing.
    expect(
      ask(vitest([[["tests/a.test.ts > x"], `AssertionError: ${TIMEOUT}`]])),
    ).toBeNull();
    expect(ask(vitest(one).split(" Test Files")[0] ?? "")).toBeNull();
    expect(ask("")).toBeNull();
  });
});
