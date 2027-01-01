# Adventure AI v1

Bead `border_marches-bzc.19`. The computer player of the adventure map:
`AdventureAi` in `src/core/ai/` implements `PlayerController`
(`src/core/game/controller.ts`) and replaces the stand-in `SimpleAi` in the
game (`src/ui/game.ts`). `SimpleAi` stays as the baseline of the match
runner.

The design below is v1; [Iteration 1](#iteration-1-bead-bzc21) at the end
of this file lists what changed since (fight estimates, the turn budget,
town defence, troop trips, puzzle sites) and supersedes v1 where they
differ, and [Iteration 2](#iteration-2-bead-bzc22) after it (fight
families, who is winning, openings, spells, quests) supersedes both.
[Iteration 3](#iteration-3-bead-bzc23) (the fast cost model, capital
defence, consolidation, waystones, the difficulty levels) follows, and
[Iteration 4](#iteration-4-bead-bzc41) (the war plan, the home guard by
value, routes beside pointless stops, errands, Easy and Hard measured)
after it, and [Iteration 5](#iteration-5-bead-bzc3241) (the day log, no
one-way trips, threats by the walk, one army, the limit on a turn's work)
and [Iteration 6](#iteration-6-bead-bzc3242) (coming back after a lost army,
holding towns, spending gold) after it, and
[Iteration 7](#iteration-7-bead-bzc3243) (fights by the quick battle, troops
before buildings) comes last and supersedes all of them where they differ.

## Design

Every `decide(state, player)` call looks at the state afresh and returns
the most urgent action, in this order:

1. **Site choice** at the object a hero stands on: hire at a dwelling, a
   stat at the arena (academy when rich), a Keepers' Vault treasure by
   prize value, a curse lifted.
2. **Hero upkeep**: assemble a Marvel, wear a found artifact in an empty
   slot or over a cheaper one (never a cursed one), read a scroll of sight,
   drink a mana potion when low.
3. **Towns** (`economy.ts`): hire a second hero at once and a third when
   rich (day 10+, 8500 gold); build one building a day by a rank that
   works for any faction tree (Town Hall, tier-2 dwelling, fort, tier-3,
   City Hall, tier-4, marketplace, guild 1, tier-5, silo, specials,
   drills, upper fort and guild), missing requirements first; save for a
   key building it cannot afford (rank 50 or lower, and the tier 6
   dwelling at its own rank since bead bzc.243; and buy its missing
   resource at the market); recruit everything when a hero is in town, at
   the week's end or under threat, otherwise only what the key building
   leaves. The main hero takes the garrison along, except (after week one)
   the tier-1 stack, which stays as the town's guard.
4. **Ferry**: a secondary hero next to the main hero hands over every
   stack that fits, keeping one creature.
5. **Dowse and dig**: Dowse early in the week; a hero on a marked cell
   with full movement digs. So does one where the hunt for a rumour's
   treasure goes on best (`digTargets`, CONTENT_MAP_OBJECTS 4).
6. **Movement**. The strongest hero ("main") plans first, then the
   others, each skipping targets already taken. A target's score is its
   net value per day of travel (`value / (cost / maxMp + 0.35)`) within
   four days' reach. Targets: pickups, mines (enemy mines x1.3), artifacts,
   dwellings, banks, shrines and other sites (`objectValueFor`, with AI
   filters for quests not met, levels too low, full mana, loops), towns
   (x2; an enemy's +8000), unexplored ground (28 gold per new cell in
   sight, weighted down as the map fills), own towns with troops to fetch
   (only when they add 15% to the army, scaled by how much more strength
   is needed), the main hero (for a secondary carrying troops), neutral
   stacks (what they guard plus a clearing value rising with the day plus
   the unexplored ground around them) and enemy heroes. Reach is the
   AI's own Dijkstra (`reach.ts`) that walks through object entrances a
   visit only stops at, so ground behind a site in a narrow pass counts.
   Pickups block their cell (bead bzc.49, RULES_V2 5.6): a pickup is a
   target at the cheapest next cell outside every zone and entrance, and
   its walk ends by reaching for it; one whose cell lies in a zone gives
   its value to the guarding stacks. Reach walks on through a pickup (it
   is taken for free, then its cell is open), so ground behind one
   counts, for a rival's reach too; a walk through one ends reaching for
   it. A walk to any target also stops
   beside a pickup worth having that it passes, takes it (free), and goes
   on with the next decision.
7. **Fights** (`strength.ts`): a fast fight-value ratio (hero Attack and
   Defense ~3% a point, the fort's Defense bonus) settles clear cases
   (below 0.8 lost, above 3 won); close calls are fought for real on a
   copy with the game's resolver (`battleSetup` + auto-battle), at most
   one per decision and four per turn, cached by both armies. A fight is a
   target only when it is won and the loss share is under the cap (main
   hero 30%, towns 50%, enemy heroes 55%, secondaries 10-20%); its value
   is reduced by the troops lost, priced lower when reserves wait at home.
   Stacks whose zones cover the attack cell (chained fights) are added.
8. **Safety**: no hero ends its day where a visible enemy hero stronger
   than it (counting a town's garrison) can strike next turn; a hero in
   such a spot retreats, preferably into a town. A weak hero in a
   threatened town stays to defend it, and the main hero comes home
   when a stronger enemy nears a town it can still defend.
9. **Level-ups** by class skill weights (upgrades preferred), feats by
   their skill tags, times the share of the faction's own spells the hero
   could still learn with the feat (a vow that bars them all counts 0,
   bead bzc.317); chests are gold, or experience for a main hero under
   level 10 when gold is plentiful; Borrowed Day when it brings the target
   within reach today.

Determinism: no randomness, ties broken by map order. The goal memory (a
25% bonus for yesterday's target), the futility memory (a site visited
without effect is skipped for a week) and the fight cache live in the
controller instance; a reloaded game starts them empty.

Fog: targets are read from the player's explored cells. (Pathfinding's
zones of control include stacks in unexplored cells, a small leak of the
existing movement rules.)

## Rules changes made for the AI

- `GameAction` gained `use-site`, `dig`, `cast` (adventure spell) and
  `trade` (marketplace).
- `aiStep` waits for the human only when a side's player has no
  controller (`humanPlayer()` still names player 0 in an all-AI match).
- `settleOutcome`: a game with no human player never ends by elimination
  (the match runner stops it at its day limit).

## Evaluation

Simulation tier only (never the unit tier):

```sh
node tools/sim/run-ts.mjs tools/sim/match.ts --ai v1 --size M --players 3 --seeds 11,12 --days 84
node tools/sim/run-ts.mjs tools/sim/match.ts --ai simple --map keepers-toll --seeds 11
node tools/sim/run-ts.mjs tools/sim/match.ts --size S --seeds 11 --explain 1:30 --trace 1:20-24
node tools/sim/run-ts.mjs tools/sim/match.ts --size S --seeds 11 --factions lost-world,dwarves
```

`run-ts.mjs` bundles the entry with rolldown (Node's type stripping cannot
load the battle engine's parameter properties) into `.orchestration/sim/`.
Every day each player's metrics are recorded (`src/core/ai/match.ts`):
army fight value (heroes and garrisons), main hero's fight value, gold
income, mines, towns, heroes, explored share of passable cells, guards
cleared (by the player / by anyone / at start), neutral towns left, top
hero level, artifacts, idle heroes, buildings; plus turn time, the time
spent deciding, and actions the rules refused. `--trace` prints a player's
actions, `--explain` its targets, refused fights and a fog map.

## Results (2026-11-25, main at ff405d2 merged)

84 days, every player an AI. Per player at day 84 (day 28 in brackets
where it tells the story): army = fight value of all armies and
garrisons; guards = stacks cleared by anyone / at start; nt = neutral
towns left; explored = that player's share of passable cells.

**Before** (`SimpleAi`), every map and seed alike: no building after the
start, 500 gold a day, 0-2 mines, 1 town, 0 guards cleared, 5-28%
explored, army 12.7-14.3k (only town growth sitting in the garrison),
main hero 1.8k all game, every neutral town left.

**After** (`AdventureAi`):

| Map           | Seed | Survivor(s) at d84 | Army d28 → d84                             | Income             | Mines     | Towns     | Explored    | Guards cleared | nt  | Top level   |
| ------------- | ---- | ------------------ | ------------------------------------------ | ------------------ | --------- | --------- | ----------- | -------------- | --- | ----------- |
| S, 2 players  | 11   | humans             | 22.2k → 120.7k                             | 8000               | 12        | 4         | 100%        | 27/27          | 0   | 14          |
| S, 2 players  | 12   | humans             | 17.0k → 99.0k                              | 7750               | 14        | 3         | 100%        | 25/25          | 1   | 4           |
| M, 3 players  | 11   | humans             | 32.4k → 191.3k                             | 11000              | 18        | 4         | 94%         | 41/47          | 1   | 12          |
| M, 3 players  | 12   | goblins            | 21.2k → 185.2k                             | 12000              | 21        | 5         | 100%        | 41/41          | 0   | 12          |
| Keepers' Toll | 11   | humans             | 18.8k → 198.0k                             | 10000              | 13        | 5         | 100%        | 53/53          | 0   | 11          |
| Keepers' Toll | 12   | humans and undead  | 7.4k → 83.1k / 11.8k → 35.9k               | 4500 / 5750        | 8 / 6     | 2 / 3     | 81% / 84%   | 46/53          | 0   | 5 / 9       |
| Hourglass (L) | 11   | goblins            | 33.9k → 185.3k                             | 15500              | 15        | 7         | 91%         | 99/101         | 0   | 19          |
| Hourglass (L) | 12   | all three          | 29.4k → 72.2k, 8.8k → 44.9k, 12.6k → 22.9k | 7250 / 6250 / 3000 | 8 / 8 / 7 | 3 / 2 / 2 | 56-59% each | 99/101         | 0   | 18 / 11 / 2 |

The matches are aggressive: on S and M maps one AI usually eliminates the
others in weeks 3-8 (attacking weaker heroes and empty or weakly held
towns), then clears the rest of the map alone. Armies grow every week
(steadily, about 25-35k fight value a week for the leader after month
one); by month three the map is explored, nearly every guard is gone and
the neutral towns are taken (all of them in six of eight runs; one is
left in S seed 12 and M seed 11). In the one
three-way game that stays open (Hourglass seed 12) every player still
grows and the guards are cleared.

Speed (headless, M-class maps): the whole AI turn averages 60-250 ms, of
which deciding is 60-230 ms; the slowest single turns reach 0.8-2.4 s,
almost all of it simulated close-call battles (capped at four per turn)
and the battles actually fought. No action was refused by the rules in
any run.

## Known weaknesses (next iteration)

1. Early hero wars decide most games: a player whose main hero meets a
   stronger one in week 1-3 loses everything; towns are lightly held (only
   the tier-1 stack stays home) and there is no counter-attack planning.
2. Turn time spikes past 1 s when several close fights are simulated in
   one turn with the battle AI v2; a cheaper estimate (or a time budget)
   is needed.
3. The main hero can shuttle between two towns to collect troops (seen in
   the browser on S seed 11) instead of pushing on; secondaries ferry too
   little.
4. Spells and sites are used thinly: no Green Road, Parley, Tow Line or
   Opening Salvo; key tents, gates, seer quests and obelisk puzzles are
   only taken when they lie on the way.
5. A battle the resolver ends with both sides wiped out ("defender wins"
   with no survivors) is refused by applyBattleResult and leaves the
   battle pending: the match stalls (seen once, M seed 12 before the last
   change). That is a battle-layer fix (follow-up bead).

Raw per-day metrics: `.orchestration/sim/match-v1-*.json` and
`final-*.txt` (git-ignored, reproducible with the commands above).

## Iteration 1 (bead bzc.21)

Played AI-against-AI matches on S (2 players), M (3 players) and both
named maps, seeds 11-13, 84 days each; traced the worst players day by
day; watched rounds in muted headless Chrome (port 6295, `?mute=1`, the
human side only ending its turns); and replayed the passive-human case
headless (`--idle 0`).

### What was wrong (worst first)

1. **Whole armies thrown away on "easy" fights.** The fast estimate called
   fights at a fight-value ratio of 3 to 6 sure wins, and the one
   simulation of a close call used the real battle's seed (a prophecy
   that did not hold once anything changed). Before the 15-round limit
   was adjudicated by fight value (bead bzc.24), the auto-battle could not
   finish some stray stacks: 9 whipping boys held 59 undead troops (ratio
   5.0) in 12 seeds of 20, 33 bellhops held 72 (ratio 6.1) in 19 of 20.
   The undead main hero died that way on day 1-9 in several seeds and the
   player was out by week two or three.
2. **The main hero changed at every hire.** A fresh hire with a bigger
   starting army became "main" and the old main ferried it every stack,
   then the hire lost them all in its first fight.
3. **A broke player never recruited.** Saving for the Town Hall kept the
   gold back on every day, even with the army gone; heroes idled with one
   creature for a week while 5000 gold sat in the treasury.
4. **Towns emptied in front of an enemy.** The main hero took the whole
   garrison except tier 1 even with an enemy hero two days away, and a
   town under threat was worth less than an enemy town nearby.
5. **Hero wars on coin flips.** Enemy heroes were attacked at 55% expected
   losses on one simulation.
6. **Turn time.** 75% of all CPU went into simulated battles (the battle AI
   v2 rehearses moves; a 14-stack battle takes 1-1.7 s); four per turn
   made 1.5-5 s turns.
7. **Back-and-forth for troops; thin ferrying** (secondaries fetched troops
   only for a main hero more than 10 cells away, and only 300 fight value
   or more).
8. **Puzzle sites ignored.** A Keymaster's Tent was worth 0 (so keys came
   only by accident), obelisks 500, the Keystone was never dug, seer
   quests were never pursued.

### What changed

- **Fight estimates** (`strength.ts`): simulations use their own seed
  (`deriveSeed(seed, "ai", ...)`), never the battle's. Fights up to a ratio
  of 6 are simulated (was 3). A won fight is simulated again with a second
  seed and the worse outcome counts; when the budget has no room for the
  second, the first is kept and the fight waits for a later decision. An
  unsimulated fight below ratio 3, or against creatures a simulation saw
  hold out at ratio 2 or more ("stubborn"), waits for budget rather than
  being taken on a guess; bigger fights take the guess with its losses
  doubled.
- **Turn budget**: per turn at most 6 simulations (2 per decision) and
  500 predicted milliseconds of them (`predictedMs`, 5 ms per stack
  squared on the field, so a 14-stack battle is never simulated). The
  budget counts predictions, not the clock, so a match plays identically
  on any machine and under any load.
- **Sticky main hero**: the main hero changes only when it is gone or
  another hero scores 1.6 times as much (+500).
- **Town defence**: a town with a visible enemy hero within about two days
  is on alert: its garrison stays home (unless the main hero is there and,
  with the garrison, 1.3 times the enemy), and it recruits everything. A
  threatened town (enemy stronger than its defence) is worth 40000 to the
  main hero (was 20000), an alert one 6000; an enemy hero near one of our
  towns is worth 5000 more as a target (counter-attack).
- **Clear advantage**: enemy heroes are attacked only at a fight-value
  ratio of 1.3 or more, both simulations won and at most 40% losses (main;
  secondaries 15%); enemy towns with a garrison at ratio 1.2 and 45%.
- **Townless**: with no town left every town is worth 40000 more and may
  cost 90% of the army; a town the player once owned is worth 6000 more.
- **Troops**: after the main hero took troops in a town, it walks back
  there within five days only for 45% of its army (30% when a secondary can
  ferry, else 15%). Secondaries pick up a garrison worth 10% of the main
  army and fetch troops for a main hero more than 6 cells away. A player
  whose main hero has less than 1500 + 150 x day of power recruits before
  saving for any building.
- **Puzzle sites**: a Keymaster's Tent is worth 2500 plus what each closed
  gate of its colour hides (a flood fill behind the gate: object values
  and unexplored cells); an obelisk 500 + 6000 / obelisks; once every
  obelisk is seen the Keystone's cell is a dig target worth 9000; a seer
  hut's "defeat that stack" or "visit that site" quest adds 60% of its
  reward to the stack or site.
- **Spells**: Opening Salvo before attacking an adjacent stack; Green Road
  when walking through forest reaches a target today that scores 1.3
  times the best without it. Both are guild-level-2 pages, which the build
  order reaches late: neither was cast in the traced matches (Dowse and
  Borrowed Day were).
- **Runner** (`tools/sim/match.ts`): a `SUMMARY` line per seed with the
  first player-against-player battle, the first town lost, eliminations,
  guards cleared by day 56, end armies and turn time (mean, p95, max);
  `--idle <p>` makes a player pass (a passive human); `run-ts.mjs` bundles
  per process so runs can go in parallel.
- **UI**: the game's AI uses its own default resolver for estimates (one
  line in `src/ui/game.ts`).

### Before and after

Before: the AI of main at 4e8de38 (after the balance bead's adjudicated
round limit); after: this iteration on the same main. Both measured the
same evening on the same machine, seeds 11-13, 84 days, every player an
AI; "a → b" is before → after. Turn ms is the whole AI turn including the
battles it fights; deciding ms is the controller alone.

| Map           | Seed | 1st PvP fight (day) | 1st town lost (day) | 1st elimination (day) | Guards cleared by d56 | Leader's army d84 | Turn ms mean | Turn ms p95 | Turn ms max | Deciding ms max |
| ------------- | ---- | ------------------- | ------------------- | --------------------- | --------------------- | ----------------- | ------------ | ----------- | ----------- | --------------- |
| S, 2 players  | 11   | 10 → 8              | 10 → 22             | 44 → 30               | 100% → 100%           | 141k → 171k       | 277 → 196    | 1135 → 564  | 2494 → 1314 | 2404 → 561      |
| S, 2 players  | 12   | 8 → 8               | 12 → 14             | 16 → 14               | 72% → 100%            | 193k → 203k       | 93 → 86      | 381 → 305   | 528 → 531   | 527 → 330       |
| S, 2 players  | 13   | 12 → 3              | 15 → 48             | 23 → 48               | 96% → 89%             | 178k → 137k       | 115 → 122    | 456 → 352   | 629 → 625   | 627 → 625       |
| M, 3 players  | 11   | 8 → 8               | 8 → 12              | 18 → 60               | 100% → 96%            | 247k → 83k        | 216 → 192    | 743 → 539   | 1512 → 1428 | 1510 → 1132     |
| M, 3 players  | 12   | 15 → 16             | 19 → 16             | 25 → 20               | 80% → 83%             | 257k → 284k       | 155 → 255    | 595 → 764   | 1049 → 1023 | 792 → 927       |
| M, 3 players  | 13   | 13 → 7              | 14 → 6              | 31 → 20               | 78% → 96%             | 119k → 285k       | 451 → 313    | 1573 → 1081 | 4654 → 1734 | 2145 → 894      |
| Keepers' Toll | 11   | 22 → 20             | 23 → 20             | 47 → 80               | 79% → 98%             | 173k → 124k       | 442 → 213    | 2004 → 662  | 3077 → 1241 | 3075 → 582      |
| Keepers' Toll | 12   | 16 → 29             | 23 → 29             | - → -                 | 91% → 79%             | 167k → 151k       | 247 → 203    | 928 → 578   | 3202 → 1078 | 3179 → 689      |
| Keepers' Toll | 13   | 15 → 15             | 41 → 15             | 69 → 30               | 79% → 100%            | 136k → 229k       | 654 → 334    | 2992 → 1008 | 5392 → 1606 | 5132 → 1061     |
| Hourglass (L) | 11   | 18 → 20             | 22 → 24             | 43 → 42               | 91% → 67%             | 243k → 154k       | 294 → 196    | 985 → 527   | 2148 → 1154 | 1199 → 535      |
| Hourglass (L) | 12   | 15 → 13             | 15 → 23             | 19 → 47               | 72% → 67%             | 130k → 166k       | 270 → 261    | 1082 → 773  | 1979 → 2113 | 1447 → 679      |
| Hourglass (L) | 13   | 13 → 18             | 15 → 15             | 19 → 37               | 82% → 73%             | 177k → 110k       | 451 → 268    | 1474 → 695  | 3031 → 964  | 3019 → 871      |

Means over the twelve matches:

| Metric                                   | Before | After |
| ---------------------------------------- | ------ | ----- |
| First player-against-player battle (day) | 13.8   | 13.8  |
| First town lost (day)                    | 18.1   | 20.3  |
| First elimination (day; 85 if none)      | 36.6   | 42.8  |
| Matches with an elimination by day 21    | 4      | 3     |
| Guards cleared by day 56                 | 85%    | 87%   |
| Turn ms p95                              | 1196   | 654   |
| Turn ms max                              | 2475   | 1234  |
| Deciding ms max                          | 2088   | 740   |

On main before the balance change (old 30-round limit, the stall fix
only) the same comparison was starker, because the round-limit losses
were the main killer: first town lost on day 19.6 → 36.8, first
elimination 39.3 → 50.2, eliminations by day 21 in 4 → 2 matches, turn p95
762 → 495 ms; guards cleared by day 56 fell 86% → 78% (more players stay
in and contest the map). Against a passive human on the Keepers' Toll
the AI grew to 33-67k fight value by day 42, cleared 36-37 of 53 guards
and took the human's town on day 18 and 39 (the human army never moved).

On M maps the controller now decides in at most 0.9-1.1 s in the worst
turn (was 0.8-2.1 s), and the whole turn's p95 is 0.5-1.1 s; the whole turn
still reaches 1.0-1.7 s when the AI fights a big real battle (the battle
AI's own cost, outside the adventure AI).

Puzzle sites and spells in full-length traces of five players during
the iteration (Hourglass seed 12, Keepers' Toll seed 12): keys taken by
two players (one took two), obelisks visited by four of the five (up to
six), Dowse cast 14 times with 3 digs, Borrowed Day 4 times.

### Remaining weaknesses (iteration 2), worst first

1. **Big battles cost too much time.** The battle AI v2 takes 1-1.7 s for
   a 13-14-stack battle, both when the AI simulates and when the rules
   resolve the real one; the adventure AI never simulates those (it
   guesses), and whole turns with such a battle still pass 1 s. A cheap
   battle-AI mode for simulations (no rehearsal, no hero acts) would let
   the AI simulate big fights and keep turns short.
2. **Estimates are reset by every army change.** The cache is keyed by
   both armies, so after each fight or recruit all estimates are
   recomputed; with the budget a hero fights about two simulated fights a
   turn. Clearing on the large three-player map is slower than before
   (67-73% of guards by day 56 on the Hourglass vs 72-91%).
3. **Three-player wars of attrition.** 7-46 player battles per match on M
   and L maps with towns changing hands back and forth; no joint attack by
   two heroes, no regrouping, no reading of who is winning.
4. **Early losses still decide some matches.** 3 of 12 had an elimination
   by day 21 (S seed 12 on day 14, M seeds 12 and 13 on day 20); a second
   town taken early is left empty and falls to the first passing hero, and
   the build order and first-week plan are not adapted per faction.
5. **Adventure spells.** Green Road and Opening Salvo need guild level 2
   (rank 66 in the build order) and a school rank, so the AI rarely knows
   them; Parley and Read the Seal are not used at all; seer quests for an
   artifact, creatures or level are not pursued.

Raw metrics: `.orchestration/sim/base3-*.json` and `it7-*.json`
(git-ignored); reproduce with `node tools/sim/run-ts.mjs
tools/sim/match.ts --size M --players 3 --seeds 11,12,13 --days 84`.

## Iteration 2 (bead bzc.22)

Worked on iteration 1's remaining weaknesses 2-5 (the battle AI's own
cost waits for bead bzc.37's fast mode), measured with AI-against-AI
matches and a passive human (`--idle 0`), and watched two games in muted
headless Chrome with the human only ending its turns.

### What changed

- **Fight families** (`strength.ts`). Every full (worst-of-two) simulated
  result is also kept per family: the guard's creature types and fort
  bonus, the attacker's lead faction and ranged share (`familyKey`), not
  the counts. A later fight of that family is predicted from it
  (`inferFromFamily`): a loss seen at this strength ratio or above is a
  loss; a win seen at this ratio or below is a win, its losses scaled by
  the square of the ratio (`scaleLoss`); a win seen within 10% above the
  ratio still counts, its losses padded by a quarter; a loss between the
  two blocks the guess (then it is simulated). Recruits, lost stacks and
  levels no longer reset what the AI knows about a guard type: in the
  final runs 827 estimates came from families against 3074 simulations.
  The budget's cost model is an option (`OracleOptions.costOf`,
  `AdventureAiOptions.simCost`): a faster resolver (bzc.37) passes its
  own and the same turn budget buys more simulations, no other change.
- **Reach fix** (`reach.ts`). A stack's own cell ends a walk. A hero
  starting inside a zone could plan a path "through" the stack, a fight
  its estimate never saw.
- **Who is winning** (`strategy`). Each turn: our power (heroes and
  garrisons) against each rival's (its heroes as last seen within three
  weeks, its explored garrisons), our power a week ago, and the days we
  attacked each rival. A rival attacked twice in ten days while our power
  did not grow 10% in a week, and that we do not outweigh 1.6 to 1, is a
  stalled war: its heroes and towns need a fight-value edge of 1.7 and
  are worth 40% less (defending our towns keeps the normal rules). With
  two or more rivals left, a rival stronger than us needs 1.5; a rival we
  outweigh two to one is pressed at 1.2.
- **Coordination.** The main hero gathers its reserves when a rival hero
  or garrisoned town within three days is too strong for it alone but
  not with what the secondaries carry: their meeting is worth 2.5 times
  the troops plus 3000 and any amount counts. A main hero outmatched by a
  rival hero within about two days falls back on a town with troops
  (+8000). No bouncing: a hero guarding a town on alert does not leave it
  for another on alert, nor for a threatened one while its own is
  threatened, and a town it stood in during the last three days does not
  call it back on alert (a main hero had walked between two alert towns
  for days, seen in M seed 11).
- **Openings** (`economy.ts OPENINGS`): week one builds the cheap ranged
  or fast dwelling first (its creatures arrive at once), then income or
  the fort: humans archery range, town hall, fort, barracks; undead
  charnel pit, town hall, fort, wailing tower; goblins powder shed, fort,
  wolf kennels, town hall. The main hero's targets more than its
  faction's wander range from its first town (`WANDER_DAYS`: 2 days'
  walk, goblins 3) count a third in days 1-14.
