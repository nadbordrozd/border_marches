# Battle balance (v0.2)

Status: beads `border_marches-bzc.24` (round 1, sections 1-7),
`border_marches-bzc.36` (round 2, section 8), `border_marches-bzc.38`
(round 3, section 9), 2026-11-25, `border_marches-bzc.40` (round 4,
section 10), 2026-11-26, `border_marches-bzc.218` (round 5, the Lost
World, section 11), 2026-11-30, and `border_marches-bzc.220` (round 6, all
six factions, section 12), 2026-12-01, and `border_marches-bzc.221` (round
7, deeper tiers and sieges, section 20), 2026-12-06, and
`border_marches-bzc.261` (guards stronger, section 21), and
`border_marches-bzc.317` (round 9, the new magic, section 22), 2026-12-29.
Section 7 lists what
round 1 left, 8.6 what round 2 left, 9.5 what round 3 left, 10.6 what round
4 left, 11.8 what round 5 left, 12.9 what round 6 left, 20.7 what round
7 left, 22.6 what is left now. Simulations are a design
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

Options: `--stage early,mid,late`, `--hero full,nobook,none`, `--from N`
(the first seed of every pairing, default 1000; round 6), `--limit N`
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

## 12. Round 6: all six factions (bzc.220)

The first round over all six factions: the Realm and the Horde without
heroes in the middle and late game (round 4's leftovers), the Candy
Kingdom's and the Deepforge's own balance plans (FACTION_CANDY 13,
FACTION_DWARVES 13: their balance beads bzc.118 and bzc.136 never ran),
round 5's Lost World leftovers and bzc.84's (the might Horde, the Realm's
middle game with heroes, the late game with heroes). Ten numbers change,
all faction-local: seven prices and three hero classes' starting kit. No
creature's stats, no rule and no battle AI weight changed.

### 12.1 Before

"Before" is main at cfe3bcb (round 5 merged). The battles are deterministic,
so the report is round 5's 11.4 table to the point. Report, 20 seeds per
ordered pairing (`--mode report --seeds 20 --matrix`, one process per cell;
a faction cell is 200 battles, about plus or minus 3.5 points); out of the
40-60% band in bold:

| Stage | Heroes |  Realm | Restless |  Horde |  Candy | Deepforge | Lost World | Att win |
| ----- | ------ | -----: | -------: | -----: | -----: | --------: | ---------: | ------: |
| early | full   |     42 |       41 | **61** |     56 |        53 |         48 |      54 |
| early | nobook |     45 |   **37** |     50 | **64** |        53 |         52 |      53 |
| early | none   |     46 |   **35** |     52 | **66** |        45 |         58 |      53 |
| mid   | full   |     42 |       55 |     55 |     53 |        56 |         41 |      48 |
| mid   | nobook |     48 |       50 |     44 | **62** |        50 |         48 |      49 |
| mid   | none   | **33** |       47 | **70** |     53 |        42 |         56 |      47 |
| late  | full   |     53 |       45 |     44 |     55 |        58 |         47 |      52 |
| late  | nobook |     51 |       46 |     44 | **61** |        50 |         50 |      49 |
| late  | none   | **21** |       54 | **74** |     59 |        41 |         52 |      50 |
| all   | pooled | **42** |       45 |     55 | **59** |        50 |         50 |      51 |

Eleven of the 54 faction cells were outside 40-60%, five outside 35-65%.
Pooled over all nine cells (360 battles a pairing, about plus or minus 2.6),
the row faction's win rate against the column:

|            | Realm | Restless | Horde | Candy | Deepforge | Lost World |
| ---------- | ----: | -------: | ----: | ----: | --------: | ---------: |
| Realm      |     - |       50 |    36 |    34 |        43 |         47 |
| Restless   |    50 |        - |    39 |    36 |        54 |         47 |
| Horde      |    64 |       61 |     - |    41 |        54 |         53 |
| Candy      |    66 |       64 |    59 |     - |        42 |         63 |
| Deepforge  |    58 |       46 |    46 |    58 |         - |         40 |
| Lost World |    53 |       53 |    48 |    37 |        60 |          - |

The duel tool (`tools/balance/duels.ts`) is unchanged by this round, because
no creature's stats changed: tier ladder plain +16 to +44 (mean +33),
drilled +13 to +75 (mean +37), **0 inversions of 30** both ways; same tier
against the other five factions (plain) within 25 except the Realm's tier 1
(-30), the Restless's tiers 3 (-28) and 5 (-25), the Horde's tiers 4 (-35)
and 5 (-25), the Candy Kingdom's tier 3 (-26) and the Deepforge's tiers 1
(+31) and 5 (+36); faction means -2, -10, -6, +6, +8, +5. These are the
bzc.191 and bzc.218 numbers; the levers that would move them are stats, and
the report did not need them (12.6).

What the first measurements showed:

- **The Realm's strength is its heroes, the Horde's its creatures.** The
  Realm against the Horde late was 8% without heroes and 53% with heroes
  without books (`nobook`). With round 1's bare heroes (`--gear bare`:
  pattern stats, no level-up skills, feats or artifacts) it was 35% and
  28% with books: the Realm's level-up skills carry it. The Commands are
  worth 5-10 points either way (`--pf <faction>=v2-nohero`).
- **Gang Up is not the Horde's edge.** At most +6 instead of +9: Horde late
  without heroes 74% to 72%.
- **The Horde with heroes is two factions.** With every hero leaning one way
  (`--lean`), the might Horde (the Warlord) won 55 / 42 / 33% early, mid and
  late; the magic Horde (the Weatherwitch) 72 / 67 / 47%.

### 12.2 The changes

| What                                   | Was                   | Now               | Why                                                                                                                                                                                                               |
| -------------------------------------- | --------------------- | ----------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Squire (`factionCreatures.ts`)         | 45 gold               | 42 gold           | The Realm early (42-46%); alone it moved the Realm's early cells +5, +6, +6                                                                                                                                       |
| Man-at-Arms                            | 220 gold              | 200 gold          | The Realm without heroes late (21%); 190 alone moved it +11; 200 with the Knight                                                                                                                                  |
| Knight                                 | 1000 gold             | 900 gold          | The same cell; alone +11. Tier 5 fight value per 1000 gold 658 to 731 (the Ogre's is now 699)                                                                                                                     |
| Skeleton                               | 42 gold               | 40 gold           | The Restless early (35-41%); 39 gold moved its early cells +11, +6, +8, so 40 is a step short of it                                                                                                               |
| Boomshaman                             | 380 gold              | 400 gold          | The Horde without heroes late; 440 alone moved it 74% to 65%. Its week's price is now the other casters' (1600)                                                                                                   |
| Ogre                                   | 950 gold              | 1100 gold         | The Horde without heroes (70% mid, 74% late): the Ogre was the best tier 5 per gold (809 fight value per 1000, the others 639-698; now 699). Alone 74% to 63% late. CREATURES_V3 5.2 had proposed 1100            |
| Gingerbread Man                        | 42 gold               | 44 gold           | The Candy Kingdom early (56-66%) and without books (61-64%). 46 overshot (early with heroes 52% to 39% over 60 seeds); 44 leaves every Kingdom cell at 46-59%                                                     |
| Warlord starting skills (`classes.ts`) | Onslaught, Wayfaring  | Onslaught, Banner | The might Horde (bzc.84; 33-42% mid and late): Leadership 1 for Logistics 1, a battle skill as every other might class's second but the Chieftain's had. Might Horde 42 / 33% to 64 / 57% mid and late (one lean) |
| Weatherwitch starting page             | Thunderclap           | Jolt              | The magic Horde early (72%): Thunderclap (12 + 6 P on seven hexes) hits two to four stacks at Power 3-5. Horde early with heroes -6, mid -4. Old Mother Squall keeps Thunderclap (her specialty page)             |
| Chieftain starting skills              | Onslaught, Trailcraft | Onslaught, Banner | The Lost World's middle game with heroes (41%; round 5's leftover): Leadership 1 for Pathfinding 1. Its cells with heroes +3, +5, +2 and without books +7 mid                                                     |

The Realm's week is now 8823 gold (was 9205), the Restless's 8975 (9005),
the Horde's 9300 (8920), the Candy Kingdom's 9065 (9035). FACTION_HUMANS 4,
FACTION_UNDEAD 4, FACTION_GOBLINS 4 and 7, FACTION_CANDY 4, FACTION_LOST_WORLD
7, CREATURES_V3 13.2 and 13.3 and ECONOMY 8.1 follow. ECONOMY 8.2 and 8.3
(week 1 ledgers, tier 6 dates) are still bzc.191's, as before this round.
Prices do not enter a guard's fight value, so no map fingerprint moved;
six unit test files pinned a price or the Chieftain's skills (12.8).

### 12.3 The levers

One variant per row, `--tweak` or a scratch copy of the source, 20 seeds,
only the pairings of the faction in question (the rest from "before"). The
faction's own cells:

| Variant (faction: cells)                                          | Before            | After             |
| ----------------------------------------------------------------- | ----------------- | ----------------- |
| Horde, late none: Gang Up at most +6                              | 74                | 72                |
| ... Goblin Attack 5 / Health 7                                    | 74                | 74 / 70           |
| ... Bomb Chucker 115 / Wolf Rider 230 / Warboss +300              | 74                | 70 / 69 / 67      |
| ... Boomshaman 440                                                | 74                | 65                |
| ... **Ogre 1100**                                                 | 74                | 63                |
| Realm, late none: Longbowman 100 / Squire 40 / Friar 350          | 21                | 27 / 29 / 29      |
| ... **Knight 900** / **Man-at-Arms 190** / Dragonslayer 2100 gold | 21                | 32 / 32 / 32      |
| Candy, early full, nobook, none; mid full, nobook; late nobook    | 56 64 66 53 62 61 | -                 |
| ... Stuck clock 1 (Sticky, Come In, Dear, Flypaper)               |                   | 49 57 57 47 51 51 |
| ... Sitting Ducks x 125%                                          |                   | 55 64 64 52 62 61 |
| ... Peppermint Archer 125                                         |                   | 57 63 65 57 60 60 |
| ... **Gingerbread Man 46** (later 44, 12.4)                       |                   | 50 62 57 54 57 59 |
| Restless, early full, nobook, none (Sticky 1 at the time)         | 41 40 38          | -                 |
| ... Banshee 200                                                   |                   | 46 43 41          |
| ... Skeleton 39                                                   |                   | 52 46 46          |

The Horde's hero, measured on the creature package (Ogre 1100, Knight 900,
Man-at-Arms 200, Skeleton 40); the Horde's early full, early nobook, mid
full, mid nobook, late full, late nobook:

| Variant                                        | Horde             |
| ---------------------------------------------- | ----------------- |
| creature package only                          | 66 53 54 43 41 43 |
| Warlord: Bulwark for Wayfaring                 | 69 55 66 57 56 56 |
| Warlord: Bulwark for Onslaught                 | 65 - 63 54 - 54   |
| **Warlord: Banner for Wayfaring**              | 64 - 62 52 - 53   |
| Horde guild cap 4 (was 3)                      | 66 - 54 - 48 -    |
| Banner and cap 4                               | 63 52 61 52 59 53 |
| Banner, cap 4 and **the Weatherwitch on Jolt** | 57 - 57 - 58 -    |

Bulwark was the strongest single hero lever of the round (+12 to +15 for
the Horde, +7 to +11 for the Lost World's Chieftain) and overshot. The
guild cap moved only the late game with books (+7, the level 18 heroes'
tier 4 pages); with Banner and Jolt the Horde's late game was already
there, so the cap stays 3.

**Stuck's clock 1** (FACTION_CANDY 13, item 2: "the first lever if the
Kingdom locks melee armies too well") took 5-11 points from the Kingdom
in every cell it was measured in, but with the rest of the package the
middle and late game without heroes fell to 32% and 37% (from 53% and
59%): the Kingdom against the Realm attacking late without heroes went
from 90% to 30%. A stuck stack that cannot walk through the next round is
the Kingdom's whole plan against big melee armies. **Kept at 2**; the
Gingerbread Man's price took its place.

The Lost World's Chieftain (round 5's leftover, 41% in the middle game
with heroes), on the same package; early full, mid full, mid nobook, late
full: before 50 41 51 50; **Banner for Trailcraft** 53 46 58 52; Bulwark
59 52 62 57.

### 12.4 After

The committed state, the same runs (seeds 1000-1019), and a second block
of 20 seeds (`--from 1020`) pooled with the first. Realm / Restless /
Horde / Candy Kingdom / Deepforge / Lost World, out of the 40-60% band in
bold; the attacker's rate before, after (first block) and after (40
seeds):

| Stage | Heroes | Before                              | After, seeds 1000-1019                  | After, 40 seeds                     | Att win      |
| ----- | ------ | ----------------------------------- | --------------------------------------- | ----------------------------------- | ------------ |
| early | full   | 42 / 41 / **61** / 56 / 53 / 48     | 42 / 48 / 57 / 52 / 53 / 50             | **38** / 52 / 58 / 46 / 52 / 56     | 54 / 53 / 53 |
| early | nobook | 45 / **37** / 50 / **64** / 53 / 52 | 47 / 42 / 48 / 55 / 50 / 59             | 44 / 43 / 51 / 52 / 52 / 59         | 53 / 53 / 53 |
| early | none   | 46 / **35** / 52 / **66** / 45 / 58 | 50 / 43 / 54 / 57 / 41 / 57             | 48 / 45 / 54 / 56 / **39** / 59     | 53 / 49 / 50 |
| mid   | full   | 42 / 55 / 55 / 53 / 56 / 41         | 46 / 53 / 54 / 52 / 51 / 45             | 45 / 52 / 53 / 48 / 54 / 49         | 48 / 50 / 51 |
| mid   | nobook | 48 / 50 / 44 / **62** / 50 / 48     | 49 / 50 / 44 / 56 / 46 / 56             | 48 / 49 / 45 / 54 / 48 / 56         | 49 / 48 / 50 |
| mid   | none   | **33** / 47 / **70** / 53 / 42 / 56 | 46 / 49 / 60 / 49 / 42 / 56             | 43 / 51 / 57 / 50 / 41 / 58         | 47 / 48 / 49 |
| late  | full   | 53 / 45 / 44 / 55 / 58 / 47         | 51 / 43 / 55 / 53 / 52 / 48             | 52 / 46 / 51 / 49 / 51 / 52         | 52 / 53 / 52 |
| late  | nobook | 51 / 46 / 44 / **61** / 50 / 50     | 55 / 43 / 50 / 57 / 46 / 50             | 54 / 48 / 47 / 54 / 45 / 52         | 49 / 50 / 52 |
| late  | none   | **21** / 54 / **74** / 59 / 41 / 52 | **39** / 50 / **63** / 58 / **38** / 53 | **37** / 50 / 59 / 59 / **39** / 56 | 50 / 49 / 49 |
| all   | pooled | 42 / 45 / 55 / 59 / 50 / 50         | 47 / 47 / 54 / 54 / 46 / 53             | 45 / 48 / 53 / 52 / 47 / 55         | 51 / 50 / 51 |

All 54 cells are inside 35-65% in both blocks (before: five outside),
and over 40 seeds four are outside 40-60%, none by more than 3 points
(before: eleven, by up to 19): the Realm with heroes early (38) and
without heroes late (37), the Deepforge without heroes early and late
(39). Each faction's pooled rate is 45-55% (before 42-59%); the attacker
wins 49-53% in every cell (before 47-54%). Pooled over all nine cells and
both blocks (720 battles a pairing, about plus or minus 1.9), the row
faction against the column:

|            | Realm | Restless | Horde | Candy | Deepforge | Lost World |
| ---------- | ----: | -------: | ----: | ----: | --------: | ---------: |
| Realm      |     - |       51 |    43 |    43 |        45 |         46 |
| Restless   |    49 |        - |    43 |    45 |        61 |         44 |
| Horde      |    57 |       57 |     - |    47 |        57 |         45 |
| Candy      |    57 |       55 |    53 |     - |        40 |         55 |
| Deepforge  |    55 |       39 |    43 |    60 |         - |         36 |
| Lost World |    54 |       57 |    55 |    45 |        64 |          - |

Every pairing is inside 35-65% (before 34-66%); two are outside 40-60%,
both the Deepforge's: against the Lost World (36) and the Restless (39),
carried by the cells without heroes (12.9).

The Realm against the Horde, pooled: 36% before, 43% now; the Candy
Kingdom against the Realm 66% to 57%; the Lost World against the Candy
Kingdom 37% to 45%.

Balance mode with one leaning (`--mode balance --only faction --seeds 40
--lean might|magic --pairs` the ten Horde pairings; budget 12,000, level
6), bzc.84's measure: **the might Horde 40% before, 48% now** (round 4: 37%);
the magic Horde 71% to 63% (the Realm attacking it 13% to 28%). These runs
and the guards run below had the Gingerbread Man at 46 (its last step,
44, touches only the Kingdom's pairings).

`--mode tiers`: week fight value per 1000 gold Realm 876 (was 842),
Restless 809 (806), Horde 834 (869), Candy 825 (828), Deepforge 810, Lost
World 779. `--mode duels --seeds 20` (equal gold, budget 6000, the battle
AI), win rates against the other five factions' same tier, before / after
where they moved: Realm T1 23 / 33, T3 46 / 75; Restless T1 0 / 13, T5
3 / 21; Horde T1 69 / 80, T5 30 / 1; Candy T1 61 / 26, T3 64 / 55;
Deepforge T3 64 / 44, T5 47 / 57. Equal-gold duels
of one stack a side stay a pointer, not a target (section 6): the Ogre's
1% is one stack without Gang Up's neighbours, and 1100 gold buys 14% fewer
Ogres than 950.

### 12.5 Guards and auto-combat

The duel tool's guards section is the same as before this round (it reads
weeks of growth and stats, not prices): good play loses, easy guard, 2 /
3 / 1 % early, mid and late (aims 4 / 3 / 1), worst faction 3 / 4 / 3 (the
Lost World late, 2 over three obstacle seeds in 11.5; aims 6 / 4 / 2);
equal-value guard 39 / 23 / 15 % (aims 45 / 25 / 20). Auto-combat loses at
most 4 points more than good play except the Lost World's equal-value
guard mid (30 / 24 on this obstacle seed, 26 / 23 over three in 11.5).
No fight of 144 is lost both ways.

