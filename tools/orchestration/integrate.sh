#!/bin/bash
# Installed by the /studio skill, with this repository's own ui step (bead
# bzc.321.2) and reruns (bzc.321.18) since: no longer updated by /studio.
#
# integrate.sh <worktree> <branch> <bead-id|none> <commit message> [focused test files...]
#
# The serial background integrator. Run it from the main checkout with the
# Bash tool's run_in_background, one call per finished worker; calls queue on a
# lock so publications never interleave. It merges main into the worker
# branch (inside the worker's worktree), runs INTEGRATE_STEPS from config.sh,
# then publish.sh squash-publishes to main, pushes, verifies the remote, closes
# the bead and syncs the tracker. One line per outcome goes to
# .orchestration/integrate.log; full check output to .orchestration/out/.
#
# Exit codes: 0 PUBLISHED, 1 setup problem, 2 CONFLICT (send back to the
# worker: merge main and resolve), 3 a check FAILED (send back to the worker),
# 4 publish failed (see the message; the local commit is kept when the push failed),
# 5 TIMEOUT: nothing but time limits failed, on every rerun (integrate again
# when the computer is awake and not busy).
#
# Tests that only timed out run again, also files whose process could not start
# in time, and nothing else does: a sleeping Mac does that to healthy tests
# (rerun.mjs). A timeout never counts as a pass.
# SKIP_CHECKS=1 skips the checks (the branch was already checked on this main).
set -u
HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
# shellcheck source=/dev/null
. "$HERE/config.sh"
export PATH="${EXTRA_PATH:+$EXTRA_PATH:}$PATH"
COMMON="$(git -C "$HERE" rev-parse --path-format=absolute --git-common-dir)" || exit 1
MAIN_REPO="$(dirname "$COMMON")"
STATE="${STUDIO_STATE_DIR:-$MAIN_REPO/.orchestration}"
mkdir -p "$STATE/out"
LOG="$STATE/integrate.log"

[ "$#" -ge 4 ] || { echo "usage: integrate.sh <worktree> <branch> <bead-id|none> <message> [tests...]"; exit 1; }
WT="$1"; BR="$2"; BEAD="$3"; MSG="$4"; shift 4
case "$WT" in
  /*) W="$WT" ;;
  */*) W="$MAIN_REPO/$WT" ;;
  *) W="$MAIN_REPO/$WORKTREE_ROOT/$WT" ;;
esac
SAFE_BR="$(echo "$BR" | tr '/ ' '__')"
OUT="$STATE/out/integrate-$SAFE_BR.out"
say() { echo "$(date '+%Y-%m-%d %H:%M:%S') $BR $*" >> "$LOG"; echo "$BR $*"; }

# Serial queue: one integration at a time. A lock left by a dead process is broken.
LOCK="$STATE/integrate.lock"
until mkdir "$LOCK" 2>/dev/null; do
  holder="$(cat "$LOCK/pid" 2>/dev/null || true)"
  if [ -n "$holder" ] && ! kill -0 "$holder" 2>/dev/null; then rm -rf "$LOCK"; continue; fi
  sleep 5
done
echo $$ > "$LOCK/pid"
trap 'rm -rf "$LOCK"' EXIT

cd "$W" 2>/dev/null || { say "FAIL no worktree at $W"; exit 1; }
[ "$(git branch --show-current)" = "$BR" ] || { say "FAIL worktree $W is not on branch $BR"; exit 1; }
if [ -n "$(git status --short | grep -v '^??')" ]; then say "FAIL dirty worktree (worker must commit everything)"; exit 1; fi
if ! git merge -q --no-ff --no-edit "$MAIN_BRANCH" > "$OUT" 2>&1; then
  FILES="$(git diff --name-only --diff-filter=U | tr '\n' ' ')"
  git merge --abort 2>/dev/null
  say "CONFLICT $FILES(merge $MAIN_BRANCH into $BR and resolve in the worktree, then integrate again)"
  exit 2
fi

fail_step() { # <name> <output>
  say "FAIL $1: $(grep -m 3 -iE 'error|fail|✗|×' "$2" | tr '\n' ' ' | cut -c1-300) (full output: $2)"
  exit 3
}

run_step() {
  local name="$1" cmd="$2"
  [ -n "$cmd" ] || return 0
  bash -c "$cmd" > "$OUT" 2>&1 || fail_step "$name" "$OUT"
}

# What ran again, one per line, for the log line at the end.
AGAIN_TESTS=""
AGAIN_SCREENS=""