- **Economy.** A rich player buys at the market what any blocked building
  lacks (keeping 12000 gold): long games had 50-70k gold sitting unspent
  with no essence. A fourth hero from day 21 with 17500 gold.
- **Magic.** A player with a magic-leaning hero (or one with a school
  skill) ranks guild levels 1 and 2 as key buildings (27 and 44, was 42
  and 66). Level-ups weigh a school skill double when its rank unlocks an
  adventure page the hero knows but cannot cast (a page needs a rank in
  its school: tier 2 needs rank 1, tier 3 rank 2).
- **Spells and sites.** Parley on a small stack in front of something
  worth having when the fight is refused, cast from a cell within 2 of
  the stack outside every zone (the hero walks there first; bzc.39);
  Opening Salvo likewise stops 2 cells short of a stack it means to
  fight, casts, then attacks; Read the Seal on a
  rival hero in range every three days when at least half the mana is
  left (the AI's estimates do not need the reading, and it never reads a box
  or a bag); Second Helping on our own dwelling before hiring; Tow Line
  from a pylon to the marked pylon nearest the best target when it saves
  more than a day; Drills bought at a drill yard for the army's creatures
  when 4000 gold stays after the price (the last three from bead bzc.32).
- **Seer quests.** An artifact quest adds 60% of the reward to that
  artifact on the map (unless a hero carries it), a creatures quest 50%
  to the stray hut that sells them (unless a hero has enough); the
  "defeat" and "visit" leads of iteration 1 stay. Level quests are met
  by playing on.
- **Runner**: `--no-families` and `--no-openings` (ablations); the
  `SUMMARY` line adds simulations, family predictions and deferrals.

### Before and after

Before: the iteration-1 AI on today's main (bzc.32 map leftovers, bzc.34
content leftovers and bzc.26 merged); after: this iteration on the same
main. Both ran at the same time on the same machine (16 matches on 10
cores, so absolute turn times are about 1.5 times a quiet machine's),
seeds 11-13, 84 days; "a → b" is before → after.

Every player an AI:

| Map           | Seed | 1st PvP fight (day) | 1st town lost (day) | 1st elimination (day) | PvP fights | Guards cleared by d56 | Leader's army d84 | Turn ms p95 | Turn ms max | Deciding ms max |
| ------------- | ---- | ------------------- | ------------------- | --------------------- | ---------- | --------------------- | ----------------- | ----------- | ----------- | --------------- |
| S, 2 players  | 11   | 14 → 13             | 14 → 14             | 73 → 41               | 32 → 19    | 97% → 72%             | 81k → 168k        | 1207 → 1228 | 1937 → 1840 | 891 → 1832      |
| S, 2 players  | 12   | 8 → 11              | 16 → 18             | 16 → 39               | 3 → 6      | 100% → 96%            | 220k → 195k       | 491 → 817   | 1005 → 1823 | 651 → 855       |
| S, 2 players  | 13   | 6 → 8               | 9 → 12              | 33 → 22               | 16 → 7     | 78% → 100%            | 153k → 196k       | 1168 → 1271 | 4036 → 2641 | 1312 → 1325     |
| M, 3 players  | 11   | 7 → 7               | 19 → 3              | 29 → 8                | 29 → 17    | 70% → 77%             | 148k → 213k       | 877 → 783   | 1661 → 1244 | 1655 → 1141     |
| M, 3 players  | 12   | 5 → 13              | 17 → 13             | 23 → 19               | 11 → 17    | 71% → 88%             | 209k → 220k       | 889 → 1435  | 3274 → 3832 | 1174 → 1671     |
| M, 3 players  | 13   | 7 → 14              | 7 → 17              | 33 → 48               | 31 → 33    | 74% → 65%             | 141k → 117k       | 528 → 718   | 1051 → 1371 | 483 → 735       |
| Keepers' Toll | 11   | 20 → 17             | 23 → 17             | - → 23                | 14 → 2     | 77% → 100%            | 128k → 248k       | 1166 → 1425 | 2096 → 1895 | 1725 → 1177     |
| Keepers' Toll | 12   | 18 → 22             | 21 → 25             | 66 → -                | 26 → 20    | 77% → 89%             | 138k → 166k       | 1152 → 1400 | 1502 → 3826 | 1462 → 2201     |
| Keepers' Toll | 13   | 15 → 18             | 15 → 18             | - → 34                | 14 → 4     | 79% → 94%             | 166k → 259k       | 524 → 601   | 1101 → 1040 | 1086 → 752      |
| Hourglass (L) | 11   | 14 → 20             | 14 → 31             | 31 → 65               | 15 → 17    | 53% → 81%             | 211k → 194k       | 1091 → 1139 | 4083 → 3828 | 1216 → 1223     |
| Hourglass (L) | 12   | 16 → 12             | 16 → 12             | 44 → 36               | 19 → 22    | 50% → 67%             | 199k → 329k       | 828 → 731   | 2255 → 1938 | 1299 → 760      |
| Hourglass (L) | 13   | 14 → 14             | 31 → 21             | 43 → 23               | 14 → 25    | 76% → 92%             | 167k → 138k       | 547 → 574   | 1674 → 1600 | 747 → 588       |

Player 0 passive (`--idle 0`, a human who only ends turns); "AI out" is
the first AI player eliminated (by another AI), "AI army d42" the
strongest AI's:

| Map           | Seed | Human out (day) | AI out (day) | AI army d42 | Guards cleared by d56 | Leader's army d84 | Turn ms p95 |
| ------------- | ---- | --------------- | ------------ | ----------- | --------------------- | ----------------- | ----------- |
| S, 2 players  | 11   | 10 → 17         | - → -        | 72k → 63k   | 100% → 100%           | 192k → 197k       | 739 → 621   |
| S, 2 players  | 12   | 11 → 11         | - → -        | 73k → 65k   | 96% → 96%             | 220k → 205k       | 386 → 423   |
| S, 2 players  | 13   | 8 → 9           | - → -        | 76k → 65k   | 100% → 100%           | 203k → 206k       | 459 → 510   |
| M, 3 players  | 11   | 36 → 11         | 35 → 9       | 61k → 102k  | 77% → 98%             | 211k → 287k       | 901 → 1026  |
| M, 3 players  | 12   | 51 → 32         | 25 → 25      | 61k → 58k   | 88% → 100%            | 200k → 242k       | 906 → 611   |
| M, 3 players  | 13   | 7 → 16          | - → -        | 41k → 39k   | 65% → 67%             | 171k → 195k       | 711 → 850   |
| Keepers' Toll | 11   | 37 → 36         | - → -        | 63k → 46k   | 83% → 81%             | 199k → 193k       | 814 → 668   |
| Keepers' Toll | 12   | - → 24          | - → -        | 53k → 67k   | 89% → 87%             | 184k → 248k       | 1138 → 655  |
| Keepers' Toll | 13   | 31 → 23         | - → -        | 64k → 75k   | 87% → 98%             | 214k → 241k       | 1036 → 1228 |
| Hourglass (L) | 11   | 21 → 28         | - → -        | 77k → 76k   | 82% → 69%             | 137k → 242k       | 921 → 1111  |
| Hourglass (L) | 12   | 11 → 36         | - → -        | 76k → 74k   | 65% → 83%             | 150k → 175k       | 869 → 1096  |
| Hourglass (L) | 13   | 21 → 34         | - → 56       | 78k → 67k   | 70% → 83%             | 154k → 318k       | 522 → 558   |

Means over the twelve matches of each table:

| Metric                                  | All AI: before | All AI: after | Passive human: before | Passive human: after |
| --------------------------------------- | -------------- | ------------- | --------------------- | -------------------- |
| Guards cleared by day 56                | 75%            | 85%           | 83%                   | 89%                  |
| Leader's army at day 84                 | 163k           | 204k          | 186k                  | 229k                 |
| Player-against-player battles per match | 18.7           | 15.8          | 8.8                   | 6.8                  |
| First town lost (day)                   | 16.8           | 16.8          | 20.9                  | 19.4                 |
| First AI eliminated (day; 85 if none)   | 46.8           | 36.9          | 75.8                  | 71.3                 |
| AI eliminations by day 21               | 1              | 2             | 0                     | 1                    |
| Human eliminated (day; 85 if none)      | -              | -             | 27.4                  | 23.1                 |
| Turn ms p95                             | 872            | 1010          | 784                   | 780                  |
| Turn ms max                             | 2140           | 2240          | 1714                  | 1538                 |
| Deciding ms max                         | 1142           | 1188          | 859                   | 837                  |

Reading: the AI clears more of the map (on the Hourglass by day 56:
53/50/76% → 81/67/92% with every player an AI, back in iteration 0's
72-91% band in two seeds of three), builds bigger armies (+25%), fights
fewer player battles, and beats a passive human sooner. Early losses are
not fixed: the openings give stronger week-one armies and matches are
decided sooner (first elimination on day 47 → 37 on average; M seed 11
lost its undead capital on day 3 to a goblin hero that walked into the
empty town, out on day 8). The turn budget is unchanged (it counts
predicted milliseconds); whole turns are about as long as before, a
little longer in AI-only games, because the armies and their real
battles are bigger. An ablation on the Keepers' Toll and M maps (56
days, passive human, `--no-families` and `--no-openings`) showed no clear
effect of either feature alone at three seeds: the spread between seeds
is larger than the effect.

### Watched in the browser

Muted headless Chrome on port 6295 (`?mute=1&autostart=1`), the human
only ending its turns; one screenshot and a state dump per day
(`.orchestration/sim/it2/watch.mjs`, git-ignored). S seed 11: the AI hired
a second hero on day 1, ferried the first hero's army to it, cleared
nine stacks by day 15 and took the human's empty capital on day 15
(walking past the human hero next to it); its secondary hero sat in town
with one creature on days 10-13. Keepers' Toll seed 12: the AI took a
neutral town on day 12, kept growing garrisons in both its towns (24-42
creatures) and came within seven cells of the human's town on day 23,
then turned away (the human's town and hero stayed in its fog, so a
human sees nothing of this).

### Remaining weaknesses (iteration 3), worst first

1. **Empty capitals in week one.** A town with no garrison falls to the
   first rival hero that finds it (M seed 11: day 3, out on day 8); the
   openings make week-one heroes stronger and such raids likelier. The
   home guard starts only in week two, and a rival coming out of
   unexplored ground is not seen until it arrives.
