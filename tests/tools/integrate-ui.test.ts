/**
 * The browser gate in the integrator (bead border_marches-bzc.321.2): it runs
 * when a branch changes what shows, not for docs, tests or tools alone, and
 * never with SKIP_CHECKS=1 (the autopilot's revert of a broken live site
 * depends on that). The real integrate.sh and the real path list, in a
 * repository made for the test; the checks and the publishing are stand-ins.
 */
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { HEAVY_TIMEOUT } from "../timeouts.ts";
import { makeRepo } from "./integrate-repo.ts";

let repo: ReturnType<typeof makeRepo>;
beforeEach(() => {
  repo = makeRepo(`
CHECK_BUILD="echo build >> ran.txt"
CHECK_UI="echo ui >> ran.txt; exit \${UI_EXIT:-0}"
case " $INTEGRATE_STEPS " in *" ui "*) INTEGRATE_STEPS="build ui" ;; *) INTEGRATE_STEPS="build" ;; esac
`);
});
afterEach(() => repo.remove());
const integrate: typeof repo.integrate = (...args) => repo.integrate(...args);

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
    repo.git("rm", "-q", "src/old.ts");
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
