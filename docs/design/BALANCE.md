# Battle balance (v0.2)

Status: beads `border_marches-bzc.24` (round 1, sections 1-7),
`border_marches-bzc.36` (round 2, section 8), `border_marches-bzc.38`
(round 3, section 9), 2026-11-25, `border_marches-bzc.40` (round 4,
section 10), 2026-11-26, and `border_marches-bzc.218` (round 5, the Lost
World, section 11), 2026-11-30. Section 7 lists what round 1 left, 8.6
what round 2 left, 9.5 what round 3 left, 10.6 what round 4 left, 11.8
what is left now. Simulations are a design
tool, not unit tests: nothing here runs in `npx vitest run`. Every table is
reproduced by the runner commands next to it.

## 1. Method

- **Battles.** Seeded AI-against-AI battles through the real engine, with
  battle AI v2 (`src/core/battle/ai.ts`) on both sides, in its full mode
  (policy `v2`; the fast mode of AI.md "Battle AI fast mode" is for
  battles no human watches, not for balance runs). Every chosen action
  is checked with `actionError` first; no run in this document had an
  illegal action.
- **Armies.** `tests/sim/armies.ts`: a faction army is bought with a gold
  budget (resources at wood 150, ore 150, essence 400 gold), a seeded share
  per tier weighted by weekly growth x cost, the leftover on tier 1, so
  armies look like a town's recruits rather than one tier.
- **Stages.** Budgets and hero levels from ECONOMY.md section 8 (the week 1
  ledger, about 15,800 gold-equivalent of weekly recruits once all six
  dwellings stand, and the XP estimate):

  | Stage | Game time | Budget (gold equivalent) | Hero level | Guard ring |
  | ----- | --------- | -----------------------: | ---------: | ---------: |
  | early | week 1-2  |                     8000 |          5 |          1 |
  | mid   | week 4    |                   30,000 |         11 |          2 |
  | late  | week 8    |                   80,000 |         18 |          3 |