2. **Adjacent-only map spells cannot be used by walking.** Parley and
   Opening Salvo needed the stack adjacent to the hero, but stepping into
   a stack's zone starts the fight at once, so a hero was adjacent only
   when it started there. Fixed in bzc.39: both reach 2 cells (RULES_V2
   2.8) and the AI stops 2 cells short to cast. (Item 1 is eased by the
   same bead's starting militia, RULES_V2 5.5.)
3. **Big battles still cost 1-4 s** (the battle AI's own cost, bzc.37);
   whole AI turns reach 2-4 s in AI-only games on busy cores.
4. **Weak secondary heroes idle or wander with one creature**; neutral
   towns with 70-110 creature garrisons are left for weeks; one-way
   waystones are not used in route planning.
5. **War judgement is coarse.** The who-is-winning check counts heroes
   as last seen and explored garrisons only; three-player maps still have
   15-33 player battles per match, and a player that wins a war does not
   consolidate (captured towns hold only what they recruit).

Raw metrics: `.orchestration/sim/it2/b2-*.json` (before) and `f1-*.json`
(after), table `final-table.txt` (git-ignored); reproduce with `node
tools/sim/run-ts.mjs tools/sim/match.ts --size M --players 3 --seeds
11,12,13 --days 84 [--idle 0]`.

## Battle AI fast mode (bead bzc.37)

The battle AI v2 (`src/core/battle/ai.ts`) scores every candidate by
rehearsing it on the engine, and a hero side searches its best three hero
acts one ply deeper (each a whole second search). A 13-14-stack battle
took 1-1.7 s, both when the adventure AI simulated a fight
(`src/core/ai/strength.ts`) and when the rules resolved an AI-only
battle. The battle AI now has two modes (`AiOptions.mode`).

### Where each mode is used

One switch, `UNWATCHED_BATTLE_AI = "fast"` in
`src/core/battle/resolver.ts`: `createBattleResolver()` plays that mode
unless asked otherwise, and it is the resolver of every battle resolved
without the battle screen: the adventure AI's fight simulations (the
oracle in `strength.ts` gets it from `AdventureAi`) and the battles of an
AI with another AI or with neutrals (`settle` in
`core/game/controller.ts`, with the game's resolver in `src/ui/game.ts`).
A battle with a human side opens the battle screen, whose AI calls
`chooseAiAction` without a mode: the full mode, auto-combat and quick
battle included; so do the battle screen's intents (`rehearse.ts`) and
balance runs (`npm run sim:battles`, policy `v2`). `runAutoBattle` and
`autoPlay` default to the full mode too (`AutoBattleOptions.ai`).

### What the fast mode does

- **Incremental placed estimate.** A move or attack hex is ranked by the
  board's value with the stack standing there, without re-evaluating the
  board: the threat map (every stack's best strike next turn) is computed
  once per decision; per hex only the moving stack's own strike and the
  strikes against it are recomputed, and an enemy shooter it would stand
  next to loses its shot. It equals the full evaluation of the placed
  board (a test checks it).
- **Tighter pruning.** Two moves rehearsed (full: six); one hex per
  attack target; attacks and shots ranked by that estimate plus the
  strike's damage value, the best three rehearsed (full: every attack
  from every hex, every shot); area shots ranked by the value around the
  hex, three rehearsed; Hit and Run on the best attack only.
- **Hero acts.** No second ply: a hero act counts its own gain (the
  stack's best action is assumed to gain as much after it as now). Each
  cast tries its three most valuable stack targets (and every target
  without a stack); only the best cast gets Echo and Fuel options. In an
  auto-played battle a side searches its hero acts at its first decision
  of a round and at its last (the cheaper last-turn threshold), not at
  every stack's turn between.
- **Heals wait for wounds** (bead bzc.317). A hero act that heals pays for
  the HP it could have healed and found no wound for (`AiWeights.healRoom`,
  `healWaste`: the same act with every own stack down to its last creature
  shows its full size), so Miracle at Dawn is no longer cast on scratches
  in round 1. Its worth rose from 9 to 34 points of army
  ([BALANCE.md](BALANCE.md) section 22).
- **Reuse within a battle.** An auto-played battle keeps one memo
  (`createAiMemo`): strike rates (damage per creature of one stack on
  another) by both stacks' identity, side and conditions, recomputed every
  three rounds, and the round of each side's last hero search. The choice
  then depends on the battle's earlier decisions, so only auto-play passes
  a memo; `chooseAiAction` without one stays a pure function of the state.
- **Determinism and legality.** Candidates still come only from the legal
  lists (`legalActions`, the acts' own checks); ranking ties go to the
  earliest. Same setup, same battle (tests replay auto-battles and check
  every action with `actionError` over seeded faction and guard battles).

Two exact speed-ups apply to both modes and change no decision: a
creature's value per HP is memoised (it computed the fight value, with a
square root, on every call) and the per-decision rate cache uses nested
maps instead of string keys. The full mode's decisions are unchanged
(identical `sim:battles` tables and identical adventure matches) at about
3.5 times less time per decision (9.2 → 2.6 ms at the mid stage).

### Results (2026-11-25, main at 6061468 merged)

Resolve time of whole battles (all decisions and the engine), each mode
on both sides of the same 12 seeded faction battles per size with full
heroes and stage kits; the modes alternate battle by battle so load falls
on both alike (`npm run sim:battles -- --mode timing --seeds 12`; the
machine was shared with other runs, load 11-17, so absolute times are
about twice a quiet machine's):

| Size   | Stacks (mean) | Stage | Full mean / median / max ms | Fast mean / median / max ms | Full / fast |
| ------ | ------------- | ----- | --------------------------- | --------------------------- | ----------- |
| Small  | 6             | early | 142 / 169 / 246             | 32 / 35 / 53                | 4.5x        |
| Medium | 10            | mid   | 409 / 419 / 694             | 98 / 101 / 156              | 4.2x        |
| Large  | 12            | late  | 766 / 764 / 1403            | 146 / 154 / 221             | 5.2x        |

Against the full mode as it was before this bead (without the two exact
speed-ups) the fast mode is about 15-18 times faster.

Fast against full in mirrored battles (`npm run sim:battles -- --a
v2-fast --b v2 --only faction`, every faction pairing, each seed played
twice with the sides swapped):

| Stage | Budget, hero level | Battles | Fast wins | Decision ms fast / full |
| ----- | ------------------ | ------- | --------- | ----------------------- |
| Early | 8,000, 5           | 216     | 48.7%     | 0.70 / 3.42             |
| Mid   | 30,000, 11         | 216     | 47.3%     | 1.15 / 4.94             |
| Late  | 80,000, 18         | 144     | 46.7%     | 1.49 / 6.83             |
| All   |                    | 576     | 47.7%     |                         |

The fast mode gives up about 2 points (the standard error of 576 battles
is about 2 points), within the 5 points allowed. No illegal action in any
run. (Win rates were measured just before main's bzc.22 and bzc.39 were
merged; those changed no battle code or battle numbers.)

Adventure AI turn time (every player an AI, seeds 11 and 12, 60 days),
before (main's battle AI) and after (this bead, fast by default), with
the full mode for comparison; the six runs ran at the same time on the
shared machine (absolute times inflated by the load, the ratios hold):

| Map           | Seed | Turn ms p95: before → fast (full) | Turn ms max: before → fast (full) |
| ------------- | ---- | --------------------------------- | --------------------------------- |
| M, 2 players  | 11   | 623 → 66 (209)                    | 757 → 104 (278)                   |
| M, 2 players  | 12   | 489 → 52 (213)                    | 1059 → 69 (393)                   |
| Hourglass (L) | 11   | 391 → 67 (145)                    | 959 → 118 (324)                   |
| Hourglass (L) | 12   | 316 → 80 (133)                    | 897 → 103 (362)                   |

With the full mode the matches play exactly as before (same fights, same
eliminations). With the fast mode the simulated fights come out a little
differently, so the matches diverge: on M seed 12 the second player still
falls (day 51 instead of 31) and 84% of the guards are cleared by day 56
(100% before); on the Hourglass seed 11 a player is out on day 30 (none
before); seed 12 plays 25 player battles instead of 15. A second run
earlier in the day, before AI iteration 2 was merged, gave the same
picture (turn p95 384-869 → 134-159 ms, max 641-1779 → 175-368 ms).

The turn budget is unchanged: `predictedMs` (strength.ts) still counts in
the full mode's milliseconds, so the AI simulates as many fights as
before, five times faster. Passing the fast mode's cost model
(`AdventureAiOptions.simCost`) would let it simulate more fights a turn
instead (iteration 3).

Raw metrics: `.orchestration/sim/c-{before,fast,full}-{M,HG}.json`
(git-ignored); reproduce with `node tools/sim/run-ts.mjs
tools/sim/match.ts --size M --seeds 11,12 --days 60 [--battle-ai
full]` and `--map hourglass-marches`.

## Iteration 3 (bead bzc.23)

Worked on iteration 2's remaining weaknesses with the fast battle AI
(bzc.37) and the starting militia (bzc.39) in place, measured with
AI-against-AI matches and a passive human (`--idle 0`), and watched both
named maps in muted headless Chrome with the human only ending its turns.

### What changed

- **Fast cost model** (`strength.ts fastPredictedMs`, 1.2 ms per stack
  squared, a quarter of `predictedMs`): the default of
  `AdventureAiOptions.simCost`, since the default resolver plays the fast
  mode. The match runner passes `predictedMs` with `--battle-ai full`.
  With the Normal budget (400 predicted ms, 16 simulations a turn, 4 a
  decision; was 500 full-mode ms, 6 and 2) the AI simulates 2-4 times as
  many fights a match (M 3p: 105-177 → 332-440; Hourglass 223-308 →
  473-566), big battles included.
- **Capital defence.** The tier-1 stack stays home from day one (was day
  8): the starting militia's tier-1 stack is the capital's guard (M seed
  11: the main hero took the whole militia on day 1 and a goblin hero
  walked into the empty undead capital on day 3). A rival hero that went
  back into the fog puts every town it could have reached by now on
  **watch** for six days (its power then, weighted down by the days
  since; `watchList`): the garrison stays home and the town recruits
  everything. A **secondary** within a day of a town on alert or under
  threat goes home when its army with the garrison and the recruits holds
  the town (+20000 threatened, +4000 alert). A threatened town recruits
  first and then builds with what is left (a threatened town sat on 11000
  gold for a fortnight with nothing left to recruit).
- **First attack day** (difficulty): no attack on another player's heroes
  or towns before day 8 on Normal, unless defending a town of ours,
  retaking one we lost or townless.
- **Consolidation.** A town wants a guard (`guardWant`): 60% of a rival
  hero seen in the last week within three days' walk (at most a quarter
  of the main hero's power), and 15% of the main hero's power on the
  front (a rival town within three days, not the capital). The main hero
  takes the garrison only above the guard and leaves one of its smaller
  stacks in a town short of it (`leaveGuard`); secondaries ferry only
  what is above it. A hero whose presence alone holds its town against a
  visible rival (`held`) stays there unless it goes out to beat that
  rival (a hero took a town, walked on, and the rival next to it walked
  in the same day). A rival's town whose owner has a stronger hero within
  two days is worth 35% (taken back at once otherwise). Away from the
  capital, a threatened town calls the main hero home only when it can
  hold it, for 15000 + 1500 per building (the capital stays 40000).
- **Finishing a rival**: a rival we outweigh two to one with at most two
  towns we know of is pressed at an edge of 1.15, its towns +12000.
- **Idle heroes and missed targets.** A hero whose every end of day is
  unsafe walks the safe part of today's path (not within two days of a
  stronger visible rival hero) instead of idling. The main hero leaves a
  target more than a day away to a secondary 2.5 times nearer and 3.5
  times stronger than the stack (`handOver`; a main hero walked four days
  to a stack its secondary stood next to). A secondary fetches only
  troops a town lets go, and not from a town it left in the last two days
  (a secondary walked between its alert town and the road every day).
  Neutral towns count for gathering reserves (1.4 times the garrison).
- **Waystones** in route planning (`reach.ts`): a one-way waystone's exit
  and a two-way waystone's twin continue the search at no extra cost; a
  path through one ends on it (`Reach.jumps`). A one-way waystone whose
  exit shows unexplored ground is worth that view.
- **Runner and harness**: `--difficulty`, `townsTaken` in the results
  (towns taken from a player; a flip is a town retaken within two weeks),
  `tools/sim/match-table.mjs` for before-and-after tables.

### Difficulty

`src/core/ai/difficulty.ts`, chosen on the New game screen (three
chess pieces: Easy, Normal, Hard; Normal selected; `?difficulty=` in the
URL) and kept in `GameState.difficulty` (absent in older saves: Normal;
no save version change). `AdventureAi` reads it at every decision.

| Parameter                        | Easy | Normal | Hard                                     |
| -------------------------------- | ---- | ------ | ---------------------------------------- |
| Simulation budget per turn (ms)  | 150  | 400    | 650                                      |
| Simulated battles per turn       | 6    | 16     | 24                                       |
| Simulated battles per decision   | 2    | 4      | 6                                        |
| Loss share accepted (multiplier) | 1.3  | 1      | 0.85                                     |
| Edge wanted against a player (+) | 0.3  | 0      | -0.1                                     |
| First attack on a player (day)   | 22   | 8      | 4                                        |
| Starting resources of each AI    | -    | -      | +2500 gold, +10 wood, +5 ore, +2 essence |

Easy guesses more, wastes troops on worse fights, wants a bigger edge and
leaves the players alone for three weeks (it still defends its towns);
Hard simulates more, fights more carefully, presses from day 4 and starts
a third richer. Only Normal was measured below.

### Before and after

Before: main's AI (at 09d2b13, unchanged since 84febfe); after: this
iteration merged with the same main. Both ran at the same time on the
same machine (16 matches on 10 shared cores, so turn times are inflated;
the comparison holds), seeds 11-13, 84 days, Normal; "a → b" is before →
after. Towns taken counts towns taken from a player (flips: retaken
within two weeks).

Every player an AI:

| Map           | Seed | 1st PvP fight | 1st town lost | 1st AI out | PvP fights | Towns taken (flips) | Guards d56  | Neutral towns d56 | AI army d42 | Leader d84  | Idle hero-days | Turn p95  | Turn max  |
| ------------- | ---- | ------------- | ------------- | ---------- | ---------- | ------------------- | ----------- | ----------------- | ----------- | ----------- | -------------- | --------- | --------- |
| S, 2 players  | 11   | 12 → 5        | 13 → 22       | 51 → 34    | 25 → 16    | 11 (8) → 7 (5)      | 100% → 100% | 1 → 0             | 39k → 43k   | 145k → 174k | 12% → 9%       | 280 → 438 | 511 → 488 |
| S, 2 players  | 12   | 8 → 5         | 8 → 21        | 17 → 52    | 9 → 20     | 4 (2) → 5 (1)       | 100% → 60%  | 0 → 1             | 72k → 16k   | 228k → 122k | 15% → 23%      | 154 → 293 | 331 → 468 |
| S, 2 players  | 13   | 7 → 7         | 7 → 39        | 25 → 39    | 9 → 9      | 5 (3) → 1 (0)       | 100% → 100% | 0 → 0             | 51k → 42k   | 194k → 168k | 10% → 16%      | 150 → 267 | 171 → 355 |
| M, 3 players  | 11   | 3 → 5         | 3 → 14        | 9 → 21     | 11 → 24    | 6 (3) → 10 (6)      | 100% → 81%  | 0 → 0             | 94k → 44k   | 279k → 195k | 4% → 20%       | 337 → 385 | 470 → 545 |
| M, 3 players  | 12   | 8 → 6         | 9 → 8         | 15 → 8     | 9 → 33     | 3 (0) → 10 (5)      | 100% → 80%  | 0 → 0             | 88k → 58k   | 277k → 99k  | 8% → 16%       | 248 → 520 | 381 → 671 |
| M, 3 players  | 13   | 8 → 8         | 7 → 13        | 38 → 37    | 25 → 49    | 14 (8) → 28 (19)    | 77% → 72%   | 1 → 1             | 36k → 29k   | 228k → 57k  | 8% → 17%       | 183 → 257 | 346 → 515 |
| Keepers' Toll | 11   | 17 → 22       | 17 → 56       | 23 → -     | 2 → 18     | 1 (0) → 2 (1)       | 94% → 85%   | 0 → 0             | 85k → 64k   | 254k → 124k | 4% → 14%       | 370 → 446 | 558 → 743 |
| Keepers' Toll | 12   | 17 → 24       | 17 → 29       | - → -      | 20 → 21    | 4 (1) → 3 (1)       | 85% → 87%   | 1 → 0             | 62k → 69k   | 154k → 168k | 13% → 13%      | 204 → 253 | 332 → 474 |
| Keepers' Toll | 13   | 11 → 19       | 21 → 24       | - → -      | 30 → 32    | 9 (5) → 10 (6)      | 91% → 94%   | 0 → 0             | 35k → 58k   | 88k → 124k  | 10% → 8%       | 220 → 376 | 558 → 603 |
| Hourglass (L) | 11   | 19 → 16       | 20 → 34       | 30 → 58    | 17 → 32    | 10 (5) → 5 (2)      | 76% → 83%   | 1 → 0             | 80k → 58k   | 195k → 150k | 4% → 8%        | 354 → 631 | 634 → 958 |
| Hourglass (L) | 12   | 20 → 8        | 24 → 16       | 70 → 24    | 32 → 30    | 14 (9) → 15 (7)     | 89% → 81%   | 1 → 0             | 56k → 58k   | 133k → 129k | 8% → 8%        | 384 → 321 | 504 → 521 |
| Hourglass (L) | 13   | 19 → 16       | 22 → 17       | 43 → 54    | 24 → 41    | 11 (5) → 18 (12)    | 85% → 65%   | 1 → 1             | 61k → 56k   | 133k → 168k | 7% → 11%       | 137 → 183 | 248 → 269 |

Player 0 passive (`--idle 0`):

| Map           | Seed | Human out | 1st PvP fight | 1st town lost | 1st AI out | PvP fights | Towns taken (flips) | Guards d56  | Neutral towns d56 | AI army d42 | Leader d84  | Idle hero-days | Turn p95  | Turn max  |
| ------------- | ---- | --------- | ------------- | ------------- | ---------- | ---------- | ------------------- | ----------- | ----------------- | ----------- | ----------- | -------------- | --------- | --------- |
| S, 2 players  | 11   | 9 → 22    | 9 → 22        | 9 → 22        | - → -      | 2 → 2      | 1 (0) → 1 (0)       | 100% → 100% | 0 → 0             | 70k → 46k   | 211k → 172k | 1% → 4%        | 294 → 421 | 427 → 677 |
| S, 2 players  | 12   | 11 → 8    | 11 → 6        | 11 → 8        | - → -      | 2 → 2      | 1 (0) → 1 (0)       | 96% → 100%  | 0 → 0             | 67k → 73k   | 207k → 220k | 2% → 11%       | 188 → 206 | 290 → 391 |
| S, 2 players  | 13   | 14 → 13   | 14 → 13       | 14 → 13       | - → -      | 2 → 2      | 1 (0) → 1 (0)       | 100% → 100% | 0 → 0             | 70k → 51k   | 204k → 193k | 1% → 5%        | 169 → 339 | 246 → 430 |
| M, 3 players  | 11   | 22 → 15   | 3 → 6         | 3 → 15        | 9 → 74     | 3 → 39     | 2 (0) → 14 (8)      | 100% → 74%  | 0 → 1             | 105k → 27k  | 288k → 121k | 1% → 23%       | 388 → 460 | 631 → 687 |
| M, 3 players  | 12   | 62 → -    | 7 → 6         | 9 → 23        | - → 61     | 30 → 27    | 5 (1) → 9 (7)       | 66% → 51%   | 1 → 1             | 24k → 24k   | 92k → 99k   | 28% → 10%      | 191 → 301 | 433 → 516 |
| M, 3 players  | 13   | 17 → 8    | 12 → 6        | 12 → 8        | 57 → 13    | 15 → 6     | 6 (2) → 2 (0)       | 74% → 98%   | 1 → 0             | 62k → 69k   | 234k → 301k | 2% → 0%        | 184 → 314 | 285 → 419 |
| Keepers' Toll | 11   | 30 → 34   | 30 → 32       | 30 → 34       | - → -      | 2 → 2      | 1 (0) → 1 (0)       | 98% → 92%   | 1 → 0             | 63k → 61k   | 221k → 218k | 5% → 0%        | 327 → 438 | 580 → 686 |
| Keepers' Toll | 12   | 46 → 32   | 44 → 26       | 46 → 26       | - → -      | 2 → 1      | 1 (0) → 1 (0)       | 100% → 94%  | 1 → 0             | 64k → 54k   | 228k → 213k | 2% → 2%        | 306 → 329 | 369 → 525 |
| Keepers' Toll | 13   | 26 → 22   | 25 → 22       | 26 → 22       | - → -      | 2 → 2      | 1 (0) → 1 (0)       | 87% → 100%  | 0 → 0             | 65k → 60k   | 231k → 218k | 1% → 6%        | 298 → 328 | 366 → 493 |
| Hourglass (L) | 11   | 36 → 31   | 36 → 28       | 36 → 31       | - → -      | 27 → 17    | 9 (3) → 5 (2)       | 78% → 87%   | 1 → 0             | 59k → 65k   | 126k → 226k | 3% → 13%       | 374 → 657 | 537 → 841 |
| Hourglass (L) | 12   | 68 → 81   | 22 → 14       | 22 → 18       | 57 → -     | 18 → 24    | 9 (6) → 10 (7)      | 44% → 53%   | 3 → 2             | 43k → 41k   | 193k → 99k  | 15% → 17%      | 408 → 349 | 745 → 635 |
| Hourglass (L) | 13   | 32 → 21   | 20 → 21       | 32 → 21       | - → -      | 11 → 28    | 3 (0) → 9 (4)       | 95% → 92%   | 1 → 0             | 59k → 63k   | 196k → 130k | 6% → 9%        | 299 → 219 | 435 → 287 |

Means over the twelve matches of each table:

| Metric                                   | All AI: before | All AI: after | Passive human: before | Passive human: after |
| ---------------------------------------- | -------------- | ------------- | --------------------- | -------------------- |
| First player-against-player battle (day) | 12.4           | 11.8          | 19.4                  | 16.8                 |
| First town lost (day)                    | 14.0           | 24.4          | 20.8                  | 20.1                 |
| First AI eliminated (day; 85 if none)    | 40.9           | 48.5          | 74.0                  | 76.1                 |
| AI eliminations by day 21                | 3              | 2             | 1                     | 1                    |
| Human eliminated (day; 85 if none)       | -              | -             | 31.1                  | 31.0                 |
| Player-against-player battles per match  | 17.8           | 27.1          | 9.7                   | 12.7                 |
| Towns taken from a player per match      | 7.7            | 9.5           | 3.3                   | 4.6                  |
| Of them retaken within two weeks (flips) | 4.1            | 5.4           | 1.0                   | 2.3                  |
| Guards cleared by day 56                 | 91%            | 82%           | 87%                   | 87%                  |
| Neutral towns left on day 56             | 0.5            | 0.3           | 0.8                   | 0.3                  |
| Strongest AI army on day 42              | 63k            | 50k           | 63k                   | 53k                  |
| Leader's army on day 84                  | 192k           | 140k          | 203k                  | 184k                 |
| Idle hero-days (AI)                      | 9%             | 13%           | 6%                    | 8%                   |
| Turn ms p95 (16 runs at once)            | 252            | 364           | 286                   | 363                  |
| Turn ms max (16 runs at once)            | 420            | 551           | 445                   | 549                  |

Turn time measured with two matches at once (M 3 players, every player
an AI, 84 days, the shared machine at load 11-14): p95 63-84 → 71-127
ms, max 89-142 → 144-166 ms per seed; within the 300 ms p95 and 1 s max
asked for, with 2-4 times the simulations.

Reading: the capital no longer falls in week one (first town lost day 14
→ 24 with every player an AI; M seed 11's day-3 raid is gone, its first
town now falls on day 14), players survive longer (first elimination day
41 → 48) and nearly every neutral town is taken by day 56. The cost is in
three-player games: with all three alive longer they fight each other
more (18 → 27 player battles a match; M seed 13, and M seed 11 with a
passive human, the worst), clear less by day 56 (91% → 82%) and the
leader ends smaller. The passive human is beaten as soon as before on
average (day 31): on S maps on days 8-22, on the named maps by month two.
Flips fell during the iteration from 7.6 to 4.8 a match (held towns,
guards, the chase check; intermediate runs of the same code base) but
stay above main's 4.1, because more towns change hands at all.

Ablations (same seeds, against the after column): keeping the tier-1
guard home only from week two again gave more player battles (27 → 30)
and idle hero-days (13% → 17%) with every player an AI, but against the
passive human it cleared more (87% → 94% by day 56), grew faster (53k →
65k on day 42) and beat the human sooner (day 31 → 24). The day-one
guard stays: a human raids an empty capital in week one, a passive one
never does. Moving Normal's first attack day from 8 to 1 changed nothing
measurable (most player battles come after week one).

### Watched in the browser

Muted headless Chrome on port 6295 (`?mute=1&map=<id>&faction=humans&
difficulty=normal&autostart=1`), the human only ending its turns, one
screenshot and a state summary per day (`.orchestration/sim/it3/
watch.mjs`, git-ignored). The Keepers' Toll, 21 days: the undead kept
30-39 creatures in their capital throughout, hired two scouts that
flagged mines and walked the north with one creature each, and took the
neutral human town on day 18; in the matching headless trace their main
hero stopped at a Wishing Well it was already blessed by on three days
running (the well lies on its way, and a walk stops at every site it
passes). The Hourglass, 18 days: the goblins took a neutral town on day
12 and grew to 194 creatures by day 17 with a 60-80 creature home
garrison; the undead main hero wandered a 10 by 25 cell area for two
weeks with 43-57 creatures and took its first town on day 18 (the
undead's tier-1 skeletons, most of their numbers, stay home as the
guard). The human sees none of it in its fog (its hero never moves), so a
passive human's screen stays empty until the attack. The new-game menu
with the difficulty row: `.orchestration/sim/it3/menu-difficulty.png`.

### Remaining weaknesses (iteration 4), worst first

1. **Three-player wars of attrition.** With nobody out early, three AIs
   fight 24-49 player battles a match, towns flip, and clearing and army
   growth suffer (M seeds 12 and 13: 33-49 battles, leader 57-99k on day
   84). The AI needs a war plan: pick one rival (the weakest neighbour),
   hold back against the other (no hunting its secondaries far from
   home), and count a third player's gain when it trades armies.
2. **The undead grow slowly.** Their numbers are tier-1 skeletons, and
   those stay home as the guard: the undead main hero had 43-57
   creatures on day 18 on the Hourglass and 7-8k fight value on day 14
   on most maps (humans and goblins 7-13k). The home guard should be
   sized by value (a share of the week's growth), not by tier.
3. **Idle hero-days rose to 8-13%**: heroes staying in held, watched or
   threatened towns, and secondaries with nothing safe to do while a
   rival hovers. Some of it is defence by design; the rest needs jobs
   that stay safe (mines behind the town, ferrying from a second town).
4. **Pass-through visits**: a site on the way stops the hero every time
   (a Wishing Well on three days for nothing); routes should avoid stops
   that give nothing.
5. **Easy and Hard are unmeasured**: only Normal ran the tables; the
   levels need a few matches each, and a human's opinion.

Raw metrics: `.orchestration/sim/it3/fbefore-*.json` and `fafter-*.json`,
ablations `abA-*` (week-two guard) and `abB-*` (first attack day 1),
table `final-table.md` (git-ignored); reproduce with `node
tools/sim/run-ts.mjs tools/sim/match.ts --size M --players 3 --seeds
11,12,13 --days 84 [--idle 0] [--difficulty hard]` and `node
tools/sim/match-table.mjs .orchestration/sim/it3 fbefore fafter`.

## Iteration 4 (bead bzc.41)

Worked on iteration 3's remaining weaknesses: three-player wars of
attrition, the slow undead, idle heroes, pointless stops and the
unmeasured Easy and Hard. Measured with AI-against-AI matches and a
passive human (`--idle 0`), seeds 11-16 while tuning and 11-13 for the
tables below, and watched in muted headless Chrome.

### What was wrong (from the traces)

Every battle against another player's hero or town is now logged with
its kind, both armies and who won (`MatchResult.playerFights`), which
showed where the 24-46 player battles of a three-player match came from:

1. **"Defence" covered most of the map.** A rival hero within 2.6 days
   of any of our towns (captured ones included) was a counter-attack
   target at the small edge, worth 5000 more: a third of all player
   battles, most of them against scouts and fresh hires.
2. **Every town ever owned was "ours" to retake.** A town two players had
   each held for a day was a retake for both, at any edge and worth
   6000 more: towns changed hands 6-9 times a match. A town whose
   owner's hero stood near was still taken (at 35% of its value) and
   lost again within days.
3. **Hires into towns under threat** were killed with the town, again and
   again (a fresh hire carries 1.8k fight value).
4. **Stand-offs.** A main hero whose presence alone held its town stayed
   for weeks; heroes in threatened towns too; the late game left three
   or four heroes with nothing safe to do. A garrison could also keep
   weeks of tier-1 growth that the main hero lacked.
5. **One fog memory for all.** The controller instance is shared by every
   computer player (the game's and the runner's), and the rival heroes
   one player saw were "seen" by all of them.
6. **Pointless stops**: 48 visits a match to a site that gave the hero
   nothing ("already blessed", "Already visited"): the planner walked
   through every entrance on its way and the rules stop a walk there.

### What changed

- **War plan** (`warPlan`, `holding`). With two or more rivals left a
  player makes war on one of them, the focus, and only defends against
  the rest: no attack on their towns (unless retaking our capital or
  townless) and no hunting their heroes away from our towns; gathering
  reserves ignores them too. Each rival scores by weakness (our power
  over its known power, at most 4, square root), nearness (its nearest
  known town or hero seen in the last two weeks to our towns, 30 / (30 +
  cells)) and threat (+50% when its heroes roamed within three days of
  our towns in the last five days, +100% for each town of ours it
  holds). The focus is sticky: it changes only when another rival scores
  1.5 times as much, or the focus is out or no longer known. A rival
  being finished off is never held back from.
- **Defence means a threat.** A rival hero is a counter-attack target
  only within the reach that makes a town threatened (1.6 days, was 2.6),
  only when it could hurt that town (a quarter of its defence), not when
  it stands in or at the door of its own town (within 3 cells), and at an
  edge of 1.15 (was 1.3: the fight comes to us anyway; two main heroes of
  about equal strength stood off for weeks). A rival hero with a tenth
  of our army is fought only within today's walk or as a threat (no
  hunting scouts).
- **Retaking and flipping.** Only the capital is always worth retaking;
  another lost town only when we held it for a week and lost it in the
  last week (`worthRetaking`, from each town's tenure). A rival town (or
  a rival hero standing in its own town) whose owner has a hero seen
  within two days' walk with more than 80% of our hero's power is left
  alone (`CHASE_SHARE`; it was worth 35% and still taken, and lost again
  within days). Allowing up to 100% gave 3.3 flips a match instead of
  2.0.
- **Finishing** a rival now starts at 1.6 times its power with up to
  three known towns (was 2 and two).
- **Fog memory per player** (`seenBy`): a computer player knows only the
  rival heroes it saw itself.
- **Home guard by value** (`homeGuard`). A town keeps a share of one
  week's growth of its dwellings (`weeklyGrowthFv`): half in the
  capital's first fortnight (about the starting militia's tier-1 stack,
  iteration 3's week-one guard), then 30%, other towns 15%; or what
  rivals roaming near it ask for (`guardWant`), whichever is more. It was
  every tier-1 creature, by tier. The main hero takes the highest tiers
  first and, when a whole stack would breach the guard, the part of it
  above (a split transfer); the cheapest recruits fill a garrison short
  of its guard; a town short of its guard gets the main hero's cheapest
  creatures (`topUpGuard`, a whole stack or part of one). Troops left in
  a town are not taken back the same day.
- **Held towns.** A main hero whose presence alone holds a town leaves
  enough of its cheapest troops for the garrison to hold alone (when that
  costs at most 40% of its army) and goes on.
- **Round trips.** A hero in a threatened or held town runs errands it
  can walk to and back from today (at most 1 / 2.2 of its movement; no
  rival moves during our turn) and returns to the town before its turn
  ends (`homeward`).
- **Errands** (`errand`). A hero with nothing better and no town to hold
  walks to a safe end of day: the main hero collects troops its towns
  let go, a secondary fetches them or brings what it carries to the main
  hero.
- **Escorted cells.** A cell next to an own hero 1.2 times the threat is
  safe to end the day on.
- **Hiring.** No hire into a threatened town (unless the player has no
  hero); a third and fourth hero only while the map has work for them
  (under 80% of the map seen, or six or more neutral stacks in sight).
- **Pointless stops** (`pointlessStops`, `reach.ts`). Dwellings, sites
  and banks worth nothing to this hero now (a well it is blessed by, a
  spent site, a flagged dwelling it cannot afford) cost 150 extra in the
  route planner's order (`POINTLESS_STOP_COST`, about a cell and a half;
  the costs kept are the real ones), so routes pass beside them whenever
  a way of similar length exists. The rules stop a walk on any such
  entrance, so stepping over one is never free.
- **Buildings beside the way** (bead bzc.107, `reach.ts`). Like the
  player's paths, the reach walks on beyond a building's entrance (every
  mine, town, dwelling, site, bank or waystone still on the map,
  `MoveContext.buildings`) only when no way round exists:
  `BUILDING_DETOUR` in the planning order. Reaching the entrance itself
  costs nothing extra, so a targeted site is walked onto as before; a
  waystone the search is carried by is not a detour. Pickups are not
  buildings.
- **Runner** (`tools/sim/match.ts`, `src/core/ai/match.ts`): each player
  battle with its kind, armies and winner; `cappedTurns` (turns cut at
  the 200-action cap: none in any run, after a transfer loop between the
  new guard and the pick-up was found that way) and `pointlessVisits` in
  the `SUMMARY` line.

### Difficulty

Easy and Hard were not ordered before this iteration: against a passive
human Hard grew a little faster but took the human's capital later than
Normal half the time, and with every player an AI its leader ended
smaller than Normal's (173k against 192k); Easy differed from Normal
mainly in its first attack day. What each level now changes
(`difficulty.ts`; the new-game blurbs say the same):

| Parameter                         | Easy            | Normal    | Hard                                      |
| --------------------------------- | --------------- | --------- | ----------------------------------------- |
| Simulation budget per turn (ms)   | 150             | 400       | 650                                       |
| Simulated battles per turn        | 6               | 16        | 24                                        |
| Loss share accepted (multiplier)  | 1.3             | 1         | 1 (was 0.85)                              |
| Edge wanted against a player (+)  | 0.3             | 0         | -0.1                                      |
| First attack on a player (day)    | 29 (was 22)     | 8         | 4                                         |
| Home guard (multiplier)           | 2               | 1         | 0.8                                       |
| Builds per town                   | every other day | daily     | daily                                     |
| Third hero (day, gold over hire)  | never           | 10, 6000  | 5, 2000                                   |
| Fourth hero (day, gold over hire) | never           | 21, 15000 | 14, 8000                                  |
| Knows where rival towns are       | no              | no        | yes: explores toward those not yet seen   |
| Starting resources of each AI     | -               | -         | +5000 gold, +15 wood, +10 ore, +4 essence |

Hard's 0.85 loss share made it wait for cheaper fights than Normal
before a capital; its knowledge of rival towns is the one deliberate
cheat (a Hard AI found a passive human's capital weeks after Normal did
on the named maps, where the human stays in its fog). Measured over
seeds 11-16 (24 matches per column and table; "before" is main's AI at
that level), means:

| Metric                                         | Easy before | Easy | Normal before | Normal | Hard before | Hard |
| ---------------------------------------------- | ----------- | ---- | ------------- | ------ | ----------- | ---- |
| Passive human: human out (day; 85 if none)     | 35.7        | 33.2 | 27.6          | 21.6   | 24.2        | 19.5 |
| Passive human: first attack on the human (day) | 31.4        | 33.1 | 26.7          | 21.3   | 23.6        | 19.3 |
| Passive human: strongest AI army d14           | 12k         | 10k  | 12k           | 13k    | 14k         | 14k  |
| Passive human: strongest AI army d28           | 28k         | 26k  | 29k           | 32k    | 32k         | 37k  |
| Passive human: strongest AI army d42           | 59k         | 54k  | 59k           | 66k    | 63k         | 72k  |
| Passive human: guards cleared d56              | 91%         | 91%  | 90%           | 95%    | 90%         | 96%  |
| All AI: strongest AI army d28                  | 30k         | 30k  | 35k           | 33k    | 35k         | 37k  |
| All AI: strongest AI army d42                  | 58k         | 53k  | 61k           | 58k    | 55k         | 69k  |
| All AI: leader d84                             | 199k        | 166k | 192k          | 195k   | 173k        | 225k |
| All AI: first player battle (day)              | 12.6        | 21.7 | 10.7          | 11.1   | 11.1        | 9.6  |
| All AI: player battles per match               | 21.9        | 10.6 | 23.9          | 16.5   | 29.0        | 18.2 |
| All AI: guards cleared d56                     | 91%         | 86%  | 88%           | 93%    | 87%         | 94%  |

Each level's effect against a passive human, from Normal: Easy grows
15-20% slower (54k against 66k on day 42), attacks first on day 33
(Normal 21; on S maps Normal takes the capital on days 7-24, Easy on
29-31) and clears a little less; Hard grows 10-15% faster (72k on day
42), attacks two days sooner and takes the capital on day 19.5. With
every player an AI the leader ends at 166k / 195k / 225k. The levels'
spread between seeds is large (Hard took a passive human's capital on
days 6-52 across maps and seeds; Easy on 24-79): a human will feel
them as tendencies, not guarantees.

### Before and after (Normal)

Before: main's AI (at 0ddfaaf; main's later commits change no rule an
AI-only match uses); after: this iteration merged with main. Seeds
11-13, 84 days; "a → b" is before → after. All runs six at a time on
the shared machine.

Every player an AI:

| Map           | Seed | 1st PvP fight | 1st town lost | 1st AI out | PvP fights | Towns taken (flips) | Guards d56  | Neutral towns d56 | AI army d42 | Leader d84  | Idle hero-days | Turn p95  | Turn max  |
| ------------- | ---- | ------------- | ------------- | ---------- | ---------- | ------------------- | ----------- | ----------------- | ----------- | ----------- | -------------- | --------- | --------- |
| S, 2 players  | 11   | 6 → 8         | 9 → 17        | 9 → 23     | 4 → 10     | 1 (0) → 1 (0)       | 100% → 100% | 0 → 0             | 79k → 69k   | 220k → 201k | 5% → 5%        | 196 → 194 | 243 → 275 |
| S, 2 players  | 12   | 5 → 8         | 13 → 32       | 13 → 35    | 6 → 13     | 1 (0) → 1 (0)       | 100% → 96%  | 0 → 0             | 86k → 40k   | 234k → 176k | 16% → 6%       | 107 → 167 | 237 → 273 |
| S, 2 players  | 13   | 7 → 12        | 41 → 15       | 41 → 39    | 8 → 12     | 1 (0) → 2 (0)       | 100% → 100% | 0 → 0             | 50k → 41k   | 183k → 175k | 18% → 6%       | 119 → 177 | 294 → 265 |
| M, 3 players  | 11   | 5 → 10        | 13 → 10       | 22 → 16    | 43 → 17    | 13 (8) → 3 (1)      | 70% → 95%   | 1 → 0             | 30k → 55k   | 126k → 212k | 19% → 8%       | 166 → 191 | 311 → 231 |
| M, 3 players  | 12   | 6 → 13        | 8 → 28        | 9 → 70     | 28 → 17    | 8 (5) → 2 (0)       | 83% → 98%   | 0 → 0             | 53k → 38k   | 115k → 116k | 24% → 15%      | 191 → 222 | 380 → 341 |
| M, 3 players  | 13   | 8 → 10        | 13 → 18       | 57 → 28    | 46 → 28    | 20 (15) → 12 (7)    | 79% → 88%   | 1 → 1             | 27k → 33k   | 119k → 224k | 11% → 4%       | 152 → 207 | 277 → 333 |
| Keepers' Toll | 11   | 14 → 18       | 19 → 26       | - → -      | 23 → 14    | 7 (3) → 6 (3)       | 92% → 92%   | 1 → 0             | 63k → 54k   | 138k → 160k | 13% → 15%      | 186 → 198 | 287 → 289 |
| Keepers' Toll | 12   | 14 → 9        | 18 → -        | 34 → -     | 10 → 9     | 4 (2) → 0 (0)       | 87% → 79%   | 0 → 0             | 68k → 50k   | 234k → 179k | 2% → 10%       | 168 → 225 | 226 → 355 |
| Keepers' Toll | 13   | 19 → 9        | 22 → 21       | 62 → -     | 13 → 11    | 4 (1) → 2 (0)       | 96% → 100%  | 0 → 0             | 63k → 50k   | 216k → 126k | 1% → 14%       | 170 → 178 | 272 → 232 |
| Hourglass (L) | 11   | 10 → 16       | 15 → 25       | 57 → 30    | 42 → 22    | 9 (6) → 6 (0)       | 60% → 88%   | 1 → 0             | 61k → 75k   | 181k → 222k | 4% → 5%        | 220 → 307 | 329 → 458 |
| Hourglass (L) | 12   | 13 → 9        | 14 → 22       | 33 → 55    | 27 → 36    | 10 (5) → 13 (9)     | 84% → 67%   | 1 → 1             | 74k → 60k   | 270k → 184k | 4% → 9%        | 279 → 251 | 356 → 327 |
| Hourglass (L) | 13   | 16 → 10       | 17 → 35       | 49 → 69    | 43 → 25    | 16 (10) → 7 (2)     | 76% → 79%   | 1 → 0             | 59k → 66k   | 182k → 271k | 7% → 8%        | 221 → 275 | 323 → 396 |

Means:

| Metric                                   | Before | After |
| ---------------------------------------- | ------ | ----- |
| First player-against-player battle (day) | 10.3   | 11.0  |
| First town lost (day)                    | 16.8   | 27.8  |
| First AI eliminated (day; 85 if none)    | 39.3   | 51.7  |
| AI eliminations by day 21                | 3      | 1     |
| Player-against-player battles per match  | 24.4   | 17.8  |
| Towns taken from a player per match      | 7.8    | 4.6   |
| Of them retaken within two weeks (flips) | 4.6    | 1.8   |
| Guards cleared by day 56                 | 86%    | 90%   |
| Neutral towns left on day 56             | 0.5    | 0.2   |
| Strongest AI army on day 42              | 59k    | 53k   |
| Leader's army on day 84                  | 185k   | 187k  |
| Idle hero-days (AI)                      | 10%    | 9%    |
| Turn ms p95                              | 181    | 216   |
| Turn ms max                              | 295    | 315   |
| Deciding ms max                          | 241    | 274   |

Player 0 passive (`--idle 0`):

| Map           | Seed | Human out | 1st PvP fight | 1st town lost | 1st AI out | PvP fights | Towns taken (flips) | Guards d56  | Neutral towns d56 | AI army d42 | Leader d84  | Idle hero-days | Turn p95  | Turn max  |
| ------------- | ---- | --------- | ------------- | ------------- | ---------- | ---------- | ------------------- | ----------- | ----------------- | ----------- | ----------- | -------------- | --------- | --------- |
| S, 2 players  | 11   | 23 → 20   | 22 → 20       | 22 → 20       | - → -      | 2 → 2      | 1 (0) → 1 (0)       | 100% → 100% | 0 → 0             | 45k → 53k   | 166k → 177k | 4% → 5%        | 135 → 130 | 229 → 194 |
| S, 2 players  | 12   | 8 → 7     | 6 → 7         | 8 → 7         | - → -      | 2 → 2      | 1 (0) → 1 (0)       | 100% → 100% | 0 → 0             | 72k → 72k   | 220k → 224k | 7% → 1%        | 96 → 121  | 181 → 198 |
| S, 2 players  | 13   | 13 → 9    | 13 → 9        | 13 → 9        | - → -      | 2 → 2      | 1 (0) → 1 (0)       | 100% → 100% | 0 → 0             | 45k → 65k   | 182k → 192k | 5% → 1%        | 159 → 136 | 215 → 171 |
| M, 3 players  | 11   | 16 → 10   | 6 → 10        | 16 → 10       | 28 → 23    | 9 → 6      | 3 (1) → 3 (0)       | 100% → 100% | 0 → 0             | 79k → 105k  | 255k → 297k | 3% → 2%        | 201 → 249 | 269 → 345 |
| M, 3 players  | 12   | 58 → 15   | 6 → 14        | 25 → 14       | 71 → 57    | 36 → 20    | 11 (8) → 3 (0)      | 80% → 90%   | 1 → 1             | 22k → 45k   | 104k → 199k | 12% → 7%       | 177 → 207 | 259 → 405 |
| M, 3 players  | 13   | 8 → 20    | 6 → 18        | 8 → 18        | 13 → -     | 6 → 20     | 2 (0) → 10 (6)      | 98% → 77%   | 0 → 1             | 60k → 40k   | 281k → 143k | 0% → 9%        | 158 → 180 | 241 → 300 |
| Keepers' Toll | 11   | 37 → 30   | 37 → 28       | 37 → 30       | - → -      | 2 → 2      | 1 (0) → 1 (0)       | 100% → 100% | 0 → 0             | 63k → 51k   | 219k → 201k | 0% → 0%        | 180 → 199 | 295 → 306 |
| Keepers' Toll | 12   | 32 → 58   | 26 → 55       | 26 → 58       | - → -      | 1 → 2      | 1 (0) → 1 (0)       | 94% → 98%   | 0 → 0             | 46k → 51k   | 209k → 214k | 2% → 2%        | 171 → 192 | 247 → 297 |
| Keepers' Toll | 13   | 22 → 27   | 22 → 27       | 22 → 27       | - → -      | 2 → 2      | 1 (0) → 1 (0)       | 100% → 100% | 0 → 0             | 61k → 67k   | 224k → 231k | 0% → 0%        | 172 → 169 | 241 → 282 |
| Hourglass (L) | 11   | 30 → 26   | 27 → 26       | 30 → 26       | - → 66     | 34 → 16    | 16 (9) → 6 (2)      | 80% → 86%   | 1 → 0             | 70k → 97k   | 125k → 291k | 16% → 2%       | 312 → 349 | 448 → 458 |
| Hourglass (L) | 12   | 34 → 24   | 19 → 24       | 19 → 24       | 80 → -     | 37 → 25    | 22 (17) → 11 (8)    | 87% → 84%   | 1 → 1             | 71k → 72k   | 194k → 153k | 7% → 9%        | 285 → 280 | 348 → 319 |
| Hourglass (L) | 13   | 23 → 25   | 23 → 25       | 23 → 25       | - → 65     | 25 → 19    | 7 (3) → 3 (0)       | 57% → 89%   | 1 → 0             | 64k → 86k   | 220k → 253k | 5% → 5%        | 219 → 283 | 374 → 427 |

Means:

| Metric                                   | Before | After |
| ---------------------------------------- | ------ | ----- |
| First player-against-player battle (day) | 17.8   | 21.9  |
| First town lost (day)                    | 20.8   | 22.3  |
| First AI eliminated (day; 85 if none)    | 72.7   | 74.3  |
| AI eliminations by day 21                | 1      | 0     |
| Human eliminated (day; 85 if none)       | 25.3   | 22.6  |
| Player-against-player battles per match  | 13.2   | 9.8   |
| Towns taken from a player per match      | 5.6    | 3.5   |
| Of them retaken within two weeks (flips) | 3.2    | 1.3   |
| Guards cleared by day 56                 | 91%    | 94%   |
| Neutral towns left on day 56             | 0.3    | 0.3   |
| Strongest AI army on day 42              | 58k    | 67k   |
| Leader's army on day 84                  | 200k   | 215k  |
| Idle hero-days (AI)                      | 5%     | 4%    |
| Turn ms p95                              | 189    | 208   |
| Turn ms max                              | 279    | 308   |
| Deciding ms max                          | 232    | 239   |

Over seeds 11-16 (24 matches per table) the means agree: every player an
AI, player battles 23.9 → 16.5 a match, flips 4.1 → 2.0, guards cleared
by day 56 88% → 93%, leader's army on day 84 192k → 195k, eliminations
by day 21 in 7 → 3 matches, idle hero-days 10.3% → 9.1%; passive human,
idle 6.4% → 3.7%, human out on day 27.6 → 21.6. Pointless site visits
(the runner's `pointlessVisits`) fell from 43 to 15 a match (seeds
11-13), turns cut at the action cap stayed at 0.

Reading: the three-player wars are no longer wars of attrition (M seeds
11 and 13: 43-46 player battles → 17-28, leader 119-126k → 212-224k; the
Hourglass seed 11: 42 → 22 and 181k → 222k). Most of what remains is
two players at war over a contested middle town (the Hourglass seed 12,
13 towns taken, the one match with more battles than before) and the
cheap kills of scouts that wander into a main hero's reach. The undead
grow faster: their main hero averaged 8.7k → 11.0k fight value on day
28 and 15.3k → 18.8k on day 42 in AI-only games (all 24 matches; humans
13.6k → 17.9k on day 28, goblins 14.4k → 12.7k), and on the Hourglass
in the browser the undead main hero led 100 creatures on day 17 (43-57
on day 18 in iteration 3). Fewer early knock-outs mean players stay in
longer (first AI eliminated on day 39 → 52), which costs some matches
their runaway leader (S seed 12: 234k → 176k); the mean leader is level.
Against a passive human the AI wins sooner (day 25 → 23 at seeds 11-13,
28 → 22 at 11-16), grows faster (58k → 67k on day 42) and clears more.

Idle hero-days stay above the 6% asked for in AI-only games (9%); with
a passive human they are at 4%. What is left (idle reasons logged per
hero during the iteration, 24 AI-only matches): secondaries whose every
target ends a day within a stronger rival hero's reach (35%), main
heroes holding a town only their presence holds (22%) or sitting in a
threatened one (12%), and late-game heroes with nothing left to do.
Round trips (−3 points) and errands helped; making every safe cell a
base for round trips, and a fog memory of rival heroes as danger (about +6
points: heroes froze) did not, and were dropped.

### Watched in the browser

Muted headless Chrome on port 6295 (`?mute=1&map=hourglass-marches&
faction=humans&difficulty=normal&autostart=1`), the human only ending
its turns, one screenshot and a state summary per day, 21 days
(`.orchestration/sim/it4/watch.mjs`, git-ignored; screenshots in
`.orchestration/sim/it4/watch-hg/`). The undead main hero went out with
60 creatures, was at 100 by day 17, flagged the west and took a neutral
town on day 20; the goblins grew from 84 to 224 creatures and took a
neutral town on day 17, their capital garrison 41-67 creatures (the
guard by value) instead of every goblin they had recruited. Neither AI
came near the human's capital in three weeks (each was busy with the
other AI and the neutral towns), and the human's screen stays empty in
its fog. No page errors.

### Remaining weaknesses (iteration 5), worst first

1. **Idle hero-days in AI-only games (9%)**: scouts boxed in by rival
   heroes, main heroes holding towns. Jobs that are both safe and useful
   are mostly gone by then; dismissing spare heroes, or letting a scout
   risk a cheap death, are the next levers.
2. **Two-player tugs of war over a middle town** (the Hourglass seed 12:
   13 towns taken, 9 flips). The chase rule only sees rival heroes it
   saw in the last five days.
3. **Seed spread.** One seed's leader can halve or double between
   versions (chaotic matches); every number here is a mean of 12-24
   matches, and Easy and Hard are tendencies, not guarantees.
4. **Fresh hires and scouts still die** in a main hero's reach they could
   not see (a third of the player battles that remain); a fog memory of
   rival heroes as danger froze heroes instead.
5. **Turn time** rose a little (p95 181 → 216 ms, max 295 → 315 ms at six
   matches at once), probably the pointless-stop check pricing every
   site for each hero's reach.

Raw metrics: `.orchestration/sim/it4/` (git-ignored): `b7-*` (main,
Normal, seeds 11-16), `Fnormal-*`, `Feasy-*`, `Fhard-*` (this iteration),
`Beasy-*`, `Bhard-*` (main at Easy and Hard), the tables `final-table.md`
and `difficulty-table.md`; reproduce with `node tools/sim/run-ts.mjs
tools/sim/match.ts --size M --players 3 --seeds 11,12,13 --days 84
[--idle 0] [--difficulty easy|hard]` and `node tools/sim/match-table.mjs
<dir> <before-tag> <after-tag>`.

## Candy Kingdom (bead bzc.116)

Both AIs play the Candy Kingdom ([FACTION_CANDY.md](FACTION_CANDY.md)
section 12) and play against it. The changes are data-driven: two battle
AI hints on abilities (`aiMeleeMakes`, `aiWalkOnto` in
`src/core/battle/registry.ts`) and the rules' own flags (`cannotWalk`,
`timelineClass`), so no other faction's choices change unless it meets a
Candy army or a Stuck stack. Tests on hand-built states:
`tests/core/battle/ai-candy.test.ts` and `tests/core/ai/candy-ai.test.ts`.
No simulation was run. The Reel In and Afters hints were removed with those
abilities (bead bzc.189).

