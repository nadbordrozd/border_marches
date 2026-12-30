#!/bin/bash
# live-check.sh [sha]
#
# Is the published game all right? Waits for the GitHub Pages deploy of that
# commit (default: the remote main's head), then opens the live site muted in
# headless Chrome (live-check.mjs): the menu, a started game on the Grand Tour
# map and a battle. No turn is played. Prints one line:
#
#   OK ...                exit 0
#   BROKEN site: ...      exit 1  the page fails for players
#   BROKEN deploy: ...    exit 1  this commit is not live; the old build still is
#   UNCHECKED ...         exit 2  no answer about the game (network, gh, Chrome)
#
# Screenshots go to .orchestration/live-check/ in the main checkout. Usually
# 2-4 minutes after a push, so run it in the background.
# LIVE_URL=<url> checks that address instead and waits for no deploy.
set -u
HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
# shellcheck source=/dev/null
. "$HERE/config.sh"
cd "$HERE" || exit 2
COMMON="$(git rev-parse --path-format=absolute --git-common-dir)" || exit 2
SHOTS="${STUDIO_STATE_DIR:-$(dirname "$COMMON")/.orchestration}/live-check"
SITE="https://nadbordrozd.github.io/border_marches/"
WORKFLOW="pages.yml"

if [ -n "${LIVE_URL:-}" ]; then
  exec node "$HERE/live-check.mjs" "$LIVE_URL" "$SHOTS"
fi

unchecked() { echo "UNCHECKED $*"; exit 2; }
remote_head() { git ls-remote "$REMOTE" "refs/heads/$MAIN_BRANCH" 2>/dev/null | cut -f1; }

if [ "$#" -gt 0 ]; then
  SHA="$(git rev-parse -q --verify "$1^{commit}")" || unchecked "no commit $1 here"
else
  SHA="$(remote_head)"
  [ -n "$SHA" ] || unchecked "cannot reach $REMOTE"
fi

# At most 80 looks, 15 s apart. Counted looks, not the clock: the Mac may sleep.
missing=0
SINCE=""
for _ in $(seq 80); do
  RUN="$(gh run list --workflow "$WORKFLOW" --commit "$SHA" --limit 1 \
    --json databaseId,status,conclusion,createdAt \
    --jq '.[0] // empty | "\(.databaseId)|\(.status)|\(.conclusion)|\(.createdAt)"' 2>/dev/null)" || RUN="error"
  IFS='|' read -r ID STATUS CONCLUSION CREATED <<< "$RUN"
  if [ "${STATUS:-}" = completed ] && [ "$CONCLUSION" = success ]; then
    SINCE="$CREATED"
    break
  fi
  if [ -z "$RUN" ]; then missing=$((missing + 1)); fi
  if [ "${STATUS:-}" = completed ] || [ "$missing" -ge 8 ]; then
    # A newer push replaces a waiting deploy, and a commit pushed together
    # with a later one has none: the head's deploy then holds this commit.
    HEAD_SHA="$(remote_head)"
    if [ -n "$HEAD_SHA" ] && [ "$HEAD_SHA" != "$SHA" ] && [ "${CONCLUSION:-}" != failure ]; then
      SHA="$HEAD_SHA"
      missing=0
      continue
    fi
    [ -n "$RUN" ] || unchecked "no deploy run for ${SHA:0:8}"
    echo "BROKEN deploy: run $ID for ${SHA:0:8} ended as $CONCLUSION (gh run view $ID --log-failed)"
    exit 1
  fi
  sleep 15
done
[ -n "$SINCE" ] || unchecked "the deploy of ${SHA:0:8} did not finish in 20 minutes"
exec node "$HERE/live-check.mjs" "$SITE" "$SHOTS" "${SHA:0:8}" "$SINCE"