# After a run that failed: when nothing but time limits failed, runs what
# failed again, each time only what still does. Returns when all of it has
# passed; otherwise the step ends here, with FAIL or TIMEOUT.
run_again() { # <name> <tests|screens> <most reruns> <command>
  local name="$1" kind="$2" most="$3" cmd="$4" out="$OUT" try=0 left
  local IFS=$'\n' # $left below is one argument per line
  while left="$(node "$HERE/rerun.mjs" "$kind" "$out")"; do
    case "$kind" in
      tests) AGAIN_TESTS="$AGAIN_TESTS$left"$'\n' ;;
      screens) AGAIN_SCREENS="$AGAIN_SCREENS$(echo "${left#--only=}" | tr ',' '\n')"$'\n' ;;
    esac
    if [ "$try" -eq "$most" ]; then
      say "TIMEOUT $name: still out of time after $most reruns, no other failure: $(echo "$left" | tr '\n' ' ')(full output: $out)"
      exit 5
    fi
    try=$((try + 1))
    echo "$BR $name: out of time, rerun $try of $most: $(echo "$left" | tr '\n' ' ')"
    out="${OUT%.out}.rerun.out"
    # shellcheck disable=SC2086
    bash -c "$cmd \"\$@\"" again $left > "$out" 2>&1 && return 0
  done
  fail_step "$name" "$out"
}

run_tests() { # <name> <command> [test files...]
  local name="$1" cmd="$2" few=2
  shift 2
  [ -n "$cmd" ] || return 0
  VITEST_MAX_WORKERS="$(node "$HERE/rerun.mjs" workers)" bash -c "$cmd \"\$@\"" tests "$@" > "$OUT" 2>&1 && return 0
  [ "${VITEST_MAX_WORKERS:-}" = 1 ] && few=1
  VITEST_MAX_WORKERS="$few" run_again "$name" tests 6 "$cmd"
}

run_ui() {
  [ -n "${CHECK_UI:-}" ] || return 0
  bash -c "$CHECK_UI" > "$OUT" 2>&1 && return 0
  [ -n "${CHECK_UI_SOME:-}" ] || fail_step ui "$OUT"
  run_again ui screens 2 "$CHECK_UI_SOME"
}

# " (4 files, 1 browser check rerun after timeouts)", or nothing.
reruns() {
  local files screens said=""
  files="$(echo "$AGAIN_TESTS" | sort -u | grep -c .)"
  screens="$(echo "$AGAIN_SCREENS" | sort -u | grep -c .)"
  [ "$files" -eq 0 ] || said="$files file$([ "$files" -eq 1 ] || echo s)"
  [ "$screens" -eq 0 ] || said="$said${said:+, }$screens browser check$([ "$screens" -eq 1 ] || echo s)"
  echo "${said:+ ($said rerun after timeouts)}"
}

if [ "${SKIP_CHECKS:-0}" != 1 ]; then
  if [ -n "$INSTALL_CMD" ] && [ -n "$INSTALL_MARKER" ] && [ ! -e "$INSTALL_MARKER" ]; then
    bash -c "$INSTALL_CMD" > "$OUT" 2>&1 || { say "FAIL install ($INSTALL_CMD)"; exit 3; }
  fi
  for step in $INTEGRATE_STEPS; do
    case "$step" in
      format) run_step format "$CHECK_FORMAT" ;;
      lint) run_step lint "$CHECK_LINT" ;;
      typecheck) run_step typecheck "$CHECK_TYPECHECK" ;;
      unit) run_tests unit "$CHECK_UNIT" ;;
      build) run_step build "$CHECK_BUILD" ;;
      # The browser gate, when the branch (main is merged in) changes what shows.
      ui)
        if git diff --name-only --no-renames "$MAIN_BRANCH...HEAD" | grep -qE "${CHECK_UI_PATHS:-.}"; then
          run_ui
        else
          echo "$BR ui step skipped: nothing that shows has changed"
        fi ;;
      art) [ -f tools/art/studio-art.mjs ] && run_step art "$CHECK_ART" ;;
      focused)
        [ "$#" -eq 0 ] || run_tests "focused tests" "$FOCUSED_TEST_CMD" "$@" ;;
      *) say "FAIL unknown INTEGRATE_STEPS entry $step"; exit 1 ;;
    esac
  done
fi

RESULT="$("$HERE/publish.sh" "$BR" "$BEAD" "$MSG" 2>&1)"
if echo "$RESULT" | grep -q "^HEAD="; then
  say "PUBLISHED $(echo "$RESULT" | grep '^HEAD=')$(reruns)"
else
  say "FAIL publish: $(echo "$RESULT" | tail -2 | tr '\n' ' ')"
  exit 4
fi