### Battle AI

- **Stuck in the threat map.** A stack bearing a "cannot walk"
  condition reaches only what stands next to it; a farther target waits
  the condition's rounds on top of the walk.
- **Stuck in the evaluation** (per round left, times the bearer's value
  and the tempo weight): 0.6 on a shooter held beside an enemy (it can
  neither shoot nor walk clear), 0.3 on a melee stack with nothing next
  to it, 0.1 on one in contact, 0.05 on a shooter in the clear. So a hero
  Passes On or Winds down a Stuck that keeps its stack from the fight (the
  Echo of a Hush or Accord page keeps the passed Stuck a round longer).
- **Sticky reach.** A shooter that a Sticky stack can reach counts its
  exposure (`shooterExposure`) twice.
- **Late Bell.** Delayed (a timeline kind) is worth a round less on a
  stack that has had its turn this round.
- **The Larder.** Walks onto sweets are always rehearsed for a stack
  with the Larder (the placed estimate cannot see the meal).
- Run, Run, Lasso, Crystal Breath, Flies, Sitting Ducks, Chewy, Crack! and
  Come In, Dear need nothing more: the rehearsal sees the walk home, the
  missing reply, the breath, the x150% shot, the halved first blow, the
  Command's Strikes and the pull and Stuck. Fast mode ranks a raider's
  attack hexes by where it ends (its own hex) and adds the stacks the
  breath would hit.

