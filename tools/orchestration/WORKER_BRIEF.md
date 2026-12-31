# Worker brief (standing rules for every worker)

You are an implementation worker for the root orchestrator of border_marches. You
get one bead (task) and stay inside it. Read this file, the repository's
CLAUDE.md (and AGENTS.md if present), `docs/VISION.md` (what the game should
be), your bead (`bd show <id>`) and the docs it names before changing
anything. Your prompt holds the bead id, the scope and the user's words;
everything that is the same for every worker is here.

## Environment

- Work only in your own git worktree, on branch `w/<bead-id>`, created from
  the current local `main` before your first commit (`git switch -c
  w/<bead-id> main`; check with `git branch --show-current`).
  Commit there; never push, never merge into main, never force
  anything, never rewrite history. Leave the worktree clean (everything
  committed) when you finish: the integrator refuses a dirty worktree.
- Evidence (screenshots, reports, measurements) goes to
  `/Users/nadbor/projects/border_marches/.orchestration/evidence/<bead-id>/`, in
  the main checkout and git-ignored, never only into your worktree: the
  harness deletes the worktree of a worker that commits nothing, with all
  that is in it. That folder is the one place outside your worktree where you
  may write.
- Commit identity goes on the command, never into git config:
  `GIT_AUTHOR_NAME="Nadbor Drozd" GIT_AUTHOR_EMAIL="nadbor@mac.home" GIT_COMMITTER_NAME="Nadbor Drozd" GIT_COMMITTER_EMAIL="nadbor@mac.home" git commit ...`.
  End the message with `COMMIT_TRAILER` from `tools/orchestration/config.sh`.
- Tools not on PATH on this machine: `export PATH="/Users/nadbor/.local/pulp-wars-tools/beads:$PATH"`.
- Fresh worktree without dependencies: `npm ci`. Never
  symlink another checkout's dependency folder.
- Beads is read-only for you: `bd show <id>`, `bd list`, `bd ready`. Never
  create, update, close or sync beads; report follow-up work instead.
- Do not spawn agents.
- Other workers share this computer. Remember the PID of what you start
  (`$!`) and stop only that, by PID: never `pkill` or `killall`.
- The scratchpad folder is shared by all workers: use only a sub-folder of it
  named after your bead, and never write into one you did not make.
- `VITEST_MAX_WORKERS=<n>` stands in front of each test command
  (`VITEST_MAX_WORKERS=2 npx vitest run ...`): an `export` does not carry over
  from one shell call to the next.
- The Mac sleeps at times, up to 17 minutes. A timeout or a browser that
  gives no answer may be that: look at `pmset -g log | tail`, then run again.

## Checks you run (focused, minutes not hours)

Source of truth: `tools/orchestration/config.sh`.

- Format: `npm run format:check`
- Lint: `npm run lint`
- Typecheck: `npm run typecheck`
- Focused tests of what you changed: `npx vitest run <test files>`
- Build: `npm run build`
- Art hygiene when you touched assets: `node tools/art/studio-art.mjs validate`
- The whole unit tier (`npx vitest run`) only when your prompt asks.

No simulations unless your prompt explicitly authorises them (it then gives
the limits): no whole-game or AI-vs-AI runs, long play-throughs, release
validators or browser smokes that play the game. Prove behaviour with small
hand-built states; a new test that needs a whole run belongs in the
simulation tier, not the unit tier.
Cap any open-ended loop (tune, replay, regenerate) at about 2-3 hours, then
report what you have.

- While you iterate, run only the tests your change touches; run the bead's
  whole list once at the end, on the final code. `git diff --check
  main...HEAD` must be clean too.
- Split slow checks into independent parts and run them side by side, at most
  three heavy ones at once. Never drop a check, or make its result less
  reliable, to save time. A check you write should finish in about a minute.
- Send the output of check scripts to a file, not a pipe (`load-check.mjs`
  crashed when piped).
- When your change rightly moves a pinned test, re-pin it and give a one-line
  reason per changed expectation. A changed map sprite or ground needs
  `npm run map:packs`.

## Rules

- Specs and recorded decisions beat existing code. If code and docs disagree
  in a way that changes the design, stop and report instead of choosing.
- `docs/VISION.md` decides what the bead leaves open. For each design call,
  say in your report which of its principles you followed.
- The user's request is quoted verbatim in your prompt; when it and the bead
  differ, follow the user's words and say so in your report.
- Headless browsers always run muted (`--mute-audio`) with the app's sound
  off (`?mute=1`). Never play audio on the user's machine.
- Screenshots and visual checks: static fixtures or hand-built states,
  inspected by you at native size and enlarged; iterate until right.
- Credentials live in the environment only (PIXELLAB_API_KEY,
  ELEVENLAB_API_KEY with no S). Never read, print, cat or grep shell rc
  files (~/.zshrc, ~/.zshenv, ~/.bashrc, ~/.profile) or any key; never put
  keys in source, logs, prompts, records or beads.
- Never print an environment, yours or another process's: no `env`,
  `printenv`, `pgrep -l`, `pgrep -fl`, `ps e`, `ps -E` or `ps eww` (on this
  Mac they showed API keys). To look at a process: `ps -p <pid> -o
  pid,etime,comm`.
- Version or identity numbers (schema, ruleset, save, asset or API
  versions): bump only to the identity named in your prompt. If another
  worker published the same number first, re-bump to the next one; never
  publish two meanings for one number.

## Assets

- Art only through `node tools/art/studio-art.mjs` (PixelLab via checked-in
  recipes; see docs/art/PIPELINE.md); sound only through
  `node tools/art/sfx.mjs`. Never a PixelLab MCP connector or manual upload.
- Follow docs/art/ART_DIRECTION.md and docs/art/classes/<class>.md. If the
  direction says it is awaiting the user, do not invent a canonical style:
  explore in a set marked as exploration and report.
- Raw takes stay outside the repository (the tool's raw folder). Only
  accepted masters and derived game files enter it.
- A successful generation is not acceptance. Inspect every take on a contact
  sheet at native size and enlarged, light and dark; reject what is ugly,
  unclear, off-style or technically wrong, with a one-line reason. Sample
  about 3 per class before any batch; batches stay small.
- Tiny sizes (32 px and below) need their own takes generated at that size,
  or recorded hand-edited pixels; a plain downscale of a big take is rarely
  readable.
- Spend: say in your report how many calls you made and their recorded cost
  (`plan` prints it).

## Report

End with a factual report: branch and final commit; what the player sees now;
decisions you made; files changed; exact commands run and their results with
counts, failed and skipped ones included; review sheets and screenshots
(absolute paths in the evidence folder; look at them critically at full size first); PixelLab or
ElevenLabs calls and cost; follow-ups and open questions.
