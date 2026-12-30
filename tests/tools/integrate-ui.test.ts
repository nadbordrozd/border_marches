/**
 * The browser gate in the integrator (bead border_marches-bzc.321.2): it runs
 * when a branch changes what shows, not for docs, tests or tools alone, and
 * never with SKIP_CHECKS=1 (the autopilot's revert of a broken live site
 * depends on that). The real integrate.sh and the real path list, in a
 * repository made for the test; the checks and the publishing are stand-ins.
 */
import { execFileSync, spawnSync } from "node:child_process";
import {
  chmodSync,
  copyFileSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  realpathSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { HEAVY_TIMEOUT } from "../timeouts.ts";

const TOOLS = join(import.meta.dirname, "../../tools/orchestration");
let repo = "";
// No setting of the machine's or of a calling git reaches the test's own.
const env = Object.fromEntries(
  Object.entries(process.env).filter(([k]) => !k.startsWith("GIT_")),
);
Object.assign(env, {
  GIT_CONFIG_GLOBAL: "/dev/null",
  GIT_CONFIG_SYSTEM: "/dev/null",
  GIT_AUTHOR_NAME: "t",
  GIT_AUTHOR_EMAIL: "t@t",
  GIT_COMMITTER_NAME: "t",
  GIT_COMMITTER_EMAIL: "t@t",
});
const git = (...args: string[]): string =>
  execFileSync("git", args, { cwd: repo, env, encoding: "utf8" });
const put = (path: string, text: string): void => {
  mkdirSync(dirname(join(repo, path)), { recursive: true });
  writeFileSync(join(repo, path), text);
};

beforeEach(() => {
  repo = realpathSync(mkdtempSync(join(tmpdir(), "bm-integrate-")));
  git("init", "-q", "-b", "main");
  const orch = "tools/orchestration";
  mkdirSync(join(repo, orch), { recursive: true });
  copyFileSync(join(TOOLS, "integrate.sh"), join(repo, orch, "integrate.sh"));
  // The real settings, with the last word on what runs.
  put(
    `${orch}/config.sh`,
    `${readFileSync(join(TOOLS, "config.sh"), "utf8")}
INSTALL_MARKER=""
CHECK_BUILD="echo build >> ran.txt"
CHECK_UI="echo ui >> ran.txt; exit \${UI_EXIT:-0}"
case " $INTEGRATE_STEPS " in *" ui "*) INTEGRATE_STEPS="build ui" ;; *) INTEGRATE_STEPS="build" ;; esac
`,
  );
  put(`${orch}/publish.sh`, "#!/bin/bash\necho HEAD=stand-in\n");
  chmodSync(join(repo, orch, "publish.sh"), 0o755);
  put(".gitignore", "ran.txt\n.orchestration/\n");
  put("src/old.ts", "export {};\n");
  git("add", ".");
  git("commit", "-qm", "start");
  git("checkout", "-qb", "w/x");
});
afterEach(() => rmSync(repo, { recursive: true, force: true }));

/** Integrates a branch that changes `paths`: the steps that ran. */
function integrate(paths: string[], more: Record<string, string> = {}) {
  for (const p of paths) put(p, `changed ${p}\n`);
  git("add", ".");
  git("commit", "-qm", "work", "--allow-empty");
  const r = spawnSync(
    "bash",
    [
      join(repo, "tools/orchestration/integrate.sh"),
      repo,
      "w/x",
      "none",
      "message",
    ],
    { cwd: repo, env: { ...env, ...more }, encoding: "utf8" },
  );
  let ran: string[] = [];
  try {
    ran = readFileSync(join(repo, "ran.txt"), "utf8").trim().split("\n");
  } catch {
    // Nothing ran.
  }
  return { ran, code: r.status, said: r.stdout };
}

describe("integrate.sh's ui step", { timeout: HEAVY_TIMEOUT }, () => {
  it.each([
    "src/ui/town.ts",
    "src/ui/town.css",
    "public/assets/units/goblin.png",
    "index.html",
    "package-lock.json",
  ])("runs for %s", (path) => {
    const r = integrate(["docs/a.md", path]);
    expect(r.ran).toEqual(["build", "ui"]);
    expect(r.code).toBe(0);
    expect(r.said).toMatch(/PUBLISHED/);
  });

  it("runs when a source file is only deleted", () => {
    git("rm", "-q", "src/old.ts");
    expect(integrate([]).ran).toEqual(["build", "ui"]);
  });

  it("is skipped for docs, tests and tools", () => {
    const r = integrate([
      "docs/design/src/public.md",
      "tests/ui/game-ui.test.ts",
      "tools/art/x.mjs",
      "CLAUDE.md",
    ]);
    expect(r.ran).toEqual(["build"]);
    expect(r.said).toMatch(/ui step skipped/);
    expect(r.said).toMatch(/PUBLISHED/);
  });

  it("is skipped with SKIP_CHECKS=1, as every other check", () => {
    const r = integrate(["src/ui/town.ts"], { SKIP_CHECKS: "1", UI_EXIT: "1" });
    expect(r.ran).toEqual([]);
    expect(r.code).toBe(0);
    expect(r.said).toMatch(/PUBLISHED/);
  });

  it("stops the publishing when the gate fails", () => {
    const r = integrate(["src/ui/town.ts"], { UI_EXIT: "1" });
    expect(r.code).toBe(3);
    expect(r.said).toMatch(/FAIL ui/);
    expect(r.said).not.toMatch(/PUBLISHED/);
  });
});
