# tools/orchestration/config.sh: studio orchestration settings for this repository.
# Owned by the project: /studio writes it once and never overwrites it (rerun
# /studio --refresh-config to regenerate it from detection). Sourced by
# integrate.sh, publish.sh and the session-start hook. No secrets here.
#
# Every CHECK_* command runs from the worktree root with `bash -c`; empty means
# "this repo has no such check" and the step is skipped.

MAIN_BRANCH="main"
REMOTE="origin"

# Dependencies for a fresh worktree: INSTALL_CMD runs when INSTALL_MARKER is missing.
INSTALL_CMD="npm ci"
INSTALL_MARKER="node_modules/.package-lock.json"

CHECK_FORMAT="npm run format:check"
CHECK_LINT="npm run lint"
CHECK_TYPECHECK="npm run typecheck"
# The routine unit tier: fast, never whole-game simulations.
CHECK_UNIT="npx vitest run"
CHECK_BUILD="npm run build"
# When nothing but time limits failed, the files that failed are appended to
# the same command and run again; the number of files at once follows the idle
# processors, at most VITEST_MAX_WORKERS when that is set (rerun.mjs).
# Focused tests: the test files named for a bead are appended to this command.
FOCUSED_TEST_CMD="npx vitest run"
# Asset hygiene: hash-checked masters and derived files (zero dependencies),
# then the ground bake's derivations (bead bzc.138, art/bake/grounds.json).
CHECK_ART="node tools/art/studio-art.mjs validate && node tools/art/ground-bake.mjs validate"

# The browser gate (bead bzc.321.2): the game's screens in headless Chrome,
# looked at for errors, missing pictures, cut text and buttons out of place.
# It runs only when the branch changes something that can show: a path that
# matches CHECK_UI_PATHS (extended regular expression). Docs, tests and tools
# alone skip it, and so does SKIP_CHECKS=1, as every other step.
CHECK_UI="npm run ui:gate"
# The same for some of its checks, when only their browser died: --only=<names>
# is appended. In a folder of its own, so that the whole gate's logs stay.
CHECK_UI_SOME="npm run ui:gate -- --out=.orchestration/ui/gate-rerun"
CHECK_UI_PATHS='^(src/|public/|index\.html$|vite\.config\.ts$|package(-lock)?\.json$)|\.css$'

# What integrate.sh runs before publishing, in order (names of the checks above
# plus "focused"). Add "unit" for risky work; the whole unit tier otherwise
# runs as a deliberate batch gate.
# The whole unit tier takes about 20 s today, so it runs on every
# integration; drop "unit" here if it grows past about a minute. It has no
# wall-clock assertions; speed budgets run on demand with `npm run perf`.
# Under load (several workers, load 20+ on 10 cores) it takes ~3 minutes:
# the heavy tests (many generated maps, whole games, many battles) carry a
# 300 s limit, HEAVY_TIMEOUT from tests/timeouts.ts; others keep the 30 s
# default from vite.config.ts. A new heavy test should use HEAVY_TIMEOUT.
INTEGRATE_STEPS="format lint typecheck focused unit art build ui"

# Where Claude Code's Agent tool puts worktrees (isolation: "worktree").
WORKTREE_ROOT=".claude/worktrees"

# Appended to every published commit message. Update it to the model in use.
COMMIT_TRAILER="Co-Authored-By: Claude Opus 5.6 <noreply@anthropic.com>"

# Extra PATH entries for tools that are not on PATH on this machine (node, bd).
# Entries that do not exist are harmless, so cloud sessions can share this file.
EXTRA_PATH="$HOME/.local/pulp-wars-tools/beads"