The report harness's guards mode (`--mode guards --seeds 20 --ratios
0.5,1.0`: a full hero against a map guard of the generator's roster, all
six factions; prices change the hero's army, so it can move) is unchanged
within its noise; win rate / share of fight value lost in the wins, before
and after:

| Stage, ratio | Before  | After    |
| ------------ | ------- | -------- |
| early 0.5    | 100 / 6 | 100 / 5  |
| early 1.0    | 96 / 20 | 98 / 20  |
| mid 0.5      | 100 / 2 | 100 / 2  |
| mid 1.0      | 99 / 15 | 100 / 14 |
| late 0.5     | 100 / 1 | 100 / 1  |
| late 1.0     | 100 / 9 | 100 / 9  |

No faction's loss moved more than 4 points in any cell.

### 12.6 Decisions on the plans

FACTION_CANDY 13 (bead bzc.118):

1. **The Rock Candy Dragon** (Crystal Breath at full damage, 2300 gold and
   1 essence): its week is even against the other tier 6 weeks (-2) and
   +35 over its own tier 5; the Kingdom late with heroes 55% before, 49%
   now (40 seeds). **Kept.**
2. **Stuck's clock (2)** and Sticky's reach: clock 1 measured (12.3);
   **kept at 2**, melee only.
3. **Run, Run on a tier 1:** the Gingerbread Men's week is +25 against
   the other tier 1 weeks; their price went 42 to 44 (12.2). Run, Run
   itself **kept**.
4. **Sitting Ducks** x 150%: x 125% moved the Kingdom 2 points at most.
   **Kept.** **Chewy** (x 50%): the Gummy Bears' week is even against
   their peers (-3); not varied, **kept**.
5. **Guild weights and cap, the Bakery and the Commands' reach:** the
   Kingdom with heroes runs 46-49% now, the band's middle; not varied,
   **kept**. The Bakery and every faction's town specials are outside
   the report harness (it builds no towns).

FACTION_DWARVES 13 (bead bzc.136):

1. **Steam** (x (100 + 50 x size), at most 3): 25% a point dropped the
   Deepforge 10-15 points (early without heroes 45 to 34, mid with
   heroes 56 to 46, mid without 42 to 27) and its duel tool peers mean +8
   to +1; a maximum of 2 changed no duel (a stack seldom stokes three
   times). **Kept.**
2. **The Repair Yard and the Great Boiler** are town buildings, outside
   the report harness as above. **Kept**, not measured.
3. **Shellburst with Spotter and Steam, and Armour Piercing:** the Mortar
   week is +15 against its peers plain, +53 drilled (the largest drilled
   peer number) with no inversion (T5 v T4 drilled +13). **Kept**; a
   candidate for the next Drill pass.
4. **The Ironclad** (Turret, 1600 gold, 2 ore, 1 essence): its week is -22
   against the other tier 6 weeks, and the Deepforge late with heroes
   wins 51% (58% before). **Kept.**
5. **Speed 3 on the Mortar and the Steam Tank:** superseded; CREATURES_V3
   13 gave both Speed 4, so a full Deepforge army moves 1500 like the
   others.
6. **Guild weights and cap, both Commands:** the Deepforge with heroes
   runs 51-54% in every stage; **kept**.

Bead bzc.84 (round 4's leftovers):

- **The might Horde: 40% to 48%** in balance mode (Warlord Banner; 12.4).
- **The Realm's middle game with heroes: 42% to 45%** (40 seeds; 46% on
  the first block) (the cheaper Squire,
  Man-at-Arms and Knight; the Accord book was not changed: the creature
  prices closed the cell).
- **The late game with heroes: Realm 53 to 52, Restless 45 to 46** (40
  seeds): both
  inside 40-60% since round 5; nothing aimed at them.

Round 5's leftovers: the Lost World's middle game with heroes 41% to 49%
(40 seeds; Chieftain Banner); the Lost World against the Deepforge without heroes and
against the Candy Kingdom late without heroes stay wide (12.9).

### 12.7 How the runs were made

About 45 variants: `--tweak` for prices, scratch copies of the source for
rules and hero classes (Stuck's clock, Sitting Ducks, Gang Up, Steam,
starting skills and pages, the guild cap), each with `--pairs` limited to
the faction's ten pairings, `--lean` for the Horde's two classes, and the
duel tool for Steam and Tight Knot. The runner gained `--from N` (the first
seed of every pairing) for the second block. No run had an illegal action.

```text
npm run sim:battles -- --mode report --seeds 20 --matrix --stage mid --hero none
npm run sim:battles -- --mode report --seeds 20 --matrix --stage mid --hero none --from 1020
npm run sim:battles -- --mode report --seeds 20 --matrix --stage late --hero none --pairs "goblins v humans,humans v goblins" --tweak ogre.cost.gold=1100
npm run sim:battles -- --mode balance --only faction --seeds 40 --lean might --pairs "goblins v humans,humans v goblins"
npm run sim:battles -- --mode guards --seeds 20 --ratios 0.5,1.0
npm run sim:battles -- --mode tiers
npm run sim:battles -- --mode duels --seeds 20
node tools/sim/run-ts.mjs tools/balance/duels.ts --section values,tiers,peers,armies,guards
node tools/sim/run-ts.mjs tools/balance/duels.ts --rules drilled --section tiers,peers
```

### 12.8 Tests

Pins that moved with a price, each with a one-line reason in the test:
`tests/core/game/town.test.ts` (ten Squires; thirteen Squires one gold
short), `tests/core/game/recruit-all.test.ts` (the plan's cost; the gold
that buys three Knights and four Men-at-Arms), `tests/core/game/newGame.test.ts`
(the treasury after fourteen Squires), `tests/data/factions-data.test.ts`
and `tests/data/candy-data.test.ts` (weekly totals), and
`tests/data/lost-world-data.test.ts` (the Chieftain's starting skills).

### 12.9 Remaining imbalances

- **The Deepforge without heroes: 39-41%** in every stage (before 41-45),
  and against the Lost World 13-22% without heroes (pooled 36%, before
  40%): a speed matchup, as round 5 found. Steam is the Deepforge's own
  lever and its 25% step costs 10-15 points everywhere; the next
  candidates are the Ironclad (its week -22 against the other tier 6
  weeks) or a Deepforge creature that matters without heroes.
- **The Realm with heroes early: about 38%** (60 seeds: 37% before, 38-40%
  now) and **without heroes late: 37%** (21% before). The cheaper Squire
  did not reach the early game with heroes; the Realm's level 5 heroes
  (the Accord book, bzc.84) are the next candidate.
- **The magic Horde** in balance mode: 63% (71% before), the Realm
  attacking it 28%. The Weatherwitch's guild book is the rest of it.
- **The Lost World pooled 55%**, the band's edge, and 52-59% without books
  and without heroes; the Chieftain's Banner gave it 3-7 points.
- **The duel tool's peers** outside 25, unchanged (no stats changed): the
  Realm's tier 1 (-30), the Restless's tier 3 (-28), the Horde's tier 4
  (-35), the Candy Kingdom's tier 3 (-26), the Deepforge's tiers 1 (+31)
  and 5 (+36); the drilled Mortars +53. **The Ogre at equal gold** wins 1%
  of tier 5 duels (`--mode duels`).
- **Town specials** (the Bakery, the Repair Yard, the Great Boiler and every
  other faction's) and Drills are outside the report harness; no run here
  measures them.
- ECONOMY 8.2 and 8.3 are still bzc.191's (as before this round).
- The Lost World's auto-combat at the equal-value guard mid is 6 points
  worse than good play on the duel tool's one obstacle seed (3 over three,
  11.5); every other faction and cell is within 5.

## 13. Marvels made great (bzc.245)

The user: "guardians guarding great artifacts (the game should have great
super powerful artifacts) should be tier 6 creatures that will give you
trouble well into month 2." A Marvel takes three Legendary pieces, each
behind the strongest prize guard, so it must pay for three such fights.
Before this round each Marvel was its rule switch alone, worth about a
Wonder in play. No simulation was run (none authorised); the numbers
below are read from the rules.

### 13.1 The yardsticks

- **Primary stats.** +1 Attack is +5% damage (GAME_DESIGN 9.4, M = 1 +
  0.05 x (A - D)); +1 Defense the same taken off. A hero gains one stat
  point a level (RULES_V2 3.3), seven of ten in its class's two stats, so
  a month 2 hero (level 12 to 15) has 8 to 12 in its best stat. Power is
  the P of every page; Lore 10 mana each and a mana a day per 3.
- **The best Wonders.** The Albatross, +4 Attack and +4 Defense with a
  curse (the strongest stack Jinxed all battle); Ball and Chain, +5
  Defense with every stack Delayed 2 rounds; the Umbrella of State,
  Warded 30 on every stack for 3 rounds; Winter's Pocket Watch, the
  fastest enemy Frozen 1 round.
- **Speed.** Tiers 1 to 6 move 4 to 8 (the six factions' rosters); +2 is
  a quarter to a half more reach, and Hastened puts a stack ahead of every
  stack that is not.

### 13.2 Old and new

| Marvel                       | Old effect                                                  | New effect                                                                                                                                                               |
| ---------------------------- | ----------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| The Second Left Glove        | A second page each round, of a school opposed to the first  | +4 Power and +4 Lore; a second page every round, of any school other than the first's (new switch `second-cast-other-school`)                                            |
| The Hourglass with No Bottom | Clocks on your stacks' conditions do not tick (cursed)      | Every stack of yours +2 Speed (`stack-stats`) and Hastened, clockless, from the start of battle; the clocks still do not tick, banes and debts included (still cursed)   |
| Treaty Ink                   | A dying stack's link end passes to the nearest living stack | Your strongest stack starts with a clockless Scapegoat link to the strongest enemy stack (all damage to yours is dealt to theirs as Harm); dying link ends still pass on |
| The Unspent Page             | One chosen page is never spent                              | +5 Power and +5 Lore; one chosen page is never spent                                                                                                                     |

Each is above every Wonder on its own ground: the Glove and the Page give
8 and 10 stat points with no drawback (the Albatross 8 with one), on top
of a switch that doubles a book's casts or repeats its best page every
round; the Hourglass gives the whole army +2 Speed and the first move all
battle, where the Umbrella's Warded lasts three rounds; Treaty Ink keeps
the army's strongest stack out of harm while the enemy's strongest stack
lives, where the Unsigned Treaty (its piece) does it for one round.

### 13.3 Left open

- **The battle AI casts once a round** (`src/core/battle/ai.ts`, the
  `castRound` gate), so an AI hero gets the Glove's +4 Power and +4 Lore
  but never its second page (nor the Glove's Thumb's or the Vow of the
  Opening's). Follow-up for the AI.
- **Bank-held pieces** (Keeper's Vault 16000, Kraken's Deep 16000, a
  large Landfall Wreck 15000) are guarded by the bank classes by value
  (great, great, strong), not the legendary prize class a loose piece
  gets; guard strength is bead bzc.244's.
- **The pieces are unchanged** (Wonder grade, value 6000): a piece alone
  is still a Wonder's worth for a Legendary guard; the payoff is the set.

## 14. Dwelling prices at Heroes scale (bzc.243)

The user: the higher dwellings are far too cheap. In Heroes a top dwelling
was about 15,000 gold and its upgrade as much again, and nobody could
afford one in the first three weeks; here the Slayers' Lodge cost 6000
gold and every faction stood its tier 6 dwelling in week 2. Targets of the
bead: tier 4 around week 2, tier 5 around week 3-4, tier 6 in week 4-5 at
the earliest and only by saving; essence gates the top tiers; tiers 1-3
stay as they are. Arithmetic only, no simulations.

### 14.1 Income

ECONOMY.md 8's start region, the same for every faction: Sawmill flagged
day 2, Ore Pit day 4, Essence Spring day 5, a second Sawmill day 8, a Gold
Mine day 9 (a mine pays from the next day); week 1 pickups as in ECONOMY
8.2 (2500 gold, 21 wood, 4 ore, 3 essence); from week 2 two gold piles of
500, a chest taken as gold, 7 wood, 4 ore and 3 essence a week. A normal
opening has the City Hall on day 7 (Town Hall, tier 2, Fort 1, tier 3,
Marketplace, City Hall).

| Week | Gold in                                          |  Total | Essence in (with spring) | Essence in (no spring) |
| ---: | ------------------------------------------------ | -----: | ------------------------ | ---------------------- |
|    1 | 7500 start + 6 x 1000 Town Hall + 2500 pickups   | 16,000 | 4 + 3 + 2 = 9            | 4 + 3 = 7              |
|    2 | 7 x 2000 City Hall + 5 x 750 mine + 2000 pickups | 19,750 | 7 + 3 = 10               | 3                      |
|   3+ | 7 x 2000 City Hall + 7 x 750 mine + 2000 pickups | 21,250 | 7 + 3 = 10               | 3                      |

Buying every creature every week costs (CREATURES_V3 growths and prices):

| Dwellings built | Realm | Restless | Horde | Candy | Deepforge | Lost World |
| --------------- | ----: | -------: | ----: | ----: | --------: | ---------: |
| Tiers 1-3       |  3023 |     3175 |  3200 |  3165 |      3191 |       3135 |
| Tiers 1-5       |  6423 |     6775 |  7000 |  6765 |      6871 |       6735 |
| All six         |  8823 |     8975 |  9300 |  9065 |      8471 |       9035 |

So a player who recruits everything banks **about 14,500 gold a week**
from week 3 while it has five dwellings (21,250 - 6423 to 7000) and about
12,300 with all six. Week 1 leaves almost nothing once the City Hall
stands: 16,000 - 12,000 of buildings (2500 + 800 + 2000 + 1200 + 500 +
5000 for the Realm) - 3023 of troops = 977 gold.

### 14.2 Prices

Gold strictly rises with tier in every faction; each dwelling keeps its
faction's lean (ECONOMY 1) in wood, ore and essence. Tiers 1-3, Drills and
specials are unchanged: no Drill or special gives a tier 5 or 6 creature
without its dwelling, and map outposts sell tiers 1-4 only
(CONTENT_MAP_OBJECTS 3.2), so none is a loophole.

| Faction    | Tier 4 dwelling: old → new                                 | Tier 5 dwelling: old → new                                  | Tier 6 dwelling: old → new                                            |
| ---------- | ---------------------------------------------------------- | ----------------------------------------------------------- | --------------------------------------------------------------------- |
| Realm      | Friary 2000 g, 10 w, 2 e → 5000 g, 10 w, 5 o, 3 e          | Stables 3000 g, 10 w, 5 o → 12,000 g, 20 w, 10 o, 4 e       | Slayers' Lodge 6000 g, 10 w, 10 o, 4 e → 25,000 g, 20 w, 20 o, 15 e   |
| Restless   | Funeral Parlour 2000 g, 5 o, 3 e → 5000 g, 10 o, 5 e       | Manor 3000 g, 5 w, 5 o, 2 e → 12,000 g, 10 w, 15 o, 6 e     | Royal Mausoleum 6000 g, 5 w, 10 o, 4 e → 25,000 g, 10 w, 25 o, 20 e   |
| Horde      | Hex Hut 1800 g, 10 w, 2 e → 4500 g, 15 w, 4 e              | Ogre Pit 2800 g, 10 w, 5 o → 11,000 g, 25 w, 10 o, 3 e      | Boss Tent 5500 g, 15 w, 10 o, 3 e → 24,000 g, 30 w, 20 o, 15 e        |
| Candy      | Sugarplum Bower 2000 g, 5 w, 4 e → 5000 g, 10 w, 6 e       | Gummy Den 3000 g, 10 w, 3 o, 2 e → 12,000 g, 15 w, 5 o, 6 e | Rock Candy Grotto 6000 g, 10 w, 5 o, 4 e → 25,000 g, 15 w, 15 o, 20 e |
| Deepforge  | Mortar Yard 2000 g, 5 w, 8 o, 1 e → 5000 g, 5 w, 15 o, 3 e | Boiler Works 3000 g, 5 w, 10 o → 12,000 g, 10 w, 20 o, 4 e  | Great Foundry 6000 g, 10 w, 10 o, 4 e → 25,000 g, 15 w, 25 o, 15 e    |
| Lost World | Spirit Lodge 2000 g, 10 w, 3 e → 5000 g, 15 w, 5 e         | Horn Grounds 3000 g, 15 w, 3 o → 12,000 g, 25 w, 5 o, 4 e   | Tyrant's Lair 6000 g, 15 w, 5 o, 4 e → 25,000 g, 25 w, 10 o, 18 e     |

The tier 6 chain (tiers 2 to 6 with Fort 1) now costs 46,000 gold (the
Horde 43,200, the Candy Kingdom 45,950), against 13,800-15,000 before.

- **Tier 4 at 4500-5000**: 2.5 times the old price. Beside a day-7 City
  Hall it does not fit in week 1 (977 gold left), and it stands on day
  9-11. A player who skips the fort and the City Hall can still have it in
  week 1, at the price of both.
- **Tier 5 at 11,000-12,000**: four times the old price, the user's
  "over 10k" Cyclops. It comes once the City Hall's second week has paid
  for it: days 13-18.
- **Tier 6 at 24,000-25,000 gold and 15-20 essence**: the user's 15,000 +
  15,000 Titan, with no upgrade to buy here. About two weeks of 14.1's
  14,500 a week after the tier 5.
- **Essence is the rare gate.** The chain now takes 22-33 essence, about
  three weeks of a spring and its crystals (10 a week) after the City
  Hall's 3. The essence factions pay most at the top (the Restless and
  the Candy Kingdom 20, the Lost World 18; the Restless and the Lost World
  have their even-day essence specials); the Realm, Horde and Deepforge 15. Without a spring a player buys the rest at 600 gold each (about
  6000-10,000 gold, a week of savings).

### 14.3 When each dwelling stands

`node tests/sim/run.mjs ./tests/sim/dwelling-ledger.ts` (arithmetic only;
`--no-spring` for the no-spring column): the income of 14.1, one building
a day in the order above, built before the day's recruiting. **Rush**
recruits in week 1 only, then saves; **saver** recruits everything every
day and builds nothing else; **normal** is the saver plus 3000 gold a
week from week 2 for the rest of the town (guilds, forts, silo, Drills, a
hero), and buys missing resources at the marketplace. Days, with the week
in brackets:

| Faction    | Tier 4 (saver, normal) | Tier 5 (saver, normal) | Tier 6 rush | Tier 6 saver | Tier 6 normal | Tier 6 normal, no spring | Tier 6 saver, old prices |
| ---------- | ---------------------- | ---------------------- | ----------: | -----------: | ------------: | -----------------------: | -----------------------: |
| Realm      | 10, 11                 | 15, 18                 |     22 (w4) |      27 (w4) |       33 (w5) |                  34 (w5) |                  13 (w2) |
| Restless   | 10, 11                 | 16, 18                 |     26 (w4) |      27 (w4) |       34 (w5) |                  40 (w6) |                  14 (w2) |
| Horde      | 10, 11                 | 14, 18                 |     21 (w3) |      27 (w4) |       33 (w5) |                  34 (w5) |                  13 (w2) |
| Candy      | 10, 11                 | 15, 18                 |     26 (w4) |      27 (w4) |       34 (w5) |                  40 (w6) |                  13 (w2) |
| Deepforge  | 10, 11                 | 18, 18                 |     29 (w5) |      31 (w5) |       34 (w5) |                  35 (w5) |                  17 (w3) |
| Lost World | 10, 11                 | 15, 18                 |     22 (w4) |      27 (w4) |       34 (w5) |                  39 (w6) |                  13 (w2) |

The Realm's saver at the end of each week: week 1 977 gold (City Hall day
7); week 2 11,104 (Friary day 10: 977 + 19,750 - 5000 - 4623 of troops);
week 3 13,931 (Stables day 15: + 21,250 - 12,000 - 6423); week 4 the
Lodge on day 27 and its first Dragonslayer, 1358 left (+ 21,250 - 6423 -
25,000 - 2400).

- Every faction's tier 6 needs the week 4-5 budget: day 27-31 for a
  saver, 33-35 for a normal player, about a week later without an essence
  spring for the essence factions. Only the Horde's rush, which buys no
  creature for two weeks, reaches it on day 21, the last day of week 3.
- The Deepforge is the slowest saver (ore: its chain takes 68); its Deep
  Shaft (+1 ore a day, outside the ledger) and the marketplace close most
  of it (day 28 when it buys ore).

### 14.4 Floors pinned by tests

`tests/data/dwelling-prices.test.ts`: in every faction each tier's
dwelling costs strictly more gold than the tier below, the tier 5 at least
twice the tier 4 and the tier 6 at least twice the tier 5; **every tier 6
dwelling costs at least 20,000 gold and 12 essence**. 20,000 is more than
the 14,500 a week a recruiting player banks from week 3, so the tier 5
(11,000-12,000) and the tier 6 never fit in one week and a player who
recruits cannot have the tier 6 before week 4; 12 essence is more than a
spring and the weekly crystals give in a week.

### 14.5 The AI

The AI saved only for buildings ranked 50 or lower; the tier 6 dwelling
ranks 70, so at 25,000 gold it would have been built from leftovers, weeks
late. It is now a key building at its own rank (`isKeyBuilding` in
`src/core/ai/economy.ts`; [AI.md](AI.md), "Top dwellings at Heroes
prices"): the City Hall, tiers 4 and 5, guilds 1-2 and the income
buildings come first, then the town saves for it, keeps its cost back
from quiet-day recruiting and buys the missing essence at the market.
Tests: `tests/core/ai/top-dwelling.test.ts`. No AI match was run (no
simulations for this bead), so the AI's own dates are not measured.

### 14.6 Not done

- ECONOMY 8.2 and 8.3 (`tests/sim/ledger.ts`) still show the old week 1
  paths and tier 6 dates as history; ECONOMY 8 points here.
- Town specials and map income beyond 14.1 (the Tithe Barn, Essence Still,
  Amber Pit, Deep Shaft, banks) are outside the ledger; they make every
  date a little earlier.

## 15. Sea flotsam as resources (bzc.242)

The user: "Most of the stuff floating on the sea is just decoration. it is
supposed to be resources." The economy side of docs/design/NAVAL.md 28; no
simulation was run.

- **Flotsam** holds 5-10 wood (45%), 4-6 wood and 300-500 gold (20%),
  400-700 gold (15%), 3-6 ore (14%) or 2 essence (6%): an average of about
  750 gold-equivalent (`RESOURCE_UNIT_VALUE`), close to the old 5-10 wood
  or 4-6 wood and 300-500 gold (about 825), so each find is worth about what it was;
  ore and a little essence now come from the sea too.
- **More of it**: loose drift 2.0 per 100 sea cells (was 0.8). On the seven
  maps measured in NAVAL 28 the random maps' sea pickups grow by 70-85%
  (an M Islands map from 41 to 72, 28 more Flotsam, some 21,000
  gold-equivalent spread over its sea); the named maps' drift keeps out of
  their starts' first two days (the Tenfold Shore's three), so their early
  game and fairness bounds hold (the Saltglass Isles 35 to 47 pickups, the
  Tenfold Shore 83 to 89).
- Collecting it costs a ship and sailing days, and the drift keeps two
  cells off every shore, so it rewards a hero who sails rather than one who
  walks; on a named map no new drift lies within two days of a start.

## 16. Attrition: guards against starting armies (bzc.244)

The user: "The guardians are way too weak. Or perhaps the units your hero
starts with are too strong. It should normally be that your hero with
starting troops can barely beat the weakest guardians while taking
losses. to beat any of the guardians guarding mines you have to buy some
units from you town and you'll probably still take losses. attrition is
the key mechanic in the game." Great artifacts' guardians "should be tier
6 creatures that will give you trouble well into month 2".

### 16.1 Targets

| Matchup                                                   | Target                                 |
| --------------------------------------------------------- | -------------------------------------- |
| Starting army alone against the weakest guard             | a narrow win, with real losses         |
| Starting army and one week 1 town purchase against a mine | a win, with losses                     |
| Starting army alone against a mine guard                  | a loss, or a win that costs everything |
| A week 6 army against a Marvel's guard                    | a costly win at best                   |

Losses are avoided only with overwhelming superiority: higher tiers, strong
magic, shooters against slow melee, or a large numbers edge.

### 16.2 The lever: guards, not starting armies

The starting armies stay as they are. Every hero class's starting army is
worth 1766-1826 fight value (about 0.52 recruit weeks), equal across the
twelve classes and inside every balance run of sections 1-12; trimming
them would move the faction balance, the AI's first days and the tavern's
fresh heroes, and would still leave the guards' graduation by prize to do.
The guards were the weak side: before this round the weakest guard a start
meets was about half a starting army (952 fight value against 1793), a
mine's guard three quarters of it, and a Marvel's guard (tier 5) lost to a
week 6 army that kept 87% of its strength.

What changed (src/data/guardClasses.ts, src/core/map/guard-roll.ts):

- **Toughening by what a guard holds** (`ATTRITION`, `toughenGuards`). When
  a game's guards are resolved (a random map before its draw, a named map
  before its guards are stated by tier and count, bead bzc.184), every
  guard below every class is raised to its holding's factor times its own
  fight value (the GAME_DESIGN 8.3 guard, 0.75 x value x ring factor) or
  to its holding's floor in recruit weeks (3468 fight value), whichever is
  stronger:

  | Holds                                                    | Factor | Floor (weeks) | By a start          |
  | -------------------------------------------------------- | -----: | ------------: | ------------------- |
  | `loot`: loose piles, chests, nothing (ways, bottlenecks) |    2.6 |          0.65 | about 2250-2500     |
  | `mine`                                                   |      3 |             1 | about 3470-4050     |
  | `treasure`: an artifact, a site, a dwelling, a bank      |    3.2 |           1.2 | about 4160 or more  |
  | `marvel`: a Legendary artifact (Marvels and pieces)      |      - |             - | the Legendary class |

  A toughened guard grows no stronger than the first class (`rich`, 3
  recruit weeks) at its ring (`ATTRITION_CAP`), so the classed guards stay
  above it, a start's own gold mine stays below them and a way's guard
  never walls a land off (the ways' cap, `WAY_CAP`, is the same class).
  Classed guards (fortify marks them `guardClass`) keep their class's
  strength. A guard whose count would pass 60 moves up a tier; a site's own
  watch keeps its creature. Banks below their class hold `treasure`; the
  Hold's Kraken and neutral garrisons are unchanged.

- **Marvels' guards are tier 6** (`MARVEL_GUARD_TIER`). The Legendary
  class goes from 10.5 recruit weeks of tiers 5-6 to 19 weeks of tier 6
  only (about 59,300-72,500 fight value by ring, 35-43 tier 6 creatures).
  Every guard over a Legendary artifact stands in tier 6, a named map's
  hand-drawn one too (The Keepers' Toll's cleft: 9 tin titans before, now
  stated as tier 6), and with bzc.245 every bank over a Marvel piece (the
  Keeper's Vault, the Kraken's Deep, the Large Landfall Wreck) has its
  strongest stack turned into tier 6 creatures of the same fight value
  (`marvelLed`).

Guards on four Medium random maps (seeds 1-4), fight value, median (and
range), before and after:

| Guard                              | Before                         | After                          |
| ---------------------------------- | ------------------------------ | ------------------------------ |
| Bottleneck within a day of a start | 560 (432-608)                  | 2250 (2184-2291)               |
| Way out of a start                 | 1083 (912-1216)                | 2820 (2360-3192)               |
| Loose piles within a day           | 1392 (1040-1872)               | 3540 (2820-4872)               |
| Mine within a day                  | 1160 (708-4576)                | 3534 (3422-9800)               |
| Mine farther out                   | 2328 (910-34,974)              | 6984 (2600-34,974)             |
| Treasure within a day              | 1140 (825-2450)                | 4160 (4104-7790)               |
| Treasure farther out               | 1624 (650-29,610)              | 5016 (3120-29,610)             |
| Marvel                             | 39,353 (34,155-40,896), tier 5 | 70,992 (66,573-74,100), tier 6 |

### 16.3 Measured

`tests/sim/attrition.ts` (section 16.6): a real starting hero (level 1,
its class's starting army and pages, full mana) of each of the twelve
hero classes, or a week 6 hero (level 14, the mid stage's kit, a seeded
55,000 gold army: between section 1's week 4 and week 8 stages), against
a map guard built by the game's own rules (the generator's stack, its
class, the toughening, the draw), the battle AI on both sides as
auto-combat plays it. "Lost" is the share of the army's fight value lost,
a defeat counting as all of it. The guards:

- weakest: a prize just worth guarding in a start zone (value 1600, ring
  0), `loot`, tame creatures (a start's own area);
- mine: an Ore Pit a day or two out (value 1800, ring 1), any creature;
- Marvel: the Legendary class at ring 2, tier 6 (tier 5 before);
- the week 1 purchase: a week's growth of the faction's tiers 1 and 2,
  what every ECONOMY 8.2 path buys on days 1 and 2 (about 1700 gold,
  2000-2500 fight value).

| Matchup                   | Army FV | Before: guard FV |  Win | Lost | After: guard FV |  Win | Lost | Target                  |
| ------------------------- | ------: | ---------------: | ---: | ---: | --------------: | ---: | ---: | ----------------------- |
| Start against the weakest |    1793 |              952 | 100% |   0% |            2477 |  88% |  37% | narrow win, losses: yes |
| Start + week 1 buy, mine  |    4071 |             1379 | 100% |   0% |            3569 | 100% |  26% | win with losses: yes    |
| Start alone, mine         |    1793 |             1379 | 100% |   6% |            3569 |  13% |  96% | loss or pyrrhic: yes    |
| Week 6 army, Marvel       |  47,050 |  36,587 (tier 5) | 100% |  13% | 66,573 (tier 6) |  75% |  51% | costly win at best: yes |

Before: 36 battles a row (three seeds per class); after: 24 (two seeds).
The after guards were measured with the toughening sized from the prize's
value; the final rule sizes it from the guard's own fight value (equal
guards stay equal across starts), which moves these guards by 2% or less.

Spread by class (after, lost): against the weakest guard from 9% (the
Weatherwitch) and 17-19% (the Lost World, the Warlord) to 47-69% (the
Restless) and all of it for the Confectioner (both seeds lost); against
the mine with a purchase from 9-12% (the Lost World) to 38-42% (the
Deepforge, the Revenant). The creature drawn matters as much as the
class: in the sweep 58 Jellyfish (2610) beat nine classes of twelve, 31
Drowned Sailors (3224) only five. Against the Marvel the might heroes
with shooters win cheaply (the Knight-errant losing 8%, the Warlord 24%),
the Enchanter and the Mortician lose: a Marvel at week 6 needs the right
army, or a later one.

Tried on the way (the same harness):

| Variant                                                | Weakest    | Start + buy, mine | Start, mine | Marvel     |
| ------------------------------------------------------ | ---------- | ----------------- | ----------- | ---------- |
| loot 2.4 / 0.6, mine 2.8, Legendary 17 weeks (36 each) | 100% / 23% | 100% / 22%        | 11% / 96%   | 89% / 42%  |
| Sweep, start army against a tame guard of 2000 (12)    | 100% / 16% |                   |             |            |
| ... of 2600 (12)                                       | 25% / 85%  |                   |             |            |
| ... of 3200 (12)                                       | 58% / 69%  |                   |             |            |
| Sweep, week 6 army against tier 6 of 45,000 (12)       |            |                   |             | 100% / 18% |
| ... of 55,000 (12)                                     |            |                   |             | 92% / 40%  |
| ... of 65,000 (12)                                     |            |                   |             | 50% / 70%  |

The first variant left the weakest guard a sure win and the Marvel an 89%
one; 2.6 and 19 weeks move both into their targets.

### 16.4 The adventure AI

Its thresholds are unchanged (src/core/ai/strength.ts,
adventure-ai.ts): below a strength ratio of 0.8 a fight is hopeless and
never simulated, so it does not attack hopeless stacks; between 0.8 and 6
it simulates the real battle (twice when won) and takes a neutral fight
only when it wins losing at most 30% of the main hero's army (12% for a
secondary hero; times the difficulty's `lossScale`, 1-1.3), and the
prize, experience and exploration are worth more than the losses at 1.6
gold a fight value point. Its oracle's verdicts on the stacks within a
day of home, 12 or 13 a map (M maps, seeds 1-4, a Humans AI hero, no
game run):

| AI army                    | Won  | Within its 30% loss bound |
| -------------------------- | ---- | ------------------------- |
| Starting army alone        | 1-4  | 0-2                       |
| Plus one week of tiers 1-3 | 9-12 | 9-12 (69-92%)             |

So it does not attack what it cannot take, takes a few tame guards on
day 1 and most of the stacks near home once it has recruited, and waits
a few days for the rest (a ghoul stack costing it 33% stays until the
next recruits). It still expands, a little later than before, and pays
for it in troops as the player does. The stacks over 20000 stay out of
reach of three weeks of tiers 1-3. tests/core/ai/guard-curve.test.ts
said more than 80% of the near stacks fall within the loss bound; it now
asks that more than 80% are won and more than 65% within the bound. No AI
games were run (none authorised).

### 16.5 What it moves

- Every random map's and named map's guard strengths (named maps' bases,
  their fingerprints of the generated base, are unchanged: the toughening
  runs after the edits; their built fingerprints are re-pinned).
- The economy's week 1 XP estimate (ECONOMY 8.2: "six guards and a
  chest") assumed guards a starting army takes freely; with attrition a
  week 1 hero fights fewer of them. Not recomputed here (a simulation).
- The start's own free mines and loot (below FREE_VALUE) stay free.
- Named maps' fairness of the guards near home: with every guard on a
  floor, the strength near a start follows the number of stacks within
  two days. The Tenfold Shore's starts have 27, 26 and 37 (ratio 0.70),
  the Ninefold Landfall's 32, 38 and 50 (0.74), the Hourglass Marches'
  48, 38 and 38 (0.80); the other three are 0.89-0.95. The test's bound
  went from 0.85 to 0.68; evening those maps' stacks is left to map edits.

### 16.6 How the runs were made

468 battles in all (the commands below, and 12 timing the harness), no
whole-game or AI-against-AI runs:

```text
node tests/sim/run.mjs ./tests/sim/attrition.ts --seeds 3 --before       # before (code before this round), 144
node tests/sim/run.mjs ./tests/sim/attrition.ts --mode sweep --army start --fv 2000,2600,3200 --seeds 1   # 36
node tests/sim/run.mjs ./tests/sim/attrition.ts --mode sweep --army week6 --wild --tier 6 --fv 45000,55000,65000 --seeds 1   # 36
node tests/sim/run.mjs ./tests/sim/attrition.ts --seeds 3                # first variant, 144
node tests/sim/run.mjs ./tests/sim/attrition.ts --seeds 2                # after, 96
```

`--before` leaves the toughening out but keeps the Legendary class as it
is in the code, so the "before" column was run on the code before this
round, and the first variant on its own numbers.

## 17. Deeper creature tiers (bzc.253)

The user: "the strength progression of creature tiers is too shallow.
Dragons, titans have 300hp in heroes. Phoenix has 100 hp. here all tier 6
creatures hover around 150. Make them stronger overall and also more
varied. They shouldn't be exactly matched. It's good if some are super
strong and correspondingly expensive and slower breeding." Tier 6 ran from
107 to 170 health (fight value 1301-1729), tier 5 from 60 to 100, every
tier 6 grew one a week for 2200-2400 gold and an essence or two ore.

### 17.1 Who is who

Each faction's tier 6 has a character; tier 6 now runs from 140 to 320
health and from 1476 to 3880 fight value:

| Tier 6            | Faction    | Character                                                                                                                          | Health | Grows a week |
| ----------------- | ---------- | ---------------------------------------------------------------------------------------------------------------------------------- | -----: | -----------: |
| T-Rex             | Lost World | **The heavyweight**: the strongest creature in the game, the dearest (6000 gold, 4 essence)                                        |    320 |          0.5 |
| Rock Candy Dragon | Candy      | **Heavyweight flier**, the Heroes dragon: Speed 8, flies, Crystal Breath                                                           |    300 |          0.5 |
| Dragonslayer      | Realm      | **The elite**: a mid-weight that answers every blow (Stand Fast)                                                                   |    210 |            1 |
| Orc Warboss       | Horde      | **The cheap bruiser**: a mid-weight at the best fight value per gold of the tier 6s                                                |    200 |            1 |
| Ironclad          | Deepforge  | **The fortress gun**: a mid-weight shooter, Defense 17, Speed 4                                                                    |    190 |            1 |
| Late King         | Restless   | **Light and fast**, the Heroes phoenix: the cheapest tier 6 (2100 gold, 1 essence), Speed 8, 1.5 a week; Royal Dread is his weight |    140 |          1.5 |

The neutrals follow: the Beanstalk Giant is a heavyweight (300 health, the
Heroes titan), the Kraken a heavy sea monster (260). Tier 5 stretches from
65 (the Vampire, light and fast) to 130 (the Steam Tank and the Tin Titan,
the heavies); the Steam Tank grows 1.5 a week. Tier 4 goes up about 10%.

### 17.2 Half growths

Growth may now be a half (`CreatureDef.growth`). A dwelling's remainder
counts quarter creatures (`weeklyGrowth` in src/core/game/progression.ts):
each week adds 4 x growth quarters (6 x growth with the +50% Keystone), a
creature per 4. So a growth of 0.5 is one every two weeks, 1.5 is one then
two, and with the Keystone 0.5 becomes 0.75 (0, 1, 1, 1) and 1.5 becomes
2.25. Whole growths are as before, with the Keystone too (the old half
remainder 1 is now 2 quarters; a save from before keeps a quarter less at
most). A dwelling stocks at least one creature the day it is built
(`builtStock`), so the T-Rex and the Dragon are bought at once and the
next comes two weeks later. The town says it in words (`growthText`):
"+1 every 2 weeks", "+1-2 a week".

### 17.3 Old and new

Prices keep each creature's fight value per gold-equivalent (wood 100, ore
150, essence 500, as `RESOURCE_UNIT_VALUE`) about where balance rounds 1-6
left it; the tier 6s pay a premium of about 5-10% for their weight, the
heavyweights the most. Fight value is the formula of GAME_DESIGN 8.2,
recomputed for every changed creature.

| Creature          | Tier | Health    | Attack  | Defense | Damage  | Speed | Growth  | Cost: old → new                                     | Fight value | FV per 1000 gold-eq. |
| ----------------- | ---: | --------- | ------- | ------- | ------- | ----- | ------- | --------------------------------------------------- | ----------- | -------------------- |
| Friar             |    4 | 37 → 41   | 7 → 8   | 8       | 10 → 11 | 5     | 4       | 400 → 450                                           | 337 → 382   | 843 → 849            |
| Gravecaller       |    4 | 28 → 31   | 10      | 9       | 11 → 12 | 5     | 4       | 400 → 440                                           | 342 → 376   | 855 → 855            |
| Boomshaman        |    4 | 33 → 37   | 10      | 7 → 8   | 7 → 8   | 5     | 4       | 400 → 470                                           | 281 → 327   | 703 → 696            |
| Sugarplum         |    4 | 36 → 40   | 9       | 10      | 11 → 12 | 6     | 4       | 400 → 440                                           | 388 → 427   | 970 → 970            |
| Mortar            |    4 | 41 → 45   | 10      | 8 → 9   | 6 → 7   | 4     | 4       | 420 → 490                                           | 373 → 433   | 888 → 884            |
| Shaman            |    4 | 36 → 40   | 9       | 9       | 9 → 10  | 5     | 4       | 400 → 440                                           | 342 → 380   | 855 → 864            |
| Knight            |    5 | 72 → 80   | 12 → 13 | 11 → 12 | 13 → 15 | 8     | 2       | 900 → 1070                                          | 658 → 779   | 731 → 728            |
| Vampire           |    5 | 60 → 65   | 10 → 11 | 10      | 17 → 18 | 8     | 2       | 1000 → 1100                                         | 639 → 701   | 639 → 637            |
| Ogre              |    5 | 74 → 85   | 11 → 12 | 10      | 19 → 22 | 5     | 2       | 1100 → 1300                                         | 769 → 908   | 699 → 698            |
| Gummy Bear        |    5 | 90 → 110  | 11      | 12 → 14 | 10 → 12 | 4     | 2       | 1000 → 1270                                         | 645 → 817   | 645 → 643            |
| Steam Tank        |    5 | 93 → 130  | 9 → 11  | 14 → 16 | 15 → 18 | 4     | 2 → 1.5 | 1000 + 1 ore → 1400 + 2 ore                         | 803 → 1137  | 698 → 669            |
| Triceratops       |    5 | 72 → 95   | 11 → 12 | 11 → 13 | 14 → 16 | 5     | 2       | 1000 → 1310                                         | 667 → 877   | 667 → 669            |
| Dragonslayer      |    6 | 153 → 210 | 14 → 17 | 13 → 16 | 35 → 38 | 6     | 1       | 2400 + 1 essence → 3200 + 2 essence                 | 1720 → 2367 | 593 → 564            |
| Late King         |    6 | 142 → 140 | 15 → 16 | 12      | 28 → 27 | 6 → 8 | 1 → 1.5 | 2200 + 1 essence → 2100 + 1 essence                 | 1482 → 1476 | 549 → 568            |
| Orc Warboss       |    6 | 161 → 200 | 15 → 16 | 11 → 12 | 34 → 38 | 6     | 1       | 2300 + 2 ore → 3000 + 2 ore                         | 1702 → 2092 | 655 → 634            |
| Rock Candy Dragon |    6 | 167 → 300 | 14 → 19 | 13 → 17 | 31 → 55 | 7 → 8 | 1 → 0.5 | 2300 + 1 essence → 5000 + 3 essence                 | 1691 → 3597 | 604 → 553            |
| Ironclad          |    6 | 107 → 190 | 11 → 13 | 14 → 17 | 20 → 24 | 4     | 1       | 1600 + 2 ore + 1 essence → 3200 + 3 ore + 1 essence | 1301 → 2110 | 542 → 508            |
| T-Rex             |    6 | 144 → 320 | 14 → 20 | 11 → 16 | 30 → 60 | 7     | 1 → 0.5 | 2300 + 1 essence → 6000 + 4 essence                 | 1479 → 3880 | 528 → 485            |
| Prize Pumpkin     |    5 | 85 → 90   | 12      | 12      | 14 → 15 | 4     | -       | -                                                   | 759 → 808   | -                    |
| Rime Walrus       |    5 | 95 → 115  | 13 → 14 | 13 → 14 | 15 → 17 | 4     | -       | -                                                   | 868 → 1061  | -                    |
| Sea Serpent       |    5 | 95 → 110  | 14 → 15 | 11 → 12 | 16 → 18 | 7     | -       | -                                                   | 877 → 1046  | -                    |
| Tin Titan         |    5 | 100 → 130 | 14 → 15 | 14 → 16 | 14 → 17 | 4     | -       | -                                                   | 898 → 1199  | -                    |
| Kraken            |    6 | 170 → 260 | 17 → 19 | 15 → 17 | 26 → 42 | 5     | -       | -                                                   | 1729 → 2926 | -                    |
| Beanstalk Giant   |    6 | 160 → 300 | 17 → 20 | 14 → 16 | 28 → 50 | 5     | -       | -                                                   | 1707 → 3429 | -                    |

A week of the tier 6 dwelling (fight value / gold-equivalent): the T-Rex
1940 / 4000, the Dragon 1799 / 3250, the Dragonslayer 2367 / 4200, the
Warboss 2092 / 3300, the Ironclad 2110 / 4150, the Late King 2214 / 3900
(all 1301-1720 for 2400-2900 before). The heavyweights give the least
fight value a week, in the fewest and strongest creatures.

A week of all six dwellings (CREATURES_V3 weeks; gold, ore, essence, fight
value):

| Faction    | Before                 | After                    |
| ---------- | ---------------------- | ------------------------ |
| Realm      | 8823 g, 1 e; 8083      | 10,163 g, 2 e; 9152      |
| Restless   | 8975 g, 1 e; 7582      | 10,285 g, 1.5 e; 8574    |
| Horde      | 9300 g, 2 o; 8008      | 10,680 g, 2 o; 8860      |
| Candy      | 9065 g, 1 e; 7808      | 9965 g, 1.5 e; 8416      |
| Deepforge  | 8471 g, 4 o, 1 e; 7667 | 10,451 g, 6 o, 1 e; 8816 |
| Lost World | 9035 g, 1 e; 7351      | 10,515 g, 2 e; 8384      |

Section 14.1's "Tiers 1-5" and "All six" rows are now about 6963-7680 and
9965-10,680 gold: a player who recruits everything banks about 1300-1700
gold a week less than 14.1 says, so the tier 6 dwelling comes a day or two
later for the saver (14.3), and the first T-Rex or Dragon costs 6000 or
5000 gold on top of it. The dwellings' own prices (section 14) are
unchanged: the heavyweights already pay in slower growth and their
creatures' price, and a dearer Lair or Grotto would push them a further
week back.

### 17.4 What else moved to keep the rest

- **Recruit weeks and guard classes**: unchanged. A recruit week is tiers
  1-3 only (`recruitWeek`, 3468), so every class keeps its fight value; a
  guard of tier 5 or 6 holds fewer, stronger creatures for the same fight
  value (a Legendary guard of T-Rexes about 20, of Late Kings about 53).
- **Starting armies**: the casters' classes carry one or two tier 4s,
  stronger now, so each has one tier 1 creature fewer (Enchanter 8 Squires,
  Mortician 9 Skeletons, Weatherwitch 11 Goblins, Confectioner 7
  Gingerbread Men, Artificer 11 Tinkers, Beastcaller 12 Cavemen): every
  class stays at 1764-1834 fight value (16.2's 1766-1826).
- **The Warlord's Hold**: 3 Warbosses and 7 Ogres (4 and 8), 29,600 fight
  value (29,928).
- **Named maps' hand-drawn guards** keep their fight value: counts of the
  changed creatures and of the tier 5 and 6 stand-ins scaled by old over
  new (the Keepers' Toll's passes 10 Tin Titans for 13; the Odd
  Cufflink's 3 T-Rexes for 7; the Hold's strait 5 Krakens for 8; tier 6
  stand-ins x 0.64, tier 5 x 0.86). The generated bases do not move: no
  object moves, 59 generated guards draw another creature or count, and
  the fingerprints are re-pinned.
- **The tier 4 strays** (Troll, Sexton, Lagoon Lurker, Fire-Eater,
  Hammerhead) are unchanged. The generator picks guards by fight value
  (a count of 5-50, the roster in fight value order), and moving the
  Sexton past 430 or the Fire-Eater past the Sexton re-rolls every named
  map's objects. They stay 388-469, still a little above the factions'
  tier 4s (327-433).
- **Worked examples**: the battle tests of FACTION_LOST_WORLD 5-6 run on
  the numbers before this round (`pinnedLostWorld` in
  tests/core/battle/pinned-stats.ts), as the older factions' examples do
  with `pinned`.

### 17.5 Measured

`tests/sim/attrition.ts` (the battle-only harness of sections 16 and 18,
guards as five or six stacks, the Legendary class at 23 weeks), on main
with bzc.252 against this round. The Marvel: a week 6 army (a seeded
55,000 gold army under a level 14 hero) against a Legendary guard of tier 6,
36 battles a seed range:

| Seeds | bzc.252 (18.3): win / lost | Now: guard drawn                           | Now: army FV | Now: guard FV | Now: win / lost |
| ----- | -------------------------: | ------------------------------------------ | -----------: | ------------: | --------------: |
| 1000  |                  72% / 51% | 23 Beanstalk Giants x 2, 33 Dragonslayers  |       46,749 |        78,615 |       72% / 54% |
| 2000  |                  61% / 64% | 33 Dragonslayers, 23 Giants, 53 Late Kings |       47,497 |        78,402 |       58% / 65% |
| 3000  |                  61% / 59% | 20 T-Rexes, 38 Warbosses, 23 Giants        |       48,701 |        78,654 |       64% / 60% |
| All   |                  65% / 58% |                                            |              |               |       65% / 60% |

The target holds (a costly win at best, about two in three, losing well
over half the army); no guard class needed retuning. The guard is a
Legendary class's fight value whatever its creatures, so it is as strong
as before in fewer, bigger creatures (20 T-Rexes or 53 Late Kings where about
47 of the old tier 6s would stand). The week 6 army, bought at the new prices, is worth
about what it was (46,500-48,700 against 47,050 in 16.3): fight value per
gold held. Spread by class as in 16.3 and 18.3: the might heroes with
shooters win cheaply (the Chieftain 14-16%, the Warlord 17-26%), the
Enchanter, Mortician and Artificer mostly lose.

The other matchups hardly touch tiers 4-6 (seeds 1000, 36 battles each;
main's in 18.3): the start against the weakest 92% / 45% (86% / 46%),
start and a week 1 buy on a mine 100% / 19% (100% / 19%), the start alone
on a mine 14% / 94% (14% / 94%).

Before bzc.252 merged (three stacks, 19 weeks), the same harness on this
round gave the Marvel 71% / 53% over two seeds (16.3: 75% / 51%).

```text
node tests/sim/run.mjs ./tests/sim/attrition.ts --matchups marvel --seeds 3 --from 1000   # 36 each
node tests/sim/run.mjs ./tests/sim/attrition.ts --matchups marvel --seeds 3 --from 2000
node tests/sim/run.mjs ./tests/sim/attrition.ts --matchups marvel --seeds 3 --from 3000
node tests/sim/run.mjs ./tests/sim/attrition.ts --from 1000 --matchups weakest,mine-bought,mine-alone   # 108
node tests/sim/run.mjs ./tests/sim/attrition.ts --matchups marvel --seeds 2   # before bzc.252, 24
```

240 battles in all, no whole-game or AI-against-AI runs.

### 17.6 Not done

- No faction balance run (sections 10-12's report, a simulation): fight
  value per gold is kept, but one 320-health T-Rex is not two 160-health
  ones in a battle (a heavyweight stack is fewer, slower to lose and
  harder to finish), so the late-game cells may move. A follow-up bead
  should re-run the report with the deeper tiers.
- CREATURES_V3 13 and ECONOMY 8.2-8.3 keep the numbers they were written
  with, as history; the FACTION documents' section 4, CONTENT_CREATURES,
  NAVAL 4.1, GAME_DESIGN 8.1 and 8.4 and ECONOMY 8.1 have the new ones.
- The AI buys the heavyweights as any tier 6 (from the top tier down); it
  does not yet plan around one every two weeks.

## 18. Guards fight as five or six stacks (bzc.252)

The user: "the guardians should be divided into five or six stacks in
battle, whatever fits."

### 18.1 The rule

- **A map guard** (one creature type, `splitNeutralStack`,
  src/core/game/progression.ts) of n creatures fights as five stacks, six
  from n = 24 (`NEUTRAL_SIX_STACKS_FROM`), n stacks of one below five;
  sizes as equal as possible, larger first: 12 is 3, 3, 2, 2, 2; 41 is 7,
  7, 7, 7, 7, 6. Three stacks before.
- **A site's guard** (a bank's, vault's or sealed box's keepers,
  `splitSiteGuard`) of fewer than five stacks splits its biggest stacks
  (by creatures a part; a tie goes to the stack split less; never below
  one creature a part) until it fights as five; each guard stack's parts
  stand together. A guard of five stacks or more fights as it is. After a
  lost fight the survivors join their own guard stack again, so a bank's
  card still shows its guard as stored.
- Everything that predicts a guard fight goes through the same battle
  setup (`battleSetup`): the adventure AI's oracle
  (src/core/ai/strength.ts), auto-combat, the pre-battle screen ("The 10
  Goblins fight as 5 stacks: 2, 2, 2, 2 and 2.") and the simulation
  harnesses (tests/sim/armies.ts `buildGuard` now deploys by
  `splitNeutralStack` too). Fight value odds (the map's "likely victory")
  do not depend on the split.

### 18.2 What the split did, and the retune

Split five or six ways, a guard of the same fight value bites much less:
its small stacks die whole to single blows and draw a retaliation each.
On the section 16 harness (36 battles a row, seeds 1000-1002), the same
guards before and after the split alone:

| Matchup                   | Guard FV | Three stacks: win / lost | Five or six: win / lost |
| ------------------------- | -------: | -----------------------: | ----------------------: |
| Start against the weakest |     2473 |                89% / 37% |              100% / 14% |
| Start + week 1 buy, mine  |     3740 |               100% / 26% |              100% / 16% |
| Start alone, mine         |     3740 |                0% / 100% |               36% / 86% |
| Week 6 army, Marvel       |   66,742 |                67% / 57% |              100% / 30% |

The weakest guard became a sure win and the Marvel a cheap one: three of
four targets were off. The attrition factors and the Legendary class
were raised by about a fifth (src/data/guardClasses.ts):

| Holding / class | Factor before | Floor before (weeks) | Factor now | Floor now (weeks) |
| --------------- | ------------: | -------------------: | ---------: | ----------------: |
| `loot`          |           2.6 |                 0.65 |        3.2 |               0.8 |
| `mine`          |             3 |                    1 |        3.4 |              1.15 |
| `treasure`      |           3.2 |                  1.2 |        3.7 |               1.4 |
| Legendary       |      19 weeks |                      |   23 weeks |                   |

`treasure` was not measured (no matchup holds it); it moved with the
others to keep loot < mine < treasure. The middle classes (rich,
valuable, strong, great) were not retuned: they are bead bzc.250's.

### 18.3 Measured

Main (three stacks, the old factors) against this round (five or six
stacks, the new factors), the four matchups over three seed ranges (36
battles a cell, 108 a row in all):

| Matchup                   | Main: 1000 / 2000 / 3000 (win / lost) | Now: 1000 / 2000 / 3000 (win / lost) | Main, all  | Now, all  | Target                  |
| ------------------------- | ------------------------------------- | ------------------------------------ | ---------- | --------- | ----------------------- |
| Start against the weakest | 89/37, 58/72, 67/60                   | 97/29, 64/68, 78/59                  | 71% / 56%  | 80% / 52% | narrow win, losses: yes |
| Start + week 1 buy, mine  | 100/26, 100/30, 100/24                | 100/19, 97/37, 100/29                | 100% / 27% | 99% / 28% | win with losses: yes    |
| Start alone, mine         | 0/100, 6/97, 8/97                     | 14/94, 8/95, 8/97                    | 5% / 98%   | 10% / 95% | loss or pyrrhic: yes    |
| Week 6 army, Marvel       | 67/57, 67/59, 61/58                   | 72/51, 61/64, 61/59                  | 65% / 58%  | 65% / 58% | costly win at best: yes |

Guard fight values now (seeds 1000-1002): the weakest about 3050 (2473
before), a mine about 4200 (3740), a Marvel about 80,400 (66,742), about
1.7 times a week 6 army. The creature drawn still matters more than the
class (the weakest guard ranges from 64% to 97% wins by seed range).

With bzc.251 merged (no sea-only creature guards land) only the weakest
guard on seeds 1000 moved, to 86% / 46% (a different creature drawn);
over all three ranges: weakest 76% / 58%, start + buy on a mine 99% / 29%,
start alone on a mine 9% / 96%, Marvel 65% / 57%.

### 18.4 What it moves

- Every random and named map's guard creatures, counts and fight values
  (nothing placed moves; named maps' bases are unchanged, their built
  fingerprints and the Water None pins are re-pinned). A guard a named map
  states by tier and count that passes 60 moves up a tier, and the
  creature drawn there may stand above its tier's mean: the named maps'
  guard-to-prize bound allows 1.3 times the toughened guard (1.2 before;
  The Quartered Crown's ore mine guard is 37 Orc Brutes, 8399, against 60
  Bog Leeches before).
- tests/core/ai/guard-curve.test.ts (the adventure AI's verdicts near
  home) still holds unchanged.
- A bank's or vault's guard lost to keeps its stored stacks; its survivors
  are summed back per stack.

### 18.5 How the runs were made

1656 battles in all, no whole-game or AI-against-AI runs: the section 16
report (`--mode report`, 144 battles) on main, after the split alone, for
the first variant (loot 3.1, mine 3.6, treasure 3.8, Legendary 23: weakest
100% / 28%, too easy) and for the final numbers with `--from 1000`, `2000`
and `3000` (main's harness run from an export of main); a weakest-only run
of loot 3.3 (89% / 39%; 47% / 79% on seeds 2000, too hard); and two
sweeps (start army against tame guards of 2500-3700, week 6 army against
tier 6 of 66,000-95,000) to find the scale:

```text
node tests/sim/run.mjs ./tests/sim/attrition.ts --from 1000              # 144 each
node tests/sim/run.mjs ./tests/sim/attrition.ts --from 2000
node tests/sim/run.mjs ./tests/sim/attrition.ts --from 3000
node tests/sim/run.mjs ./tests/sim/attrition.ts --mode sweep --army start --fv 2500,2800,3100,3400,3700 --seeds 3   # 180
node tests/sim/run.mjs ./tests/sim/attrition.ts --mode sweep --army week6 --wild --tier 6 --fv 66000,75000,85000,95000 --seeds 3   # 144
```

## 19. The middle guard classes against week 2-5 armies (bzc.250)

Sections 16 and 18 measured the weakest guard, a mine's and a Marvel's;
the classes between (rich, valuable, strong, great: `PRIZE_GUARD_CLASSES`
in src/data/guardClasses.ts) were last checked by bead bzc.181
(MAP_COMPOSITION 11.1), against three stacks, the old creatures and armies
built by hand. The user's rule for every guard, from the attrition round:
"attrition is the key mechanic in the game".

### 19.1 Targets and armies

Each middle class is meant for a week, as MAP_COMPOSITION 11.1's "who
takes it" has it: rich week 2, valuable week 3, strong week 4, great
week 5 (`CLASS_WEEK` in tests/sim/attrition.ts). A class meant for week N:

- a week N army beats it with real losses, about 20-50% of its fight value;
- a week N - 1 army loses to it or is mauled (most of its army lost);
- a week N + 1 army takes it cheaply.

A **week N army** (`week1` to `week5`, tests/sim/attrition.ts) is the army
on day 4 of week N, the middle of the week: the hero class's starting army
and every creature the dwelling ledger's normal player (section 14.3,
tests/sim/dwelling-ledger.ts `ledgerRecruits`: one building a day,
recruits all it can afford from the top tier down, 3000 gold a week for the
rest of the town) has bought by then at current prices, no losses carried.
Its hero is the class's, at the middle of the week on ECONOMY 9's XP
estimate (levels 2, 5, 7, 10 and 12 for weeks 1-5), with the early stage's
kit, the mid stage's from week 4. Week 6 is section 16's (a 55,000 gold
army under a level 14 hero).

| Army   | Recruits (the Realm; the others alike) | Fight value | MAP_COMPOSITION 11.1 |
| ------ | -------------------------------------- | ----------: | -------------------: |
| Week 1 | tiers 1-3 (14, 9, 7)                   |        5210 |                    - |
| Week 2 | tiers 1-3 (28, 18, 14), 3 tier 4       |        9576 |                 8200 |
| Week 3 | tiers 1-3 (42, 27, 21), 8 tier 4, 1 t5 |      15,428 |               11,400 |
| Week 4 | tiers 1-3 (56, 36, 28), 12 t4, 4 t5    |      23,405 |               21,500 |
| Week 5 | tiers 1-3 (70, 45, 35), 16 t4, 6 t5    |      30,113 |               31,000 |
| Week 6 | section 16's seeded 55,000 gold army   |      47,600 |                    - |

The guard is the map's: the generator's stack for a prize in the middle of
the class's value band at ring 2, raised to the class with its own jitter
kept (gen/fortify.ts), not toughened (a classed guard keeps its class's
strength, guard-roll.ts), drawn as any creature of its tier and deployed as
five or six stacks. The battle AI plays both sides.

### 19.2 Measured, and the retune

Before (the classes' old weeks) and now, 72 battles a cell (six seeds for
each of the twelve hero classes) on seeds 1000-1005; now also on seeds
2000-2005, in brackets. Win % / share of the army's fight value lost (a
defeat loses it all):

| Class    | Weeks: before, now | Meant for | Guard FV: before, now   | Week N - 1               | Week N                    | Week N + 1                |
| -------- | -----------------: | --------- | ----------------------- | ------------------------ | ------------------------- | ------------------------- |
| rich     |             3, 3.8 | week 2    | 9204, 11,724 (13,216)   | 40/85; now 1/100 (1/100) | 100/15; now 99/31 (99/20) | 100/5; now 100/10 (100/3) |
| valuable |           4.5, 5.8 | week 3    | 15,757, 20,291 (20,892) | 74/56; now 32/86 (26/85) | 99/14; now 94/29 (93/32)  | 100/4; now 100/7 (100/8)  |
| strong   |      8 (unchanged) | week 4    | 27,187 (27,429)         | 29/87 (40/76)            | 92/31 (100/18)            | 100/10 (100/6)            |
| great    |            9.5, 12 | week 5    | 32,862, 41,744 (41,161) | 88/38; now 54/69 (51/70) | 100/17; now 86/34 (96/32) | 100/5; now 100/10 (100/6) |

- **Rich** was a near-free win for its week (15% lost) and **valuable** a
  cheap one (14%): both below the band. Rich rises to 3.8 recruit weeks
  (about 13,200 at ring 2) and valuable to 5.8 (about 20,100): their week
  now loses 20-32%, the week before loses outright or is mauled.
- **Strong** holds as it is: its week loses 18-31%, the week before wins
  29-40% of its fights and loses three quarters of its army or more.
- **Great** sat barely above strong (9.5 weeks against 8): a week 4 army
  took it 88% of the time losing 38%, and its own week lost 17%. At 12
  weeks (about 41,600) week 4 wins about half its fights and loses about
  70%; week 5 wins 86-96% and loses a third.
- The classes keep their order, and their spacing grows with the armies:
  rich 3.8, valuable 5.8, strong 8, great 12, legendary 23 recruit weeks.

Trials on the way (seeds 1000, the first pass's hero levels, 19.5): rich
3.6 cost week 2 24%, rich 4 33%; valuable 5.5 cost week 3 26%, 6.2 36%
(week 2 then won 18%); great 11 left week 4 a 65% win losing 64%, great
12 a 47% one losing 75%.

The creature drawn still matters as much as the class: the rich guard is
anything from 38 Gumshoes (shooters, thinned to three quarters) to 68
Men-at-arms, the great one from 12 Beanstalk Giants to 60 Vampires. Spread
by hero class as in sections 16-18: at its own week the Chieftain, the
Warlord and the Knight-errant lose about a tenth, the Artificer and the
Mortician half or more (and lose a third to a half of their fights against
the valuable, strong and great classes).

**The cap below the classes stays.** A toughened guard below every class
grew no stronger than the rich class at its ring (`ATTRITION_CAP`). With
rich at 3.8 weeks that cap would have risen too, and with it every large
unclassed treasure guard, such as a named map's stated guards near a start,
kept as balanced (the Keepers' Toll's Leaky Bucket guard would have gone
from 22 tier 3 creatures to 31 tier 4). The cap is now its own number,
`ATTRITION_CAP_WEEKS` = 3 (the rich class's old strength;
`attritionCapFv`), so the guards sections 16 and 18 measured are
unchanged and still stand below every class. A way's guard (`WAY_CAP`) is
classed and rises with rich.

Passes and straits (`PASS_GUARD_CLASSES`) and banks (`BANK_GUARD_CLASSES`)
keep their own weeks; they were not measured here (a bank's guard is
several creatures led by a champion; a pass guards nothing). The banks'
table shares the prize classes' old numbers (3, 4.5, 8, 9.5): a follow-up
should measure them against the same armies.

### 19.3 What it moves

- Every random map's classed guards beyond two days of a start (3-79 a
  map on the pinned S, M and L seeds) and every named map's (6-39): only
  their creatures, counts and fight values. Nothing placed moved, the
  ground and the object counts hold, no named map's base moved and every
  named map's edits still apply; the built fingerprints are re-pinned
  (tests/core/map/named.test.ts, naval-gen.test.ts).
- A Grand artifact lies behind at least the valuable class, now 5.8
  recruit weeks (CONTENT_ARTIFACTS 9, MAP_COMPOSITION 17).
- tests/core/ai/guard-curve.test.ts holds: the stacks near home are the
  starts' own and below the classes; the strongest grew.
- XP: a classed guard pays more as it is bigger: rich about 1250-1550 XP,
  valuable 1900-2100, strong 2700-3250, great about 4250.

### 19.4 Week 1 XP (ECONOMY 9)

ECONOMY 9 estimated about 1900 XP in week 1, "six guards and a chest", of
guards a starting army took freely (75-150 XP each, and the chest's 750).
Under attrition the guards near home are bigger and cost troops. The
harness's experience (the guard's health: all of it dies in a win), 36
battles a seed range, seeds 1000, 2000 and 3000:

| Guard (section 16)         | Fight value | XP a win: by range, mean |
| -------------------------- | ----------: | ------------------------ |
| The weakest, a start's own |   3030-3070 | 370-550, 445             |
| A mine a day or two out    |   3800-4200 | 425-457, 445             |

A week 1 army (5210 fight value on day 4) loses about 20-45% to each such
guard, about 1000-1500 fight value, and the week's recruits are worth
about 3400: they pay for three or four fights. So a main hero earns about
**1800 XP from guards in week 1** (four guards of about 450 XP), or 2550
taking the chest as XP (ECONOMY 8.2's paths take it as gold): fewer fights
than "six guards", each worth more. It still reaches level 4 (1800 XP) by
the end of week 1, so ECONOMY 9's table and levels hold. Week 2 on the
same footing (a rich guard, about 1400 XP, and two or three near ones)
gives 2300-2800 against the table's 2900, and week 3 (a valuable guard,
about 2000, a rich one and a near one) about 3900 against 4200: within the
estimate's precision, so the later rows stand.

The levels in that paragraph are of the curve before bead bzc.262. On bead
bzc.294's (1000 XP for level 2, 3400 for level 3, 6000 for level 4;
[ECONOMY.md section 9](ECONOMY.md#9-experience-curve)) and a chest of 1000
XP, the same 1800 XP from week 1's guards is level 2, and so is 2800
with one chest taken as XP. ECONOMY 9.4 has the pace by day at the guard
XP of section 21.

### 19.5 How the runs were made

5868 battles in all, no whole-game or AI-against-AI runs: the harness's new
`--mode classes` (a class at ring 2 against week N armies; `--class-weeks`
tries another strength), and section 16's report for the XP column:

```text
node tests/sim/run.mjs ./tests/sim/attrition.ts --mode classes --classes rich --weeks 1,2,3 --seeds 6 --from 1000 --class-weeks 3    # before, 216
node tests/sim/run.mjs ./tests/sim/attrition.ts --mode classes --classes valuable --weeks 2,3,4 --seeds 6 --from 1000 --class-weeks 4.5
node tests/sim/run.mjs ./tests/sim/attrition.ts --mode classes --classes great --weeks 4,5,6 --seeds 6 --from 1000 --class-weeks 9.5
node tests/sim/run.mjs ./tests/sim/attrition.ts --mode classes --classes rich --weeks 1,2,3 --seeds 6 --from 1000      # now; and --from 2000
node tests/sim/run.mjs ./tests/sim/attrition.ts --mode classes --classes valuable --weeks 2,3,4 --seeds 6 --from 1000
node tests/sim/run.mjs ./tests/sim/attrition.ts --mode classes --classes strong --weeks 3,4,5 --seeds 6 --from 1000
node tests/sim/run.mjs ./tests/sim/attrition.ts --mode classes --classes great --weeks 4,5,6 --seeds 6 --from 1000
node tests/sim/run.mjs ./tests/sim/attrition.ts --mode classes --classes rich --weeks 1,2 --seeds 6 --class-weeks 3.6  # trials: rich 4, valuable 5.5 and 6.2, great 11 and 12
node tests/sim/run.mjs ./tests/sim/attrition.ts --matchups weakest,mine-bought --seeds 3 --from 1000                   # XP; and 2000, 3000
```

A first pass (before, the trials and now on both seed ranges) ran with the
heroes a level or two lower (2, 4, 6, 8, 10); the tables above are the
second pass, at the final levels, which moved the cells by a few points
and changed no verdict. Section 16's matchups give what section 17.5 gave
(the weakest 92% / 45%, start and a week 1 buy on a mine 100% / 19%, seeds
1000): the harness builds their guards as before.

## 20. Round 7: deeper tiers, split guards and sieges (bzc.221)

The user: "Yes, run balance", after round 19 (bzc.253's deeper tiers,
section 17; bzc.252's guards in five or six stacks, section 18; the siege
battles of bzc.255 and bzc.256). Section 12's report on main (f31fb4d),
then fourteen creature prices, all faction-local: no stat, growth, rule,
battle AI or guard class changed. Section 17's roles hold: the T-Rex and
the Rock Candy Dragon keep their prices and half growths, the Late King
stays the cheapest and fastest tier 6 (he got cheaper), and the tier 6
health order is untouched. The adventure AI's siege multipliers are now
measured (20.5).

### 20.1 Before

Report, 20 seeds per ordered pairing (seeds 1000-1019, `--mode report
--seeds 20 --matrix`, one process per cell), out of 40-60% in bold:

| Stage | Heroes |  Realm | Restless | Horde |  Candy | Deepforge | Lost World | Att win |
| ----- | ------ | -----: | -------: | ----: | -----: | --------: | ---------: | ------: |
| early | full   |     50 |   **24** |    52 |     50 |        59 |     **66** |      52 |
| early | nobook |     54 |   **22** |    47 |     54 |        57 |     **65** |      51 |
| early | none   | **61** |   **18** |    44 |     55 |        54 |     **68** |      49 |
| mid   | full   |     44 |       42 |    49 |     60 |        42 |     **64** |      51 |
| mid   | nobook |     44 |       42 |    46 | **65** |    **39** |     **64** |      50 |
| mid   | none   | **32** |       42 |    48 | **67** |    **30** |     **81** |      44 |
| late  | full   |     50 |       46 |    48 |     54 |        44 |         57 |      55 |
| late  | nobook |     50 |       46 |    47 | **62** |    **38** |         58 |      52 |
| late  | none   | **30** |       60 |    41 | **69** |    **27** |     **74** |      49 |
| all   | pooled |     46 |   **38** |    47 | **60** |    **43** |     **66** |      50 |

21 of the 54 faction cells were outside 40-60% (round 6 left four, 12.4)
and 13 outside 35-65%; four factions' pooled rates were outside 45-55%.
Round 6's 40-seed "after" (12.4), for comparison: pooled 45 / 48 / 53 /
52 / 47 / 55. Pooled over the nine cells (360 battles a pairing), row
against column:

|            | Realm | Restless | Horde | Candy | Deepforge | Lost World |
| ---------- | ----: | -------: | ----: | ----: | --------: | ---------: |
| Realm      |     - |       66 |    43 |    37 |        48 |         37 |
| Restless   |    34 |        - |    41 |    33 |        54 |         27 |
| Horde      |    57 |       59 |     - |    35 |        55 |         28 |
| Candy      |    63 |       67 |    65 |     - |        50 |         53 |
| Deepforge  |    52 |       46 |    45 |    50 |         - |         25 |
| Lost World |    63 |       73 |    72 |    47 |        75 |          - |

What the deeper tiers did to the report's armies (`--mode tiers`; a
seeded army splits its budget by growth x price and spends a share that
cannot buy a whole creature on tier 1):

- **The Restless's early collapse (18-24%) was the harness.** At the early
  budget (8000 gold) the Late King (2500 gold-equivalent in the harness) is
  the one tier 6 a share can still buy: the early Restless army spent about
  a fifth of its gold on 0.7 Late Kings (590 fight value per 1000 gold
  against its tier 1's 1900) and fielded 8922 fight value, while every
  other faction's tier 6 share fell through to tier 1 (10,400-11,600). In a
  game no tier 6 dwelling stands in weeks 1-2 (14.3: day 21 at the
  earliest). The early stage now holds no tier 6 (`STAGES.early.maxTier`
  5, tests/sim/armies.ts: the share falls to tier 1 as it does for the
  others); only the Restless's and a few Horde armies changed. On this
  footing the early cells (full, nobook, none) are Realm 40 / 46 / 53,
  Restless 49 / 47 / 50, Horde 52 / 44 / 41, Candy 44 / 48 / 46, Deepforge
  56 / 54 / 49 and Lost World 60 / 60 / 61, and the pooled row 43 / 47 /
  46 / 57 / 42 / 64: the "before" the changes were measured against.
- **The Lost World and the Candy Kingdom gained from their heavyweights'
  prices.** A 7600-gold T-Rex or 6200-gold Dragon share seldom buys one in
  the middle game (0.8 and 0.9 a middle-game army), so it buys Cavemen (157
  a middle-game army, against 95-145 tier 1s elsewhere; each stack's Spear
  Toss opens the battle) and Gingerbread Men. The Lost World without
  heroes in the middle game won 81%.
- **The Deepforge and the Realm without heroes** fell further (27-39%):
  the Steam Tank and the Ironclad were the dearest tier 5 and tier 6 per
  fight value (669 and 508 per 1000 gold-equivalent, 17.3), and the Realm
  without heroes is round 6's leftover (12.9).

### 20.2 The changes

| What (`factionCreatures.ts`) | Was                           | Now  | Why                                                                                                                                                                  |
| ---------------------------- | ----------------------------- | ---- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Caveman                      | 40 gold                       | 44   | The Lost World (64% pooled, 81% mid without heroes): its tier 1 is the bulk of its army and every stack's Spear Toss opens the battle. 46 took its early game to 30% |
| Spitter                      | 115 gold                      | 125  | The same; its shots and Blinding Spit                                                                                                                                |
| Raptor                       | 220 gold                      | 250  | The same; the middle game (Pounce)                                                                                                                                   |
| Shaman                       | 440 gold                      | 470  | The same; the middle game without heroes (War Paint)                                                                                                                 |
| Triceratops                  | 1310 gold                     | 1450 | The same; the middle game. Fight value per 1000 gold 669 to 605                                                                                                      |
| Taffy Wrangler               | 210 gold                      | 230  | The Candy Kingdom (57% pooled, 62-69% mid and late without books or heroes); Lasso                                                                                   |
| Sugarplum                    | 440 gold                      | 470  | The same: the best tier 4 per gold (970 fight value per 1000, now 909)                                                                                               |
| Gummy Bear                   | 1270 gold                     | 1350 | The same; the middle and late game                                                                                                                                   |
| Late King                    | 2100 gold + 1 essence         | 1900 | The Restless in the middle game (42% in every cell); still the cheapest tier 6. 1700 (with a 38-gold Skeleton) took the late game without heroes to 71%              |
| Mortar                       | 490 gold                      | 470  | The Deepforge without heroes (27-39% mid and late)                                                                                                                   |
| Steam Tank                   | 1400 gold + 2 ore             | 1200 | The same: the dearest tier 5 per fight value (669 per 1000 gold-equivalent, now 758). 1250 with a 41-gold Tinker took the early game with heroes to 66%              |
| Ironclad                     | 3200 gold + 3 ore + 1 essence | 2600 | The same: the dearest tier 6 per fight value (508, now 594); still a mid-weight, at a mid-weight's price                                                             |
| Knight                       | 1070 gold                     | 1000 | The Realm without heroes late (30%)                                                                                                                                  |
| Dragonslayer                 | 3200 gold + 2 essence         | 3000 | The same; with the Knight, the Realm late without heroes went 30% to 38% alone                                                                                       |

A week of all six dwellings, gold: the Realm 9823 (was 10,163), the
Restless 9985 (10,285), the Horde 10,680 (unchanged), the Candy Kingdom
10,385 (9965), the Deepforge 9471 (10,451), the Lost World 11,271
(10,515); fight value unchanged. The Lost World's dearer week answers its
fight value on paper understating it (FACTION_LOST_WORLD 4: Spear Toss,
Pounce, Gore and Roar are outside the formula). FACTION_HUMANS 4,
FACTION_UNDEAD 4, FACTION_CANDY 4, FACTION_DWARVES 4, FACTION_LOST_WORLD 4
and ECONOMY 8.1 follow; CREATURES_V3 13 and 17.3 above keep their numbers
as history. Prices do not enter a guard's fight value, so no map moved.

### 20.3 The levers

`--tweak` with `--pairs` limited to the faction's ten pairings (the other
pairings from "before"), 20 seeds. The faction's own cells (early full,
nobook, none; mid; late) and its pooled rate; "old early stage" runs
still had the early tier 6:

| Variant                                                     | Faction    | Cells                      | Pooled |
| ----------------------------------------------------------- | ---------- | -------------------------- | -----: |
| Before (old early stage)                                    | Lost World | 66 65 68 64 64 81 57 58 74 |     66 |
| Caveman 46, Spitter 125, Raptor 250 (old early stage)       | Lost World | 45 51 45 57 58 63 54 52 50 |     53 |
| Before                                                      | Lost World | 60 60 61 64 64 81 57 58 74 |     64 |
| Caveman 46, Spitter 125, Raptor 250, Triceratops 1400       | Lost World | 40 46 30 56 57 62 52 53 53 |     50 |
| Before (old early stage)                                    | Candy      | 50 54 55 60 65 67 54 62 69 |     60 |
| Gingerbread Man 48, Taffy Wrangler 230 (old early stage)    | Candy      | 39 38 42 56 58 57 52 56 58 |     51 |
| Before                                                      | Candy      | 44 48 46 60 65 67 54 62 69 |     57 |
| Gingerbread Man 46, Taffy Wrangler 230, Gummy Bear 1350     | Candy      | 34 40 36 56 57 58 47 56 54 |     49 |
| Before (old early stage)                                    | Restless   | 24 22 18 42 42 42 46 46 60 |     38 |
| Late King 1700, Skeleton 38 (old early stage)               | Restless   | 29 30 18 52 46 55 52 51 71 |     45 |
| Before                                                      | Restless   | 49 47 50 42 42 42 46 46 60 |     47 |
| Late King 1900                                              | Restless   | 48 43 45 48 46 44 48 48 62 |     48 |
| Before                                                      | Deepforge  | 56 54 49 42 39 30 44 38 27 |     42 |
| Tinker 41, Steam Tank 1250, Ironclad 2800 (old early stage) | Deepforge  | 66 58 58 46 42 44 48 42 36 |     49 |
| Tinker 43, Mortar 470, Steam Tank 1250, Ironclad 2800       | Deepforge  | 62 56 53 46 42 42 48 40 35 |     47 |
| Before                                                      | Realm      | 40 46 53 44 44 32 50 50 30 |     43 |
| Knight 1000, Dragonslayer 3000                              | Realm      | 40 46 48 42 49 32 52 50 38 |     44 |

Then two packages over every pairing: **P1**, the committed prices, and
**P2**, P1 with the Caveman 43, the Triceratops 1500, the Gummy Bear 1400,
the Late King 2000 and the Man-at-Arms 190. P2 left the same cells out
(the Realm mid without heroes 32, the Restless late without heroes 70,
the Candy Kingdom and the Lost World mid without heroes 64) and put the
attacker at 56% in two middle-game cells; P1 was kept.

The Tinker stays 44 (41 and 43 overshot the Deepforge's early game), the
Gingerbread Man 44 (46 and 48 took the Kingdom's early game to 34-42%)
and the Skeleton 40 (the stage fix closed the Restless's early game). The
Realm's middle game without heroes (32%) answered none of the Knight, the
Dragonslayer and the Man-at-Arms.

### 20.4 After

The committed state, seeds 1000-1019 (the P1 run: the committed source
reproduces it battle for battle, checked on the early game without
heroes), a second block of 20 (`--from 1020`) and both pooled. Realm /
Restless / Horde / Candy Kingdom / Deepforge / Lost World, out of 40-60%
in bold (the Kingdom early without heroes over 40 seeds is 39.5); the
attacker's rate in the first block, the second and both:

| Stage | Heroes | Before                                      | Seeds 1000-1019                     | Seeds 1020-1039                     | 40 seeds                                | Att win      |
| ----- | ------ | ------------------------------------------- | ----------------------------------- | ----------------------------------- | --------------------------------------- | ------------ |
| early | full   | 50 / **24** / 52 / 50 / 59 / **66**         | 48 / 51 / 54 / 42 / 58 / 46         | 53 / 54 / 52 / **32** / **66** / 44 | 50 / 52 / 53 / **37** / **62** / 45     | 53 / 50 / 51 |
| early | nobook | 54 / **22** / 47 / 54 / 57 / **65**         | 52 / 49 / 50 / 46 / 54 / 49         | 54 / 48 / 48 / 43 / **63** / 45     | 53 / 48 / 48 / 45 / 58 / 47             | 54 / 52 / 53 |
| early | none   | **61** / **18** / 44 / 55 / 54 / **68**     | 59 / 55 / 51 / 44 / 52 / **38**     | **68** / 49 / 46 / **35** / 60 / 42 | **64** / 52 / 48 / **40** / 56 / 40     | 53 / 49 / 51 |
| mid   | full   | 44 / 42 / 49 / 60 / 42 / **64**             | 44 / 52 / 50 / 54 / 48 / 52         | 42 / 41 / 48 / 54 / 54 / 60         | 43 / 46 / 49 / 54 / 51 / 56             | 54 / 51 / 52 |
| mid   | nobook | 44 / 42 / 46 / **65** / **39** / **64**     | 50 / 48 / 45 / 58 / 42 / 57         | 46 / 44 / 44 / **62** / 51 / 53     | 48 / 46 / 44 / 60 / 46 / 55             | 52 / 53 / 52 |
| mid   | none   | **32** / 42 / 48 / **67** / **30** / **81** | **33** / 50 / 47 / **64** / 46 / 60 | **34** / 48 / 50 / 58 / 46 / **64** | **33** / 49 / 49 / **61** / 46 / **62** | 49 / 51 / 50 |
| late  | full   | 50 / 46 / 48 / 54 / 44 / 57                 | 54 / 50 / 50 / 48 / 50 / 48         | 54 / 54 / 42 / 48 / 50 / 52         | 54 / 52 / 46 / 48 / 50 / 50             | 52 / 52 / 52 |
| late  | nobook | 50 / 46 / 47 / **62** / **38** / 58         | 56 / 48 / 50 / 54 / 45 / 47         | 52 / 55 / 47 / 48 / 45 / 52         | 54 / 52 / 49 / 51 / 45 / 50             | 51 / 53 / 52 |
| late  | none   | **30** / 60 / 41 / **69** / **27** / **74** | 40 / **67** / 50 / 53 / 46 / 43     | 44 / **68** / 48 / 48 / 50 / 43     | 42 / **67** / 49 / 50 / 48 / 43         | 48 / 51 / 49 |
| all   | pooled | 46 / **38** / 47 / **60** / **43** / **66** | 48 / 52 / 50 / 52 / 49 / 49         | 50 / 51 / 47 / 48 / 54 / 51         | 49 / 52 / 48 / 50 / 51 / 50             | 52 / 51 / 51 |

- **Every faction's pooled rate is 48-52%** over 40 seeds (before 38-66%;
  48-52% and 47-54% in the two blocks).
- **Cells:** over 40 seeds two of 54 are outside 35-65% (before 13): the
  Realm without heroes in the middle game (33) and the Restless without
  heroes late (67). Eight are outside 40-60% (before 21), four of them by
  two points or less (the Kingdom early without heroes 39.5, the Deepforge
  early with heroes 62, the Lost World and the Kingdom mid without heroes
  62 and 61). The first block had five cells outside 40-60% and two
  outside 35-65%; the second nine and five (the Kingdom early 32 and 35,
  the Realm early without heroes 68, and the two above).
- **The attacker wins 49-53% in every cell** over 40 seeds and 48-54% in
  each block (before 44-55%).

Pooled over both blocks (720 battles a pairing, about plus or minus 1.9),
row against column:

|            | Realm | Restless | Horde | Candy | Deepforge | Lost World |
| ---------- | ----: | -------: | ----: | ----: | --------: | ---------: |
| Realm      |     - |       54 |    48 |    47 |        44 |         53 |
| Restless   |    46 |        - |    48 |    51 |        61 |         52 |
| Horde      |    52 |       52 |     - |    44 |        51 |         42 |
| Candy      |    53 |       49 |    56 |     - |        32 |         59 |
| Deepforge  |    56 |       39 |    49 |    68 |         - |         45 |
| Lost World |    47 |       48 |    58 |    41 |        55 |          - |

The Lost World against the Restless 73% to 48%, against the Horde 72% to
58%, against the Deepforge 75% to 55%; the Restless against the Candy
Kingdom 33% to 51%. One pairing is outside 35-65%: **the Deepforge
against the Candy Kingdom, 68%** (50% before: the cheaper Steam Tank and
Ironclad against the dearer Kingdom; 65-95% early and without heroes).
One more is outside 40-60%: the Restless against the Deepforge, 61% (54%
before), all of it without heroes (late: the Restless win 100% and 95%
attacking and 95% defending, before this round too).

### 20.5 Guards and sieges

**Guards** (`tests/sim/attrition.ts`, sections 17.5 and 19; the week N
armies are bought at current prices, so prices can move them). Main and
after, seeds 1000, win / share of the army's fight value lost:

| Matchup                                | Main             | After            |
| -------------------------------------- | ---------------- | ---------------- |
| Start against the weakest (36 battles) | 92% / 45%        | 92% / 45%        |
| Start and a week 1 buy, mine (36)      | 100 / 19         | 100 / 19         |
| Start alone, mine (36)                 | 14 / 94          | 14 / 94          |
| Week 6 army, Marvel (36)               | 69 / 55          | 67 / 56          |
| Rich: week 1; week 2 (72 each)         | 1 / 100; 99 / 31 | 1 / 100; 99 / 30 |
| Valuable: week 2; week 3               | 32 / 86; 94 / 29 | 32 / 86; 94 / 29 |
| Strong: week 3; week 4                 | 29 / 87; 92 / 31 | 29 / 87; 92 / 31 |
| Great: week 4; week 5                  | 54 / 69; 86 / 34 | 54 / 69; 86 / 34 |

The targets of 17.5 and 19 hold: the prices moved the week 2 army by 63
fight value (9576 to 9513) and the Marvel's week 6 armies by about 200.
No guard class was touched.

**Sieges.** The report harness stages a siege cheaply: `--siege 1|2|3`
puts every faction battle of the run behind the defender's walls at that
fort level (towers at 3 with Harm 70, a town of five dwellings), and
`--att-scale k` multiplies the attacker's budget. The middle game, heroes
on both sides, all 36 pairings, 10 seeds (360 battles a cell, about plus
or minus 5), the attacker's win rate:

| Attacker's budget | Open field | Fort 1 | Fort 2 | Fort 3 |
| ----------------- | ---------: | -----: | -----: | -----: |
| x 1               |         48 |     44 |     39 |      4 |
| x 1.1             |            |     59 |        |        |
| x 1.2             |            |     72 |     66 |        |
| x 1.35            |            |        |     81 |        |
| x 1.5             |            |        |        |     42 |
| x 2               |            |        |        |     89 |
| x 2.5             |            |        |        |     98 |

The army that wins as often against the walls as an even one does in the
open (48%), by interpolation: about x 1.03 at fort 1, x 1.07 at fort 2 and
x 1.56 at fort 3. Walls and moat are worth little to an even defender (a
few rounds of shelter and the attacker's shots halved, against a catapult
that breaches by round 2-4); the two towers, 140 Harm a round against a
middle-game army, decide the battle. The adventure AI's `SIEGE_STRENGTH`
(src/core/ai/strength.ts, SIEGE.md 9) was 1 / 1.2 / 1.35 / 1.5, set by
hand; it is now **1 / 1.05 / 1.1 / 1.55**. Fort 3 was measured with a
five-dwelling town in the middle game only: a late army is bigger against
nearly the same towers (Harm 80 with six dwellings), so the late game's
factor is likely lower; not measured.

### 20.6 How the runs were made

About 49,000 battles of the report harness (the nine cells before, the
early cells again on the new early stage, nine single-faction levers, two
packages, the second block, a check cell and eleven siege cells) and 1440
of the guards harness; no whole-game or AI-against-AI runs, no illegal
action. The runner gained `--siege` and `--att-scale`, and the early
stage holds no tier 6 (`maxTier`).

```text
npm run sim:battles -- --mode report --seeds 20 --matrix --stage mid --hero none                  # one per cell, nine in parallel
npm run sim:battles -- --mode report --seeds 20 --matrix --stage mid --hero none --from 1020      # the second block
npm run sim:battles -- --mode report --seeds 20 --matrix --stage mid --hero none --tweak caveman.cost.gold=46,raptor.cost.gold=250 --pairs "lost-world v humans,humans v lost-world"   # a lever (all ten pairings)
npm run sim:battles -- --mode report --seeds 10 --matrix --stage mid --hero full --siege 2 --att-scale 1.2
npm run sim:battles -- --mode tiers
node tests/sim/run.mjs ./tests/sim/attrition.ts --from 1000 --matchups weakest,mine-bought,mine-alone
node tests/sim/run.mjs ./tests/sim/attrition.ts --matchups marvel --seeds 3 --from 1000
node tests/sim/run.mjs ./tests/sim/attrition.ts --mode classes --classes rich --seeds 6 --from 1000   # and valuable, strong, great
```

Tests pinned to a price, each with a one-line reason:
tests/data/factions-data.test.ts, candy-data.test.ts, dwarves-data.test.ts
and lost-world-data.test.ts (weekly totals), and
tests/core/game/recruit-all.test.ts (the plans' costs; the gold for three
Knights and four Men-at-Arms is now 3820).

### 20.7 Remaining imbalances

- **The Realm without heroes in the middle game: 33%** (32% before; late
  30% to 42%). It answered none of the Knight, the Dragonslayer and the
  Man-at-Arms; it loses to every faction there (the Candy Kingdom
  attacking it wins 75%). Round 6's leftover; the next candidates are the
  Longbowman and the Friar.
- **The Restless without heroes late: 67%** (60% before), carried by the
  Deepforge pairing (the Restless win 95-100% of it both ways, before this
  round too): a matchup, not a price. The Late King at 1900 added about 5
  points there.
- **The Candy Kingdom early: 37-45%** (44-48% before the changes; 32% and
  35% with and without heroes in the second block) and **the Deepforge
  against the Kingdom: 68%**. The Taffy Wrangler's and the Sugarplum's
  prices reach the early army too; a Sugarplum at 450 or a Steam Tank at
  1250 are the next levers.
- **The Deepforge early with heroes: 62%** (56% before): the cheaper
  Mortar and Steam Tank reach the early army.
- **The Realm early without heroes: 64%** (53% before; 59% and 68% by
  block), against the dearer Lost World and Candy armies.
- **The Lost World and the Candy Kingdom without heroes in the middle
  game: 62% and 61%** (81% and 67% before).
- Round 6's leftovers otherwise: the Deepforge without heroes is 46-56%
  (12.9: 39-41%), the Realm with heroes early 50% (38%), the Lost World
  pooled 50% (55%). The magic Horde (balance mode) and the duel tool's
  peers were not re-run.
- **Sieges:** fort 3's factor in the late game, and the Hold (fort 1, no
  towers) on its own, were not measured.

## 21. Guards stronger, by a third and more (bzc.261)

The user: "the guardians are still too weak". The same bead draws every
guard as a random creature of its tier and strength (MAP_COMPOSITION
12.3); this section is its strength half. The levers are those of
sections 16, 18 and 19 (src/data/guardClasses.ts): the attrition factors
and floors, the cap below the classes, and the classes' recruit weeks.
Starting armies, creatures and hero levels are unchanged.

### 21.1 Targets

| Matchup                                      | Target                                        |
| -------------------------------------------- | --------------------------------------------- |
| Starting army against the weakest guard      | wins about 60-70%, losing about half          |
| A mine's guard (an Ore Pit a day or two out) | needs the start and about two weeks' recruits |
| Each middle class against the week after its | beaten, losing 20-35%                         |
| ... against its own week's army              | mauls or beats it                             |
| A Marvel's guard against a week 7 army       | the guard wins about half                     |

The middle classes keep their weeks (rich 2, valuable 3, strong 4, great
5); each now stands a week above where section 19 put it, so the army of
its week is mauled and the next week's takes it with real losses. The
harness gained a `week7` army (67,500 gold under a level 16 hero, half
way from week 6 to section 1's week 8) and three matchups: `mine-week1`
and `mine-week2` (section 19.1's week 1 and week 2 armies, 5210 and 9513
fight value, against the mine) and `marvel-week7`. `--mode classes` now
runs each class's week and the week after.

### 21.2 The change

| Lever                               | Before         | Now                    | Change                      |
| ----------------------------------- | -------------- | ---------------------- | --------------------------- |
| `loot`: factor, floor (weeks)       | 3.2, 0.8       | 3.6, 0.9               | +12%                        |
| `mine`: factor, floor               | 3.4, 1.15      | 7, 2.7                 | +106%, +135%                |
| `treasure` (and `marvel`)           | 3.7, 1.4       | 7.5, 2.9               | +103%, +107% (above a mine) |
| Cap below the classes (weeks)       | 3              | 3.9                    | +30%                        |
| Prize classes: rich, valuable       | 3.8, 5.8       | 5.6, 8                 | +47%, +38%                  |
| ... strong, great                   | 8, 12          | 11, 16                 | +38%, +33%                  |
| ... legendary (tier 6)              | 23             | 32                     | +39%                        |
| Pass classes: rich, valuable, great | 2, 4, 8        | 2.6, 5.2, 10.4         | +30% (not measured)         |
| Bank classes: rich to great         | 3, 4.5, 8, 9.5 | 3.9, 5.85, 10.4, 12.35 | +30% (not measured)         |

A plain 30% missed two targets. A 30% stronger weakest guard (about 3970) won two fights in three against the starting army (the sweep
below: 33% won by the army at 4000), so it rose by 12%. A 30% stronger
mine guard (about 5100-5500) still fell to a week 1 army five times in
six, so it more than doubled: a week 2 army now walks through a 9200
guard that mauls a week 1 army, which is what "about two weeks'
recruits" asks. `treasure` (an artifact, a site, a dwelling or a bank
below every class) was not measured; it stays just above a mine, as
section 18 kept loot < mine < treasure. The cap keeps all three below
the rich class (3.9 weeks, about 13,500 at ring 2, against rich's
19,400).

### 21.3 Measured

Before (main) and now, 72 battles a cell (six seeds for each of the
twelve hero classes) on seeds 1000-1005 and, in brackets, 2000-2005. Win
% / share of the army's fight value lost (a defeat loses it all). Before
is main's draw and strengths, now this bead's.

| Matchup              | Army FV | Guard FV: before, now | Before          | Now            | Target                |
| -------------------- | ------: | --------------------- | --------------- | -------------- | --------------------- |
| Start, weakest guard |    1792 | 3044, 3415            | 93/41 (75/56)   | 81/53 (47/74)  | 60-70% won, half: yes |
| Start alone, mine    |    1792 | 3952, 9195            | 8/97 (4/97)     | 0/100 (0/100)  | -                     |
| Start + week 1 buy   |    4070 | 3952, 9195            | 100/26 (96/38)  | 19/93 (13/94)  | -                     |
| Week 1 army, mine    |    5210 | 3952, 9195            | 100/12 (100/16) | 61/68 (53/74)  | mauled: yes           |
| Week 2 army, mine    |    9513 | 3952, 9195            | 100/2 (100/4)   | 100/6 (100/12) | takes it: yes         |
| Week 6 army, Marvel  |  47,500 | 75,168, 102,742       | 71/59 (57/65)   | 25/88 (18/91)  | -                     |
| Week 7 army, Marvel  |  57,600 | 75,168, 102,742       | 90/37 (89/39)   | 49/73 (54/70)  | about half: yes       |

Pooled over both ranges the starting army beats the weakest guard 64% of
the time and loses 63% of its fight value (about 43% in the fights it
wins). The creature drawn still matters most: by seed the weakest guard
ranges from a near-certain win to a near-certain loss.

| Class    | Weeks: before, now | Guard FV: before, now | Its week: before | Its week: now | Week after: before | Week after: now |
| -------- | -----------------: | --------------------- | ---------------- | ------------- | ------------------ | --------------- |
| rich     |           3.8, 5.6 | 12,470, 17,950        | 99/30 (99/21)    | 35/82 (56/72) | 100/10 (100/3)     | 97/27 (100/21)  |
| valuable |             5.8, 8 | 20,592, 28,455        | 94/29 (93/32)    | 26/88 (42/73) | 100/7 (100/8)      | 96/28 (100/20)  |
| strong   |              8, 11 | 27,308, 37,691        | 92/31 (100/18)   | 61/67 (75/48) | 100/10 (100/6)     | 93/30 (100/17)  |
| great    |             12, 16 | 41,453, 53,739        | 86/34 (96/32)    | 31/83 (56/68) | 100/9 (100/6)      | 97/31 (100/16)  |

Each class's next week now loses 16-31% (20-35% asked: strong and great fall
just under it on seeds 2000), its own week 48-88% of its army.
The classes keep their order and their spacing grows with the armies
(5.6, 8, 11, 16, 32 recruit weeks). Strong against its own week on
seeds 2000 (75% won, 48% lost) is the softest "mauls".

XP grows with the guards (the harness's guard health, all of it dying in
a win): the weakest about 460-530, a mine about 1070, rich 1750-2150,
valuable 2800-3050, strong 3800-4250, great 5150-5500, a Marvel
8500-9300. Section 19.4's week 1 estimate (four near guards of about
450 XP) now holds only the loot guards near home (about 500 XP each); the
mines and treasures near home wait for week 2 and pay about 1100. Not
recomputed here: hero experience is another bead's.

Trials on the way (three seeds, 36 battles a cell, seeds 1000), win /
lost:

| Trial                                                  | Result                      |
| ------------------------------------------------------ | --------------------------- |
| Start against tame guards of 3400, 3700, 4000, 4300    | 69/66, 47/77, 33/87, 14/93  |
| Week 1 army against guards of 6000, 7500, 9000, 10,500 | 83/59, 86/52, 33/84, 11/96  |
| Week 2 army against 7500, 9000, 10,500, 12,000         | 100/7, 100/9, 97/29, 100/17 |
| Week 7 army against tier 6 of 95,000, 105,000, 115,000 | 56/64, 58/65, 33/83         |
| Rich at 5 and 5.6 weeks: its week; the week after      | 64/68, 100/18; 36/82, 97/26 |
| Valuable at 7.6 and 8.4                                | 28/87, 97/29; 17/92, 83/46  |
| Strong at 10.5 and 11.5                                | 50/75, 89/36; 33/85, 78/49  |
| Great at 15 and 17                                     | 47/74, 97/26; 31/85, 86/40  |

A first pass on both seed ranges (rich 5.6, valuable 7.6, strong 10,
great 15.5, legendary 31) left strong's own week winning 67% and 81%,
the week 7 army beating the Marvel 64% and 53% of the time and valuable's
next week losing only 16-21% (six seeds: 17-21%). Strong went to 11,
great to 16, the Legendary class to 32 and valuable to 8.

### 21.4 What it moves

- Every random and named map's guards: tiers (a guard of more than 60
  creatures moves up a tier, so fewer guards stand in tiers 1-2), counts
  and fight values. No named map's base moved, every edit still applies
  and the object counts hold; the built fingerprints and the Water None
  pins are re-pinned (tests/core/map/named.test.ts, naval-gen.test.ts).
  The named maps' fairness of the guards near home (the 0.85 bound)
  holds.
- **The adventure AI.** Its thresholds are unchanged (section 16.4). Its
  oracle's verdicts on the 13 stacks within a day of home (M maps, seeds
  1 and 2, a Humans AI hero, no game run): with one week of tiers 1-3 it
  wins 3 and 7 (every loot guard, within its 30% loss bound, and one 7600
  guard at 56%) and none of the mine and treasure guards (9300-13,000);
  with two weeks 13 and 12, all within the bound; with three weeks none
  of the 32-33 stacks over 20,000. The AI takes the near loot in week 1
  and its mines in week 2, a week later than before.
  tests/core/ai/guard-curve.test.ts asks its "more than 80% won, 65%
  within the bound" of two weeks' recruits now, and that one week's take
  every loot guard near home within the bound.
- A Grand artifact lies behind at least the valuable class, now 8 recruit
  weeks, a Legendary one behind 32 (CONTENT_ARTIFACTS 9, MAP_COMPOSITION
  17).
- Neutral towns' garrisons (`NEUTRAL_GARRISON_FACTOR`) are unchanged.

### 21.5 How the runs were made

7632 battles in all, battle-only (no whole-game or AI-against-AI runs).
"Before" ran main's code with this bead's harness, from an export of
main into a folder of the worktree:

```text
node tests/sim/run.mjs ./tests/sim/attrition.ts --seeds 6 --from 1000      # and --from 2000; before and now
node tests/sim/run.mjs ./tests/sim/attrition.ts --mode classes --classes rich --seeds 6 --from 1000   # each class, both ranges; before and now
node tests/sim/run.mjs ./tests/sim/attrition.ts --mode sweep --army start --fv 3400,3700,4000,4300 --seeds 3
node tests/sim/run.mjs ./tests/sim/attrition.ts --mode sweep --army week1 --wild --fv 6000,7500,9000,10500 --seeds 3
node tests/sim/run.mjs ./tests/sim/attrition.ts --mode sweep --army week2 --wild --fv 7500,9000,10500,12000 --seeds 3
node tests/sim/run.mjs ./tests/sim/attrition.ts --mode sweep --army week7 --wild --tier 6 --fv 95000,105000,115000 --seeds 3
node tests/sim/run.mjs ./tests/sim/attrition.ts --mode classes --classes rich --class-weeks 5 --seeds 3   # and the other trials
```

Before also ran once at three seeds (seeds 1000; 540 battles), as did
the first pass (both ranges; 1080).

## 22. Round 9: the new magic in simulated battles (bzc.317)

The user: "Run balance", in answer to "Run simulated battles to balance the
new spells?". Battles only: no whole adventure map was played. The question
was what bzc.303-313 (own spellbooks, five guild levels, the shared spells
of bzc.306, tomes and wonders) did to the factions, and what each spell is
worth. All errors are one standard error.

### 22.1 Two faults found first

- **Wait in an extra turn.** `legalActions` offered Wait to a stack whose own
  turn is still owed (Hurry Up!, A Pinch of Sand), and the engine then
  refused it. The battle AI picked it now and then. Fixed in `engine.ts`.
- **A vow against the whole book.** Computer might heroes liked the Vow of
  the Unlettered ("never have a school skill"), which bars every own spell:
  half of them had no spells at all. A feat now scores times the share of
  the own book it leaves (`bookKept`, `adventure-ai.ts`). Own and guest pages
  of a simulated might hero: 2.0 / 6.0 / 8.1 (early / mid / late), were 1.7 /
  3.5 / 2.1. The simulator teaches heroes as the game does otherwise: levels
  1-2 from the start, 3 at hero level 4, 4 at 6, 5 at 9, within the guild
  (1 / 3 / 5 levels by stage).

### 22.2 The factions

Win rate over all opponents, both sides of the field. "Before magic" is
f9161565, "found" is 64b29c23, 200 battles a cell (±3.5). "After" is 400
battles (±2.5): seeds 1000-1019, on which the numbers were tuned, and the
fresh seeds 2000-2019, given alone in brackets (±3.5).

| Full heroes         | Realm   | Restless | Horde   | Kingdom | Deepforge | Lost World | magic v might |
| ------------------- | ------- | -------- | ------- | ------- | --------- | ---------- | ------------- |
| early, before magic | 54      | 50       | 53      | 41      | 58        | 45         | 25 ± 2.5      |
| early, found        | 44      | 53       | 60      | 33      | 63        | 48         | 32 ± 2.7      |
| early, after        | 48 (50) | 55 (55)  | 61 (61) | 32 (33) | 56 (56)   | 48 (47)    | 33 ± 1.9      |
| mid, before magic   | 48      | 51       | 51      | 51      | 50        | 51         | 13 ± 2.0      |
| mid, found          | 37      | 45       | 56      | 67      | 43        | 52         | 34 ± 2.7      |
| mid, after          | 57 (63) | 41 (33)  | 48 (51) | 58 (57) | 47 (49)   | 50 (48)    | 33 ± 1.9      |
| late, before magic  | 60      | 48       | 50      | 48      | 46        | 49         | 5 ± 1.2       |
| late, found         | 49      | 71       | 35      | 25      | 73        | 48         | 56 ± 2.9      |
| late, after         | 66 (69) | 40 (40)  | 56 (61) | 35 (30) | 54 (50)   | 49 (51)    | 43 ± 2.0      |

Without spells (`--hero nobook`, 200 battles a cell, found on the first seeds
and after on the fresh ones) no faction moved by more than twice the error of
the difference (±5). Only the Friars' larger Mend (22.4) plays there:

| No spellbook         | Realm   | Restless | Horde   | Kingdom | Deepforge | Lost World |
| -------------------- | ------- | -------- | ------- | ------- | --------- | ---------- |
| early, found / after | 59 / 56 | 49 / 54  | 44 / 46 | 44 / 37 | 52 / 62   | 54 / 47    |
| mid, found / after   | 53 / 55 | 47 / 38  | 46 / 44 | 53 / 59 | 41 / 46   | 62 / 59    |
| late, found / after  | 57 / 57 | 54 / 53  | 50 / 53 | 48 / 46 | 41 / 43   | 52 / 48    |

Pairings outside 30-70% on the fresh seeds (40 battles each, ±5 to 7), the
first faction's win rate:

- early: Kingdom v Deepforge 10 (20 without spells; 25 before the magic),
  Kingdom v Horde 28;
- mid: Realm v Restless 73, Horde v Restless 73, Kingdom v Restless 73
  (75 without spells);
- late: Realm v Restless 85, Kingdom v Realm 10, Kingdom v Deepforge 20,
  Kingdom v Lost World 28.

As found it was 3, 3 and 7 of 15 pairings; late, the Kingdom won 10% against
the Deepforge and 13% against the Restless, and the Deepforge 85% against
the Horde.

### 22.3 What a spell is worth

A hero with exactly one own spell against the same battle without it: same
armies, same seeds, both sides, five opponents. The measure is **field**: the
rise in (own share of the army left − the enemy's), in points, the mean of the
stage where a hero learns the spell and the next (levels 1-3 early and mid,
4-5 mid and late). It is finer than the win rate, given beside it
(whose error is 2 to 4). "Before" is the found numbers with the vow fixed
(seeds 1000-1015, 320 battles), "after" the fresh
seeds 2000-2015, as many battles. High and low mark more than twice or less
than half the level's median. Every spell was cast once a
battle (Iron Wall 0.9; Blood Thirst, Up Again and Plate Up up to 1.2, by
heroes whose Vow of the Grave keeps Hush pages).

| Level | Spell              | Faction    | Changed                             |     Before |             After | Win before | Win after |
| ----: | ------------------ | ---------- | ----------------------------------- | ---------: | ----------------: | ---------: | --------: |
|     1 | Mend               | Realm      | 20 + 10 P → 30 + 15 P               |  2.0 ± 0.9 |         7.7 ± 1.2 |         −1 |         5 |
|     1 | Hold the Line      | Realm      | +3 Defense, 2 rounds → +5, 3 rounds |  1.5 ± 1.0 |         6.4 ± 1.3 |          0 |         4 |
|     1 | Last Breath        | Restless   | -                                   | 12.8 ± 1.5 |        12.2 ± 1.4 |          8 |         9 |
|     1 | Grave Chill        | Restless   | -                                   | 12.0 ± 1.6 |        10.3 ± 1.5 |          8 |         8 |
|     1 | War Paint          | Horde      | -                                   |  6.4 ± 1.4 |         6.2 ± 1.4 |          3 |         4 |
|     1 | Big Rock           | Horde      | -                                   | 16.5 ± 1.7 |        18.5 ± 1.9 |         10 |        13 |
|     1 | Sugar Rush         | Kingdom    | +2 Attack, 2 rounds → +4, 3 rounds  |  8.7 ± 1.8 |        12.6 ± 1.6 |          7 |         8 |
|     1 | Sticky Toffee      | Kingdom    | 2 rounds → 3                        |  8.6 ± 1.6 |        12.0 ± 1.6 |          5 |         8 |
|     1 | Chain Spark        | Deepforge  | 25 + 12 P → 10 + 10 P               | 18.7 ± 1.4 |         9.3 ± 1.1 |         14 |         4 |
|     1 | Plate Up           | Deepforge  | -                                   |  3.1 ± 1.0 |   0.6 ± 0.8 (low) |          3 |        −1 |
|     1 | Hot Rock           | Lost World | -                                   |  6.4 ± 1.7 |        10.5 ± 1.8 |          3 |         9 |
|     1 | Thick Hide         | Lost World | -                                   |  9.4 ± 1.7 |         9.5 ± 1.7 |          7 |         6 |
|     1 | median             |            |                                     |        8.7 |               9.9 |            |           |
|     2 | Charge!            | Realm      | -                                   |  8.1 ± 1.5 |         9.4 ± 1.6 |          2 |         6 |
|     2 | Royal Volley       | Realm      | -                                   | 13.3 ± 1.4 |        13.9 ± 1.4 |          7 |         9 |
|     2 | Up Again           | Restless   | 40 + 20 P → 100 + 60 P              |  3.1 ± 0.9 |        10.8 ± 1.3 |          2 |         9 |
|     2 | Blood Thirst       | Restless   | -                                   |  5.0 ± 0.8 |   3.5 ± 0.9 (low) |          4 |         3 |
|     2 | Hurry Up!          | Horde      | -                                   |  3.6 ± 1.7 |         5.5 ± 1.4 |          1 |         4 |
|     2 | Stink Bomb         | Horde      | 20 + 9 P → 8 + 5 P                  | 26.0 ± 2.1 |        18.2 ± 2.0 |         18 |        13 |
|     2 | Slice of Cake      | Kingdom    | 40 + 18 P → 50 + 25 P               |  8.4 ± 1.2 |        11.6 ± 1.2 |          6 |         7 |
|     2 | Gingerbread Guard  | Kingdom    | 40 + 20 P → 60 + 40 P               |  8.3 ± 1.6 |        13.6 ± 1.7 |          4 |        11 |
|     2 | Clockwork Gunners  | Deepforge  | -                                   | 10.7 ± 1.2 |         7.8 ± 1.1 |          9 |         3 |
|     2 | Overheat           | Deepforge  | 2 rounds → 3                        |  2.6 ± 1.0 |  −0.6 ± 1.1 (low) |          2 |        −2 |
|     2 | Call the Pack      | Lost World | -                                   |  8.1 ± 1.9 |        12.7 ± 2.1 |          5 |         9 |
|     2 | Roar               | Lost World | -                                   | −1.9 ± 1.6 |  −2.0 ± 1.5 (low) |         −1 |        −1 |
|     2 | median             |            |                                     |        8.1 |              10.1 |            |           |
|     3 | Royal Pardon       | Realm      | -                                   |  6.5 ± 1.1 |        13.4 ± 1.2 |          3 |         8 |
|     3 | Reinforcements     | Realm      | 60 + 30 P → 80 + 50 P               |  4.0 ± 1.5 |        11.9 ± 1.6 |          0 |         8 |
|     3 | Terror             | Restless   | 2 rounds → 3                        |  5.7 ± 1.5 |   5.2 ± 1.4 (low) |          5 |         3 |
|     3 | Plague             | Restless   | 25 + 11 P → 10 + 6 P                | 38.6 ± 2.2 |        20.2 ± 1.7 |         28 |        13 |
|     3 | Mob Rule           | Horde      | -                                   | 11.6 ± 1.7 |        11.8 ± 1.8 |          7 |        10 |
|     3 | Boom Barrel        | Horde      | 45 + 20 P → 20 + 11 P               | 41.9 ± 2.5 | 27.2 ± 2.0 (high) |         28 |        20 |
|     3 | Brain Freeze       | Kingdom    | -                                   |  3.9 ± 1.4 |   3.5 ± 1.3 (low) |          3 |         1 |
|     3 | Gumball Hail       | Kingdom    | 20 + 9 P → 6 + 6 P                  | 33.5 ± 2.0 |        23.5 ± 1.9 |         22 |        17 |
|     3 | Cannon Shot        | Deepforge  | -                                   | 23.0 ± 1.6 |        18.2 ± 1.6 |         17 |        11 |
|     3 | Iron Wall          | Deepforge  | -                                   |  3.3 ± 1.1 |   2.8 ± 0.8 (low) |          3 |         1 |
|     3 | Blood Frenzy       | Lost World | 50% → 30%                           | 30.7 ± 2.5 | 28.0 ± 2.4 (high) |         18 |        17 |
|     3 | Tar Pit            | Lost World | -                                   |  9.6 ± 2.2 |        11.0 ± 2.2 |          6 |         6 |
|     3 | median             |            |                                     |       10.6 |              12.7 |            |           |
|     4 | Shining Armour     | Realm      | 40%, 2 rounds → 30%, 3 rounds       | 13.7 ± 1.4 |        16.9 ± 1.3 |          8 |        13 |
|     4 | Death's Door       | Restless   | 110 + 45 P → 80 + 35 P              | 35.8 ± 1.8 |        28.8 ± 1.8 |         24 |        19 |
|     4 | Big Loud Horn      | Horde      | +4 Attack → +6                      | 21.2 ± 1.7 |        28.3 ± 2.2 |         15 |        19 |
|     4 | Sugar Crash        | Kingdom    | 25%, 2 rounds → 40%, 3 rounds       | 24.2 ± 1.9 |        38.6 ± 2.2 |         19 |        26 |
|     4 | Thunderhead        | Deepforge  | 70 + 30 P → 15 + 8 P                | 78.9 ± 3.1 |        30.8 ± 1.8 |         53 |        21 |
|     4 | Trample            | Lost World | 60 + 26 P → 40 + 24 P               | 30.6 ± 2.1 |        28.7 ± 2.0 |         18 |        19 |
|     4 | median             |            |                                     |       27.4 |              28.7 |            |           |
|     5 | Miracle at Dawn    | Realm      | 100 + 40 P → 80 + 30 P              |  9.2 ± 1.2 |        27.9 ± 1.6 |          5 |        17 |
|     5 | The Long Night     | Restless   | 30 + 13 P → 6 + 4 P                 | 83.5 ± 2.9 |        50.5 ± 2.3 |         46 |        36 |
|     5 | Smash Everything!  | Horde      | 2 rounds → 3                        | 21.0 ± 1.7 |        28.2 ± 1.9 |         14 |        19 |
|     5 | Nap Time           | Kingdom    | -                                   | 15.4 ± 1.4 |  11.3 ± 1.4 (low) |         11 |         7 |
|     5 | The Big Red Button | Deepforge  | 120 + 48 P → 20 + 14 P              | 72.4 ± 2.9 |        55.4 ± 2.6 |         55 |        41 |
|     5 | The Big One        | Lost World | 140 + 56 P → 90 + 42 P              | 52.3 ± 2.5 |        48.9 ± 2.5 |         29 |        31 |
|     5 | median             |            |                                     |       36.6 |              38.5 |            |           |

The medians rise by level: 9.9, 10.1, 12.7, 28.7 and 38.5 for levels 1 to 5 (8.7, 8.1, 10.6, 27.4 and 36.6 as found).

**Against twice the army** (level 5, 80 battles each, ±2 to 4): a hero with
the one spell wins 4-14% at the mid stage (0-5% without it) and 4-18% late
(4-9%). None turns such a battle.

**Shared spells** (one spell, mid stage, 240 battles, ±1 to 2):
The Sky Falls 66, Whiteout 44 (both area damage), Change of Heart 28, Second
Spring 24, Leech Line 23, Deadline 22, The Long Table 20, Broadside 19,
Orchard Day 17, Curtain Call 12, Wildfire 10; level 1 and 2 spells mostly 3 to 9.
Worth nothing in the AI's hands (within two errors of 0): First Bell, Late
Bell, Forced March, Sanctuary Oath, Scapegoat; Pea Soup 1.4 ± 0.4. The Sky
Falls equals the best own level 5 spells at that stage (The Big Red Button and
The Long Night). None was changed.

### 22.4 The changes

P is Power. Three rounds of tuning on seeds 1000-1015 and 1000-1019. The rule
was a change of at least twice its error, else the old number stayed (tried
and put back: Royal Volley 20 + 22 P, Cannon Shot 40 + 22 P, Big Rock
10 + 12 P, Hot Rock 20 + 10 P, Plate Up +7, Blood Thirst at three quarters,
Roar for 3 rounds).

- **Damage that hits many stacks falls**, because it was worth two to four
  times its level: Plague, Boom Barrel, Stink Bomb, Gumball Hail,
  Thunderhead, The Big Red Button, The Long Night, Trample, The Big One; and
  the single blows Chain Spark and Death's Door.
- **Heals and summons rise**, worth nothing before: Mend, Slice of Cake,
  Reinforcements, Up Again, Gingerbread Guard. Miracle at Dawn falls: the AI
  fix below alone took it from 9 to 34.
- **Whole-army effects last longer or are larger:** Hold the Line, Terror,
  Smash Everything!, Big Loud Horn, Sugar Crash; Shining Armour is 30% for 3
  rounds (40% for 3 was worth 22 and made the late Realm stronger still).
- **The Kingdom's level 1** (Sugar Rush, Sticky Toffee) lasts 3 rounds, for
  its weak early game.
- **Blood Frenzy** 50% to 30%: the giant it lands on already hits hardest.

No mana, target, creature or price changed. The card text is made from the
same numbers. The Friar's Mend follows the spell (30 + 15 P at the Friars' own
Power); the Shaman's War Paint did not change. The tomes lend levels 1-3, so
they moved with them (22.5).

**The battle AI.** A hero's heal now pays for the HP it finds no wound for
(`healRoom`, [AI.md](AI.md)). On the same battles and the found numbers:
Miracle at Dawn +24.8 ± 1.8 points, Royal Pardon +6.6 ± 1.6, Mend
+1.9 ± 0.9, Slice of Cake +0.9 ± 0.5.

Tried and dropped: waiting with the spells that take a turn or a strike back
away until the armies meet (+1.2 ± 0.5 over four spells, 2560 fresh battles:
too little for its hundred lines); waiting with every timed boon (worse, 188
against 214 points summed over 18 spells); a charging stack's extra turn
rated lower for Hurry Up! (+2.0 ± 1.9).

### 22.5 Might and magic, tomes and wonders

- **Magic heroes win 33, 33 and 43% against might heroes** (early / mid / late). Without spells it is 11 / 5 / 1%, so
  the book is worth 22 to 42 points to them, but it stays off the 46-54%
  target. Making the spells strong enough would break the level bands above;
  what the might hero has besides (Attack, Defense, Armour, Offence) is the
  next place to look.
- **Wonders and tomes**, one against none, mid stage, full heroes, field
  ± 1.1 to 2.2:
  Lightning Rod 25.6, Hedge Clipper Shears 12.3, Drum Major's Baton 10.7,
  The Quill 10.6, The Bellhop's Cap 9.4, Cider Flask 7.8, Whetstone Pendant
  7.2, Umbrella of State 7.0, Watering Can 6.9, Thornmail Vest 6.1, Notary's
  Seal 5.5, Leaky Bucket 3.4, Pressed Olive Branch 3.0, Tinderbox 1.9,
  Winter's Pocket Watch 1.5, The Glove's Thumb 0.7.
  The tomes: Royal Hymnal 8.6, Grandmother's Cookbook 7.3, Loud Noises 6.6,
  Owner's Manual 4.7, Cave Paintings −0.5, Book of the Dead Tired −1.6
  (240 battles for the wonders, 480 for the tomes). The new wonders that act
  only on the map (Town Bell, Money Tree and so on) have no battle to measure;
  the other older wonders were not played. The Lightning Rod stands out at
  twice the next one; artifacts were not in this round's levers.

### 22.6 What is left

Off target after three rounds, not chased further:

- **The Kingdom, early 32% and late 35%** (±2.4), above all against the
  Deepforge (10-20%). Early it was 41% before the magic and 37-45% in round 7
  (20.7): an army matter first. Late, its level 5 spell is the weak one.
- **The Realm late 66%** (±2.4; 60% before the magic): Shining Armour, Royal
  Pardon and Miracle at Dawn add up. 25% for the first is the next step.
- **The Horde early 61%, the Restless late 40%** (±2.5): within two errors of
  the band. **The Restless mid 41%**, but 33% on the fresh seeds, where they
  also win only 38% without spells.
- **Magic heroes** 33-43% against might heroes (22.5).
- **Too much for their level:** Boom Barrel and Blood Frenzy, 2.1 and 2.2
  times the level 3 median.
- **Too little, in the battle AI's hands:** Plate Up, Overheat, Terror, Blood
  Thirst, Roar and Iron Wall. In the battles watched it casts the first five
  at its first turn of round 1, before the armies meet, so a round or two
  runs out: Plate Up on Tinkers who stand and Defend, Overheat with Fuel on a
  lone Ironclad (early it even loses 4.6 ± 1.8 points by the burn), Roar on a
  stack that is still on its own side. Yet making the AI wait gained too
  little (22.4), so the choice of the stack counts too. Except for the third
  round of Terror and Overheat they keep their numbers, rather than grow
  stronger for a human player.
- **Too little, by what they are:** Nap Time, Brain Freeze and Hurry Up! are
  one turn each and have no number to raise. Nap Time (11 at level 5) is the
  one to look at: another effect, or a longer sleep, needs a design call.
- **Tomes of the Restless and the Lost World** are worth nothing to a
  computer hero.

### 22.7 How the runs were made

About 150,000 battles, illegal actions 0. The runner is `tests/sim/magic.ts`,
`pool.mjs` plays it in parts (at most five processes, resumable) and
`magic-table.mjs` prints the tables:

```text
node tests/sim/pool.mjs m0 factions --stage early,mid,late --hero full,nobook --blocks 5        # seeds 1000-1019
node tests/sim/pool.mjs m0 factions ... --root <checkout of f9161565>                           # before the magic
node tests/sim/pool.mjs m0 spells --stage early,mid --of humans --v -,mend,charge --blocks 4    # a book; - is no spell
node tests/sim/pool.mjs r3 spells ... --from 2000                                               # fresh seeds
node tests/sim/pool.mjs r3 spells --stage mid,late --of humans --v -,miracle-at-dawn --foe 2    # twice the army
node tests/sim/pool.mjs r3 spells --stage mid --blocks 1 --v -,jolt,poultice                    # shared spells
node tests/sim/pool.mjs r3 wonders --stage mid --blocks 2 --v -,watering-can                    # wonders and tomes
node tests/sim/magic-table.mjs factions r3 --pairs
node tests/sim/magic-table.mjs worth r3 --from 2000
```

## 23. Round 10: weak spells, and magic heroes against might (bzc.319)

"Run balance" again, for what section 22.6 left. Battles only, no adventure
map. All errors are one standard error; P is Power.

### 23.1 The factions

"Before" is 8f94256f (section 22), "after" the final code, both on the fresh
seeds 6000-6039, which nothing was tuned on: the same 1200 battles a stage,
400 a cell (±2.5). The change is measured battle by battle.

| Full heroes  | Realm      | Restless   | Horde      | Kingdom    | Deepforge  | Lost World | magic v might |
| ------------ | ---------- | ---------- | ---------- | ---------- | ---------- | ---------- | ------------- |
| early before | 50         | 48         | 53         | 37         | 62         | 49         | 42 ± 2.0      |
| early after  | 50         | 50         | 52         | **36**     | **64**     | 50         | 49 ± 2.0      |
| change       | −0.8 ± 1.3 | +1.3 ± 1.6 | −1.5 ± 1.3 | −1.3 ± 1.1 | +1.5 ± 1.3 | +0.8 ± 1.2 |               |
| mid before   | 54         | 32         | 44         | 63         | 50         | 57         | 33 ± 1.9      |
| mid after    | 53         | **37**     | **41**     | **65**     | 52         | 53         | 42 ± 2.0      |
| change       | −0.8 ± 1.9 | +5.0 ± 2.0 | −3.5 ± 1.9 | +1.3 ± 2.0 | +1.8 ± 2.0 | −3.8 ± 2.0 |               |
| late before  | 60         | 37         | 53         | 36         | 62         | 52         | 44 ± 2.0      |
| late after   | 55         | **35**     | 51         | 46         | 57         | 56         | **59 ± 2.0**  |
| change       | −4.3 ± 2.2 | −2.0 ± 2.1 | −2.3 ± 1.8 | +9.3 ± 2.2 | −4.0 ± 1.9 | +3.3 ± 2.3 |               |

Bold is outside 42-58. The late Kingdom gained most and is in the band; the
late Deepforge came down into it, and the late Realm fell by about twice its
error. The Restless gained mid but not late.

The seeds matter as much as the changes. The same spells with the lever of
levels 2 to 9 (23.4), on seeds 5000-5039, gave for Realm, Restless, Horde,
Kingdom, Deepforge and Lost World: early 49 / 54 / 56 / 33 / 66 / 44, mid
58 / 45 / 42 / 55 / 51 / 49, late 60 / 40 / 52 / 39 / 54 / 55.

Pairings outside 30-70%, the first faction's win rate (±4 to 5):

- early: Kingdom v Deepforge 14;
- mid: Realm v Restless 71, Kingdom v Restless 74, Kingdom v Horde 73, Horde
  v Lost World 28;
- late: Realm v Restless 79, Kingdom v Deepforge 25.

**The early Kingdom is an army matter.** Without any spells
(`--hero nobook`, seeds 5000-5019, 200 battles a cell, ±3.5) it wins 36%
early, 20% against the Deepforge, about what it wins with them. The early
Deepforge wins 59% without spells. No spell was changed for either.

### 23.2 What the changed spells are worth

Measured as in 22.3 (field points, the mean of two stages). "Before" is the
table of 22.3; "after" the fresh seeds 5000-5015, 320 battles a spell, played
with the lever of levels 2 to 9 (23.4) and not played again.

| Level | Spell             | Faction    | Before                     | After                                 | Worth before | Worth after | Half the level's median |
| ----: | ----------------- | ---------- | -------------------------- | ------------------------------------- | -----------: | ----------: | ----------------------: |
|     2 | Up Again          | Restless   | 100 + 60 P                 | 120 + 80 P                            |   10.8 ± 1.3 |  14.7 ± 1.5 |                     5.1 |
|     2 | Blood Thirst      | Restless   | heals half, 3 rounds       | heals all the damage dealt, 4 rounds  |    3.5 ± 0.9 |   8.1 ± 1.2 |                     5.1 |
|     2 | Gingerbread Guard | Kingdom    | 60 + 40 P                  | 60 + 30 P                             |   13.6 ± 1.7 |  15.6 ± 1.5 |                     5.1 |
|     2 | Roar              | Lost World | 3 hexes, no strike back    | 3 hexes, 50% less damage for 2 rounds |   −2.0 ± 1.5 |   7.4 ± 2.2 |                     5.1 |
|     3 | Royal Pardon      | Realm      | 20 + 10 P                  | 15 + 7 P                              |   13.4 ± 1.2 |  14.7 ± 1.2 |                     6.4 |
|     3 | Terror            | Restless   | 3 rounds                   | 5 rounds                              |    5.2 ± 1.4 |  12.3 ± 1.5 |                     6.4 |
|     3 | Boom Barrel       | Horde      | 20 + 11 P                  | 15 + 8 P                              |   27.2 ± 2.0 |  23.4 ± 2.1 |                     6.4 |
|     3 | Brain Freeze      | Kingdom    | a missed turn              | 15 + 9 P damage and a missed turn     |    3.5 ± 1.3 |  14.3 ± 1.5 |                     6.4 |
|     3 | Gumball Hail      | Kingdom    | 6 + 6 P                    | 5 + 5 P                               |   23.5 ± 1.9 |  20.5 ± 1.6 |                     6.4 |
|     3 | Blood Frenzy      | Lost World | 30% and 2 hexes            | 30% and 1 hex                         |   28.0 ± 2.4 |  12.7 ± 2.5 |                     6.4 |
|     4 | Shining Armour    | Realm      | 30%, 3 rounds              | 25%, 3 rounds                         |   16.9 ± 1.3 |  15.7 ± 1.4 |                    14.4 |
|     5 | Miracle at Dawn   | Realm      | 80 + 30 P                  | 60 + 25 P                             |   27.9 ± 1.6 |  32.9 ± 1.7 |                    19.3 |
|     5 | Nap Time          | Kingdom    | sleep that any damage ends | sleep that nothing ends               |   11.3 ± 1.4 |  23.7 ± 1.6 |                    19.3 |

Before and after are other seeds, so a small difference means little: Royal
Pardon, Gingerbread Guard and Miracle at Dawn heal or raise less than they
did and still read higher here. Boom Barrel's fall is within twice its error;
it is still 1.8 times its level's median.

Nap Time has its own condition, **Napping**: a missed turn, no strike back,
and no waking. Asleep itself is unchanged (damage still wakes it), because
shared spells and creatures use it. Like every Hold it leaves the stack Wary,
so none misses two turns in a row.

### 23.3 The rounds, and what was put back

Four sets of numbers, not three: a fourth was tried after the third, and part
of it put back. Tuned on seeds 1000-1023, then checked on 3000-3039 and
4000-4039.

- **Nap Time with 25% more damage taken**: worth 24.8 against 22.3, not
  needed. **Brain Freeze 30 + 18 P**: 17, more than a level 3 single blow
  should be. **Roar at 40%**: 5.8, close to the floor.
- **The computer keeps Terror until the armies meet** (an own weight in
  `ai.ts`): on the same battles the Restless moved −4.2 ± 2.8 mid and
  +3.0 ± 2.9 late. Dropped; Terror lasts 5 rounds instead, so an early cast
  still counts.
- **Boom Barrel 18 + 10 P and Clockwork Gunners 60 + 35 P**, for the mid
  Horde and Deepforge: on seeds 4000-4019 no gain mid (+0.5 ± 3.0 and
  +2.0 ± 3.2), and the early Deepforge, already too strong, rose by
  4.0 ± 2.0. Both put back.

### 23.4 Magic heroes against might heroes

First, what the might hero's lead is made of. Mixed battles only (a might
hero against a magic one), seeds 1000-1019, taking one thing from every might
hero (`--lever`); the magic hero's win rate, early / mid / late, ±3:

| Might heroes without                          | Magic wins   |
| --------------------------------------------- | ------------ |
| anything taken                                | 35 / 24 / 39 |
| their extra Attack and Defense by level       | 43 / 43 / 56 |
| their army skills (Offence, Armour and so on) | 59 / 66 / 79 |
| their feats                                   | 35 / 29 / 44 |

The army skills weigh most, then Attack and Defense; the feats hardly count.
The lever is what a magic class gains by level, so might heroes keep all they
have: **at every even level from 2 to 12 a magic hero gains, besides the
pattern's stat, +1 Attack or +1 Defense in turn** (Attack at 2, 6 and 10,
Defense at 4, 8 and 12; +3 and +3 in all; `levelStats`,
`src/core/game/hero.ts`). A hero in an old save keeps the stats it has and
gains the new ones from its next level on. Two rules set it: a fighter shows
more Attack + Defense than a caster at every stage, and magic heroes win
42-58%.

| Mean Attack + Defense | level 5 (early) | level 11 (mid) | level 18 (late) |
| --------------------- | --------------: | -------------: | --------------: |
| might hero            |             7.5 |           12.2 |            18.7 |
| magic hero, before    |             3.4 |            5.8 |             9.6 |
| magic hero, now       |             5.4 |           10.7 |            15.6 |

**Magic heroes now win 49 / 42 / 59%** (early / mid / late, ±2.0, 600 mixed
battles a stage, seeds 6000-6039), against 42 / 33 / 44 before on the same
battles. Mid is at the lower edge of the band and late one point above it,
both within their error, so the last level stayed at 12.

Tried:

- one stat at every even level without an end: 42 / 45 / 59 (seeds
  1000-1015);
- +1 Power at every even level instead: 43 / 48 / 59, no better, and it feeds
  the spells' level bands;
- one stat at each of levels 2 to 7: 53 / 37 / 54 (2160 battles on seeds from
  3000), too little mid;
- one stat at each of levels 2 to 9, +4 and +4 in all: 46 / 54 / 56 on seeds
  4000-4039 and 49 / 56 / 65 on 5000-5039 (±2). Too much late, and at level 11
  the magic hero showed more Attack + Defense than the might hero (13.7
  against 12.2).

### 23.5 What is left

- **The Kingdom early 36% and the Deepforge early 64%**: armies (23.1). Their
  own pairing (14%) is most of it. Creatures or prices are the lever.
- **The Kingdom, bead bzc.323.5** (cells of 40 battles, seeds 1000-1003, both
  sides, each error 8; half cells of 20, seeds 1000-1001, each error 11).
  "First prices": Gingerbread Man 44 to 48 gold, Sugarplum 470 to 500.

  | Rules                                       | Early                        | Mid                    |
  | ------------------------------------------- | ---------------------------- | ---------------------- |
  | Before (81d0eaea)                           | 25 of 40                     | 21 of 40 (half: 8/20)  |
  | First creatures do more, old prices         | 34 of 40                     | -                      |
  | The same at the first prices                | 26 of 40; seeds 2000-2003 27 | 32 of 40 (half: 18/20) |
  | Sitting Ducks back to x 150%, Sugarplum 560 | half: 13/20 (14/20 before)   | half: 17/20            |
  | - with Run, Run answered                    | 16 of 40                     | 25 of 40               |
  | - without Nighty-Night                      | 23 of 40                     | 25 of 40               |
  | Both bounded                                | 27 of 40                     | 30 of 40               |

  The might heroes of these battles are the same before and after and carry
  neither Pile On nor a new mighty feat, so their rise comes from the
  creatures. Run, Run unanswered and Nighty-Night share it about equally mid;
  early it is Run, Run. Bounded: Run, Run is unanswered only after a run of 2
  hexes, Nighty-Night comes once a battle for each stack of Sugarplums. **Mid
  was still above the aim** (20 to 26 of 40), early at its upper edge (27).
  **So the Gingerbread Man went to 50 gold and the Sugarplum to 600, the
  current prices: these two are not measured. The next wide run looks at the
  Kingdom first**, against early 27 and mid 30 of 40.
  The Realm early (6 to 8 of 8) loses 5 of 8 even with Run, Run answered and
  6 of 8 without Nighty-Night, and lost 7 of 8 before: neither ability is
  what makes it so (for bzc.323.2).

- **The Deepforge, bead bzc.323.6** (its three builds; nothing before hero
  level 6 changed but the feats Chain Lightning and Soaked Powder, which need
  a Drenched enemy). 80 battles, seeds 1000-1001, both sides: mid 9 of 20
  before and after, late 7 of 20 before and after. Each cell's error is 11
  points, so this only says that nothing went wild. In 100 drafts the
  computer's Thane holds Over the Red Line in 22 at level 11 and 70 at level
  18, its Artificer Everybody Hold Hands in 34 and 73. Not measured: early,
  and what a player who aims for a build gets.

- **The Restless mid 37% and late 35%.** Mid it was 45% on seeds 5000-5039
  and 34% on 4000-4039; late 35 to 41% on every fresh set. The Realm beats
  them 71-83% mid and late. The largest gap left that is not early.
- **The Kingdom mid 65%** here, 55 and 62% on the two sets before. It wins 59%
  there without spells, so much of it is the army again.
- **The Horde mid 41%**, within its error of the band.
- **Magic heroes** at both edges of the band: 42% mid, 59% late (23.4).
- **Under half their level's median still**, not in this round: Plate Up and
  Overheat, which the computer casts before the armies meet (22.6), and Iron
  Wall.

### 23.6 How the runs were made

About 60,000 battles, illegal actions 0. New options of `magic.ts` and
`pool.mjs`: `--has <faction>` (only its battles), `--leans mixed` (only might
against magic) and `--lever <name>` (23.4; give each lever its own tag).
`pool.mjs` now looks at the idle processor time, not the load average, before
it falls back to three processes. A tag is a folder: on a Mac `R3` and `r3`
are the same one, and results of two versions mix there.

```text
node tests/sim/pool.mjs l1 factions --stage early,mid,late --leans mixed --lever might-skills --blocks 5
node tests/sim/pool.mjs fin factions --stage early,mid,late --blocks 10 --from 5000
node tests/sim/pool.mjs fin spells --stage mid,late --of candy --v -,nap-time --blocks 4 --from 5000
```
