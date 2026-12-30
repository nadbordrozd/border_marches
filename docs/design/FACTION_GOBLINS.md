# Faction: The Goblin Horde

Status: canonical for v0.2 (bead `border_marches-bzc.5`, 2026-11-24);
traits and abilities revised by [CREATURES_V3.md](CREATURES_V3.md) (bead
`border_marches-bzc.189`, 2026-11-28).
Written in the terms of [RULES_V2.md](RULES_V2.md), which governs. Damage
and kills follow [GAME_DESIGN.md section 9](GAME_DESIGN.md#9-battle-rules-deterministic).
Prices shared by every faction are in
[ECONOMY.md](ECONOMY.md#6-buildings-every-town-shares).

## 1. Identity

**Genre:** sword-and-sorcery rabble: the horde that pours over the ridge on
a paperback cover, played as slapstick. Their world was a wasteland of
ruined empires and they looted it on the way out.

**Tone:** gleeful, greedy and loud. A plan is whatever the biggest one
shouted last. Friendly fire is how goblins travel. Nobody holds a grudge
for longer than it takes to land.

**In the Marches:** the Horde treats every landfall as salvage that has not
been collected yet. Goblins stop being the MVP's neutral guards and become
a faction; strays and caretakers take over guard duty (concept section 7).

| Property       | Value                                                                                                                       |
| -------------- | --------------------------------------------------------------------------------------------------------------------------- |
| Faction id     | `goblins`                                                                                                                   |
| Native terrain | Badlands (100 per straight step instead of 125)                                                                             |
| Faction colour | `#5fa52a` (goblin green)                                                                                                    |
| Hero classes   | Warlord (might), Weatherwitch (magic)                                                                                       |
| Remains, tags  | Every Horde creature leaves `corpse`; none has an excluded condition                                                        |
| Play style     | Surround one target at a time: every friend next to it makes every blow harder. The cheapest, fastest and most fragile town |

## 2. Magic

| School | Bloom | Accord | Clock | Hush | Storm |
| ------ | ----: | -----: | ----: | ---: | ----: |
| Weight |     4 |      0 |     2 |    2 |     2 |

- **Magic Guild: five levels**, with the Horde's own eight spells always in it
  (War Paint to Smash Everything!, [MAGIC_V3.md](MAGIC_V3.md) section 3; the
  cap was level 3 until bead bzc.303). The weights above choose the guests;
  the heaviest school is Bloom. Storm comes first with the Weatherwitch
  herself (Stormcalling and Thunderclap) and the Boomshamans; the guild leaned
  Storm 4, Bloom 3 until balance round 3 ([BALANCE.md](BALANCE.md) section 9),
  when a Weatherwitch with three or four Storm damage pages at level 5 won
  four battles in five against the other magic heroes. Balance round 4
  (section 10) moved one more weight from Storm to Clock (Clock 2, Storm 2;
  was Clock 1, Storm 3).
- **What the wheel gives the Horde.** Storm owns area Harm. A goblin army
  surrounds what it fights, so its area pages hit its own stacks unless its
  town has the Launch Ramp (section 9) or its hero the feat Firewalkers or
  the Vow of the Pyre. Storm is opposed to Accord and Clock: a Challenged or a Delayed on the
  target is Fuel for a doubled blast (a Sworn link is not, since balance
  round 4). Bloom is allied, so a
  Storm page can Echo the Wolf Riders' Venomed.

## 3. Birthright: Gang Up

> **Gang Up.** +3 Attack for each other Horde-native stack adjacent to the
> target of a Strike, at most +9. It counts for melee attacks, shots and
> retaliations.

Attachment: flat Attack on the native's own Strikes
(`attackModifier`, CREATURES_V3 section 2). It is a trait, so Long Shadow
does not stretch it.

- The preview names the bonus "Gang Up". Splash and Cleave Strikes count the
  friends next to each stack they hit.
- Guests in a Horde army neither get it nor count for it, and the neutral
  Goblins, Ogres and Warbosses of the map have no trait.

**Launched** is no longer the birthright. It comes from the Launch Ramp
(section 9):

> **Launched.** When a native stack is caught in an area effect made by the
> side it currently fights for, it takes no damage and no condition from
> that effect and is pushed 3 hexes directly away from the effect's centre
> hex. A native standing on the centre hex is pushed 3 hexes along its row
> toward the enemy's deployment column instead.

- An **area effect** is any Strike or Harm whose rule names more than one
  hex: splash, Cleave, an area page, the Weatherwitch's Command. Every such
  rule names its centre hex.
- The push follows RULES_V2 1.7: it stops before a blocking feature, a
  stack or the edge, and hazards on the way apply.
- Sides are read live (law 4): a Turned goblin stack is Launched by the
  blasts of the side it is fighting for.
- Without the Ramp, Thunderclap and Kaboom hit the Horde's own goblins like
  anybody else. Splash and Cleave never hit friends.

## 4. Roster

| Tier | Unit         |  HP | Atk | Def | Dmg | Speed | Shots | Growth/week | Cost              |   FV | Abilities                       |
| ---: | ------------ | --: | --: | --: | --: | ----: | ----: | ----------: | ----------------- | ---: | ------------------------------- |
|    1 | Goblin       |   8 |   6 |   4 |   2 |     5 |     - |          20 | 30 gold           |   60 | Dirty Fighting                  |
|    2 | Bomb Chucker |  15 |   7 |   4 |   3 |     4 |     8 |          10 | 100 gold          |  130 | Splash Bomb                     |
|    3 | Wolf Rider   |  16 |   8 |   4 |   5 |     8 |     - |           8 | 200 gold          |  143 | Savage Bite                     |
|    4 | Boomshaman   |  37 |  10 |   8 |   8 |     5 |     - |           4 | 470 gold          |  327 | Caster: Thunderclap; Boom Stick |
|    5 | Ogre         |  85 |  12 |  10 |  22 |     5 |     - |           2 | 1300 gold         |  908 | Smash                           |
|    6 | Orc Warboss  | 200 |  16 |  12 |  38 |     6 |     - |           1 | 3000 gold + 2 ore | 2092 | Cleave                          |

**Deeper tiers (bead `border_marches-bzc.253`, [BALANCE.md](BALANCE.md)
section 17).** Tiers 4-6 are stronger and dearer. The Orc Warboss is the
**cheap bruiser**: a mid-weight tier 6 (200 health, one a week) at the best
fight value per gold of the tier 6s (3000 gold and 2 ore), the Horde's
numbers carried to the top. One week of all six dwellings: 10,680 gold, 2
ore; fight value 8860 (9300 gold, 2 ore and 8008 before) on paper,
before area damage, which the fight value formula does not see. The slowest
creature has Speed 4 (Bomb Chuckers), so a full army moves 1500 a day.
Stats, costs and growth are those of [CREATURES_V3.md](CREATURES_V3.md) section 13 (bead `border_marches-bzc.191`),
but the Boomshaman (400 gold, was 380) and the Ogre (1100, was 950, the best
tier 5 per gold): balance round 6 ([BALANCE.md](BALANCE.md) section 12),
because the Horde without heroes won 70-74% in the middle and late game.

The Goblin, Bomb Chucker, Wolf Rider, Ogre and Orc Warboss are one record
each, so the neutral stacks of them on the map have these numbers too.

## 5. Abilities

| Unit         | Ability            | Exact rule                                                                                                                                                                                      |
| ------------ | ------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Goblin       | **Dirty Fighting** | The Goblins' melee attack is not retaliated while another Horde-native stack of their side is adjacent to the target.                                                                           |
| Bomb Chucker | **Splash Bomb**    | The shot also makes a shot Strike at x 50% on every enemy stack adjacent to the target. No hex targeting, no friendly fire.                                                                     |
| Wolf Rider   | **Savage Bite**    | A stack struck by the Wolf Riders in melee (attack or retaliation) gains Venomed, size 3, clock 2 (the MVP Venom): -3 Defense until the end of the next round.                                  |
| Boomshaman   | **Caster**         | One page: **Thunderclap**, cast once. `castPower` 1, `castDivisor` 2, `castCap` 8.                                                                                                              |
|              | **Boom Stick**     | The stack the Boomshamans attack is pushed 2 hexes directly away before it retaliates; no longer next to them, it does not. With something behind it, it stays and strikes back.                |
| Ogre         | **Smash**          | The Ogres' melee attack deals x 150% to a stack that has already retaliated this round.                                                                                                         |
| Orc Warboss  | **Cleave**         | After the Warbosses' melee attack, a special Strike at x 50% on every other enemy stack adjacent to them. No friendly fire. Only the target retaliates. Bends GAME_DESIGN 9.3 (one stack only). |

- **Thunderclap** is the Storm tier 1 area page at the RULES_V2 2.4 budget:
  Harm 12 + 6 P to every stack on the chosen hex and adjacent to it (4
  Boomshamans, Power 3: 30 each). It hits friends: that is a rule of the
  spell. If the spell list names the tier 1 area page differently, the
  Boomshaman lists that page. A hero's Thunderclap deals 15 + 7 P since bead
  bzc.306; the Boomshamans keep their number.
- Dirty Fighting is a creature ability, so Long Shadow stretches the friend's
  distance. A guest beside the target does not count, and the map's neutral
  Goblins never get it (they have no trait), so no guard denies a
  retaliation.
- Cut by CREATURES_V3: Cannonball (stays with the Great Flinger, section 9),
  the hex-targeted Bomb, Set off, Hurl and Stomp.

- **Boom Stick** (bead bzc.323.4) uses Gore's push (`knockBack`). Before it a
  Boomshaman whose page was spent was a plain fighter.

### 5.1 Drills

A Drill is bought once per player and then applies to all of that player's
stacks of the creature (ECONOMY 6.3).

| Drill building | Unit         | Ability          | Exact rule                                                                                                                   |
| -------------- | ------------ | ---------------- | ---------------------------------------------------------------------------------------------------------------------------- |
| Mosh Pit       | Goblin       | **Sharp Sticks** | The Goblins' Strikes ignore half of the target's Defense (rounded down, before Defend). Applies to retaliations too.         |
| Pitch Vats     | Bomb Chucker | **Fire Pots**    | The stack hit directly by a shot gains Burning with size 1 x the Bomb Chuckers' count and clock 2. The splash does not burn. |
| Racing Track   | Wolf Rider   | **Hit and Run**  | After the Wolf Riders' melee attack and its retaliation, they may walk up to 3 hexes.                                        |

## 6. Combos

The worked numbers below were computed with the creature stats from before
bead `border_marches-bzc.191` (the tests pin them,
`tests/core/battle/pinned-stats.ts`); the rules they show are unchanged.

Hero: a Warlord with Attack 3 and Defense 1. Enemies are MVP neutral Orc
Brutes (HP 28, Atk 9, Def 6, Dmg 6). Each is reproduced by
`tests/core/battle/faction-combos.test.ts`.

### 6.1 Everyone on that one (Gang Up, Dirty Fighting, Smash)

12 Orc Brutes, with 20 Goblins already beside them. 10 Wolf Riders, 20 more
Goblins and 2 Ogres close in.

| Step                                                   | Calculation                                         | Result                                                     |
| ------------------------------------------------------ | --------------------------------------------------- | ---------------------------------------------------------- |
| Wolf Riders attack first and draw the retaliation      | A 7+3 hero+3 Gang Up, D 6; 10 x 4 x 1.35            | 54: 1 kill. Venomed (-3 Defense). The reply kills 4 riders |
| Goblins attack, with two friends beside the Brutes     | A 4+3+6, D 3, M 1.50; 20 x 2 x 1.50                 | 60: 3 kills. **No retaliation** (Dirty Fighting)           |
| Ogres attack last, against a stack that has retaliated | A 14+3+9, D 3, M 2.15; 2 x 16 x 2.15 x 1.50 (Smash) | 103: 3 kills, and nothing left to reply with. **Brutes 5** |

### 6.2 Into the crowd (Splash Bomb, Fire Pots, Gang Up)

15 Bomb Chuckers with Fire Pots shoot one of three Brute stacks standing
together, with 12 Goblins beside two of them.

| Step                                 | Result                                                         |
| ------------------------------------ | -------------------------------------------------------------- |
| Direct shot (Gang Up +3)             | 58: 2 kills, and Burning 15                                    |
| Splash on the two neighbours, at 50% | 29 on the one the Goblins also touch (1 kill), 25 on the other |
| The Goblins                          | Untouched: splash never hits a friend                          |

### 6.3 The boss in the middle (Cleave)

Two Warbosses stand between three stacks of 20 Brutes and attack one.

| Step                         | Calculation             | Result                             |
| ---------------------------- | ----------------------- | ---------------------------------- |
| The attack (Gang Up +3)      | 2 x 32 x M              | 121: 4 kills                       |
| Cleave on the other two      | x 50%, no Gang Up there | 56 on each: 2 kills each           |
| Retaliation: the target only |                         | 71 to the Warbosses, neither falls |

### 6.4 The builds

[BUILDS.md](BUILDS.md#the-goblin-horde) lists the ways to play the Horde and
its mighty feats (bead bzc.323.4): All Pile On (Who's Next?), Big Luck (Pass
It On), Goblin Artillery (Incoming!) and Fireworks (One Thing Led to
Another). Each is played on a hand-built battle in
`tests/core/battle/builds-goblins.test.ts`.

## 7. Hero classes

Skill names are the kinds of [CONTENT_TAXONOMY.md](CONTENT_TAXONOMY.md)
section 3.2; the content bead fixes the final names.

| Property        | Warlord (might)                       | Weatherwitch (magic)                                 |
| --------------- | ------------------------------------- | ---------------------------------------------------- |
| Starting stats  | Attack 3, Defense 1, Power 1, Lore 1  | Attack 1, Defense 0, Power 3, Lore 2                 |
| Stat pattern    | A, D, A, P, A, D, A, L, A, P          | P, L, P, A, P, L, A, P, L, D                         |
| Starting skills | Offence 1, Leadership 1               | Storm 1, Scrollcraft 1; page: Jolt                   |
| Starting army   | 19 Goblins, 5 Bomb Chuckers (FV 1790) | 11 Goblins, 4 Bomb Chuckers, 2 Boomshamans (FV 1834) |
| Native terrain  | Badlands                              | Badlands                                             |
| Command         | Heave-Ho                              | Kaboom                                               |

Balance round 6 ([BALANCE.md](BALANCE.md) section 12) gave the Warlord
Leadership 1 (Banner) in place of Logistics 1 (the might Horde won 33-42%
in the middle and late game) and the Weatherwitch Jolt in place of
Thunderclap as her starting page (the magic Horde won 72% early).

**Heave-Ho** (Warlord). Up to C + 1 times: choose a friendly stack and a
hex in a straight hex line from it; the stack is pushed 4 hexes toward that
hex. It is the fastest way to gang up. With the Great Flinger, natives that
stop beside an enemy also make their Cannonball (+100% after 4 hexes); the
feat Incoming! does the same without the town, and both strike together.

**Kaboom** (Weatherwitch). Choose a hex. Every stack on it or adjacent to
it takes Harm 30 x C. This is an area effect centred on that hex: it hits
the caster's own stacks too, unless the Launch Ramp makes natives Launched or
the hero has Firewalkers.

| Skill      | Warlord | Weatherwitch |     | Skill       | Warlord | Weatherwitch |
| ---------- | ------: | -----------: | --- | ----------- | ------: | -----------: |
| Bloom      |       2 |            6 |     | Fortune     |       7 |            7 |
| Accord     |       0 |            0 |     | Captaincy   |       8 |            4 |
| Clock      |       1 |            2 |     | Omens       |       3 |            6 |
| Hush       |       1 |            4 |     | Logistics   |       8 |            5 |
| Storm      |       3 |           10 |     | Pathfinding |       6 |            5 |
| Offence    |      10 |            4 |     | Scouting    |       5 |            5 |
| Armour     |       3 |            1 |     | Wellspring  |       1 |            7 |
| Archery    |       6 |            6 |     | Learning    |       2 |            4 |
| Riposte    |       3 |            1 |     | Estates     |       5 |            4 |
| Standards  |       3 |            2 |     | Mustering   |       7 |            4 |
| Tactics    |       7 |            4 |     | Parley      |       2 |            1 |
| Leadership |       4 |            2 |     | Scrollcraft |       3 |            9 |

## 8. Named heroes

Each hero's special has a name of its own, and each hero a short life
story: both are in `src/data/hero-lore.ts` (bead bzc.296). A **Knack** is a
rule only that hero has (RULES_V2 3.7).

| Hero                 | Class        | Special          | Specialty                                                 |
| -------------------- | ------------ | ---------------- | --------------------------------------------------------- |
| Grukk Manyteeth      | Warlord      | One Big Litter   | Creature: Goblins                                         |
| Big Olga Anvilfist   | Warlord      | Best of Three    | Creature: Ogres                                           |
| Skarn the Loud       | Warlord      | Outside Voice    | Command: Heave-Ho counts C one higher                     |
| Nix Fingers          | Warlord      | Loose Change     | Resource: 250 gold each day                               |
| Old Mother Squall    | Weatherwitch | The Bad Knee     | Spell: Thunderclap                                        |
| Zizzik Sparkwhisker  | Weatherwitch | Don't Touch That | Spell: Set off                                            |
| Snagga Three-Kettles | Weatherwitch | Strong Tea       | Knack: the three weakest stacks start Fired Up 3, clock 3 |
| Pim Powderkeg        | Weatherwitch | Short Fuse       | Creature: Bomb Chuckers                                   |

## 9. Town: the Warcamp

Starts with the Village Hall, the Goblin Holes, and a Tavern. One building
per day. Costs marked "common" are in
[ECONOMY.md](ECONOMY.md#6-buildings-every-town-shares).

| Building                          | Cost                                    | Requires              | Effect                                                                                                                                |
| --------------------------------- | --------------------------------------- | --------------------- | ------------------------------------------------------------------------------------------------------------------------------------- |
| Village, Town, City Hall          | common                                  | common                | Income 500, 1000, 2000 gold a day                                                                                                     |
| Stakes                            | common (Fort 1)                         | -                     | Fort level 1; needed for the Wolf Kennels                                                                                             |
| Scrap Wall                        | common (Fort 2)                         | Stakes                | Fort level 2                                                                                                                          |
| Skull Tower                       | common (Fort 3)                         | Scrap Wall, City Hall | Fort level 3 with its tower                                                                                                           |
| Marketplace, Resource Silo        | common                                  | common                | Trade; +1 wood and +1 ore a day                                                                                                       |
| Magic Guild 1 to 5                | common                                  | common                | All five levels                                                                                                                       |
| Tavern                            | (start)                                 | -                     | Hire heroes                                                                                                                           |
| Goblin Holes (T1)                 | (start)                                 | -                     | Goblins                                                                                                                               |
| Powder Shed (T2)                  | 700 gold, 8 wood                        | Goblin Holes          | Bomb Chuckers                                                                                                                         |
| Wolf Kennels (T3)                 | 1000 gold, 8 wood                       | Stakes                | Wolf Riders                                                                                                                           |
| Hex Hut (T4)                      | 4500 gold, 15 wood, 4 essence           | Powder Shed           | Boomshamans                                                                                                                           |
| Ogre Pit (T5)                     | 11000 gold, 25 wood, 10 ore, 3 essence  | Wolf Kennels          | Ogres                                                                                                                                 |
| Boss Tent (T6)                    | 24000 gold, 30 wood, 20 ore, 15 essence | Ogre Pit, Hex Hut     | Orc Warbosses                                                                                                                         |
| Mosh Pit (Drill)                  | 800 gold, 5 wood                        | Stakes                | Goblins gain Sharp Sticks                                                                                                             |
| Pitch Vats (Drill)                | 1000 gold, 8 wood                       | Powder Shed           | Bomb Chuckers gain Fire Pots                                                                                                          |
| Racing Track (Drill)              | 1500 gold, 10 wood                      | Wolf Kennels          | Wolf Riders gain Hit and Run                                                                                                          |
| Loot Pile (special)               | 1500 gold, 10 wood                      | Marketplace           | After each battle won by a hero of its owner, that player gains gold equal to the XP the battle gave. One Loot Pile counts per player |
| Launch Ramp (special)             | 2500 gold, 15 wood, 5 ore               | Ogre Pit              | While its owner holds it, in that player's battles natives are Launched (section 3), and gain Lucky when thrown                       |
| The Great Flinger (Keystone Hall) | the Keystone                            | City Hall             | Common Keystone effects, and every native stack in its owner's armies has Cannonball                                                  |

**Cannonball** (the Great Flinger): after the stack is pushed or pulled 1 or
more hexes and stops adjacent to an enemy stack, it makes a special Strike
on the stack that stopped it, or else on the nearest adjacent enemy, at +25%
for each hex it was moved (max +150%). It is not retaliated.

Every building: 79,000 gold, 224 wood, 107 ore, 40 essence (26 buildings
with the three the town starts with and the Great Flinger). The tier 6
chain (Powder Shed, Stakes, Wolf Kennels, Hex Hut, Ogre Pit, Boss Tent)
costs 43,200 gold, 101 wood, 30 ore and 22 essence: the cheapest in gold and
the hungriest for wood. The tier 4-6 dwellings cost Heroes prices since
bead bzc.243 (were 1800, 2800 and 5500 gold); the income arithmetic is
[BALANCE.md section 14](BALANCE.md).

## 10. Art

| Unit         | Sprite                                             |
| ------------ | -------------------------------------------------- |
| Goblin       | Pulp Wars `goblin`                                 |
| Bomb Chucker | Pulp Wars `bomb-chucker`                           |
| Wolf Rider   | Pulp Wars `wolf-rider`                             |
| Boomshaman   | New (a goblin with a lightning rod and a bad idea) |
| Ogre         | Pulp Wars `ogre`                                   |
| Orc Warboss  | Pulp Wars `orc-warboss`                            |

`orc-brute`, `troll`, `rocket-cart` and `scrap-buggy` stay available as
neutral guards and strays. Launched has a tumbling flight animation.

## 11. Notable calls

| Call                                                                                       | Why                                                                                                                            |
| ------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------ |
| "Goblin stack" in Dirty Fighting means a Horde native (one with Gang Up)                   | CREATURES_V3 3.3 says "another Horde stack", and 3.6 that no neutral guard denies retaliation                                  |
| Launch Ramp: natives become Launched, and keep the Lucky the Ramp gave before              | CREATURES_V3 section 6; without the Lucky the building would lose its old effect                                               |
| The Wolf Riders' Worry is renamed Savage Bite (same rule)                                  | The name CREATURES_V3 uses                                                                                                     |
| Launched also blocks conditions, and a native on the centre hex is thrown toward the enemy | "Unharmed" should mean it; bombing your own goblins forward is still a trick for a player with the Ramp                        |
| The Warboss's bent rule is an area melee attack that spares friends                        | A boss in a crowd of goblins must be safe to use                                                                               |
| Guild capped at 3 (five levels since bead bzc.303); Accord weight 0                        | The might faction of the three; its magic is creature casters, Commands and scrolls (the Weatherwitch starts with Scrollcraft) |
| The cheapest roster and tier 6 chain                                                       | Gang Up and area damage are not in the fight value formula                                                                     |
| The Loot Pile pays gold equal to battle XP                                                 | An income that rewards fighting instead of waiting; about 1100 gold in week 1 and 5000 in week 4 for one busy hero             |
| Thunderclap is named here before the spell list exists                                     | The Boomshaman and the Weatherwitch need a page; it is defined by its RULES_V2 2.4 budget                                      |

**Engine asks** (no new noun or verb): an "area effect" flag with a centre
hex on Strikes and Harm; shots that may target any hex; a reaction trigger
"after being pushed or pulled" (not in the examples of RULES_V2 1.10); a
battle-setup flag per side for Drills and town specials.