- **Heroes.** `full`: a named hero of one of the faction's two classes
  (might and magic alternate by seed), raised to the level by its class
  stat pattern, with a seeded book from the faction's guild weights and
  sometimes a scroll. `nobook`: the same hero with no pages, scrolls or
  mana (stats, skills, Command). `none`: no hero on either side. In round
  1 the sim heroes took no extra skills, feats or artifacts; round 2's are
  built as section 8.1 says (`--gear bare` gives round 1's).
- **Faction balance.** Every ordered pairing of the three factions (so each
  faction plays both sides of every matchup), 20 seeds each. A faction's
  win rate is over its cross-faction battles; "att win" is the attacker's
  rate over all nine pairings; "mirror att" the attacker's rate in the three
  mirror matches (equal value, the cleanest test of a side bias).
- **Guards.** A full hero attacking a map guard built exactly as the
  generator builds one (`stackFor` in `src/core/map/gen/guards.ts`: a stray
  of the stage's ring whose count fits 5 to 50, deployed by
  `splitNeutralStack`), sized to a ratio of the hero's army fight value.
- **Noise.** With 20 seeds a faction's rate rests on 80 battles: about
  plus or minus 6 points (one standard error). Read single cells with that
  in mind; the trend across stages and hero modes is the signal.

### Runner commands

```text
npm run sim:battles -- --mode report --seeds 20             # faction table, every stage and hero mode
npm run sim:battles -- --mode report --seeds 20 --matrix    # ... with every pairing's attacker rate
npm run sim:battles -- --mode guards --seeds 20 --ratios 0.5,0.75,1.0,1.25,1.5
npm run sim:battles -- --mode tiers                         # value per gold per tier (section 6)
npm run sim:battles -- --mode duels --seeds 20 --budget 6000 # one tier against the same tier
npm run sim:battles -- --mode balance --seeds 20            # the bzc.20 table (budget 12000, level 6)
npm run sim:battles -- --mode balance --hero none --trace "humans v goblins" --seed 1003 --budget 8000 --level 5
node tests/sim/run.mjs ./tests/sim/ledger.ts                # ECONOMY 8.2 and 8.3 ledgers
```

Options: `--stage early,mid,late`, `--hero full,nobook,none`, `--limit N`
(a round limit for every battle), `--a v2:<weight>=<n>,...` (AI weight
overrides), `--pf <faction>=<policy>` (one faction's own policy),
`--gear stage|bare` (round 2's heroes or round 1's), `--lean might|magic`
(every hero leans one way; by default might and magic alternate by seed),
`--acts` (hero acts per battle by faction) and
`--tweak <creature>.<field>=<n>,class:<class>.<stat>=<n>,school:<faction>.<school>=<n>`
(try a number before writing it into `src/data`). A full report takes about
six minutes on one core; run one process per stage and hero mode
(`--stage`, `--hero`) and it takes two.

## 2. Before: the bzc.20 measurement

Battle AI v2 on both sides, budget 12,000, hero level 6, 20 seeds
(`--mode balance`, commit ef99cf6): humans won 28% of cross-faction
battles, undead 55%, goblins 68%; **the attacker won 30%** (0% for humans
attacking undead or goblins), battles averaged 19 rounds and **40% ended
at the 30-round limit**, where the defender won by rule; a hero against a
guard of 0.8 of its fight value won only 50-65%.

The same rules through the new stage report (old engine rule restored for
the run, old AI weights `--a v2:behindPresses=0,guardsPress=0,fearRounds=12`,
`--limit 30`, the prices of ef99cf6):

| Stage | Heroes | Humans | Undead | Goblins | Att win | Mirror att | Rounds | At limit |
| ----- | ------ | -----: | -----: | ------: | ------: | ---------: | -----: | -------: |
| early | full   |    30% |    56% |     64% |     15% |        10% |   21.0 |      43% |
| early | nobook |    35% |    59% |     56% |     13% |        17% |   21.9 |      45% |
| early | none   |    29% |    54% |     68% |     18% |        17% |   22.9 |      45% |
| mid   | full   |    34% |    59% |     58% |     22% |        28% |   19.0 |      42% |
| mid   | nobook |    40% |    58% |     53% |     17% |        20% |   19.5 |      44% |
| mid   | none   |    40% |    59% |     51% |     17% |        22% |   20.5 |      46% |
| late  | full   |    54% |    53% |     44% |     25% |        33% |   17.8 |      37% |
| late  | nobook |    54% |    58% |     39% |     27% |        28% |   18.4 |      41% |
| late  | none   |    64% |    59% |     28% |     22% |        25% |   20.0 |      43% |

Faction rates here are distorted by the side bias: a faction that defends
well "wins" by stalling.

## 3. The structural fix: the round limit

**The cause.** A defender lost nothing by waiting: the AI defender held
back out of reach, the attacker had to walk into first strikes, and if it
did not break the defence in 30 rounds it lost anyway. Even mirror matches
went to the defender 70-90% of the time.

**Options compared** (budget 12,000, level 6, 20 seeds per pairing; "att"
is the attacker's mean rate over the nine faction pairings; rounds and the
limit share are over faction battles; "guard" is a hero against a guard of
0.8 of its fight value). The verdict rows ran with this bead's engine
change; the first two with the old defender-wins line restored.

| Variant                                                    | Att | Rounds | At limit | Guard (rounds) |
| ---------------------------------------------------------- | --: | -----: | -------: | -------------- |
| 30 rounds, defender wins (before)                          | 21% |   20.1 |      40% | 60% (16.4)     |
| 12 rounds, defender wins                                   |  9% |   11.3 |      78% | 53% (9.1)      |
| 30 rounds, more fight value left wins                      | 46% |   20.1 |      40% | 100% (16.4)    |
| ... and the side behind on that verdict presses (AI)       | 48% |   16.8 |      22% | 100% (9.0)     |
| 15 rounds, verdict, old AI                                 | 47% |   13.4 |      58% | 100% (10.4)    |
| 12 rounds, verdict, behind presses, guards press           | 49% |   11.2 |      74% | 100% (8.6)     |
| 15 rounds, verdict, behind presses, guards press           | 49% |   13.0 |      44% | 100% (8.9)     |
| 12 rounds, verdict, behind presses, fear fades in 6 rounds | 49% |   10.1 |      33% | 100% (7.2)     |
| 20 rounds, the same                                        | 49% |   11.8 |      16% | 100% (7.2)     |
| 30 rounds, the same                                        | 49% |   13.3 |      16% | 100% (7.2)     |
| **15 rounds, the same (chosen; 40 seeds)**                 | 52% |   10.9 |      20% | 100% (7.2)     |

Reproduce a row with `--mode balance --seeds 20 --limit <n> --a
v2:behindPresses=<0|1>,guardsPress=<0|1>,fearRounds=<12|6>`; the two
defender-wins rows also need `finish(d, "defender", "roundLimit")` in
`endRound` (src/core/battle/engine.ts). These ran on the prices of
ef99cf6.

Also tried and not taken:

- **Speed ties to the defender** instead of the attacker (first-move
  fairness): the attacker's rate and the mirror rate moved by at most 4
  points (early and mid stages, 16 seeds), so GAME_DESIGN 9.2 stands.
- **Making a defender's Wait or Defend cost something after N rounds:** not
  needed once the verdict removed the reason to stall, and it would have
  added a rule to every battle.
- **Placement:** deployment is already mirror-symmetric (columns 0 and 14,
  the same rows), and with the verdict the mirror matches sit near 50%.

**The rule (RULES_V2 1.12, GAME_DESIGN 8.2 note).** The round limit is 15. If neither side is beaten by the end of round 15, the side with more
fight value left wins (per living, non-summoned stack it owns: creature FV
x HP left / creature HP, rounded down); a tie goes to the defender; the
loser's survivors flee, so the loser is defeated as if eliminated and the
winner keeps its survivors (`gameResultFromEngine`). It is deterministic
and exact: the rehearsal of the round's last action shows the end.

**The AI (`src/core/battle/ai.ts`).** The pressing behaviour that the
attacker used to have (less fear of the enemy's reach, more weight on its
own threat, growing each round) now belongs to the side that would lose at
the limit as the board stands (`behindPresses`), and to any neutral guard
(no hero, no native stack: `guardsPress`); the fear fades over 6 rounds
instead of 12 (`fearRounds`). The old behaviour is
`--a v2:behindPresses=0,guardsPress=0,fearRounds=12`.

**The screen.** The battle's top bar reads "Round 3 of 15" and "13 rounds
left · At the limit: you win, 4200 to 3800", with the rule and both
numbers on hover; it glows in the last three rounds and turns green when
the verdict favours the player (`roundLimitInfo` in
`src/ui/battle/info.ts`). The result dialog names a round-limit verdict
and its numbers.

**Result.** Under the chosen rule the attacker of an equal-value fight wins
48-58% with heroes (section 5) and battles average 10-12 rounds, with
about a quarter decided at the limit.

## 4. Guards

A hero (full, the stage's level) against a map guard of the generator's
creatures, guard fight value = ratio x the hero's army fight value; 20
seeds per faction per cell, all three factions pooled (60 battles a cell);
"lost" is the share of the hero's fight value lost in the battles it won.
Before: the old rule and AI as in section 2 (`--limit 30 --a
v2:behindPresses=0,guardsPress=0,fearRounds=12` with the old engine line).

| Stage (ring) | Ratio | Before: win | Before: rounds | After: win | After: rounds | After: at limit | After: lost |
| ------------ | ----: | ----------: | -------------: | ---------: | ------------: | --------------: | ----------: |
| early (1)    |  0.50 |         77% |           12.0 |       100% |           6.2 |              0% |          6% |
| early (1)    |  0.75 |         45% |           20.9 |       100% |           7.3 |              0% |         14% |
| early (1)    |  1.00 |         47% |           20.0 |        97% |           8.0 |              0% |         21% |
| early (1)    |  1.25 |           - |              - |        93% |           9.6 |              8% |         30% |
| early (1)    |  1.50 |           - |              - |        78% |          11.2 |             13% |         42% |
| mid (2)      |  0.50 |         83% |            9.7 |       100% |           5.5 |              0% |          4% |
| mid (2)      |  0.75 |         93% |            8.8 |       100% |           6.4 |              0% |          7% |
| mid (2)      |  1.00 |         87% |           11.4 |       100% |           7.7 |              0% |         20% |
| mid (2)      |  1.25 |           - |              - |        90% |          10.0 |              3% |         37% |
| mid (2)      |  1.50 |           - |              - |        57% |          11.7 |             27% |         48% |
| late (3)     |  0.50 |         90% |            7.8 |       100% |           4.9 |              0% |          1% |
| late (3)     |  0.75 |         95% |            7.4 |       100% |           6.0 |              0% |          6% |
| late (3)     |  1.00 |         87% |           10.3 |       100% |           7.5 |              0% |         19% |
| late (3)     |  1.25 |           - |              - |        93% |           8.8 |              2% |         38% |
| late (3)     |  1.50 |           - |              - |        52% |          11.6 |             22% |         55% |

**What ratio does the generator's rule make?** Guard FV = 0.75 x prize
value x ring factor (0.8, 1.0, 1.2, 1.4). Take as the intended army one
worth the prize ("an army of matching value"): seeded armies have about
1.1 FV per gold at 3000-8000 gold, 0.7 at 30,000 and 0.65 at 80,000
(section 6), and prizes rise with the ring, so the guard is about 0.5
(ring 0), 0.7 (ring 1), 0.95 (ring 2) and up to 1.25 (the largest ring 3
prizes) of that army. Every one of those cells is a win 90% of the time or
more, with losses of 6% to 38% of the army, rising with the ratio. A
player's real army at that stage is larger than the prize, so the fight
is easier still. **The guard sizing constants are unchanged**
(`src/core/map/gen/guards.ts`, `src/data/mapObjects.ts`): the round-limit
fix and pressing guards alone made guards winnable, so the generator's
output, and the named maps' fingerprints, do not change.

## 5. Faction tuning

**Changes** (prices only; no stats, growth or abilities changed, so every
worked combo keeps its numbers):

| Creature     | Was                           | Now                           | Why                                                                                   |
| ------------ | ----------------------------- | ----------------------------- | ------------------------------------------------------------------------------------- |
| Squire       | 55 gold                       | 45 gold                       | The weakest tier 1 (0% in tier duels before); the Realm's early game                  |
| Goblin       | 35 gold                       | 40 gold                       | The strongest tier 1 (100% in tier duels before); the Horde won 85% early             |
| Banshee      | 240 gold                      | 260 gold                      | The Restless won about 70% at mid stage whatever the heroes                           |
| Knight       | 1200 gold + 2 ore             | 1050 gold + 2 ore             | The Realm's middle game (13-28% at mid stage)                                         |
| Late King    | 2900 gold + 2 ore + 3 essence | 3600 gold + 2 ore + 3 essence | The best tier 6 in duels (88%); two Kings carried the Restless's mid stage            |
| Dragonslayer | 3000 gold + 3 ore + 2 essence | 3500 gold + 3 ore + 2 essence | Offsets the cheaper Squire and Knight late (the Realm won 61-69% late without heroes) |
| Ogre         | 1050 gold + 3 wood            | 950 gold + 3 wood             | The Horde fell to 28-45% late                                                         |
| Orc Warboss  | 2800 gold + 5 wood + 3 ore    | 2500 gold + 5 wood + 3 ore    | The weakest tier 6 (0% in tier duels); the Horde's late game                          |

Tried and dropped: raising Knight Errant and Enchanter starting stats
(+2 Attack +1 Defense, +1 Power) closed the Realm's hero gap by about 5
points but breaks RULES_V2 3.1 (six starting stat points per class);
cheaper Friars, Longbowmen and Men-at-Arms, and a dearer Vampire or
Gravecaller, each moved their faction by less than the noise. The search
used `--tweak` with 12-16 seeds per pairing over about 25 variants.

**After** (`--mode report --seeds 20 --matrix`, this commit):

| Stage | Heroes | Humans | Undead | Goblins | Att win | Mirror att | Rounds | At limit |
| ----- | ------ | -----: | -----: | ------: | ------: | ---------: | -----: | -------: |
| early | full   |    31% |    58% |     61% |     58% |        62% |   12.2 |      29% |
| early | nobook |    45% |    58% |     48% |     58% |        60% |   12.5 |      28% |
| early | none   |    56% |    56% |     38% |     64% |        67% |   13.5 |      38% |
| mid   | full   |    36% |    56% |     58% |     48% |        52% |   10.9 |      27% |
| mid   | nobook |    46% |    58% |     46% |     51% |        43% |   10.7 |      23% |
| mid   | none   |    53% |    58% |     40% |     47% |        42% |   11.6 |      26% |
| late  | full   |    54% |    36% |     60% |     52% |        48% |   10.7 |      23% |
| late  | nobook |    55% |    45% |     50% |     51% |        47% |   10.4 |      22% |
| late  | none   |    69% |    40% |     41% |     53% |        53% |   11.7 |      33% |

The bzc.20 setting after (`--mode balance --seeds 20`, budget 12,000,
level 6): humans 50%, undead 61%, goblins 39% of cross-faction battles;
the attacker 54% over the nine pairings (mirrors 47%); 11.6 rounds; 29% at
the limit; heroes beat 0.8 guards 100% in 6-8 rounds. No illegal action in
any run.

**The widest gap per stage** (the largest distance of any faction from
50%, over the three hero modes), before and after: early 21 and 19
points, mid 16 and 14, late 22 and 19; the attacker's rate moved from
13-27% to 47-64%. 21 of the 27 faction cells are inside 40-60% (before:
18, with the side bias in every one), and 25 inside 35-65%.

## 6. Value per gold, tier by tier

`--mode tiers` (FV is GAME_DESIGN 8.2; cost counts wood and ore at 150
gold and essence at 400; casters' pages are not in their FV):

| Tier | Realm             | FV / 1000 g | Restless          | FV / 1000 g | Horde             | FV / 1000 g |
| ---: | ----------------- | ----------: | ----------------- | ----------: | ----------------- | ----------: |
|    1 | Squire 45         |        1444 | Skeleton 45       |        1378 | Goblin 40         |        1300 |
|    2 | Longbowman 115    |         948 | Ghoul 115         |         930 | Bomb Chucker 110  |         991 |
|    3 | Man-at-Arms 240   |         879 | Banshee 260       |         769 | Wolf Rider 190    |         716 |
|    4 | Friar 800         |         294 | Gravecaller 820   |         295 | Boomshaman 780    |         274 |
|    5 | Knight 1350       |         648 | Vampire 1500      |         491 | Ogre 1400         |         624 |
|    6 | Dragonslayer 4750 |         479 | Late King 5100    |         425 | Orc Warboss 3700  |         512 |
| week | all six, 13,995 g |         596 | all six, 14,650 g |         526 | all six, 13,040 g |         592 |

Sanity: value per gold falls with tier in every faction (tiers 1-3 about
0.7-1.4 FV per gold, tiers 5-6 about 0.4-0.65); casters are the exception
by design (their pages are not in FV); the Restless's lower paper value is
paid back by their birthright (a third of each dead stack returns) and by
the Banshees' and Late Kings' abilities. Tier duels (`--mode duels --seeds
10 --budget 6000`, one tier against the same tier of each other faction,
no heroes; win rates Realm, Restless, Horde): tier 1 85%, 48%, 18%; tier 2
75%, 0%, 75% (the Ghoul is the only melee tier 2, so this is melee against
shooters, not a verdict); tier 3 85%, 35%, 30%; tier 4 25%, 63%, 63%;
tier 5 100%, 0%, 50%; tier 6 63%, 88%, 0%. Duels are lopsided by nature
(one creature type a side, nearly deterministic) and are a pointer, not a
target.

## 7. Known remaining imbalances

- **The Realm with a full hero, early and mid: 31% and 36%.** Without
  spells the Realm is at 45-46%, without heroes 53-56%. Its book (Accord
  heavy: Scapegoat, Change Places, Late Bell, Share) is set-up magic that
  the battle AI casts less profitably than the Restless's and the Horde's
  damage and banes (Last Breath, Cold Snap, Leech Line). Candidates for a
  follow-up: the AI's valuation of Accord links, or the Realm's spell
  weights; class stats are fixed by RULES_V2 3.1.
- **The Realm without heroes, late: 69%** (54-55% with heroes):
  Dragonslayers and Knights in numbers. A dearer Dragonslayer was the
  first step; the next would be its growth or Stand Fast.
- **The Restless with a full hero, late: 36%** (45% without spells, 40%
  without heroes).
- **The Horde without heroes, early: 38%** (48% without spells, 61% with a
  full hero: its hero carries it early).
- **The attacker without heroes, early: 64%** (mirrors 67%), the one stage
  and mode where the side bias is still outside 45-55%. Speed-tie order is
  not the cause (section 3). With heroes the attacker is at 48-58%.
- **About a quarter of battles end at the limit** (22-38%), mostly close
  fights where neither side can afford to engage. The verdict decides
  them fairly; a later AI pass could make the side ahead press too.
- The sim heroes take no skills, feats or artifacts beyond their class's
  starting ones; real heroes at level 11-18 are stronger and could move
  every "full" row (round 2: they do, section 8.1).
- ECONOMY.md section 8's week 1 ledgers and tier 6 dates use the old
  prices (round 2: recomputed, section 8.3).

## 8. Round 2 (bzc.36)

### 8.1 Heroes that look like real ones

Round 1's heroes had pattern stats and a book drawn from the guild weights
whatever their school skills (a Knight Errant with no Accord rank knew
Accord pages). Round 2's (`buildHero` with a stage kit, the default gear):

- **Level-ups as in play:** every level adds the pattern stat, then the
  adventure AI's own choice (`AdventureAi.levelUp`) among the real seeded
  skill offers and, at every third level, feat drafts (RULES_V2 3.3-3.5).
- **A book it could have learnt:** every page of a seeded town guild of
  its faction up to the stage's level that its school ranks allow (2.2,
  `learnableFromGuild`), shrine pages of tiers 1-3 if learnable, and
  scrolls of tiers 1-2. A might hero without a school skill has no pages,
  as in play.
- **Worn artifacts:** seeded Trinkets and Wonders (no cursed items, no
  Marvel pieces), each in a free slot of its kind.

| Stage | Guild level | Shrine pages | Scrolls | Trinkets | Wonders |
| ----- | ----------: | -----------: | ------: | -------: | ------: |
| early |           1 |            0 |       1 |        1 |       0 |
| mid   |           3 |            1 |       1 |        2 |       1 |
| late  |     5 (cap) |            2 |       2 |        3 |       2 |

Early is guild 1 because the week 1 ledgers (ECONOMY 8.2) fit Guild 1 on
day 7, not Guild 2 (a first run with guild 2 early put the Horde's full
hero at 66%). The kits are `STAGE_KITS` in `tests/sim/armies.ts`.

### 8.2 The battle AI

`src/core/battle/ai.ts` (`DEFAULT_AI_WEIGHTS`, `conditionWorth`):

- **Scapegoat is valued by its two ends.** Before, a Scapegoat was worth
  0.5 x tempo x rounds x the bearer's value, whatever the far end, so the
  Realm linked its 100 Squires to its Longbowmen: every blow on the cheap
  Squires then landed on the dear shooters. Now it is worth that much
  times (1 - far end's value per HP / bearer's value per HP), on at most
  the HP the far end can absorb, and negative the wrong way round. The AI
  now links Knights and Dragonslayers to Squires.
- **Warded and Drenched are valued by the Harm they scale.** They act on
  Harm only (and a link carries its Harm unscaled, RULES_V2 1.4), so they
  are now worth size% x `harmShare` (0.2) x tempo x rounds x value instead
  of a flat 0.5% per size point (Warded 40 fell from 12% to 5% of the
  bearer's value): Sanctuary Oath is no longer cast where another page
  does more.
- **The side well ahead presses at the end** (`aheadRounds` 3,
  `aheadLead` 1.5): in the last three rounds a side with 1.5 times the
  other's fight value left presses as the side behind does. It cut the
  share of battles at the limit by 1-3 points (early full 27% to 24%) and
  moved no faction rate beyond noise.
- **Tried and dropped:** starting the side behind's pressing only six
  rounds before the limit (`pressLate`): 36-97% of battles then ended at
  the limit. Casting more freely for the Realm (cast threshold 1.5% of
  its value instead of 3%): 34% and 40% for its full hero early and mid,
  no better.

What the casts are worth, measured by turning one faction's casts off
(`--pf <faction>=v2:castFraction=99,lastCastFraction=99`, round 2's
heroes with guild 2 early): the Realm's casts are worth +5 points early
and +10 mid (28% to 33%, 33% to 43%), the Horde's +30 early and +9 mid
(36% to 66%, 36% to 45%). The Realm's gap is the content of its book more
than the AI's use of it: Accord's tier 1-2 pages set up (links, Shielded,
swaps) while Storm's and Hush's deal Harm, and the Weatherwitch and the
Mortician start with a damage page (Thunderclap, Last Breath) where the
Enchanter starts with Scapegoat.

### 8.3 Prices

| Creature     | Was                           | Now                           | Why                                                                         |
| ------------ | ----------------------------- | ----------------------------- | --------------------------------------------------------------------------- |
| Goblin       | 40 gold                       | 38 gold                       | The Horde without heroes was at 38-41% at every stage                       |
| Vampire      | 1100 gold + 1 essence         | 1200 gold + 1 essence         | Offsets the cheaper Late King at mid stage (the Restless were 56-63% there) |
| Late King    | 3600 gold + 2 ore + 3 essence | 3000 gold + 2 ore + 3 essence | The Restless fell to 35-45% late in every hero mode                         |
| Dragonslayer | 3500 gold + 3 ore + 2 essence | 4000 gold + 3 ore + 2 essence | The Realm won 63-69% late in every hero mode (69% without heroes)           |

No stats, growth or ability numbers changed, so the faction docs' worked
combos keep their numbers. Variants tried (all nine cells, 20 seeds):
Goblin 36 with Wolf Rider 175 (the Horde jumped to 60-78% early), Squire
42 (the Realm without heroes reached 69% early), Late King 3300 with the
Vampire unchanged (the Restless stayed at 61% mid). The ECONOMY 8.2
ledgers and 8.3 tier 6 dates are recomputed with these prices by
`node tests/sim/run.mjs ./tests/sim/ledger.ts`.

### 8.4 Before and after

`--mode report --seeds 20 --matrix --acts`, one process per cell (a cell
takes 1-2 minutes; `--stage` and `--hero` pick it). "Before" is round 1's
table (section 5, reproduced exactly at round 1's commit); "heroes" is
round 2's heroes with round 1's AI and prices (guild 2 early); "after" is
this commit merged with main (bzc.21 and bzc.34 included).

| Stage | Heroes | Before H / U / G | Heroes H / U / G | After H / U / G | Att win before / after | At limit before / after | Att at limit after |
| ----- | ------ | ---------------- | ---------------- | --------------- | ---------------------: | ----------------------: | -----------------: |
| early | full   | 31 / 58 / 61     | 31 / 53 / 66     | 36 / 45 / 69    |                58 / 57 |                 29 / 24 |                 56 |
| early | nobook | 45 / 58 / 48     | 48 / 55 / 48     | 50 / 43 / 58    |                58 / 53 |                 28 / 30 |                 56 |
| early | none   | 56 / 56 / 38     | 56 / 56 / 38     | 59 / 38 / 54    |                64 / 59 |                 38 / 31 |                 61 |
| mid   | full   | 36 / 56 / 58     | 40 / 59 / 51     | 35 / 63 / 53    |                48 / 47 |                 27 / 18 |                 48 |
| mid   | nobook | 46 / 58 / 46     | 54 / 50 / 46     | 48 / 60 / 43    |                51 / 55 |                 23 / 21 |                 65 |
| mid   | none   | 53 / 58 / 40     | 53 / 58 / 40     | 50 / 56 / 44    |                47 / 52 |                 26 / 26 |                 52 |
| late  | full   | 54 / 36 / 60     | 63 / 44 / 44     | 59 / 46 / 45    |                52 / 55 |                 24 / 14 |                 40 |
| late  | nobook | 55 / 45 / 50     | 68 / 35 / 48     | 63 / 43 / 45    |                51 / 58 |                 22 / 17 |                 58 |
| late  | none   | 69 / 40 / 41     | 69 / 40 / 41     | 53 / 45 / 53    |                53 / 56 |                 33 / 29 |                 49 |

Faction win rates in percent over cross-faction battles (H Realm, U
Restless, G Horde); "att at limit" is the attacker's share of the battles
decided at the limit. Mirror attacker rates after: 62, 58, 60, 50, 57,
50, 52, 57, 55. **21 of the 27 cells are inside 40-60% (round 1: 21) and
26 inside 35-65% (round 1: 25)**, now with heroes that have skills, feats,
artifacts and a book they could have learnt. Of round 1's six
out-of-band cells four are in: the Realm without heroes late (69 to 53),
the Restless with a full hero late (36 to 46), the Horde without heroes
early (38 to 54) and the attacker without heroes early (64 to 59). The
widest gap per stage: early 19 points (round 1: 19), mid 15 (14), late
13 (19).

Guards (`--mode guards --seeds 20 --ratios 0.5,0.75,1.0,1.25,1.5`, the
three factions pooled): a full hero beats a guard of its army's fight
value 95-100% of the time at every stage, losing 10-19% of its fight
value; at 1.5 times it still wins 87% (early), 82% (mid) and 95% (late).
Guards stay winnable at the generator's ratios (section 4). No run had an
illegal action or a policy exception.

### 8.5 Value per gold after

| Tier | Realm             | FV / 1000 g | Restless          | FV / 1000 g | Horde             | FV / 1000 g |
| ---: | ----------------- | ----------: | ----------------- | ----------: | ----------------- | ----------: |
|    1 | Squire 45         |        1444 | Skeleton 45       |        1378 | Goblin 38         |        1368 |
|    5 | Knight 1350       |         648 | Vampire 1600      |         460 | Ogre 1400         |         624 |
|    6 | Dragonslayer 5250 |         434 | Late King 4500    |         482 | Orc Warboss 3700  |         512 |
| week | all six, 14,495 g |         575 | all six, 14,250 g |         540 | all six, 13,000 g |         594 |

Tiers 2-4 are as in section 6; costs count resources as in section 1.

### 8.6 Remaining imbalances

- **The Realm with a full hero, early and mid: 36% and 35%** (50% and 48%
  without spells). Its book is weaker than the others' at those stages:
  the AI now uses it sensibly, and turning its casts off costs it 5-10
  points (8.2). Candidates, all content: a damage or heal page for the
  Enchanter's start (RULES_V2 3.6 wants a page of its starting school, so
  either an Accord page that heals or harms, or a Bloom start with Mend),
  or stronger Accord tier 1-2 numbers.
- **The Horde with a full hero, early: 69%** (58% without spells, 54%
  without heroes): the Weatherwitch's Thunderclap and Storm pages at
  level 5, which Launched makes safe to drop into a melee. Candidate:
  Thunderclap's numbers (12 + 6 x P). Mid and late the Horde is at 43-53%.
- **The Restless without heroes, early: 38%**, and **with a full hero,
  mid: 63%** (60% without spells). The Vampire price moved the mid stage
  by about 3 points; the next step is the Ghoul or the Banshee for the
  early stage and the Gravecaller for the middle.
- **The Realm without spells, late: 63%** (59% with a full hero, 53%
  without heroes): its might hero's Leadership (Morale +3, extra turns)
  against armies that are smaller in number. A skill question, not a
  price one.
- **The attacker** is at 47-59% in every cell; early without heroes it
  still wins 61% of the battles decided at the limit (the first volley:
  speed ties go to the attacker, GAME_DESIGN 9.2).
- **About a fifth of battles end at the limit** (14-31%, round 1 22-38%);
  the side ahead pressing at the end moved it little.
- Noise: a faction cell is 80 battles, about plus or minus 6 points.
  Several of these cells sit within one standard error of the band; the
  trends across hero modes are the signal.

## 9. Round 3 (bzc.38)

Round 2 left the remaining gaps in content rather than in the AI: the
Realm's book early and mid, the Weatherwitch early, the Restless early
without heroes and in the middle game. Round 3 changes content only: one
class's start and skill weights, one faction's guild weights and four
prices. The battle AI (`ai.ts`) is unchanged.

### 9.1 Where the gap was: the magic heroes

The new `--lean might|magic` option gives every hero one leaning. Round
2's commit, 20 seeds, full heroes (Realm / Restless / Horde):

| Stage | Mixed (the report) | Might heroes only | Magic heroes only |
| ----- | ------------------ | ----------------- | ----------------- |
| early | 36 / 45 / 69       | 56 / 44 / 50      | 23 / 46 / 81      |
| mid   | 35 / 63 / 53       | 55 / 51 / 44      | 18 / 58 / 75      |
| late  | 59 / 46 / 45       | 60 / 46 / 44      | 56 / 39 / 55      |

The might heroes were balanced; the gap was the Enchanter against the
Weatherwitch and the Mortician. Casts turned off for one faction in
magic-only battles (`--pf <faction>=v2:castFraction=99,lastCastFraction=99`)
measured what each book was worth: early, the Realm +9 points, the
Restless +11, the Horde +36; mid, +13, +24 and +54. Two causes:

- **Page count, not page size.** A page is spent when cast (RULES_V2 2.4),
  so a hero's book is worth roughly its number of useful pages. At level 5
  a Weatherwitch held Thunderclap plus two or three of Jolt, Gust and
  Hothead (the guild guaranteed a Storm page and weighted Storm 4 in 10)
  and cast four or five damage pages a battle; the Enchanter held
  Scapegoat plus at most two Accord set-up pages (one guild draw was often
  Scapegoat again, or the adventure page Read the Seal) and cast about
  two. Cutting the numbers moved nothing: Thunderclap 10 + 5 P, 9 + 4 P or
  unfuelable, Kaboom 20 x C, and all of Thunderclap 10 + 5 P, Kaboom
  25 x C, Gust 6 + 3 P and Hothead 5 + 2 P together each left the Horde's
  full-hero early rate within 1 point (69-70%).
- **Accord's tier 1-2 pages do not turn a fight in the AI's hands.**
  Close Ranks at Shielded 3, or with a heal of 12 + 6 P on every stack it
  touches, Soft Words at Mollified 45 and Sign Here at a gate of 80 + 25 P
  each moved the Realm by at most 1 point (the AI casts Close Ranks before
  anyone is hurt). Starting the Enchanter with a damage page (Jolt, as a
  measuring stick) moved it 8 points early and none mid; starting it with
  Mend and Bloom moved it 3-5.

Also measured: a Sworn link is Fuel for every Storm and Hush page aimed at
a Realm stack (FACTION_GOBLINS 2 says so), so the Weatherwitch's first
Thunderclap against the Realm is always doubled. Making Sworn no Fuel
moved the Realm none early and 4 points mid; the rule stands.

### 9.2 The changes

| What                                      | Was                                     | Now                                   | Why                                                                                                                                                                          |
| ----------------------------------------- | --------------------------------------- | ------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Enchanter start (`src/data/classes.ts`)   | Accord 1, Wellspring 1; page Scapegoat  | Bloom 1, Wellspring 1; page Mend      | A page that heals, which Sworn shares (the Realm's identity); Mend is the Realm's faction page, so the guild's Accord draws are never wasted on it. RULES_V2 3.6 still holds |
| Enchanter skill weights                   | Bloom 7, Accord 10                      | Bloom 10, Accord 7                    | The Enchanter grows in its starting school first and takes Accord next, as the Weatherwitch and the Mortician do                                                             |
| Lady Rosamund of the Mere                 | Accord at rank 2 (in place of Accord 1) | Bloom at rank 2 (in place of Bloom 1) | Her specialty follows the class's school                                                                                                                                     |
| Horde guild weights (`guild.ts`, faction) | Bloom 3, Storm 4 (Storm heaviest)       | Bloom 4, Storm 3 (Bloom heaviest)     | Fewer guild Storm pages for the Weatherwitch; she keeps Stormcalling and Thunderclap, the Boomshamans keep Thunderclap, so Launched and its combos are untouched             |
| Skeleton                                  | 45 gold                                 | 42 gold                               | The Restless without heroes early (39%); Skeletons are half the value of an early army and a sixth of a mid one                                                              |
| Gravecaller                               | 420 gold + 1 essence                    | 500 gold + 1 essence                  | Offsets the cheaper Skeleton in the middle game (the Restless went to 61-68% mid with it alone)                                                                              |
| Goblin                                    | 38 gold                                 | 37 gold                               | The Horde without heroes early (38-39% once the Skeleton was cheaper)                                                                                                        |
| Squire                                    | 45 gold                                 | 46 gold                               | The Realm without heroes early (60-67%)                                                                                                                                      |

No spell, ability or condition number changed, so every worked combo in
the faction documents and CONTENT_SPELLS keeps its numbers. The faction
documents (sections 2, 4, 7 and 8), ECONOMY 8 (prices, ledgers and tier 6
dates, recomputed by `node tests/sim/run.mjs ./tests/sim/ledger.ts`) and
the data tests follow. A new test checks RULES_V2 3.6 for every magic
class (one school skill, a tier 1 page of that school), and the guild test
checks that the Horde's level 1 now holds a Bloom page.

Tried and dropped:

- **Leadership's third rank at +2 Morale** (or +2 Morale and +1 Luck)
  instead of +3. At 40 seeds the Realm without spells late was 58-61%
  either way and 56-61% without heroes at all: its late edge is the army
  (Dragonslayers and Knights), not the Morale rank. Banner is unchanged.
- **The Realm's guild leaning Bloom 4, Accord 3** as well: no better than
  the Enchanter change alone, and Accord stays the Realm's heaviest school.
- Making the Horde's guild Storm 4 with Hush 3 and Clock 2 (Storm still
  heaviest): the Horde stayed at 63% early.
- A dearer Late King (3300) or Vampire (1350) for the Restless's middle
  game: within noise at 20 seeds, and the Vampire one took the Restless to
  38% late without heroes.

### 9.3 Before and after

40 seeds per pairing (a faction cell is 160 battles, about plus or minus
4 points), `--mode report --seeds 40 --matrix --acts`, one process per
cell. "Before" is main at the time of the merge (09d2b13: round 2 plus
bzc.22, bzc.37 and bzc.39); "after" is this bead merged with it. Faction
win rates over cross-faction battles, Realm / Restless / Horde; out of the
40-60% band in bold.

| Stage | Heroes | Before H / U / G     | After H / U / G      | Att win before / after | At limit before / after |
| ----- | ------ | -------------------- | -------------------- | ---------------------: | ----------------------: |
| early | full   | 43 / 45 / **63**     | 43 / 55 / 52         |                53 / 52 |                 25 / 25 |
| early | nobook | 56 / 41 / 53         | 50 / 50 / 50         |                53 / 53 |                 31 / 29 |
| early | none   | **67** / **39** / 44 | 57 / 49 / 44         |                54 / 55 |                 33 / 33 |
| mid   | full   | **38** / **61** / 51 | **38** / **61** / 51 |                50 / 54 |                 20 / 23 |
| mid   | nobook | 52 / 56 / 43         | 47 / 59 / 44         |                54 / 53 |                 21 / 19 |
| mid   | none   | 49 / 56 / 44         | 46 / 60 / 44         |                52 / 51 |                 29 / 26 |
| late  | full   | 56 / 48 / 46         | 57 / 44 / 49         |                54 / 53 |                 14 / 13 |
| late  | nobook | 56 / 48 / 46         | 58 / 45 / 48         |                57 / 55 |                 17 / 16 |
| late  | none   | 59 / 45 / 46         | 59 / **37** / 54     |                55 / 54 |                 32 / 34 |

**24 of the 27 cells are inside 40-60% (before: 22) and all 27 inside
35-65% (before: 26).** The widest gap per stage: early 7 points (before
17), mid 12 (12), late 13 (9). Round 2's own table (20 seeds, section
8.4) had 21 cells in the band. No run had an illegal action or a policy
exception.

The same package without the Goblin and Squire prices (merged, 40 seeds)
read early none 60 / 51 / **39**, mid full 43 / 61 / 46 and late none
**61** / 40 / 49. The two tier 1 prices fixed the early cells and moved
the middle game with full heroes back by up to 5 points: a price
re-rolls every seeded army of its faction, so that is about the noise of
a cell.

### 9.4 How the runs were made

Variants were tried on scratch copies of the source with one process per
cell (a 20-seed cell takes 0.5-2 minutes, a full 40-seed matrix about ten
minutes with nine processes), creature numbers with `--tweak`, everything
else as edits; 20 seeds to sort ideas, 40 seeds to choose, about 35
variants in all. Two lessons for the next round: a price change re-rolls
every seeded army of its faction, so a one-gold change can move a no-hero
cell by 5 points either way; and single magic changes are best read with
`--lean magic`, where they show twice as large.

### 9.5 Remaining imbalances

- **The middle game with full heroes: Realm 38%, Restless 61%.** Mixed
  might-and-magic battles are where it shows (each leaning alone is
  closer). The Enchanter's later book is still Accord set-up magic; the
  candidates are content (a Realm faction page in Accord that the AI can
  value, or Accord tier 2-3 numbers) or a Restless middle-game unit
  (Banshee or Vampire numbers).
- **The Restless without heroes, late: 37%** (44-45% with heroes): the
  dearer Gravecaller costs them most late, where 21 of them are bought.
  A Late King or Vampire nudge is the next step; at 20 seeds both were
  inside the noise.
- **The Realm without heroes or spells, late: 58-59%**, inside the band
  but its strongest cell.
- The attacker wins 51-55% in every cell; about a quarter of battles end
  at the limit (13-34%).

## 10. Round 4 (bzc.40)

Round 3 left the Realm's middle game with heroes and the Restless late
without heroes. Round 4 also reads balance mode with one leaning per hero
(level 6, budget 12,000, 80 seeds per ordered pairing), where three
pairings were above 65%: the magic Horde and the magic Restless attacking
the Realm, and the might Realm and the might Restless attacking the Horde.
The bead first gave six conditions users they lacked (Mollified, Shielded,
Quickened, Slowed, Hushed and Drenched now each change some ability) and
dropped the dead `ConditionSpec.tier`; the balance changes below are
content: one rule, two guild settings and one creature. The battle AI is
unchanged.

### 10.1 Before

"Before" is this bead's condition-users commit (a53ec3b, round 3 merged
with main at 0f13021). Report, 40 seeds per pairing (a faction cell is 160
battles, about plus or minus 4 points), Realm / Restless / Horde:

| Stage | Full         | Nobook       | None         |
| ----- | ------------ | ------------ | ------------ |
| early | 40 / 53 / 57 | 51 / 50 / 49 | 55 / 51 / 44 |
| mid   | 37 / 62 / 51 | 46 / 59 / 45 | 42 / 58 / 50 |
| late  | 59 / 40 / 51 | 55 / 45 / 50 | 51 / 36 / 64 |

Balance mode, 80 seeds per pairing (a faction rate is 320 battles, a
pairing 80, about plus or minus 6 points):

| Leaning | Realm / Restless / Horde | Pairings above 65% (attacker v defender)                                       |
| ------- | ------------------------ | ------------------------------------------------------------------------------ |
| mixed   | 50 / 56 / 44             | none (Restless v Horde 65)                                                     |
| magic   | 42 / 54 / 55             | Horde v Realm 70, Restless v Realm 68                                          |
| might   | 62 / 55 / 33             | Realm v Restless 74, Restless v Horde 69, Realm v Horde 68 (Horde v any 34-35) |

What the levers showed:

- **The Horde's hero book is its magic edge.** With the Weatherwitch's
  casts turned off, the magic Horde fell from 75% to 39% early. Kaboom at
  15 x C instead of 30 x C changed nothing; fewer guild Storm pages did.
- **A Sworn link was free Fuel** for every Storm and Hush page aimed at a
  Realm stack (round 3 measured it and kept the rule). With one leaning at
  80 seeds, making Sworn no Fuel moved the magic Horde attacking the Realm
  from 70% to 65%.
- **The might Horde is its Goblins.** Only the Goblin moved it: HP 9 gave
  the might Horde 39%, HP 10 gave 44%. Wolf Rider Attack 8 or 170 gold,
  Ogre 850, Bomb Chucker 100, Warboss 3300, and the Warlord starting with
  Drill Sergeant or Riposte (in place of Wayfaring) or Defense 2 each left
  it at 31-38%.

### 10.2 The changes

| What                                                    | Was                                  | Now                                                      | Why                                                                                                                                                                  |
| ------------------------------------------------------- | ------------------------------------ | -------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Sworn as Fuel (`fuelError`, RULES_V2 2.4)               | Any condition is Fuel                | Any condition but Sworn                                  | Every Realm stack bears one from deployment, so every opposed page against the Realm was doubled for free; the Realm's birthright should not be the enemy's resource |
| Horde guild weights (`guild.ts`)                        | Bloom 4, Clock 1, Hush 2, Storm 3    | Bloom 4, Clock 2, Hush 2, Storm 2                        | One fewer Storm draw in ten: fewer guild damage pages for the Weatherwitch; she keeps Stormcalling and Thunderclap, the Boomshamans keep Thunderclap                 |
| Realm guild level 1 (`alsoFirst`)                       | One guaranteed page, of Accord       | Also a Bloom battle page (Poultice, Thornskin or Nettle) | The Enchanter starts in Bloom and takes Accord later, so the Accord guarantee was often a page it could not learn; now its first visit always teaches a battle page  |
| Goblin (one record: the Horde's tier 1 and the neutral) | HP 8, 37 gold, FV 52                 | HP 10, 40 gold, FV 58                                    | The might Horde at 33%; Goblins are most of an early Horde army. The price keeps gold per FV at 0.69                                                                 |
| Warlord and Weatherwitch starting armies                | 22 and 18 Goblins (FV 1798 and 1800) | 20 and 16 Goblins (FV 1814 and 1792)                     | Keeps every class's starting army at about FV 1800                                                                                                                   |

The Goblin's HP changes FACTION_GOBLINS 6.1 and 6.2 (the Brutes'
retaliation now kills seven Goblins, not nine; the Fastball needs four
Ogres to hurl 15 Goblins, whose 150 HP is above three Ogres' 120) and
neutral Goblin guards on the map (fewer per guard of the same fight value;
no named map's fingerprint moved). FACTION_HUMANS 2 and 3, FACTION_GOBLINS
2, 4 and 7, FACTION_UNDEAD 2, GAME_DESIGN 8.1, RULES_V2 2.4 and 2.9 and
ECONOMY 8 (prices, weekly totals, the week 1 ledger and the tier 6 dates,
recomputed by `node tests/sim/run.mjs ./tests/sim/ledger.ts`) follow, and
the Sworn and Fuel hover texts say "never".

### 10.3 After

The committed state (d8c17ed), the same runs. Report, 40 seeds, Realm /
Restless / Horde; out of the 40-60% band in bold:

| Stage | Heroes | Before               | After                | Att win before / after |
| ----- | ------ | -------------------- | -------------------- | ---------------------: |
| early | full   | 40 / 53 / 57         | **39** / 50 / **61** |                51 / 49 |
| early | nobook | 51 / 50 / 49         | 46 / 48 / 57         |                52 / 52 |
| early | none   | 55 / 51 / 44         | 51 / 52 / 47         |                55 / 54 |
| mid   | full   | **37** / **62** / 51 | **36** / 58 / 57     |                55 / 56 |
| mid   | nobook | 46 / 59 / 45         | 46 / 56 / 48         |                54 / 53 |
| mid   | none   | 42 / 58 / 50         | 41 / 58 / 51         |                53 / 52 |
| late  | full   | 59 / 40 / 51         | **62** / **39** / 49 |                54 / 56 |
| late  | nobook | 55 / 45 / 50         | 54 / 44 / 52         |                56 / 55 |
| late  | none   | 51 / **36** / **64** | 49 / 40 / **61**     |                51 / 52 |

All 27 cells stay inside 35-65%. The widest gap per stage: early 22
points (before 17), mid 22 (25), late 23 (28). Cells outside 40-60%: 6
(before 4), none more than 4 points outside it; the report moved
within its noise, as round 3's did, while balance mode moved more:

| Leaning | Before H / U / G | After H / U / G | Pairings above 65% after                     |
| ------- | ---------------- | --------------- | -------------------------------------------- |
| mixed   | 50 / 56 / 44     | 51 / 52 / 48    | none (highest: Realm v Restless 61)          |
| magic   | 42 / 54 / 55     | 47 / 47 / 56    | none (Horde v Realm 64, Restless v Realm 58) |
| might   | 62 / 55 / 33     | 59 / 54 / 37    | Realm v Restless 74, Restless v Horde 70     |

No run had an illegal action.

### 10.4 Tried and dropped

- **Vampire 1100** (was 1200) for the Restless late without heroes. With
  the other changes it moved that cell by 1 point (40 to 41) and raised
  the Restless's middle game (mid none 58 to 62) and lowered the Realm's
  (mid full 36 to 34). The Vampire stays at 1200.
- **Goblin HP 9 at 37 gold** (with the rest of the package and the
  Vampire at 1100): the report's Horde went to 66% early with heroes and
  the Realm to 34% mid; HP 10 at 40 gold gave 61-63% and 34-36%.
- Enchanter changes: Mend at 30 + 15 P, Packrat in place of Deep Wells,
  Nettle as the starting page, Power 3 with Defense 0, and the Realm's
  guild at Bloom 4, Accord 3. None raised the magic Realm beyond the
  noise (20 seeds, magic heroes only: 19-29% early against 29% before).
- Kaboom at 15 x C; a Weatherwitch with Power 2 and Defense 1.
- Late King 2700 for the Restless late (35% without heroes, no better);
  a dearer Gravecaller, which raised the Restless's middle game.
- Wolf Rider, Ogre, Bomb Chucker, Warboss and Warlord changes for the
  might Horde (section 10.1).

### 10.5 How the runs were made

Variants ran on scratch copies of the source with one process per cell:
`--mode report --seeds 40 --matrix --stage <s> --hero <h>` (nine
processes, about twelve minutes on ten cores) and `--mode balance --only
faction --seeds 80 [--lean magic|might]`, with `--pairs` for single
pairings and `--tweak` for creature numbers. About 40 variants in all.

### 10.6 Remaining imbalances

- **The might Horde: 37%** in balance mode (Realm attacking the Restless
  74% and the Restless attacking the Horde 70% with might heroes). The
  Goblin was the only creature lever; the next candidates are the
  Warlord's Command (Heave-Ho) or its starting skills, not more Goblin HP,
  which already lifts the mixed Horde to 61% early in the report.
- **The Realm's middle game with heroes: 36%** (37-38% in rounds 2 and 3).
  Its later book is still Accord set-up magic; the Bloom guarantee helped
  the early book (magic Restless attacking the Realm 68% to 58%) but not
  the middle one.
- **The late game with heroes: Realm 62%, Restless 39%**, and the Horde
  without heroes late at 61%.
- The attacker wins 49-56% in every cell.

## 11. Round 5: the Lost World (bzc.218)

The Lost World (FACTION_LOST_WORLD.md) became the sixth playable faction
in beads bzc.210-217 with hand-set numbers checked only by a hand model of
the duel tool. This round measures it in the order of that document's
section 13, with the duel tool (`tools/balance/duels.ts`) and the
simulation report over the thirty ordered cross-faction pairings (36 with
the mirrors). Two numbers change; both touch only Lost World armies.

### 11.1 Before

"Before" is main at 8b09778. Duel tool (three obstacle seeds, both side
orders), the Lost World column:

| Measure              | T2 v T1 | T3 v T2 | T4 v T3 | T5 v T4 | T6 v T5 |
| -------------------- | ------: | ------: | ------: | ------: | ------: |
| Tier ladder, plain   |     +41 |     +40 |     +26 |     +11 |     +38 |
| Tier ladder, drilled |     +52 |     +34 |     +26 |     +11 |     +38 |

Same tier against the other five factions (plain): T1 -5, T2 +3, T3 +5,
**T4 +26**, T5 +15, T6 +7 (mean +8); drilled +11, -19, +5, +17, -7, +7.
The T5 v T4 step was the thinnest of all thirty steps (every faction's
mean +32, from +11 to +44) and the Shamans' week was one point outside
the plan's 25 either way.

Report, 20 seeds per pairing (a faction cell is 200 battles, about plus or
minus 3.5 points):

| Stage | Heroes | Realm | Restless | Horde | Candy | Deepforge | Lost World | Att win |
| ----- | ------ | ----: | -------: | ----: | ----: | --------: | ---------: | ------: |
| early | full   |    42 |       42 |    60 |    56 |        54 |         49 |      53 |
| early | nobook |    44 |       38 |    49 |    64 |        53 |         53 |      53 |
| early | none   |    44 |       35 |    51 |    66 |        45 |         60 |      52 |
| mid   | full   |    42 |       56 |    55 |    53 |        57 |         40 |      48 |
| mid   | nobook |    47 |       49 |    43 |    62 |        50 |         49 |      50 |
| mid   | none   |    31 |       46 |    71 |    55 |        43 |         55 |      47 |
| late  | full   |    53 |       45 |    44 |    55 |        58 |         47 |      51 |
| late  | nobook |    51 |       46 |    45 |    60 |        50 |         49 |      49 |
| late  | none   |    22 |       51 |    72 |    58 |        43 |         56 |      50 |

Every Lost World cell was already inside 40-60%. The cells outside the
band are other factions' (the Realm and the Horde without heroes in the
middle and late game, the Candy Kingdom early): round 4's imbalances and
the two factions added since, not this round's.

### 11.2 The changes

| What                                  | Was                  | Now                 | Why                                                                                                                                                           |
| ------------------------------------- | -------------------- | ------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Shaman Damage (`factionCreatures.ts`) | 10 (fight value 360) | 9 (fight value 342) | The T5 v T4 step +11 to +23 and the Shamans' peers +26 to +6; no other step moved. The faction's report cells move 4 points or less (11.4)                    |
| Battle AI weight `waitFor` (`ai.ts`)  | 0.05                 | 0.1                 | A Lost World army on auto-combat lost 7 points more than good play to an equal-value guard early (aim: at most 5); at 0.1, 5; faction battles +1 point (11.5) |

The Shaman's week is now 1368 fight value (was 1440), the Lost World's
week 7351 (was 7423), the Beastcaller's starting army 1796 (was 1814).
FACTION_LOST_WORLD 4, 7, 13 and 15, CREATURES_V3 15, ECONOMY 8.1, GAME_DESIGN
8.2 and AI.md follow. `waitFor` acts only where a Spitter's shot is still
to come or a stack has Fern Dash (`waitsToStrike`), so no other faction's
battle changes. Three dry-map fingerprints of
`tests/core/map/naval-gen.test.ts` (M:2, M:3, L:1) move with the Shaman's
fight value (a guard drawn as Shamans holds more of them); the named maps
do not.

### 11.3 The levers, in the duel tool

Section 13's order. Each row is one variant; the Lost World column (plain;
drilled where it says).

| Variant                                 | Ladder                  | Peers T1 to T6         | Peers mean |
| --------------------------------------- | ----------------------- | ---------------------- | ---------: |
| before                                  | +41 +40 +26 +11 +38     | -5 +3 +5 +26 +15 +7    |         +8 |
| Shaman Defense 8                        | +41 +40 +17 +12 +38     | -5 +3 +5 +18 +15 +7    |         +7 |
| Shaman Attack 8                         | +41 +40 +26 +11 +38     | -5 +3 +5 +10 +15 +7    |         +6 |
| Shaman Health 34                        | +41 +40 +15 +12 +38     | -5 +3 +5 +17 +15 +7    |         +7 |
| Shaman Health 32                        | +41 +40 +10 +13 +38     | -5 +3 +5 +8 +15 +7     |         +5 |
| **Shaman Damage 9 (taken)**             | **+41 +40 +26 +23 +38** | **-5 +3 +5 +6 +15 +7** |     **+5** |
| Triceratops Attack 10, Health 68 (plan) | +41 +40 +26 +5 +39      | -5 +3 +5 +26 +8 +7     |         +7 |
| Triceratops Attack 12                   | +41 +40 +26 +12 +33     | -5 +3 +5 +26 +17 +7    |         +9 |
| Triceratops Health 76                   | +41 +40 +26 +11 +38     | -5 +3 +5 +26 +23 +7    |        +10 |
| Triceratops Defense 13                  | +41 +40 +26 +12 +38     | -5 +3 +5 +26 +26 +7    |        +10 |
| Triceratops Damage 16                   | +41 +40 +26 +14 +28     | -5 +3 +5 +26 +21 +7    |         +9 |

With Shaman Damage 9:

| Variant                                   | Ladder              | Peers T1 to T6       | Peers mean |
| ----------------------------------------- | ------------------- | -------------------- | ---------: |
| Running Start +2 a hex, at most +8 (kept) | +41 +40 +26 +23 +38 | -5 +3 +5 +6 +15 +7   |         +5 |
| Running Start off                         | +54 +31 +53 +40 +14 | -22 -10 -10 -8 +6 -3 |         -8 |
| Running Start +1 a hex, at most +4        | +45 +34 +42 +26 +40 | -11 -10 +1 -2 +11 -1 |         -2 |
| Running Start at most +6                  | +43 +34 +30 +23 +38 | -8 +3 +4 +6 +14 +6   |         +4 |
| Spear Toss x 40%                          | +45 +40 +26 +23 +38 | T1 -10 (drilled +6)  |         +4 |
| Spear Toss x 60%                          | +38 +40 +26 +23 +38 | T1 +5 (drilled +13)  |         +7 |

- **The Triceratops** measured +15 against its peers, not the hand
  model's +35, so it needed no lever, and the plan's own (Attack 10,
  Health 68) thins the step to +5. Its Attack, Health and Defense barely
  move the T5 v T4 step (+11 to +14): the step is the Shamans', so the
  Shaman took the change. Gore after the retaliation was not tried: it
  could only weaken the Triceratops.
- **Running Start** is worth 13 points of the faction's mean against its
  peers (+5 with it, -8 without). A cap of +6 changes little (+4); +1 a hex
  costs 7 points. The report has the faction at 50%: it stays.
- **Spear Toss x 50%** sits between x 40% (-10 at tier 1) and x 60% (+5)
  and keeps the T2 v T1 step at +41. **Bolas** adds 16 to the Cavemen's
  peers (+11 drilled against -5), inside the other Drills' range (the
  Restless's tier 1 Drill adds 28). Both stay.

### 11.4 After

The committed state, the same runs. Battles without the Lost World are
the same battles (nothing they read changed), so the table takes them from
the "before" run; the ten Lost World pairings are rerun:

| Stage | Heroes | Realm | Restless | Horde | Candy | Deepforge | Lost World (before) | Att win (before) |
| ----- | ------ | ----: | -------: | ----: | ----: | --------: | ------------------: | ---------------: |
| early | full   |    42 |       41 |    61 |    56 |        53 |             48 (49) |          54 (53) |
| early | nobook |    45 |       37 |    50 |    64 |        53 |             52 (53) |          53 (53) |
| early | none   |    46 |       35 |    52 |    66 |        45 |             58 (60) |          53 (52) |
| mid   | full   |    42 |       55 |    55 |    53 |        56 |             41 (40) |          48 (48) |
| mid   | nobook |    48 |       50 |    44 |    62 |        50 |             48 (49) |          49 (50) |
| mid   | none   |    33 |       47 |    70 |    53 |        42 |             56 (55) |          47 (47) |
| late  | full   |    53 |       45 |    44 |    55 |        58 |             47 (47) |          52 (51) |
| late  | nobook |    51 |       46 |    44 |    61 |        50 |             50 (49) |          49 (49) |
| late  | none   |    21 |       54 |    74 |    59 |        41 |             52 (56) |          50 (50) |

The Lost World runs 41-58% (before 40-60%), mean 50% (51%). The other
five factions moved 3 points at most in any cell (the Restless late
without heroes, 51 to 54), inside the noise. The attacker wins 47-54%.

The Lost World by opponent, both sides and all nine cells pooled (360
battles each, about plus or minus 2.6): Realm 53% (before 55), Restless
53 (54), Horde 48 (50), Candy Kingdom 37 (38), Deepforge 60 (57). Single
pairings run from 23% (against the Candy Kingdom late without heroes) to
83% (against the Deepforge without heroes): the Candy Kingdom's Stuck is
the designed counter to a run (FACTION_LOST_WORLD 3), and the Deepforge's
Speed 3 army is the one a running army catches.

Tier duels (`--mode duels`, equal gold, the battle AI, 20 seeds): the
Lost World's tier 4 went from 49% to 35% against the other factions' tier
4s (the Realm's Friars from 35% to 47%); its other tiers are unchanged:
T1 88%, T2 50%, T3 9%, T5 68%, T6 47%.

### 11.5 Attrition against guards

Duel tool guards section, the mean of three obstacle seeds (the tool
runs one), percent of the army's fight value lost, auto / good play. The
Lost World with each variant, and every faction now:

| Stage, guard |  Before | Shaman 9 | `waitFor` 0 | `waitFor` 0.1 (now) |    0.15 |     0.2 | All factions now |
| ------------ | ------: | -------: | ----------: | ------------------: | ------: | ------: | ---------------: |
| early 0.5    |   6 / 3 |    5 / 2 |       5 / 2 |               5 / 2 |   5 / 2 |   5 / 2 |            5 / 3 |
| early 1.0    | 40 / 34 |  39 / 32 |     44 / 40 |             36 / 31 | 37 / 32 | 36 / 35 |          46 / 44 |
| mid 0.5      |   5 / 3 |    5 / 4 |       5 / 3 |               5 / 3 |   5 / 3 |   5 / 3 |            4 / 3 |
| mid 1.0      | 28 / 25 |  26 / 23 |     31 / 27 |             26 / 23 | 26 / 23 | 28 / 25 |          23 / 22 |
| late 0.5     |   2 / 2 |    2 / 1 |       2 / 2 |               2 / 2 |   2 / 2 |   2 / 2 |            1 / 1 |
| late 1.0     | 16 / 15 |  17 / 17 |     22 / 19 |             17 / 17 | 16 / 15 | 16 / 16 |          19 / 18 |

(The `waitFor` columns have Shaman Damage 9.) Against CREATURES_V3 4.5:
the easy guard costs good play 2 / 3 / 2 % early, mid and late
(worst-faction aims 6 / 4 / 2 %), the equal-value guard 31 / 23 / 17 %
(all-faction aims 45 / 25 / 20 %). Auto-combat lost 6-7 points more than
good play at the early equal-value guard (aim: at most 5): good play
waits for the guard to come, the AI charged. `waitFor` 0 made every
equal-value fight worse (the Raptors and the T-Rex stop waiting for the
Spitters); 0.1 brings the early gap to 5 and leaves the rest; at 0.2 good
play loses more too. No other faction's column moved with `waitFor`.

### 11.6 The open questions

- **The guards' recruit week** (`recruitWeek`, guardClasses.ts). With the
  Lost World it is 3418 fight value instead of 3468 (its tiers 1-3 week is
  3170, the others' 3268-3699): every guard 1.4% weaker. On the guards
  table that is about one point of loss at an equal-value guard, below the
  noise of any guard measurement, so it would not move the other
  factions' guards. But it re-rolls every generated map's guards (the
  named maps' fingerprints and the dry maps' pins move: measured), and
  the Lost World's fight value on paper is the lowest per gold (779 a
  1000 gold, the others 806-869) while it wins 50% at equal gold: every
  faction's guards would weaken for a paper artefact. **Left out**; the
  code comment says why.
- **War Paint's target.** The AI puts Ripening on the stack whose best
  Strike it adds most to: with a week's growth that is usually the
  Cavemen (40-100 of them deal more than one T-Rex; in twelve traced
  battles the Cavemen ten times, the Raptors twice). That is the rule
  (FACTION_LOST_WORLD 15, bead 5), not a bug, but the rule ignores how
  long the bearer lives, so a variant forced War Paint onto the side's
  highest tier. Over 40 seeds with heroes (400 Lost World battles a cell)
  it gained 1.5, 1.5 and 0.5 points (early, mid, late), and over 20 seeds
  without heroes 0: within the noise. **Kept.**
- **`ripening`** (0.6): 0.3 and 1.0 moved the faction by -0.3 and -0.5
  points over six cells. **Kept.**
- **`DENY_LATER`** (0.5, Blinding Spit's Jinxed Echoed into later rounds):
  0 moved the faction by -0.7 points over the three cells with heroes,
  where an Echo can happen. **Kept.**
- **`waitFor`**: raised to 0.1 (11.5). In the report, over six cells: 0
  gave 48.7%, 0.05 49.3%, 0.1 50.3%.
- **Tame's gate** (60 + 60 x C). Tame is used in about half of all
  battles (every Beastcaller: 0.45-0.50 a battle), as Stampede is by the
  Chieftains. Without Tame the faction's cells with heroes fell 8, 3 and 0
  points; 60 + 90 x C added 2, 2 and 0. **Kept.**
- **War Paint's size** (10 + 2 P) was not varied: the Shaman's Damage set
  the tier 4 week, and the `ripening` weight shows the AI's use of the
  page is not sensitive.
- **The guild cap** (4) is the Realm's, the Candy Kingdom's and the
  Deepforge's. The Lost World with heroes is weaker than without (full
  41-48%, none 52-58%), so its book needs no lower cap. **Kept.**

### 11.7 How the runs were made

Variants ran on scratch copies of the source: the duel tool for every
stat and rule lever (seconds each); `--mode report --seeds 20 --matrix
--stage <s> --hero <h>` (one process per cell) with `--pairs` for the ten
Lost World pairings and `--pf lost-world=v2:<weight>=<n>` for the AI
weights; a second block of seeds (1020-1039) for the War Paint question;
the duel tool's guards section on three obstacle seeds. About 30 variants
in all. No run had an illegal action.

```text
node tools/sim/run-ts.mjs tools/balance/duels.ts --section values,tiers,peers
node tools/sim/run-ts.mjs tools/balance/duels.ts --rules drilled --section tiers,peers
node tools/sim/run-ts.mjs tools/balance/duels.ts --section guards
npm run sim:battles -- --mode report --seeds 20 --matrix --stage early --hero full
npm run sim:battles -- --mode report --seeds 20 --matrix --pairs "lost-world v humans,humans v lost-world" --pf lost-world=v2:waitFor=0
npm run sim:battles -- --mode tiers
npm run sim:battles -- --mode duels --seeds 20
```

### 11.8 Remaining imbalances

- **The Lost World's middle game with heroes: 41%** (40% before), the
  band's edge; the second block of 20 seeds measured 50%, so the cell is
  about 45%. The hero levers are the next candidates (Tame at 60 + 90 x C
  added 2).
- **The Raptors under the battle AI at equal gold: 9%** of tier 3 duels,
  against +5 in the duel tool's week against week: a lone Raptor stack
  rarely gets its run against another melee stack. The army result is
  even, so nothing changed; a Raptor price or Health change would move the
  whole report.
- **The Lost World against the Deepforge without heroes: 78-83%**, and
  against the Candy Kingdom late without heroes 23%: matchups of speed, by
  design, but wide.
- The other five factions keep their imbalances (the Realm 21-33% and the
  Horde 70-74% without heroes in the middle and late game, the Candy
  Kingdom above 60% in four cells): a round for all six.
