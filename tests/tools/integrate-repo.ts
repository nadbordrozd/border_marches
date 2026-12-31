/**
 * A repository made for a test of tools/orchestration/integrate.sh: the real
 * script and the real settings, with the test's own last word on what runs;
 * the publishing is a stand-in.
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

const TOOLS = join(import.meta.dirname, "../../tools/orchestration");
// No setting of the machine's or of a calling git or integrator reaches the
// test's own.
const env = Object.fromEntries(
  Object.entries(process.env).filter(
    ([k]) =>
      !k.startsWith("GIT_") &&
      !["VITEST_MAX_WORKERS", "STUDIO_STATE_DIR", "SKIP_CHECKS"].includes(k),
  ),
);
Object.assign(env, {
  GIT_CONFIG_GLOBAL: "/dev/null",
  GIT_CONFIG_SYSTEM: "/dev/null",
  GIT_AUTHOR_NAME: "t",
  GIT_AUTHOR_EMAIL: "t@t",
  GIT_COMMITTER_NAME: "t",
  GIT_COMMITTER_EMAIL: "t@t",
});

export function makeRepo(settings: string) {
  const root = realpathSync(mkdtempSync(join(tmpdir(), "bm-integrate-")));
  const git = (...args: string[]): string =>
    execFileSync("git", args, { cwd: root, env, encoding: "utf8" });
  const put = (path: string, text: string): void => {
    mkdirSync(dirname(join(root, path)), { recursive: true });
    writeFileSync(join(root, path), text);
  };
  const orch = "tools/orchestration";
  git("init", "-q", "-b", "main");
  mkdirSync(join(root, orch), { recursive: true });
  for (const file of ["integrate.sh", "rerun.mjs"])
    copyFileSync(join(TOOLS, file), join(root, orch, file));
  const real = readFileSync(join(TOOLS, "config.sh"), "utf8");
  put(`${orch}/config.sh`, `${real}\nINSTALL_MARKER=""\n${settings}\n`);
  put(`${orch}/publish.sh`, "#!/bin/bash\necho HEAD=stand-in\n");
  chmodSync(join(root, orch, "publish.sh"), 0o755);
  put(".gitignore", "ran.txt\nsays/\n.orchestration/\n");
  put("src/old.ts", "export {};\n");
  git("add", ".");
  git("commit", "-qm", "start");
  git("checkout", "-qb", "w/x");

  /** Integrates a branch that changes `paths`: what ran and what was said. */
  const integrate = (
    paths: string[],
    more: Record<string, string> = {},
    focused: string[] = [],
  ) => {
    for (const p of paths) put(p, `changed ${p}\n`);
    git("add", ".");
    git("commit", "-qm", "work", "--allow-empty");
    const script = join(root, orch, "integrate.sh");
    const r = spawnSync(
      "bash",
      [script, root, "w/x", "none", "message", ...focused],
      { cwd: root, env: { ...env, ...more }, encoding: "utf8" },
    );
    let ran: string[] = [];
    try {
      ran = readFileSync(join(root, "ran.txt"), "utf8").trim().split("\n");
    } catch {
      // Nothing ran.
    }
    return { ran, code: r.status, said: r.stdout };
  };
  const remove = (): void => rmSync(root, { recursive: true, force: true });
  return { root, git, put, integrate, remove };
}