### Adventure AI

- Opening (`OPENINGS.candy`): Mint Range, Town Hall, Candy-Cane Fence,
  Taffy Ranch. `WANDER_DAYS.candy`: 2.
- Build order: the Bakery (a `growthExtra` building) ranks 22, after the
  Town Hall and the tier-2 dwelling and before the fort; the Larder
  ranks 45 (`SPECIAL_RANK`), after the Sugarplum Bower and before the
  Gummy Den.
- **Keystone halls (every faction).** The hall is built on any day a
  hero of the owner stands in the town with the Keystone and the City
  Hall stands; a hero carrying the Keystone counts going home to such a
  town as worth 8000. Before, a dug Keystone was carried about and no
  hall was ever built.
- Recruiting, hiring, hero skills and the guild need nothing new: they
  read the tree, the class weights and the Confectioner's magic leaning.

## Deepforge (bead bzc.134)

Both AIs play the Deepforge ([FACTION_DWARVES.md](FACTION_DWARVES.md)
section 12) and play against it. The changes are data-driven: two battle
AI hints on abilities (`aiSpotPercent` on Spotter, `aiSteamPush` on Ram, in
`src/core/battle/registry.ts`), the rules' own `pointBlank` flag (Turret)
and the Steam condition. No other faction's choices change unless it meets
a stack bearing Steam, a spotter or a Turret. Tests on hand-built states:
`tests/core/battle/ai-dwarves.test.ts` and
`tests/core/ai/dwarves-ai.test.ts`. No simulation was run. The hint for
Lob's delayed shells was removed with it (bead bzc.189).

### Battle AI

- **Steam's worth.** Steam of size n is worth the share `steam` (weight,
  0.6) of what it adds to the bearer's best Strike on any enemy (x (100 +
  50 n)%, capped by the target's HP; a shot for a shooter), whoever bears
  it. For a stack whose steamed melee blow pushes its target away (Ram),
  add the retaliation that target would have made. Before, every Steam was
  worth a flat 9% of its bearer's value whatever its size, so a stoked
  stack never stoked a second time. Strike rates for Steam's worth leave
  the bearer's Steam out (`rate(..., bare)`).
- **Stoke or strike.** No special rule: Defend is rehearsed, and a native's
  Defend adds Steam. So a slow stack with nothing in reach Stokes up to
  Steam 3 and then walks; Gunners with a target shoot; Steam Tanks beside
  20 Brutes Stoke rather than trade blows, and with Steam 2 ram them (x
  200%, no retaliation, doc 6.1).
- **Holding for Steam** (bead bzc.195; `steamHoldRounds` 6,
  `steamHoldLead` 1.2; `holdsForSteam`). The one-turn search walks up as
  soon as a walk scores, so the stoking side met the enemy piece by piece.
  Now, up to round 6, when the stack stokes on Defend, the chosen action is
  a walk that brings it nearer the enemy, the enemy has a live shooter and
  the side's live shooters are more than 1.2 x the enemy's (fight value),
  it Defends instead. Strikes, shots, casts and walks away are untouched,
  and so are fights against guards without shooters (holding there cost the
  army more). Duel tool: [CREATURES_V3.md](CREATURES_V3.md) 14.3.
