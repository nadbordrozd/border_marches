# Autopilot

How the orchestrator works on the game without the user. It adds to CLAUDE.md
(roles, delegation, review, publishing), which still applies. Run commands
from the main checkout, after:

```bash
export PATH="$HOME/.local/pulp-wars-tools/beads:$PATH"
```

## Cycle

1. **Paused?** If `.orchestration/PAUSE` exists, see [Stop](#stop).
2. **Healthy?** `git status --short`, `tail -5 .orchestration/integrate.log`,
   and in the background `tools/orchestration/live-check.sh`. Anything broken
   comes first.
3. **Finish** what is in progress: `bd list --status in_progress`.
4. **Pick** (below) and spawn. At most 3 workers at once, never two on the
   same files: name in each prompt the files that the others own.
5. **Review** the diff and look at the screenshots yourself. Evidence belongs
   in `/Users/nadbor/projects/border_marches/.orchestration/evidence/<bead-id>/`,
   never only in the worktree: the harness deletes the worktree of a worker
   that commits nothing.
6. **Integrate**, then, with the sha from the PUBLISHED line, run in the
   background `tools/orchestration/live-check.sh <sha>`:
   - `OK`: go on.
   - `BROKEN site`: [revert](#a-publish-broke-the-live-site) at once.
   - `BROKEN deploy`: players still have the old build.
     `gh run rerun <run-id> --failed` once, check again, then fix the cause
     as P0.
   - `UNCHECKED`: nothing is known about the game. Run it again.
7. **Clean up**: `git worktree remove <worktree>`, only for the bead just
   published and without `--force`. Never touch any other worktree.
8. **Log** it (below) and go back to 1.

## What to pick

`bd ready -n 0 --exclude-label needs-user --exclude-type epic`, in this order:

1. anything broken in the live game;
2. the user's own requests;
3. a check that would have caught a defect which reached the user or your
   review;
4. what a player notices most;
5. old P3 follow-ups.

At least every second game bead must be something a player sees or feels:
the `[player]` marks in the log show whether one is due.

Fewer than 5 good beads ready? Give a worker a player review: open every
screen with `npm run screens` (no turns played), look at it as somebody new to
the game, and report the ten worst problems, ranked, with screenshots in its evidence
folder. File
the ones you agree with.

## Every correction becomes a check

When you, a worker or the user finds a defect, the bead that fixes it also
adds its check, the first of these that works:

1. a design in which the mistake cannot happen;
2. a type or lint rule;
3. a unit test;
4. a browser check;
5. only if none can: a sentence in `WORKER_BRIEF.md`.

Record the `VALIDATION_CATCH` comment.

## Decide or ask

**Do without asking:** fixes, interface polish, content, art within the
approved direction, new checks.

**Leave to the user:**

- removing or replacing a feature the user asked for or praised;
- a new faction or game mode;
- a changed art direction;
- a dependency that costs money;
- simulations the user has not allowed;
- spending above the limits;
- anything that cannot be undone.

For these, file the question with the options and your recommendation, and
work on something else:

```bash
bd create "<question>" -l needs-user -p 2 --design "<options; recommendation>"
bd update <id> --add-label needs-user      # a bead that exists already
bd list --label needs-user                 # the Needs-you list
bd update <id> --remove-label needs-user   # the user has answered
```

## Limits

- **PixelLab:** at most 1 USD a day; stop when 2 USD are left. No ElevenLabs.
  Before an art bead, add what running workers have spent to today's total
  (UTC), and tell the worker how much it may spend:

  ```bash
  grep "\"at\":\"$(date -u +%F)" art/costs.jsonl | jq -s 'map(.usd // 0) | add // 0'
  node tools/art/studio-art.mjs balance
  ```

- **Plan usage:** before each new bead, call the tool
  `mcp__ccd_session_mgmt__get_usage` (load it with ToolSearch). Above 80% of
  the 5-hour window or 85% of the week, start nothing new. Let running workers
  finish, then wait for the reset with a background `sleep <seconds>`, which
  wakes you when it ends.

## Stop

When the user says pause, run `touch .orchestration/PAUSE`; the user may also
create the file. Running workers finish and are published; start nothing.
Delete the file only when the user says to go on.

## A publish broke the live site

Undo it with a new commit, never a force push. This waits its turn behind a
running integration and publishes through `publish.sh`:

```bash
git worktree add .claude/worktrees/revert-<sha> -b w/revert-<sha> main
git -C .claude/worktrees/revert-<sha> revert --no-edit <sha>
SKIP_CHECKS=1 tools/orchestration/integrate.sh revert-<sha> w/revert-<sha> none "Revert <sha>: <what broke> (<bead-id>)"
tools/orchestration/live-check.sh
git worktree remove .claude/worktrees/revert-<sha>
bd reopen <bead-id> -r "<what broke>" && bd dolt push
```

If the revert conflicts, a worker fixes the fault as P0 instead. The reopened
bead also gets the check that would have caught it.

## Report

Append one line per published bead to `.orchestration/autopilot-log.md`,
marked `[player]` if a player notices it, else `[inside]`:

```text
- 2026-12-30 <bead-id> [player] <one sentence: what the player sees now> https://github.com/nadbordrozd/border_marches/commit/<sha>
```

Once a day, or when the user asks, send a short summary: **shipped** (what
changed for the player, with <https://nadbordrozd.github.io/border_marches/>),
**needs you** (the list above, each with your recommendation), **next**. Then
append `- <date> SUMMARY`, so that you know when the last one went out.
