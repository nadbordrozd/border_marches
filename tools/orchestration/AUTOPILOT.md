# Autopilot

How the orchestrator works on the game without the user. It adds to CLAUDE.md
(roles, delegation, review, publishing), which still applies.
Pick work and settle design questions by [docs/VISION.md](../../docs/VISION.md).
Run commands from the main checkout, after:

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
5. **Review** the diff and look at the screenshots yourself, in
   `.orchestration/evidence/<bead-id>/`.
6. **Integrate.** `integrate.sh` runs as many test files at once as there are
   idle processors (at most `VITEST_MAX_WORKERS`, when set). What only timed
   out it runs again by itself: test files up to 6 times, browser checks whose
   browser died twice. `TIMEOUT` after all reruns means the computer, not the
   change: integrate again when it is awake. Only if the same file times out
   on an awake, quiet computer too, give it to the worker. After PUBLISHED,
   run in the background `tools/orchestration/live-check.sh <sha>`:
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
2. new requests from the user;
3. a check for a defect that reached the user or your review;
4. the workstreams, two or three of them moving at once, in this order:
   painted screens (bzc.322), the computer player (bzc.324), ways to play and
   creature worth (bzc.323), plain texts (bzc.321.8), pacing (bzc.325);
5. the rest, by priority.

Between equals, take the one that serves the vision more. At least every
second game bead must be something a player sees or feels (`[player]` in the
log).

**Player review:** after every fifth `[player]` line in the log, or when fewer
than 5 good beads are ready. A fresh worker opens every screen with
`npm run screens` (no turns played) as somebody new to the game, and ranks the
ten worst problems against the vision, with screenshots. File the ones worth
doing.

**Finished** only when two reviews in a row find nothing worth doing.

## Every correction becomes a check

The bead that fixes a defect also adds its check, the first of these that
works:

1. a design in which the mistake cannot happen;
2. a type or lint rule;
3. a unit test;
4. a browser check;
5. only if none can: a sentence in `WORKER_BRIEF.md`.

Record the `VALIDATION_CATCH` comment.

## Decide or ask

"Don't ask for permission just do it." Decide by the vision; record the call
and its principle in the bead. Only these wait for the user:

- a new faction;
- dropping one of the six factions or a basic mechanic;
- spending above the limits;
- anything that cannot be undone.

File the question and work on something else:

```bash
bd create "<question>" -l needs-user -p 2 --design "<options; recommendation>"
bd update <id> --add-label needs-user      # a bead that exists already
bd list --label needs-user                 # the Needs-you list
bd update <id> --remove-label needs-user   # the user has answered
```

## Limits

- **PixelLab:** at most 3 USD a day; stop when 1 USD is left. No ElevenLabs.
  Before an art bead, add what running workers have spent to today's total
  (UTC), and tell the worker how much it may spend:

  ```bash
  grep "\"at\":\"$(date -u +%F)" art/costs.jsonl | jq -s 'map(.usd // 0) | add // 0'
  node tools/art/studio-art.mjs balance
  ```

- **Simulations:** never a gate, and nothing waits for them.
  - Narrow tests of one change (minutes): freely.
  - Wide runs and whole games: on special occasions. One at a time, at most 60
    minutes and 4 processes, started with `nice -n 19`. Write these limits in
    the worker's prompt.
- **Computer player:** at most 2 seconds of thinking per turn.
- **Plan usage:** before each new bead, call the tool
  `mcp__ccd_session_mgmt__get_usage` (load it with ToolSearch). Above 80% of
  the 5-hour window or 85% of the week, start nothing new: let running workers
  finish, then wait for the reset with a background `sleep <seconds>`.

## Stop

When the user says pause, run `touch .orchestration/PAUSE` (the user may also
create it). Running workers finish and are published; start nothing.
Delete the file only when the user says to go on.

## A publish broke the live site

Undo it with a new commit, never a force push:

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

After a player review append `- <date> REVIEW <number worth doing>`.

Once a day, or when the user asks, send a short summary: **shipped** (what
changed for the player, with <https://nadbordrozd.github.io/border_marches/>),
**needs you** (the list above, each with your recommendation), **next**. Then
append `- <date> SUMMARY`, so that you know when the last one went out.