- **Over the Red Line** (bead bzc.323.6). Steam counts for all it adds, not
  for the share `steam`, and a stack that would only walk nearer Defends
  until its boiler is full or round 6 is over, unless the enemy out-shoots
  the side. Full, it strikes.
- **Drenched** (bead bzc.323.6; `soakedWorth`). It costs its bearer more
  when the enemy hero has Soaked Powder (a shooter's shots), Chain Lightning
  (a share of the stacks next to it) or Everybody Hold Hands (of its whole
  huddle), so the computer casts Thunderhead or Downpour first.
- **Shellburst.** Nothing special: shots are rehearsed with the splash, and
  fast mode adds the enemies next to a target when it ranks shots.
- **Spotter.** Strike rates leave a spotter's multiplier out (it is read
  from the breakdown and divided away), and the threat map applies it by
  where the stacks stand on the board being judged: a shot at a stack
  next to a friendly spotter is x its percent. Before, the multiplier was
  baked into the rate of the first board a decision asked about, so a
  Gyrocopter's flight never changed the Gunners' worth. The fast estimate
  recomputes the own shooters per hex for a spotting mover. Dividing the
  multiplier out can be a point or two off by rounding. Rotors needed
  nothing new (Mist's teleport walk).
- **Turret.** A stack that shoots point-blank stays a shooter in the threat
  map with an enemy next to it, and reaching it in melee no longer counts
  as silencing it (`silenceable`): enemies stop parking next to Ironclads
  to stop their shots, and a Stuck Ironclad beside an enemy is not
  "held".
- Patch Up, both Commands (Ramming Speed, Blow Off Steam) and the counters
  to Steam (Set Off, an Accord or Clock page fuelled by it, melee attacks
  that meet a stoked retaliation) needed no change beyond Steam's worth:
  the rehearsal sees the repair, the push, the Strikes, the Harm to friend
  and foe and the Steam spent.

### Adventure AI

- Opening (`OPENINGS.dwarves`): Rivet Range, Town Hall, Riveted Palisade,
  Gyro Hangar. `WANDER_DAYS.dwarves`: 2.
- Build order: `SPECIAL_RANK` is now read before a building's income, so a
  listed special keeps its rank whatever else it does. The Deep Shaft
  ranks 52, with the Tithe Barn's gold income (other resource income is
  55); the Repair Yard ranks 62, once the Boiler Works stands (48), after
  the silo and before the Great Foundry (70). No
  other faction's rank changes (only the Larder was listed).
- Recruiting with ore, hiring, hero skills and the guild need nothing new:
  recruits pay ore from what is not kept back for a building being saved
  for, and the Artificer leans to magic.

## Gang Up (bead bzc.189)

The Horde's trait is a flat Attack per friend next to the target
(`aiPileOn`, set by `adjacentBonus` in `creature-abilities.ts`). Real
attacks are rehearsed on the engine, so their bonus is exact. For the
threat map, strike rates leave the bonus out and apply about 5% a point by
where the stacks stand on the board being judged (as for a spotter), and
the fast estimate recomputes the friends' strikes per hex for a mover that
counts. So the AI prefers to attack what its friends already touch, walks
up beside the enemy a slower friend is about to strike, and keeps clear of
being surrounded by a Horde army. Not foreseen: Dirty Fighting's denied
retaliation before the attack itself is rehearsed, the turn order (it does
not Wait for friends to arrive first), and splash or Cleave beyond fast
mode's ranking of targets.

## The naval AI (bead bzc.156)

Both AIs play the naval layer ([NAVAL.md](NAVAL.md) section 12). Nothing
changes on a dry map: every naval rule is reached only through state that
a dry game never has (`state.ships`, a field with the `sea` ground kind, a
scheduled deck gun, the naval spells). Tests on hand-built states:
`tests/core/ai/naval-ai.test.ts`, `tests/core/battle/naval-ai.test.ts` and
one in `tests/ui/hints.test.ts`; 27 mutations of the new rules (each rule
undone or turned the wrong way) were each caught by a failing test. No
simulation was run; the naval balance bead (NAVAL 14, bead 11) measures it.

### Adventure AI

- **Reach over land and sea** (`reach.ts`). On a naval map the AI's reach
  is the player's planner (`navalStepKind`, `navalStepCost`): it boards any
  moored ship it can step onto (its own, a neutral boat, a rival's), sails,
  lands, and crosses shallow water on Lily Road's pads when the spell is
  on. Costs are land-equivalent points (sea points x landMax / seaMax; a
  landing without Seafaring costs the rest of that day), so a day is
  `maxMp` on land and at sea and every "days of travel" in the planner
  keeps its meaning; `pathIn` replays the exact conversions for the days.
  Wherever the planner compared a reach cost with the hero's points now it
  uses `landPointsNow` (a hero afloat holds sea points). Sea objects and
  banks are targets like any other (their values were already in
  `objectValueFor`); whirlpools and ferries are still not planned as
  travel.
- **Buying a ship** (`buyShips`, before the town actions, and the
  Shipwright's "ship" option). For a hero with no ship to take (no sea
  cell in its reach) that can stand beside a Shipyard's dock within two
  days: the planner is run again with a ship imagined on the dock
  (`ReachOptions.moored`); the ship is bought when the best target it
  opens, the price (1000 gold and 10 wood, 2000 in gold-equivalents)
  spread over the days to it, scores above 1.2 times the hero's best
  target now (`SHIP_EDGE`). Once a day per hero and dock.
- **Harbour building** (`economy.ts HarbourPlan`). Only in a town with a
  dock on a naval map: the Shipyard ranks 40 (with the Marketplace) when
  the sea is a fifth of the map or more (Inland Sea, Islands), else 88;
  the Lighthouse 64 once the player owns a ship, else last (104); the
  Admiralty 98.
- **Call the Boat** for a hero on a shore with no ship to take, on the
  same test as buying (free when it calls an own ship, the price when it
  builds one); a hero with nothing to do and the spell walks to the
  nearest shore with free water beside it (`toShore`), so a hero left on
  an island is never stranded. **Scuttle** sinks a rival player's moored
  ship within a day's sail (15 cells) of one of our towns or with its
  owner's hero beside it (`naval-ai.ts shipsToScuttle`); never our own,
  never a neutral boat. **Fair Wind** afloat when the trip goes on at sea
  past today. **Lily Road** as Green Road (`daySpell`): at the day's
  start when a target reached today only over the pads scores 1.3 times
  the best without.
- **Islands**: the start's boat at the dock is in the hero's reach from
  day 1, so it sails off the start island as soon as a target or unseen
  ground across the water scores above what the island has left.
- **Safety**: rival heroes' reach (the danger map) sails and boards too,
  and every cell next to a reached cell is in danger, so a ship moored
  beside a rival's shore counts as stormable.
- `worthMovingOn` and the "has not moved" warning measure a hero afloat
  against its sea maximum (`dailyMaxOf`), not the land one.

### Battle AI

- **Sea guards advance** (`seaGuardsAdvance`, weight 1). A neutral guard
  with Swimmers on a field with sea fears no reach. Before, a Hammerhead
  against knights on a deck kept out of their reach in the water to the
  round limit (round 15, the battle decided by fight value); now it comes
  aboard (that battle ends in round 3).
- **Deck guns** in the evaluation: each scheduled gun's Harm on the
  strongest stack fighting against its side (as the event picks it), in
  value per HP, for and against; nothing once its side holds no living
  stack.
- **Tidal Wave** needs no new term: every row holding a stack is
  rehearsed, so the hero sweeps the row with the most enemy value and
  spares a row with its own stack in it (tested).
- Swimmers and walkers already used their own distance tables (bead
  bzc.153): a walker never plans into the sea, a Swimmer crosses it.

**Timing** (one core, Islands M, 2 players, seeds 1-2, days 1-3, every
decide call measured): 14-95 ms of decide calls per player turn, the
slowest single call 40 ms; Water None M on the same seeds 18-115 ms and
38 ms.

## Melee standoffs and the last rounds (bead bzc.187)

Two defects let a battle run to the round limit with nothing happening
(duel tool, [CREATURES_V3.md](CREATURES_V3.md) section 9):

1. The side ahead on the round-limit verdict kept its full fear of reach,
   so a faster stack stayed out of reach for the whole battle (Ghouls
   against Skeletons: no Strike in most such fights).
2. The side behind kept refusing slightly bad trades although its
   survivors are worth nothing at the limit.

Two rules in the evaluation fix them (`ai.ts`):

- **Standoff** (`standoffRounds`, 2): when no living stack on either side
  has a shot left, both sides press from round 3, so the fear of reach
  fades for both and the pull toward the enemy grows.
- **Last stand** (`lastStand`, 0.5; `lastStandRounds`, 7): in the last 7
  rounds the side that would lose on the clock counts the enemy's material
  x (1 + 0.5 x the rounds gone into that window).

Measured with the game's own creatures, the AI on both sides (fast mode):

| Measure                                     | Before | After |
| ------------------------------------------- | -----: | ----: |
| Same-tier melee duels with no Strike at all |  49/76 |  0/76 |
| Same-tier melee duels at the round limit    |  64/76 | 17/76 |
| Week-of-six armies at the round limit       |  28/60 | 15/60 |

The duel tool's army-against-guard losses moved by at most 3 points. Most
battles still reaching the limit are already decided: the loser's only
Strike would lose it the battle at once, or one big stack each is left.

## Shield Wall and Rise Again (bead bzc.188)

The engine plays both traits in every rehearsed action
([CREATURES_V3.md](CREATURES_V3.md)). Two additions to the estimates
(`ai.ts`):

- **Shield Wall.** The threat map's strike rates leave a standing Defense
  bonus out and apply it by where the target stands (about 5% less damage
  per point), so a walk that breaks or makes the wall changes the threat. A
  small term (`AiWeights.wall`, 2% of a stack's value at +6) keeps the
  block together while the enemy is still out of reach.
- **Rise Again.** A stack that can still rise counts as losing only
  1 - 0.9 x the share of health it gets back when the threat map strikes it:
  the AI sends such stacks forward sooner and rates an enemy one as a worse
  target.

Measured on 30 hand-built guard battles (five guard armies, three obstacle
seeds, full and fast mode): Realm stacks stood next to a friend in 32% of
stack-turns in rounds 1 to 4 without the small term and 69% with it, with
the same army lost (26.5% and 26.2%). At 3.5% they stood together 90% of
the time but the duel tool's Realm lost more (mid equal-value guard 35%
against 25%). The Rise Again weighting raised deaths from 30 to 37 and
get-ups from 17 to 22 over the same fights, with losses unchanged within
noise (34.0% and 34.6%); in the duel tool's guard fights the Restless lose
as much or slightly less with it.

Duel tool, `--rules current --section guards`, today's stats (army lost,
auto / best of auto and script): Realm 10/8, 83/83, 4/3, 25/25, 0/0, 25/25
and Restless 4/4, 40/40, 4/4, 23/23, 0/0, 12/12 for early 0.5, early 1, mid
0.5, mid 1, late 0.5, late 1. The Realm's early figures stay above the
targets of CREATURES_V3 4.5 until item 11 changes its stats.

Not foreseen: Shield Bearer's halving and Covering Fire's answer (seen only
when an action is rehearsed), a Banshee splash or a second claw in the
quick estimates beyond what CREATURES_V3 10.3 lists, Royal Dread
as sparing a retaliation in the threat map, and the AI does not plan where
to stand so as to rise, or deny an enemy's remains.

## Lost World (bead bzc.216)

Both AIs play the Lost World ([FACTION_LOST_WORLD.md](FACTION_LOST_WORLD.md)
section 12) and play against it. The changes are data-driven: three battle
AI hints on abilities (`aiAuraPercent` on Roar, `aiShotMakes` on Blinding
Spit, `aiAttackPush` on Gore, in `src/core/battle/registry.ts`) and the
rules' own `readsRun` and `minRun` (Running Start, Pounce, Fern Dash).
Other factions' choices change only where they meet those abilities, a
Jinxed, Ripening or Turned stack. Tests on hand-built states:
`tests/core/battle/ai-lost-world.test.ts` and
`tests/core/ai/lost-world-ai.test.ts`; each new term was checked by undoing
it and seeing its tests fail. No simulation was run; the balance bead
(FACTION_LOST_WORLD 14, bead 7) measures the Lost World with the sims.

### Battle AI

- **Running Start and Pounce in the threat map.** A melee stack that reads
  its run strikes from where it stands with the run of a straight charge:
  the hex distance to the target less one, at most its Speed (none for a
  stack that cannot walk). The strike rate is asked with that run, so a
  native counts Running Start's Attack (+8 from five hexes, nothing from
  next to the target) and Raptors count Pounce's second blow from a run of
  three. Before, the threat map asked with no run, so Raptors counted one
  blow wherever they stood. So a native with no target in reach stops out
  of the enemy's reach where it charges next turn with a full run; the
  fear of the enemy's reach did most of that already, the run decides
  between the hexes in reach (a pressing side). The fast mode ranks
  attack hexes by the attack's run from the turn's start.
- **Blinding Spit.** A condition that takes retaliations away and is not a
  Hold (Jinxed) is worth, besides its kind's own worth, the retaliation its
  bearer would have made on the enemy melee stack it hurts most among those
  still to act this round (if it has one left), and half of the most it
  hurts any of them for each later round it lasts (an Echo). The deciding
  stack counts as still to act only while it is active, so each of its own
  actions, a Wait included, drops it alike. No reach is read: the term
  does not depend on where the stacks stand. So the Spitters spit what the
  chargers still to come would hit, a Bloom page burns Jinxed only once
  those charges have struck, and a Storm page Echoes it.
- **Waiting to strike** (`waitsToStrike`, weight `waitFor` 0.1; 0.05
  until the balance pass, BALANCE.md 11.5). A melee
  stack Waits when one of its three best attacks, made later in the round,
  would beat its best action now by 10% of its own value: because a
  friendly stack still in the queue shoots a shot that takes retaliations
  away (`aiShotMakes`), or because the target will have acted and the
  stack then strikes and returns (Fern Dash). The later attack is
  rehearsed on the board with the target's retaliations used up, or with
  the target's turn over. Not when the target can reach the stack in
  melee first (it would take the run away). So 7 Raptors Wait for the
  Spitters instead of Defending against 12 Brutes, and Fern Dash's Raptors
  Wait for 5 Brutes to act, pounce and run back.
- **War Paint.** Ripening is worth the share `ripening` (0.6) of what it
  adds to its bearer's best Strike on any enemy at each turn its clock
  leaves (at most three), its size growing by 10 a turn up to its largest;
  a native's melee counts a full run. Before, it was worth a share of its
  bearer's value. So War Paint goes on the stack with the most expected
  damage, not the most valuable one, and an Accord or Storm page Echoes it.
  With a week's growth that is often a large Caveman stack, not the
  T-Rex; the balance pass measured forcing it onto the highest tier and
  found no gain (BALANCE.md 11.6).
- **Gore.** The rehearsal plays the push and the lost retaliation; the
  fast mode ranks a goring stack's attack hexes with the retaliation the
  push spares when the hex behind the target is free.
- **Roar.** The strike rates leave an aura out (`aiAuraPercent`; the
  Strike is recomputed without it, so the rate is the same whichever board
  asks first) and the threat map applies it by where the stacks stand: a
  stack next to an enemy T-Rex strikes x 75%, and so does a melee strike at
  the T-Rex itself. The fast estimate recomputes the enemy's threat per hex
  for a T-Rex's walk.
- Spear Toss and the Hot Springs need nothing: they happen at the battle's
  start.

### Hero AI

- **Tame.** Turned is worth little on a stack whose turn this round is
  over (a tenth of a round), twice as much on a shooter or a caster. So
  Tame, which holds such a stack over its next turn too (bead bzc.321.27),
  goes on the strongest enemy stack within the gate, acted or not, a
  shooter or caster first. Sign Here and Change of Heart read the same
  worth, and so look for one that has not acted.
- **Fuel and Echo** need no rule of their own: the Bolas' Slowed is worth
  less than the Spitters' Jinxed while charges are to come, so a Bloom
  page burns Slowed first; Echo adds a round to Jinxed's and Ripening's
  worth.

### Adventure AI

- Opening (`OPENINGS["lost-world"]`): Spitter Nest, Town Hall, Log
  Palisade, Raptor Pen. `WANDER_DAYS["lost-world"]`: 2.
- Build order: the Amber Pit ranks 52 (the Deep Shaft's, with the income
  buildings; it was 58 as an even-day income); the Stamping Ground 62, once
  the Horn Grounds stand (48) and before the Tyrant's Lair (70).
- Recruiting, hiring, hero skills and the guild need nothing new: the
  Beastcaller leans to magic by its class weights.

### Playable (bead bzc.217)

The Lost World is playable since its integration bead, so an AI player may
be given it in setup (the next playable faction after the human's in
turn, `playerSetups`) and its heroes join every game's pool and tavern.
AI-against-AI matches (`src/core/ai/match.ts`) give the starts the
playable factions in turn, so with six factions and at most four players
the Deepforge and the Lost World play only when named: the runner's new
`--factions a,b` (for example `--factions lost-world,dwarves`) sets the
players' factions in start order on a generated map. The battle sims
(`tests/sim/armies.ts`, `tests/sim/battles.ts`) list the Lost World as the
sixth faction. No match or sim was run in this bead.

## Guard competence (bead bzc.222)

A player reported map guards that "stood at a distance from my troops and
didn't attack" while an archer picked them off. Reproduced on hand-built
battles: every melee creature of every faction and every stray as a guard
worth 0.8 of a faction army, the player playing like a cautious human (its
shooters shoot, its melee stacks strike what stands next to them and
otherwise Defend). The faster guards walked to just outside the player's
melee reach and Defended there, round after round, while the shooters
shot them; the fear fading over six rounds sent them in only at rounds
5-7. It was not one creature: 145 of 330 such battles (55 creatures x 6
factions' early armies) had a guard stack passive under fire for two turns
in a row or more.

Two causes, both in the evaluation (`ai.ts`):

1. **A shot cost the same wherever the stack waited.** The threat map
   counts the enemy's next-turn shot at whatever it hits; it does not
   depend on where our melee stacks stand, so waiting out of reach looked
   free and the fear of the melee reach decided. Now a side the enemy
   out-shoots (live shooters' fight value) counts, for each enemy shooter
   that can shoot, its best shot at our stacks x the turns until our
   nearest walking non-shooter can stand next to it (and silence it), at
   most its shots and 4, at weight `underFire` (0.5) (`underFireCost`).
   The shot is counted as on an undefended target, so a Defend now does
   not make the shots to come cheaper. Walking a turn nearer, or striking
   the shooter, is worth the shots it saves. Any side, not only guards: an
   AI army's melee stacks against archers stood off the same way.
2. **A guard feared the player's reach although the player need never
   come.** A neutral guard the enemy out-shoots now fears no reach
   (`outshotGuardsAdvance`), as sea guards already did (bead bzc.156).

Ruled out: Running Start's stand-off and Waiting to strike (only natives
of the Lost World; neither in a guard), Holding for Steam (only a side
that out-shoots the enemy 1.2 times), the round limit (a
guard presses on it either way), and creature type (fast and slow, small
and large, flyers and Swimmers all did it). Those tactics are unchanged:
Holding for Steam and the out-shot side never meet (one needs the side to
out-shoot the enemy, the other to be out-shot), and a Lost World stand-off
now costs the shots it takes when the enemy out-shoots it.

Left as it was: a stack whose friend will silence the shooter next turn
may still hold a turn (the term counts the nearest stack only); next to a
silenced shooter a stack whose blow would trade badly Defends rather than
strike (the one-ply search does not see that a second stack's blow then
goes unanswered); and next to an Ironclad (Turret) nothing is gained by
standing there, so a stack Defends rather than trade.

Measured (hand-built repro, `.orchestration/repro2.ts`, fast mode, one
seed per faction army, guard at 0.8 of the army): battles with a guard
stack passive under fire two turns in a row 145/330 → 9/330; guard stack
turns passive under fire 872/10,691 → 63/10,209. At guard 0.5: 156 → 6;
at 1.2: 123 → 7; full mode at 0.8: 134 → 12.

Tests: `tests/core/battle/ai-guard-competence.test.ts` (eleven guard
creatures of every faction and the strays, as a guard and as an AI army,
in both modes; each term on its own; the old weights shown to stand off).

Guards mode, a hero against map guards (`npm run sim:battles -- --mode
guards`, policy v2 on both sides, 20 seeds x 6 factions per cell; the
hero's own AI out-shoots the guard too, so it closes in sooner as well):

| Stage | Guard / army FV | Hero wins before → after | Rounds before → after | Hero FV lost before → after |
| ----- | --------------- | ------------------------ | --------------------- | --------------------------- |
| Early | 0.4             | 100% → 100%              | 5.3 → 3.4             | 3% → 3%                     |
| Early | 0.6             | 100% → 100%              | 6.0 → 4.1             | 8% → 7%                     |
| Early | 0.8             | 100% → 100%              | 6.6 → 5.0             | 13% → 13%                   |
| Early | 1.0             | 98% → 99%                | 7.9 → 6.0             | 20% → 20%                   |
| Mid   | 0.4             | 100% → 100%              | 4.4 → 3.3             | 1% → 2%                     |
| Mid   | 0.6             | 100% → 100%              | 5.3 → 3.6             | 2% → 3%                     |
| Mid   | 0.8             | 100% → 100%              | 6.2 → 4.8             | 6% → 8%                     |
| Mid   | 1.0             | 100% → 98%               | 7.3 → 6.6             | 14% → 15%                   |
| Late  | 0.4             | 100% → 100%              | 4.2 → 3.1             | 1% → 1%                     |
| Late  | 0.6             | 100% → 100%              | 4.9 → 3.6             | 2% → 2%                     |
| Late  | 0.8             | 100% → 100%              | 5.2 → 3.8             | 4% → 6%                     |
| Late  | 1.0             | 100% → 100%              | 5.6 → 4.4             | 9% → 11%                    |

Guard battles end 1-2 rounds sooner and cost the hero up to 2 points more
of its army; the hero still wins them as before.

Faction balance (`npm run sim:battles -- --mode report --seeds 10
--matrix`, every stage x hero mode, cross-faction win rate pooled over the
nine rows, about 900 battles a faction, so a difference of about 5 points
is two standard errors): Realm 39.8% → 40.6%, Restless 52.9% → 50.9%,
Horde 50.8% → 52.2%, Candy Kingdom 54.0% → 53.7%, Deepforge 50.7% → 47.3%,
Lost World 51.9% → 55.3%; attacker 47.6% → 47.3%. No faction moved beyond
the noise; the largest moves (Deepforge -3.4, Lost World +3.4) are about
1.4 standard errors. The Realm's low rate at 10 seeds is there before and
after (BALANCE.md round 6 measured it with more seeds). Raw outputs:
`.orchestration/sim/{guards,report}-{before,after}.txt` (git-ignored).

## Guards never stand off (bead bzc.321.4)

A player with 41 Squires and 15 Longbowmen attacked 41 Orc Brutes. The
Brutes killed the archers, then stood beside the Squires and Defended from
round 6 to round 15, and won on the round limit. Reproduced in one
hand-built battle (seed 724676, six Brute stacks as the map deploys them,
the player holding still).

The cause is the one-turn search. It counts the retaliation in full against
the first stack to strike and does not see that its friends' blows then go
unanswered. At round 6, for each stack of seven Brutes beside the Squires:

| Choice             | Score (value gained) |
| ------------------ | -------------------: |
| Defend             |                    0 |
| Best move          |                    0 |
| Attack the Squires |                 -639 |

`guardsPress` and `standoffRounds` did act, but they (like `aheadPresses`)
only change the weights of the two sides' reach, fear and pull. With the
stacks already in contact those hardly differ between the choices, and none
of them sees the friends' blows that follow. `lastStand` is for the side
behind on the clock, and the guard was ahead. Every stack reasoned alike, so
none went first, although together they were worth more than twice the
Squires.

**The rule** (`guardStrikes`, weight `guardsStrike`, 1): when a neutral
guard's stack has an enemy in reach and the search picks Defend, Wait or a
move, it makes its best attack or shot instead. It holds only for a reason:

- a friend's shot is still to come this round: it Waits (once a round, so
  it strikes after the shot);
- it walks toward an enemy that is shooting at the guard, past the front
  line;
- it defends a siege (the walls hold it);
- nothing is in reach.

An ability or a creature's spell is left alone. The rule reads the same
guard test as the others (no hero, no native stack), so AI heroes, their
armies and faction garrisons choose exactly as before. It applies in both
modes, so an AI hero's fights against guards change too. The rule does not
look at the odds: a hopeless guard attacks as well.

The same battle now ends in round 7: the Brutes attack every round from
round 4 and win by killing the army, not on the clock.

Left as it was then: a guard that nothing out-shoots could still stop
outside the enemy's reach until its fear faded in round 7 (`fearRounds`).
The next section ends that.

In the last three rounds the battle screen says beside the round counter
who wins if time runs out and by how much (`roundLimitInfo`'s `warning`).
The round-limit rule itself is unchanged.

Tests: `tests/core/battle/ai-guards-strike.test.ts` (single hand-built
battles: these Brutes, 41 Brutes against 37 Squires, a mixed guard, a
shooter guard, a naval guard, each in both modes; the old weight shown to
stand off; each reason to hold on its own). No simulation was run, so the
effect on guard difficulty and on the AI's expansion is not measured.

## Battles get going (bead bzc.321.7)

Two armies could stand one hex outside each other's reach for ten rounds.
From round 2 (`closeRound`) a side that gains nothing by standing off
**closes in** (`Context.closes`), whether a guard, a rival hero's army or
the player's own in Quick combat. Not in a siege.

**Who may wait** (`gainsByWaiting`, weight `standOff`, 0.05): the side whose
shots from where they stand, and whose hero's next damage spell (while the
hero has been casting), do at least 5% more of the enemy's value a round
than the enemy's do of its own. Through round 6 (`standOffRounds`) it
chooses as before; then it closes in too.

**How it closes in**

- A stack with an enemy in reach strikes (`guardStrikes`, now for any
  closing side, with the same reasons to hold).
- A stack out of reach walks at least a turn nearer (`walksToFight`): Defend
  is no choice while it can. Which of those hexes it takes is still the
  search's, with its usual fear of the enemy's reach.
- Together: through round 3 a stack does not go in while most of its side's
  other walkers, by value, could not strike next round (`aheadOfFriends`).
- Its shooters stay behind and shoot.

**Shooters step up** (`stepsUpToShoot`): from round 2 a shooter with four
shots or more, whose every target is a long shot (half damage), walks to
where its next is not, if the enemy has no shooter and none of its stacks
could strike there next turn.

**Measured**: 32 single battles (six factions, early and late, guards with
and without shooters, rival heroes, a save). In 19 of them the player
attacks what is in reach and otherwise Defends; in 13 the AI plays both
sides. Full mode, then fast:

| Before → after                       | Full            | Fast            |
| ------------------------------------ | --------------- | --------------- |
| Round of the first melee blow        | 3.75 → 2.81     | 3.88 → 3.00     |
| Rounds in all                        | 8.66 → 7.53     | 9.25 → 7.81     |
| Defends with nothing in reach        | 198 → 43        | 214 → 54        |
| the same stack two rounds running    | 126 → 23        | 138 → 29        |
| of these, guards v a waiting player  | 55 → 0          | 54 → 0          |
| Battles that hit the round limit     | 4 → 0           | 5 → 0           |
| Attacker's losses, defender's losses | 52, 79 → 51, 84 | 51, 79 → 52, 85 |
| Battles the attacker won             | 21 → 23         | 22 → 23         |
| Options tried a turn                 | 31.1 → 29.8     | 9.8 → 9.9       |

A guard of Speed 4 or 5 starts 14 hexes from a player who stays at the
edge, so its first blow cannot fall before round 3; against one who comes
forward it falls in round 1 or 2. What still stands off is mostly late
dwarves, who win the exchange with their guns.

Tests: `tests/core/battle/ai-closes-in.test.ts` (each also shown with
`closeRound: 0`), `tests/core/battle/long-shots.test.ts`.

## Top dwellings at Heroes prices (bead bzc.243)

The tier 4-6 dwellings went to Heroes prices (about 5000, 12,000 and
25,000 gold, the tier 6 with 15-20 essence; [BALANCE.md](BALANCE.md)
section 14). The tier 6 dwelling ranked 70, above `KEY_RANK` (50), so it
was never saved for: it was built only from gold left over after every
cheaper building, and at 25,000 gold a town that recruits every week
would have waited well into month two for it.

- `isKeyBuilding` (`economy.ts`): a building is key when it ranks 50 or
  lower, or when it is the tier 6 dwelling. The tier 6 keeps rank 70, so
  everything before it (City Hall, tiers 4 and 5, guild 1-2, the Tithe
  Barn, Silo, Deep Shaft, Amber Pit, the specials of rank 62) still comes
  first; once those stand the town saves for it, and the Drills, upper
  forts and guild levels after it wait.
- Saving works as for any key building: quiet days keep its cost back from
  recruiting, a hero in town or the week's last two days still recruit
  everything, and `tradeFor` buys its missing essence or ore at the market
  once the gold is there with 1000 to spare, so a town with no essence
  spring does not stall.
- The ranks of tiers 4 and 5 (35 and 48, both key) did not change; at
  4500-5000 and 11,000-12,000 gold they are saved for as before.
- Tests: `tests/core/ai/top-dwelling.test.ts` (key in every faction; saves
  for the Slayers' Lodge rather than building a Drill; builds it when
  affordable; buys the missing essence). No match was run (no simulations
  for this bead).

## Iteration 5 (bead bzc.324.1)

Three computer-against-computer games were written out day by day and read
like a Heroes player would; the ten worst habits are listed below, worst
first, and the first three (with the bugs found on the way) are fixed.

### The day log

`tools/sim/match.ts --log <file>` writes `<file>-<seed>.txt`: for every
player and day its gold, armies, towns and mines; every hero's walk, what it
goes for and why (worth, days, predicted loss), pickups, fights with the
predicted and the real loss, fights turned down ("would lose", "loses 40%",
or "put off" for want of thinking time), movement left over; every town's
garrison, purchases and "NOTHING BUILT"; free things left lying near a hero;
first contact and lost towns. A `HABITS` line per player counts idle hero
days, unused movement, days ending where the hero stood two days before and
so on. Off by default. The AI tells its reasons through
`AdventureAiOptions.note`; the match plays the same with and without it.

The games: S 2 players seed 11 (humans, goblins, 56 days), M 3 players seed
21 (undead, candy, lost-world, 84 days), XL 4 players seed 31 at Hard
(dwarves, humans, undead, goblins, 84 days).

### The ten worst habits

| #   | Habit                                                                                                         | Evidence (map seed, day)                                                                                                                                       | Now                      |
| --- | ------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------ |
| 1   | A hero steps on a waystone and never comes home: its army is lost to the game, its troops wait at the town    | XL 31: goblins' first hero stood at 80,55 from day 7 to day 84. M 21: undead's Mortimer idle d30-55. S 11: goblins' Zizzik idle with 5,700 d13-28              | fixed                    |
| 2   | Cheap fights put off for weeks for want of thinking time                                                      | put off 504 times on S, 2,687 on M, 7,963 on XL; S 11 humans' main idle d12-18 beside stacks half its strength                                                 | fixed                    |
| 3   | Fear as the crow flies, and an army split between hero and garrison that is beaten one half after the other   | S 11: goblins' main at home d26-38 while an artifact lay half a day away; humans d41-50 12,300 in the hero, 49,000 in garrisons, against 30,000, town lost d50 | fixed                    |
| 4   | A weak or beaten player gives up: no new hero is hired after the main hero falls, the last scout stands still | S 11 (after) goblins d19-22: 5,700 gold, a garrison of 2,400, a hero with one Bomb Chucker standing still, capital lost d22                                    | bzc.324.2, partly        |
| 5   | Towns left almost empty while the main hero is a week away                                                    | S 11 (first try) both players walked into the other's capital (1,500 fight value inside) d19-20; M 21 (after) undead out d51                                   | bzc.324.2, partly        |
| 6   | Gold lies unused: saving for one building stops the rest, and a missing resource is bought only above 12,000  | S 11 goblins 11,240 gold d27; M 21 (first try) candy 10,800 gold, nothing built d22-25, no essence; XL 31 goblins 407,000 gold on d84                          | fixed (bzc.324.2)        |
| 7   | Trips home for troops the town then keeps its gold from (it is saving)                                        | M 21 undead d6-12 and d15-17, home every other day, nothing recruited                                                                                          | fixed (bzc.324.2)        |
| 8   | Second heroes with one creature idle for weeks                                                                | S 11 humans' Rosamund 19 days of 47; M 21 candy's Brittle                                                                                                      | partly (fewer, not gone) |
| 9   | Little of a big map is ever seen                                                                              | XL 31: 9-18% a player on day 56 before, 8-21% after; nobody meets anybody before day 34                                                                        | open                     |
| 10  | The magic guild stops at level 2 until day 40-50; a scout's artifacts are not passed to the main hero         | guild 3 on d37-52 (XL), d47-64 (M), d48 (S)                                                                                                                    | open                     |

### What changed

- **Can it come back?** (`mayReturn`, `mayStepOff`). An army (1,000 fight
  value or more) takes a one-way waystone only when it knows a walk from the
  exit to one of its towns past no stack it could not beat, and a two-way
  one only when the far side is seen and has a cell to step off to that no
  strong stack watches. A forbidden waystone's cell is never entered, not
  even to attack from (`ReachOptions.carried`). Scouts still go and look.
- **More fights judged** (`strength.ts`). Guards fight as five or six stacks
  now and the cost model still charged the old price: `fastPredictedMs` is
  0.5 ms per stack squared (was 1.2; 96 battles measured), and once fought a
  simulation is charged for the rounds it went on (`fastSpentMs`). Battles
  have no dice, so a fight with a neutral stack is simulated once, not twice
  (four seeds never disagreed on the winner; the loss moved by 4 points on
  average). Rival heroes and sieges are still fought twice.
- **A guess is checked before the march** (`FightOracle.confirm`). A fight
  predicted from an earlier, similar one is simulated itself before the hero
  walks into it, as long as the turn has budget.
- **Threats by the walk** (`threat.ts`). How far a rival is from a town is
  the walk round the mountains and guards the player knows of; unseen ground
  counts as open, and a stack bars the way to a rival less than 1.5 times as
  strong. Naval maps keep the straight line.
- **One army**. A main hero in a town a rival can reach takes the garrison
  into its army when the two together have at least 0.7 of the rival's
  power. An attack on a hero in its town counts the garrison that fights
  after it (`thenGarrison`).
- **Bugs**. A pile was written off for a week when the hero picked up
  another on the way to it. Troops a hero's vow keeps out were offered to it
  again and again, and a refused action ends the whole turn (goblins on XL
  lost every turn from day 31). Heroes that rest are not planned again after
  every step of the others.

### Thinking time

One limit covers the whole turn: `TURN_LIMIT_MS` = 1,400 counted
milliseconds of planning (0.012 per cell the path searches reach, 0.023 per
object weighed), simulated battles and battles really fought (90 each). Past
it the heroes rest until tomorrow, and the towns still build and recruit.
Within it simulated battles have their own budget: 150, 400 and 550 ms a
turn on Easy, Normal and Hard (Hard was 650). All of it counts work and
never reads a clock, so a game plays the same on every computer;
`tests/core/ai/adventure-ai-iteration5.test.ts` holds both limits.

CPU milliseconds per turn, on a computer busy with other work (load 30-50):

| Game      | Before: mean / 95% / max | After: mean / 95% / max |
| --------- | ------------------------ | ----------------------- |
| S, Normal | 212 / 547 / 1,375        | 189 / 638 / 793         |
| M, Normal | 286 / 561 / 995          | 285 / 907 / 1,230       |
| XL, Hard  | 848 / 1,526 / 2,211      | 626 / 1,268 / 2,303     |

These games ran before the single limit was added, when planning alone was
limited; of the 2,303 ms, 750 were battles really fought and moves carried
out, which is why they are counted now. The slowest turn has **not** been
measured in a whole XL game since: a turn at the limit should take 1.5-2 s
on a computer as busy as this one. Besides simulated battles a turn is
bounded by weighing the map's objects for each hero after each step, then by
the path searches.

### Before and after

The same three games, days as far as the later run went:

|                             | S before | S after | M before (d70) | M after (d70) | XL before (d56) | XL after (d56) |
| --------------------------- | -------- | ------- | -------------- | ------------- | --------------- | -------------- |
| Fight value of all armies   | 33,700   | 90,100  | 208,300        | 126,300       | 145,100         | 188,800        |
| Guards beaten               | 73%      | 80%     | 61%            | 69%           | 22%             | 29%            |
| Fights put off (whole game) | 504      | 56      | 2,687 (d84)    | 126           | 7,963 (d84)     | 115            |
| First player seen           | d20      | d18     | d29            | d29           | d34             | d45            |
| First fight between players | d25      | d19     | d44            | d35           | d42             | d47            |
| First town lost to a rival  | d50      | d22     | d44            | d45           | none by d84     | none           |
| First player out            | none     | d28     | none by d84    | d51           | none by d84     | none           |

Better: guards fall faster, armies grow on S and XL, heroes stand idle less
on S and XL (goblins on XL 29% to 25%, and to none in the last check). Worse
or not better: an AI that uses its army also finishes a weak neighbour, so S
is over in four weeks and undead were out on M on day 51; M's armies sum to
less because two of three players were beaten. The big map is no better
explored. One game per map, and one changed fight sends a game elsewhere:
the winners say little, the habits more.

`confirm`, `mayStepOff` and the single limit came after the last full set,
because of what it showed: without the second simulation 10 of 247 fights
on XL cost over 15 points more than predicted (2 of 199 before). A check of
XL days 1-21 with the first two had none in 56, and the goblins' first hero
in play. The allowed running time (an hour) was then used up.

### Next

1. After a lost main hero, hire a new one at once and give it the garrison;
   scouts come home when a capital is threatened (habit 4).
2. A home guard that grows with what rivals are known to have, on maps where
   they are near (habit 5).
3. Spend: buy the missing resource when nothing else can use the gold, and
   build something cheap while saving (habit 6).

## Iteration 6 (bead bzc.324.2)

Habits 4 to 7 of iteration 5: the beaten player gives up, towns stand empty,
gold lies unused, trips home for troops the town keeps its gold from.

### What changed

**After a lost army**

- A hero is hired at once in the town with the most troops, to the last coin
  and beyond the usual number, when no hero leads an army half as strong and
  none can be there within a day (`comeback`).
- The hero at home takes the bigger half along even with a rival near, unless
  the two together have less than 0.4 of the rival's power (`mayTake`).
- A player without a town takes back one it can reach today, whoever stands
  near.

**Holding towns**

- A hero whose presence holds a town goes out for good only against the rival
  it holds it against; after a scout only when it is back in the evening. It
  stays two days after that rival went into the fog.
- In the capital or the last town a hero holds the walls when it and the
  garrison have 0.7 of the rival's power, instead of slipping away
  (`stands`). From day 5 of the week it waits in its last town for the new
  troops while a stronger rival is about (`waitsForWeek`).
- A town's guard counts rivals seen in the last fortnight (was a week), 2%
  stronger a day, up to a third of the main hero's power (was a quarter;
  `guardWant`).
- A scout beside a stronger rival hero is no longer bait.

**Spending**

- While it saves for one building a town puts up whatever does not delay it,
  and every third day of a wait of five days or more something that costs no
  more than a day's income (`chooseBuild`, `sparesFor`). Nothing is kept back
  for a building that can never be paid (no mine, no Marketplace); the
  Marketplace comes first then.
- Missing resources are bought as soon as the gold pays for both, and wood,
  ore and essence no building will ask for are sold (`sellSurplus`). Mines
  and piles of what the next building lacks are worth more (x2.5, x1.5).
- Without an army, or with a stronger rival about, a building of 1,500 gold
  or more waits for the troops on offer, and from day 5 of the week for next
  week's (`troopsFirst`). This came from the games: the first version spent
  the gold on a City Hall on day 14 and could not pay the troops on day 15.
- A hero at home gets the recruits unless a hall is at most two days away, and
  does not walk home for troops the town will not pay for.

**Less waiting**: from week three, a main hero that found nothing to do for
two whole days takes fights 5, then 10 points dearer (`boredom`).

`tests/core/ai/adventure-ai-iteration6.test.ts` holds these on small states;
all but one control fail on the AI of iteration 5. Without a test: the worth
of scarce piles, and that a hero that flees makes no errand back the same day
(one stepped on and off a Seer Hut six times).

### Before and after

The three games of iteration 5's last check, and seven more seeds played with
both AIs. "Town-days idle": days on which a town built nothing.

| Game           | Town-days idle | First town lost | Players out (day) | Buildings d28 |
| -------------- | -------------- | --------------- | ----------------- | ------------- |
| S 11, 56 days  | 68% → 52%      | d22 → d52       | d49 → none        | 30 → 39       |
| M 22, 56 days  | 74% → 58%      | d27 → d41       | none → d47        | 50 → 58       |
| XL 31 Hard, 28 | 56% → 40%      | none → none     | none → none       | 87 → 116      |
| S 41           | 74% → 54%      | d23 → d17       | d44 → d18         | 35 → 31       |
| S 42           | 76% → 48%      | d30 → d27       | d40 → d40         | 34 → 40       |
| S 43           | 72% → 43%      | d22 → d32       | d23 → d32         | 22 → 28       |
| S 44           | 73% → 57%      | d36 → none      | none → none       | 24 → 42       |
| S 45           | 74% → 51%      | d41 → d45       | none → none       | 31 → 40       |
| M 51, 42 days  | 63% → 56%      | none → d28      | none → d36        | 48 → 52       |
| M 52, 42 days  | 69% → 55%      | d26 → none      | none → none       | 63 → 69       |

S 11 and S 43 were played with the final code. The others ran just before the
last change, which moved `boredom` from day 8 to day 15.

The AI after against the AI before, ten S games of 42 days, each seed with
the seats swapped: ahead in army on day 42 in 6 of 10; out 3 times, the old
one twice. On day 14 its armies were 18% smaller (7,700 against 9,300), on
day 28 7% larger; it had 18 buildings against 13. These also ran before the
last change.

**Better**: gold is spent, in every game. **Not shown**: that it wins more;
6 to 4 is a coin toss. **Mixed**: towns fall later in most games, but the
weakest player still goes out, on M 22, S 41 and M 51 sooner than before. An
opponent with the same new habits attacks better too. **Worse**: the armies
of week two, because gold goes into buildings and into the guards of ore
mines first.

### Thinking time

CPU milliseconds per turn, mean / 95% / max, at a load of 35 to 50:

| Game      | Before            | After               |
| --------- | ----------------- | ------------------- |
| S, Normal | 192 / 503 / 845   | 265 / 747 / 943     |
| M, Normal | 274 / 632 / 1,045 | 348 / 801 / 1,285   |
| XL, Hard  | 402 / 780 / 1,311 | 539 / 1,031 / 1,515 |

The limits are those of iteration 5; the most work counted in a turn was
1,155 of the 1,400 ms. CPU time rises with the load: the slowest turn of the
XL game was 1,440 to 1,855 ms over four runs.

### Next

1. Guess fights better: guards of 41 Groundskeepers cost 47% where 27% was
   predicted (S 41, twice), and an army of 8,000 was lost to 70 Wolf Riders
   on a prediction of 8% (M 51, day 18).
2. Week two: weigh a building against the troops it costs, and leave dear
   guards of an ore mine until the new week's troops are in.
3. Saving 10,000 to 25,000 gold for the dearest dwelling while thousands of
   recruits wait and the main hero stays away from home (M 22, days 36-48).

## Iteration 7 (bead bzc.324.3)

The three habits iteration 6 left: fights guessed wrong, buildings before
troops in week two, gold waiting for the dearest dwelling.

### What changed

**Fights** (`strength.ts`)

- The guess only sorts. The quick battle (`battlesAhead` + `fightPrice`, fast
  mode) is asked about the first target on a hero's list, then about the next
  if that one falls, and has the last word before any army marches into a
  fight today, even when the turn's budget for simulating is spent (as long as
  the whole turn's limit is not). Without a battle only what is lost anyway
  (strength ratio under 0.7) or cheap anyway (from 3 against a guard, from 6
  against a hero or walls) is decided.
- **All of the fights** a target means are fought in turn, with losses and
  mana carried: the stack, the stacks whose zones cover the cell it is attacked
  from, the guards of the place whose door that cell is, the garrison behind a
  beaten hero. The one army lost in a first pass of 20 games was of that kind: 12,400 beat 29 Gumshoes as predicted and fell to the Gingerbread
  Cottage it stood before.
- **The guess** is a curve fitted to 600 single quick battles:
  `loss = s(-0.5 - 3.8 ln(ratio) - 0.85 (mana and pages) + 0.8 (share of
shooters))`, with `s` the logistic curve; 60% or more counts as lost. An
  earlier fight against the same kind of guard shifts it by half of what it
  was off, where it used to replace it. A guess up to 20 points above what a
  hero accepts still earns a look.
- **Look before you strike**: an army stops before a step whose surroundings
  it has not seen, then decides again. It no longer counts stacks the fog
  hides (the pathfinding still avoids their zones, as before).
- No hero steps into a guarded town for the view or to hide.

| 200 fights not used for the fit | Old guess | New guess |
| ------------------------------- | --------- | --------- |
| Points of the army off, mean    | 40.9      | 10.3      |
| Wrong winner                    | 78        | 7         |

Nearly all wrong winners of the old one were fights under a ratio of 1.2 that
it wrote off: at 0.9 to 1.2 the attacker won 98 of 100. Guards at 0.35 to 1.5
of the army's value, a third of the armies worn down, a third out of mana.

**Week two** (`troopsFirst`)

- With a hero in town a building of 1,500 gold or more waits when the gold
  left would not hire the troops on offer, and with none there when it would
  not by the end of the week. Halls and gold income go first as before.
- On the last two days of a week, after the first, the guard of a mine our
  next building waits for may cost 20% of the army, not 30%.

**The dearest dwelling**: gold is kept from the recruits only when the
building saved for is at most two days away (`soon`). Before, 25,000 gold for
a tier 6 dwelling held every recruit back until the sixth day of each week.

`tests/core/ai/adventure-ai-iteration7.test.ts` holds each of these on small
states; each fails without its change.

### Before and after

The final AI against the one before, two players on Normal, 42 days, S seeds
41-60 and M 61-65, each seed with the seats swapped. Fight values in
thousands, means; the difference is new minus old with its standard error over
the seeds:

|                                     | S, 40 games: before | after | Difference | M, 10 games: before | after | Difference |
| ----------------------------------- | ------------------- | ----- | ---------- | ------------------- | ----- | ---------- |
| Army day 14                         | 8.7                 | 8.7   | +0.1 ± 0.3 | 8.7                 | 8.7   | -0.1 ± 0.3 |
| Army day 28                         | 13.4                | 14.0  | +0.6 ± 1.7 | 13.7                | 15.2  | +1.6 ± 1.5 |
| Army day 42                         | 24.1                | 22.1  | -2.1 ± 4.7 | 27.2                | 26.5  | -0.7 ± 4.3 |
| Ahead in army on day 42             | 25                  | 15    |            | 5                   | 5     |            |
| Players out                         | 7                   | 5     |            | 0                   | 0     |            |
| Troops on offer left unhired, a day | 0.39                | 0.17  |            | 0.46                | 0.06  |            |

Both sizes together: a won guard fight cost 3.2 points more or less than
predicted (before 4.8); 34 of 1,006 were off by more than 15 (49 of 962). No
army of 1,000 or more was lost to a guard or a town (before one, of 2,600 at a
town with 8,100 in it); one of 1,800 fell to a rival.

**Better**: the fights go as predicted, troops do not lie unhired. **Not
shown**: that it plays stronger. It is ahead at the end in 20 of 50 games, 15
of 40 on S, the wrong side of a coin toss; the armies differ by less than the
noise on every day. The seat and its faction decide more than either AI.

**The same seeds were played before the last changes** (the mine rule
narrowed from day 4 at 15% to the last two days at 20%, no hero fleeing into a
guarded town, cheaper planning). Final against that version, by the same
seeds and seats: army on day 14 -0.03 ± 0.02, day 28 +0.3 ± 0.6, day 42
+0.1 ± 1.8 on S; 16 of the 50 games changed at all. Nothing had to be taken out.

**The income loss on day 14 was no habit.** The first reading of those games
said 12% less gold a day (1,731 for 1,956) and blamed the mine rule. It
counted two players who were already out on day 14 (S 41 and S 59) as earning
nothing. Where both still play it is 1,822 for 1,875 (-50 ± 60), the same
with either mine rule; the mines are 1.9 for 2.1 (-0.25 ± 0.20). What costs
is the early defeat: the new AI is out by day 14 in 2 of 40 games, the old one
in none. On S 59 the two exchanged capitals and the smaller army lost.

### Thinking time

Simulated battles were charged a quarter of what they take since the battle AI
grew: now 0.15 ms per round and stack squared, up to 0.39 with the heroes'
spells (`fastSpentMs`; median 90 ms a battle, one in twenty over 295).
Planning was charged twice what it takes. The budgets for simulating are 200,
500 and 650 ms in the new count; the turn's limit stays 1,400. The oracle
fights less, because only the top of a list is fought out; the map's obelisks
and sanctuaries are looked up once, and new ground is counted by running sums.

CPU milliseconds per turn, both AIs on the same positions or in the same
games, at a load of 20 to 50:

| Turns                                        | Before: mean / most | After: mean / most |
| -------------------------------------------- | ------------------- | ------------------ |
| XL, 4 players, Hard, built positions, day 15 | 1,085 / 2,144       | 836 / 1,412        |
| the same, day 36                             | 827 / 1,285         | 634 / 1,228        |
| the same, day 50                             | 837 / 1,336         | 643 / 1,273        |
| S games, 1,590 turns each                    | 231 / 1,491         | 214 / 1,455        |
| M games, 420 turns each                      | 285 / 1,625         | 267 / 1,282        |

`node tests/sim/run.mjs ./tests/sim/ai-turns.ts` builds such positions and
times one turn of each player; sixteen turns a row, after a warm-up. No whole
XL game was played.

**The first turn after loading** a saved game ran on code the browser had not
compiled yet and took up to 2,420 ms. Three things changed:

- One function of 650 lines kept the compiler busy for a fifth of that turn:
  it is one method per list of targets now. Objects and towns are looked up in
  tables, and the fixed part of a map is worked out once. No decision changes.
- A controller whose first turn is after day 1 may simulate 400 ms instead of
  650 and work 1,100 instead of 1,400 (`COLD_SIM_MS`, `COLD_TURN_LIMIT_MS`),
  counted like the rest. A game played from day 1 never meets that: three
  games replayed with it have the same day logs to the letter.
- **The page rehearses.** Two seconds after a saved game stands on the screen
  it plays the next computer turn once, a step at a time in idle moments, on
  copies nobody keeps (`src/core/ai/rehearse.ts`). The real turn is played by
  another controller and decides the same with or without it. In headless
  Chrome on an XL map: 28 steps of at most 28 ms.

The slowest of 17 fresh processes with the rehearsal took **1,138 ms**
(`--cold <player> --rehearsed`, one process each, the heaviest of the
positions above). Who ends the turn within some five seconds of loading goes
without it. The same three turns side by side: 1,864 to 2,411 ms before, 1,474
to 1,634 without the rehearsal, 879 to 988 with it. The computer itself was up
to 1.6 times as slow at other times; then a turn without the rehearsal took up
to 2,690 ms (3,505 before), so only the rehearsed one is safely under two
seconds.

### Next

Sizes from the 40 S games, days 8 to 42 of the new AI's 1,291 player-days:

1. The main hero stands idle on 24% of its days, a quarter of them with a
   garrison half its own size or more waiting at home; on S 46 the rival beat
   the two in turn.
2. 5,000 gold or more and nothing built or left to hire on 23% of the days,
   mostly saving for a tier 5 dwelling (built on day 32 to 36). A second town
   would use it: on average there are 1.25 towns on day 21.
3. An army lost early ends the game: out by day 21 in 3 of 40 games (S 41 and both seats of S 59). On S 41 no hero was hired to lead a garrison of 5,300, with 5,750 gold in hand, while the rival was near.

Also seen: on S 58 an army of 1,800 (13 Squires, 6 Longbowmen) fell to a hero
with one Ghoul and 22 mana. From six times the strength on a rival counts as
beaten without a battle (`EASY_RIVAL_RATIO`), whatever he can cast.

## What a fight will cost (bead bzc.321.28)

Player review 3 found "an even fight" that cost anything from nobody to the
whole army. The word came from fight values and the hero's Attack and Defense
alone. Now one estimator in the core answers for everybody:
`src/core/game/fight-price.ts`.

```ts
const ahead = battlesAhead(state, [{ kind: "monster", objectId, heroId }]);
const price = ahead === null ? null : fightPrice(ahead, resolver);
// { win, lost: [{ creature, count }], lossFv, lossShare, rounds }
```

- It fights the battle the hero would start now, on a copy, with whatever
  resolver it is given. Pure and deterministic; `priceKey(ahead)` is the
  cache key (armies, hero, walls, layout, field seed).
- Several battles are fought in turn, with the losses, mana and scrolls of
  one carried into the next. Creatures that a surgeon or a Repair Yard brings
  back are not counted as lost; Skeletons raised are not counted as gained.
- **The interface** asks with the battle AI's full mode and the battle's own
  seed, so its price is what Quick combat brings (checked once in the browser:
  45, 20 and 20 against 34 Riggers lost 17, 5 and 10 both ways). It runs in a
  worker (`src/ui/fight-prices.ts`), is kept until something changes, and what
  the player looks at now goes first. UI_V2.md has the words and their limits.
- **It does not waver** (bead bzc.321.37). A newcomer was told "about 2
  Cavemen" for 82 Whipping Boys, fought elsewhere, and was then told "no
  losses" with 7 Cavemen fewer. Both were right: every battle fought moved
  the seed, so each look was at another field. Over 24 fields the same army
  of 40 lost 0 to 15% and the one of 33 lost 0 to 17%; 12 Divers cost 0 to 7
  Cavemen. So the field belongs to the guard now: the price changes only with
  the army, the hero or the guard, and it stays one number, the one Quick
  combat brings (VISION.md, "Certain battles"). A player who fights it out
  does better or worse; the card says whose number it is.
- **The computer player** asks with the fast mode and a derived seed, so that
  it does not foresee the field
  ([Iteration 7](#iteration-7-bead-bzc3243)).

Measured with `node tests/sim/run.mjs ./tests/sim/fight-price.ts` on single
battles: every hero class, armies from the start to week 6, random map guards
at 0.4 to 1.2 of the army's fight value. No set was used for tuning. Points
are per cent of the army's fight value, away from the real quick battle.

| Way of guessing                                   | 72 fights | 60 fights | 38 examples | Wrong winner | CPU a call: median / 95% / most |
| ------------------------------------------------- | --------- | --------- | ----------- | ------------ | ------------------------------- |
| fight values (`FightOracle` without a simulation) | 22.7      | 35.1      | 26.7        | 44 of 170    | 0                               |
| full mode, the battle's seed                      | 0         | 0         | 0           | 0            | 274-388 / 751-1006 / 1609 ms    |
| full mode, another field                          | 1.6       | 2.4       | 1.7         | 1            | the same                        |
| fast mode, the battle's seed                      | 3.0       | 3.6       | 5.5         | 0            | 71-108 / 204-449 / 957 ms       |

The first row counts a fight below a ratio of 1.2 as lost, as the oracle does
when it has no simulation. The examples are the review's guards and bead
bzc.324.3's (41 Groundskeepers, 70 Wolf Riders, 34 Riggers).

| The word       | By fight value, cost | By price, cost |
| -------------- | -------------------- | -------------- |
| Easy victory   | 0-7%                 | 0-3%           |
| Likely victory | 0-25%                | 3-15%          |
| An even fight  | 0-58%                | 15-35%         |
| Risky          | 73-80%               | 44-80%         |

For bead bzc.324.3:

- A simulated fast battle is not what misleads the computer: 12 of 170 were
  more than 15 points off, and none had the wrong winner. Look at what it
  does without one: the guess from fight values, and the prediction from a
  family's earlier fight.
- Close to defeat the price is steep. The same army against 27 Gumshoes lost
  about half under a level 1 Knight-Errant and over 80% under an Enchanter,
  and fast mode lost some of those fights that full mode won.
- CPU times come from a busy machine at low priority; use them as ratios.
  Fast mode costs about a quarter to a third of full mode.
