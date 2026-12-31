# Faction: The Candy Kingdom

Status: in the game and playable since the integration bead
(`border_marches-bzc.117`, 2026-11-27), from the design of bead
`border_marches-bzc.109`; the beads of
[section 14](#14-implementation-beads) built it. Balanced in round 6
([BALANCE.md](BALANCE.md) section 12, bead `border_marches-bzc.220`, which
took in the balance bead 8, bzc.118): the Gingerbread Man costs 44 gold. Traits and abilities revised by
[CREATURES_V3.md](CREATURES_V3.md) (bead `border_marches-bzc.189`,
2026-11-28). Written in the terms of
[RULES_V2.md](RULES_V2.md), which governs. Damage and kills follow
[GAME_DESIGN.md section 9](GAME_DESIGN.md#9-battle-rules-deterministic).
Prices shared by every faction are in
[ECONOMY.md](ECONOMY.md#6-buildings-every-town-shares).

## 1. Identity

**Genre:** fairy-tale confectionery: the gingerbread cottage in the wood
and the land of sweets at the end of the ballet, told by a grandmother who
leaves the ending vague. A whole sugar kingdom made landfall while its
story was still at the part where the children are invited in.

**Tone:** sweet, polite, very welcoming and a little hungry. Everyone
offers you something; nobody is in a hurry for you to leave. It is always
four o'clock, so it is always nearly tea time. Cute first: the sinister part
is in what the rules let the Kingdom do, never in the art (nobody is eaten
on screen, nothing is gory).

**In the Marches:** the Kingdom came in through the Clock engine, which
holds arriving worlds until there is room, and it was held so long that
everything in it set: candied, glazed, preserved in sugar glass, every clock
stopped at four. It treats the rest of the Marches as guests who have not
been asked in yet. Winders call it the best-kept landfall in the Marches.
Sextons will not go in.

| Property       | Value                                                                                                                                                                                       |
| -------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Faction id     | `candy`                                                                                                                                                                                     |
| Native terrain | Chocolate (terrain id `frosting`), the Kingdom's own candy ground (100 per straight step instead of 125; section 11, bead bzc.115)                                                          |
| Faction colour | `#e2589b` (strawberry pink)                                                                                                                                                                 |
| Hero classes   | Nutcracker (might), Confectioner (magic)                                                                                                                                                    |
| Remains, tags  | Every Candy creature leaves `sweets`, the first creatures that do (RULES_V2 1.5); none has an excluded condition                                                                            |
| Play style     | Come in and stay. Every native touch leaves the enemy Stuck; Gingerbread Men raid and run home, Peppermint Archers shoot the stuck, and the Dragon flies in and breathes through two stacks |

How it differs from the other three: the Realm wins with extra turns and
pairs, the Restless by losing first and getting up, the Horde by blowing
everything apart. The Candy Kingdom wins by **holding the enemy where it
is** and taking its own turns early: it pulls where the Horde pushes, and it
plays with the timeline (who acts first, who cannot move) rather than with
damage or numbers.

## 2. Magic

| School | Bloom | Accord | Clock | Hush | Storm |
| ------ | ----: | -----: | ----: | ---: | ----: |
| Weight |     1 |      3 |     4 |    2 |     0 |

- **Magic Guild: five levels**, with the Kingdom's own eight spells always in
  it (Sugar Rush to Nap Time, [MAGIC_V3.md](MAGIC_V3.md) section 3; the cap was level 4 until bead
  bzc.303). The weights above choose the guests; the heaviest school is
  Clock.
- **Where it sits on the wheel.** The wheel places a faction at the
  direction of its weights summed as vectors (`leaningAngle`,
  `src/ui/magic-wheel-model.ts`). These weights put the Kingdom at 126
  degrees, between Accord and Clock, exactly halfway between the Realm (54
  degrees) and the Restless (198 degrees) and as far from the centre as
  both (length 4.98). That was the widest empty arc of the wheel; the Horde
  sits at 306. The weights are the Realm's (3, 4, 2, 0, 1) turned one
  school clockwise, and the Restless's (0, 1, 3, 4, 2) are the Kingdom's
  turned once more: the Kingdom is the step between them, and the Hush to
  Storm arc stays free for a later faction.
- **What the wheel gives the Kingdom.** Stuck (section 3) is a Clock bane,
  so every Accord and Hush page cast on a stuck stack may Echo it a round
  longer (a Soft Words or a Bad Omen keeps a stack stuck). Clock is opposed
  to Bloom and Storm: an enemy's Venomed, Burning or Ripening is Fuel for a
  doubled Appointment, Treacle or Deadline; Accord is opposed to Hush and
  Storm, so the Restless's Shaken and Jinxed are Fuel for Accord pages.
- **The price.** Storm, weight 0, is opposed to both of the Kingdom's main
  schools, and Bloom, weight 1, to Clock. A Horde hero (Bloom 4, Storm 2)
  or any Storm hero may burn the Stuck on its own stacks as Fuel: heat melts
  toffee. Storm's fire and area Harm are what the Kingdom fears.

## 3. Birthright: Sticky

> **Sticky.** A stack struck in melee by a native stack, by an attack or a
> retaliation, gains **Stuck** with clock 2: it cannot walk until the end of
> the next round. (A Taffy Wrangler with Tight Knot makes clock 3.)

Attachment: on a native's Strike (RULES_V2 3.8), adding a condition rather
than a Strike. The rule it bends: GAME_DESIGN 9.3, "Move: up to Speed hexes"
(a stuck stack cannot walk).

**Stuck** (condition kind): Clock, bane, clock 2 as made, size 0, no gate,
not a Hold, not a link. While a stack bears it, it **cannot walk**: neither
the walk of a move or a move and attack, nor any rule that replaces its walk
(the Vampires' Mist, a Sworn stack's Change places). Everything else stays
open: attacking an adjacent stack, shooting (only with no enemy adjacent,
as ever), casting, abilities that do not walk, Wait and Defend. Other rules
may still move it: pushes, pulls, swaps and teleports (Launched, Hurl,
Heave-Ho, the Change Places page, Come In, Dear).

- **The way out** (bead bzc.323.5). A stack that Defends ends its Stuck and
  is **Pulled Free** (condition `loose`, clock 2): nothing sticks to it until
  the end of the next round. Raiders that strike from out of reach can cost a
  stack a turn, never the whole battle.
- **It is "you cannot leave", never "you cannot come".** Stuck comes from
  melee, so a stuck stack is always one already in contact, and it can
  always hit what holds it. No Candy shot makes it. That is why it is not a
  Hold and needs no Wary.
- A stuck shooter that a native stands beside can neither shoot nor walk
  clear: it fights in melee at half damage until the native dies or moves.
- Stuck lands after the Strike's own on-strike rules and before the
  retaliation. Every native melee Strike refreshes it (same kind: the longer
  clock wins, RULES_V2 1.3), so a stack in a melee with natives stays stuck.
- Sides are read live (law 4): a native stack that is Turned sticks what it
  strikes for its new side. Guests in a Candy army do not stick.
- **Counters are in the grammar.** Pass on moves Stuck to an adjacent stack
  (often the native that made it); Wind shortens it; Set off ends it for
  Harm; any Bloom or Storm page with a size burns it as Fuel. The Horde bombs its own
  goblins free (Launched is a push), the Realm swaps with the Change Places
  page, and a Restless stack that dies gets up without it.
- **Admission** (RULES_V2 1.3, three makers and three users across two
  factions or schools). Makers: Sticky; the Confectioner's Command Come In,
  Dear (section 7); a new Wonder, the Flypaper Ribbon (section 5.2). Users:
  the Peppermint Archers' Sitting Ducks; the Nutcracker's Command Crack!;
  the feat Pile On, which counts twice against a Stuck stack
  (CONTENT_HEROES 2).
- The concept's sketch of this faction (the Sweetlands, Bloom, birthright
  Edible: eat an adjacent friendly stack whole) is not used: Bloom is the
  Horde's heaviest school, and eating a living stack needs a new verb and
  spends creatures for good. Its eating survives in the Larder (section 9),
  which feeds on sweets instead.

## 4. Roster

| Tier | Unit              |  HP | Atk | Def | Dmg | Speed | Shots | Growth/week | Cost                  |   FV | Abilities                       |
| ---: | ----------------- | --: | --: | --: | --: | ----: | ----: | ----------: | --------------------- | ---: | ------------------------------- |
|    1 | Gingerbread Man   |   9 |   6 |   3 |   3 |     6 |     - |          15 | 50 gold               |   75 | Run, Run                        |
|    2 | Peppermint Archer |  16 |   7 |   3 |   3 |     5 |    10 |           9 | 115 gold              |  130 | Sitting Ducks                   |
|    3 | Taffy Wrangler    |  18 |   6 |   7 |   4 |     6 |     - |           7 | 230 gold              |  140 | Lasso                           |
|    4 | Sugarplum         |  40 |   9 |  10 |  12 |     6 |     - |           4 | 600 gold              |  427 | Caster: Late Bell; Nighty-Night |
|    5 | Gummy Bear        | 110 |  11 |  14 |  12 |     4 |     - |           2 | 1350 gold             |  817 | Chewy                           |
|    6 | Rock Candy Dragon | 300 |  19 |  17 |  55 |     8 |     - |         0.5 | 5000 gold + 3 essence | 3597 | Crystal Breath, Flies           |

**Deeper tiers (bead `border_marches-bzc.253`, [BALANCE.md](BALANCE.md)
section 17).** Tiers 4-6 are stronger and dearer. The Rock Candy Dragon is
a **heavyweight**, the Heroes dragon: 300 health, Speed 8, flying, 5000 gold
and 3 essence, and its Grotto grows **one every two weeks** (one the day it
is built). One week of all six dwellings: 10,995 gold, 1.5 essence; fight
value about 8416 (9965 gold before balance round 7 ([BALANCE.md](BALANCE.md) section 20), which made the Taffy Wrangler 230 gold (210), the Sugarplum 470 (440) and the Gummy Bear 1350 (1270): the Kingdom won 60% pooled; 9065 gold, 1 essence and 7808 before bzc.253) on
paper: Crystal Breath, Chewy (half of one blow a round), Lasso and Sticky
are not in the fight value formula. Stats, costs and growth are those of [CREATURES_V3.md](CREATURES_V3.md) section 13 (bead `border_marches-bzc.191`),
but the Gingerbread Man: 50 gold and the Sugarplum 600 since bead bzc.323.5,
which gave both more to do; the Gingerbread Man was 44 since balance round 6 ([BALANCE.md](BALANCE.md)
section 12; it was 42, and the Kingdom won 61-66% in four report cells).
The slowest creature has Speed 4 (Gummy Bears), so a full army moves 1500 a
day; an early army of Gingerbread Men and Peppermint Archers moves 1550.

The Gingerbread Man is the fastest tier 1 (Speed 6): it reaches the enemy
first, sticks it and runs home. The Gummy Bear is a slow wall: 110
health and Chewy. Every creature is new art
(section 10).

## 5. Abilities

"Adjacent" means sharing a hex edge.

| Unit              | Ability            | Exact rule                                                                                                                                                                                                            |
| ----------------- | ------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Gingerbread Man   | **Run, Run**       | After the attack and every reaction they walk back to the hex they started it on (CREATURES_V3 3.8, P3). The target cannot retaliate if the hex they strike from is 2 or more from there, so running round it counts. |
| Peppermint Archer | **Sitting Ducks**  | The Peppermint Archers' shots are x 150% against a Stuck stack.                                                                                                                                                       |
| Taffy Wrangler    | **Lasso**          | Stacks the Wranglers attack cannot retaliate.                                                                                                                                                                         |
| Sugarplum         | **Caster**         | One page: **Late Bell**, cast once. `castPower` 1, `castDivisor` 2, `castCap` 8.                                                                                                                                      |
| Sugarplum         | **Nighty-Night**   | Once a battle for each Sugarplum stack: the stack it attacks falls Asleep through its next turn, before it retaliates. Any damage wakes it. A target that cannot be put to sleep does not use it up.                  |
| Gummy Bear        | **Chewy**          | The first melee Strike against the Gummy Bears each round, an attack or a retaliation, is x 50%.                                                                                                                      |
| Rock Candy Dragon | **Crystal Breath** | The Dragons' melee attack also strikes the enemy on the hex behind the target, in a straight line, at full damage. Never a friend; it does not stick.                                                                 |
| Rock Candy Dragon | **Flies**          | Their walk goes to any free hex within Speed, whatever is in the way.                                                                                                                                                 |

- **Nighty-Night** is a Hold: the sleeper is Wary afterwards, so it is never
  put down twice in a row, and while it is Wary it strikes back.
- **Run, Run** needs no choice: it takes the place of a walk after the
  attack. They stay where they struck if they are Stuck or the start hex is
  taken.
- **Late Bell** is the Clock tier 1 page (end Hastened on the target, then
  Delayed, clock 2).
- Chewy reads a per-round "struck in melee" flag; a shot does not use it up.
- Cut by CREATURES_V3: Sugar Rush, Reel In, Wind and Afters (time tricks and
  clicks).

### 5.1 Drills

A Drill is bought once per player and then applies to all of that player's
stacks of the creature (ECONOMY 6.3).

| Drill building | Unit              | Ability               | Exact rule                                                                                               |
| -------------- | ----------------- | --------------------- | -------------------------------------------------------------------------------------------------------- |
| Bread Oven     | Gingerbread Man   | **Hot from the Oven** | The Gingerbread Men start each battle Hastened, clock 1.                                                 |
| Mint Press     | Peppermint Archer | **Cool Mint**         | Every other volley of the Peppermint Archers (first, third, ...): the stack hit gains Slowed 1, clock 2. |
| Pulling Hooks  | Taffy Wrangler    | **Tight Knot**        | The Stuck the Wranglers' own Sticky makes has clock 3, attacking or replying.                            |

### 5.2 New content outside the faction

Stuck needs makers and users outside the Kingdom (section 3):

| Kind   | Name                 | Slot, value  | Rule                                                                                                        | Kinds       |
| ------ | -------------------- | ------------ | ----------------------------------------------------------------------------------------------------------- | ----------- |
| Wonder | **Flypaper Ribbon**  | Pocket, 4000 | An enemy that attacks one of your stacks, in melee or with a shot, becomes Stuck, clock 2.                  | makes Stuck |
| Feat   | **Pile On** (change) | -            | Strikes by your stacks are x 125% against a Delayed, Slowed or Shaken stack and x 150% against a Stuck one. | uses Stuck  |

## 6. Combos

The worked numbers below were computed with the creature stats from before
bead `border_marches-bzc.191` (the tests pin them,
`tests/core/battle/pinned-stats.ts`); the rules they show are unchanged.

Hero: a Nutcracker with Attack 2 and Defense 2. Enemies are MVP neutrals:
Orc Brutes (HP 28, Atk 9, Def 6, Dmg 6, Speed 4) and neutral Bomb Chuckers
(HP 12, Atk 6, Def 3, Dmg 3, Speed 4). Each is reproduced by
`tests/core/battle/candy.test.ts`.

### 6.1 Raid and run home (Run, Run, Sticky, Sitting Ducks)

15 Gingerbread Men stand four hexes from 14 enemy Bomb Chuckers; 15
Peppermint Archers wait behind.

| Step                                    | Result                                        |
| --------------------------------------- | --------------------------------------------- |
| The Gingerbread Men walk up and attack  | 34: 2 kills. The Chuckers are Stuck           |
| Run, Run                                | The Gingerbread Men are back on their own hex |
| The Archers shoot, Sitting Ducks x 150% | 87: 8 kills. **Chuckers 4**                   |

The raiders end where nothing can reach them first, and the shooters fire
into a stack that cannot walk away.

### 6.2 Breathe and lasso (Crystal Breath, Flies, Lasso)

2 Dragons and 8 Taffy Wranglers face two stacks of 12 Brutes, one behind the
other.

| Step                                    | Result                                         |
| --------------------------------------- | ---------------------------------------------- |
| The Dragons fly in and attack the first | 95 on each stack: 3 kills each                 |
| One retaliation                         | 37: no Dragon falls                            |
| The Wranglers attack the same stack     | 48: 2 kills, **no retaliation** (Lasso), Stuck |

### 6.3 The builds

[BUILDS.md](BUILDS.md#the-candy-kingdom) lists the ways to play the Kingdom
and its mighty feats (bead bzc.323.5): Flypaper (And Again!), One Big Bite,
Straight from the Oven (You Can't Catch Me) and Bedtime (While You Were
Sleeping). Each is played on a hand-built battle in
`tests/core/battle/builds-candy.test.ts`.

## 7. Hero classes

Skill names are the kinds of [CONTENT_TAXONOMY.md](CONTENT_TAXONOMY.md)
section 3.2, as in the other faction documents. Weights are 0 to 10
(RULES_V2 3.3).

| Property        | Nutcracker (might)                                 | Confectioner (magic)                                                             |
| --------------- | -------------------------------------------------- | -------------------------------------------------------------------------------- |
| Starting stats  | Attack 2, Defense 2, Power 1, Lore 1               | Attack 1, Defense 1, Power 2, Lore 2                                             |
| Stat pattern    | D, A, D, P, A, D, L, A, D, P                       | L, P, L, D, P, L, A, P, L, D                                                     |
| Starting skills | Armour 1, Tactics 1                                | Clock 1, Omens 1; page: Appointment (the Clock tier 1 scheduled Harm, 24 + 12 P) |
| Starting army   | 15 Gingerbread Men, 5 Peppermint Archers (FV 1775) | 7 Gingerbread Men, 3 Peppermint Archers, 2 Sugarplums (FV 1769)                  |
| Native terrain  | Chocolate (`frosting`)                             | Chocolate (`frosting`)                                                           |
| Command         | Crack!                                             | Come In, Dear                                                                    |
| Mount (art)     | a candy-striped rocking horse                      | a marzipan pig                                                                   |

**Crack!** (Nutcracker). Choose an enemy stack that bears Stuck. Up to
C + 1 friendly stacks adjacent to it each make a melee Strike against it,
in timeline order; it retaliates once, against the first. With the feat One
Big Bite the strongest of them makes all C + 1 Strikes. (The concept's
Stampede, opened only by Stuck; each native Strike refreshes the Stuck.)

**Come In, Dear** (Confectioner). Choose an enemy stack and a friendly
stack within C + 4 hexes of it. The enemy is pulled toward the friendly
stack until it is adjacent to it, and gains Stuck, clock 2.

Appointment is the starting page rather than Late Bell: balance rounds 1
to 3 found that the battle AI casts damage better than set-up
([BALANCE.md](BALANCE.md) section 7), and the Sugarplums already carry Late
Bell. Omens (Ambush) came in place of Parley (Silver Tongue) with bead
bzc.323.5: it does something in the first battle, and Bedtime asks for it.

| Skill      | Nutcracker | Confectioner |     | Skill       | Nutcracker | Confectioner |
| ---------- | ---------: | -----------: | --- | ----------- | ---------: | -----------: |
| Bloom      |          1 |            2 |     | Fortune     |          4 |            4 |
| Accord     |          3 |            7 |     | Captaincy   |          6 |            4 |
| Clock      |          3 |           10 |     | Omens       |          5 |            6 |
| Hush       |          1 |            5 |     | Logistics   |          6 |            4 |
| Storm      |          0 |            0 |     | Pathfinding |          4 |            4 |
| Offence    |          6 |            2 |     | Scouting    |          3 |            4 |
| Armour     |          9 |            3 |     | Wellspring  |          1 |            7 |
| Archery    |          6 |            4 |     | Learning    |          3 |            5 |
| Riposte    |          7 |            2 |     | Estates     |          5 |            5 |
| Standards  |          5 |            4 |     | Mustering   |          5 |            3 |
| Tactics    |          8 |            4 |     | Parley      |          4 |            8 |
| Leadership |          6 |            3 |     | Scrollcraft |          2 |            5 |

Storm is 0 for both classes: it is opposed to both of the faction's main
schools and has no weight in its guild (the Restless treat Bloom the same
way). Armour and Riposte lead the Nutcracker's army skills: the Kingdom
holds a line and answers blows.

## 8. Named heroes

Specialty forms and numbers are those of RULES_V2 3.7. Eight, as for the
other factions (four per class).

Each hero's special has a name of its own, and each hero a short life
story: both are in `src/data/hero-lore.ts` (bead bzc.296). A **Knack** is a
rule only that hero has (RULES_V2 3.7).

| Hero                     | Class        | Special           | Specialty                                 |
| ------------------------ | ------------ | ----------------- | ----------------------------------------- |
| Captain Kernel Crackwell | Nutcracker   | Not Yet           | Creature: Peppermint Archers              |
| Dame Brittle Hazelby     | Nutcracker   | Bear Hug          | Creature: Gummy Bears                     |
| Major Walnut Thumps      | Nutcracker   | Hard Nut          | Command: Crack! counts C one higher       |
| Corporal Humbug          | Nutcracker   | Petty Cash        | Resource: 250 gold each day               |
| Madame Praline           | Confectioner | Fashionably Late  | Spell: Late Bell, for half the mana       |
| Old Mother Treacle       | Confectioner | Slow Pour         | Spell: Treacle, for half the mana         |
| Auntie Fondant           | Confectioner | Five More Minutes | Knack: +200 movement points a day on land |
| Granny Gingersnap        | Confectioner | Family Recipe     | Creature: Gingerbread Men                 |

Treacle is the Clock tier 2 area page (Slowed 2, clock 3, on enemy stacks on
a hex and the six around it); CONTENT_HEROES 4 lets a faction name any tier 1 or 2 page.

## 9. Town: the Confectionery

Starts with the Village Hall, the Gingerbread House, and a Tavern. One
building per day. Costs marked "common" are in
[ECONOMY.md](ECONOMY.md#6-buildings-every-town-shares).

| Building                         | Cost                                    | Requires                    | Effect                                                                                                                                                                                              |
| -------------------------------- | --------------------------------------- | --------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Village, Town, City Hall         | common                                  | common                      | Income 500, 1000, 2000 gold a day                                                                                                                                                                   |
| Candy-Cane Fence                 | common (Fort 1)                         | -                           | Fort level 1; needed for the Taffy Ranch                                                                                                                                                            |
| Gingerbread Wall                 | common (Fort 2)                         | Candy-Cane Fence            | Fort level 2                                                                                                                                                                                        |
| Sugar-Glass Keep                 | common (Fort 3)                         | Gingerbread Wall, City Hall | Fort level 3 with its tower                                                                                                                                                                         |
| Marketplace, Resource Silo       | common                                  | common                      | Trade; +1 wood and +1 ore a day                                                                                                                                                                     |
| Magic Guild 1 to 5               | common                                  | common                      | All five levels                                                                                                                                                                                     |
| Tavern                           | (start)                                 | -                           | Hire heroes                                                                                                                                                                                         |
| Gingerbread House (T1)           | (start)                                 | -                           | Gingerbread Men                                                                                                                                                                                     |
| Mint Range (T2)                  | 750 gold, 5 wood, 1 essence             | Gingerbread House           | Peppermint Archers                                                                                                                                                                                  |
| Taffy Ranch (T3)                 | 1200 gold, 10 wood                      | Candy-Cane Fence            | Taffy Wranglers                                                                                                                                                                                     |
| Sugarplum Bower (T4)             | 5000 gold, 10 wood, 6 essence           | Mint Range                  | Sugarplums                                                                                                                                                                                          |
| Gummy Den (T5)                   | 12000 gold, 15 wood, 5 ore, 6 essence   | Taffy Ranch                 | Gummy Bears                                                                                                                                                                                         |
| Rock Candy Grotto (T6)           | 25000 gold, 15 wood, 15 ore, 20 essence | Gummy Den, Sugarplum Bower  | Rock Candy Dragons                                                                                                                                                                                  |
| Bread Oven (Drill)               | 800 gold, 5 wood                        | Gingerbread House           | Gingerbread Men gain Hot from the Oven                                                                                                                                                              |
| Mint Press (Drill)               | 1000 gold, 5 wood, 1 essence            | Mint Range                  | Peppermint Archers gain Cool Mint                                                                                                                                                                   |
| Pulling Hooks (Drill)            | 1500 gold, 10 wood                      | Taffy Ranch                 | Taffy Wranglers gain Tight Knot                                                                                                                                                                     |
| Bakery (special)                 | 1000 gold, 5 wood                       | Gingerbread House           | +8 Gingerbread Men a week in this town (the Gingerbread House grows 23)                                                                                                                             |
| Larder (special)                 | 3000 gold, 5 wood, 3 essence            | Sugarplum Bower             | While its owner holds it, in that player's battles: when a native stack ends a walk on sweets, the sweets are consumed and the stack gains Hastened, clock 2, and is healed 5 x its count, reviving |
| The Four O'Clock (Keystone Hall) | the Keystone                            | City Hall                   | Common Keystone effects, and every native stack in its owner's armies starts each battle Hastened, clock 1                                                                                          |

Every building: 81,750 gold, 175 wood, 92 ore, 55 essence (26 buildings
with the three the town starts with and the Four O'Clock). The tier 6 chain
(Mint Range, Candy-Cane Fence, Taffy Ranch, Sugarplum Bower, Gummy Den,
Rock Candy Grotto) costs 45,950 gold, 70 wood, 20 ore and 33 essence: the
lightest on ore and the hungriest for essence of the four. The tier 4-6
dwellings cost Heroes prices since bead bzc.243 (were 2000, 3000 and 6000
gold); the income arithmetic is [BALANCE.md section 14](BALANCE.md).

- **The Bakery is the one special that is not income.** The other three
  towns' first special pays gold or essence (Tithe Barn, Essence Still, Loot
  Pile); the Kingdom bakes its army instead, like a Heroes horde building.
  Eight Gingerbread Men are 320 gold of creatures (FV 456) a week against
  the Tithe Barn's 1750 gold: cheaper to build and weaker on paper, and the
  first number the balance bead should look at if the Kingdom falls behind
  in the middle game.
- **The Larder is the Kingdom eating its own.** Its dead leave sweets; a
  native that walks onto them gets the sugar rush and the healing. The same
  sweets are remains the Restless's raising uses too, so the Restless can
  deny them.
- Lean: **essence**, then gold. The Restless lean on ore and essence, the
  Realm on gold and wood, the Horde on wood.

| Faction | Leans on      | All buildings (gold / wood / ore / essence) | One week of creatures |
| ------- | ------------- | ------------------------------------------- | --------------------- |
| Candy   | Essence, gold | 47,250 / 150 / 70 / 27                      | 9035 gold, 1 essence  |

Neutral garrison of a Candy town: 20 Gingerbread Men and 7 Peppermint
Archers (FV 2410; the Restless's is 2394). Starting militia (RULES_V2 5.5):
15 Gingerbread Men. Town names, in order of use: Sugarloaf, Toffee Hollow,
Marzipan Mews, Fudgecombe, Gumdrop Green.

## 10. Art

Every Candy asset is new; nothing is reused from Pulp Wars. The direction is
[ART_DIRECTION.md](../art/ART_DIRECTION.md) (Bold chibi, black outlines,
sun at the bottom left, never mirrored) and, for towns,
[classes/towns.md](../art/classes/towns.md). The Prize Pumpkin
(`stray-prize-pumpkin`) is the model for a cute food creature: a face on the
food, stubby limbs, one oversized prop.

### 10.1 Look and palette

| Material            | Colour (shadow)       | Where                                              |
| ------------------- | --------------------- | -------------------------------------------------- |
| Gingerbread         | `#b86b34` (`#7d4420`) | Gingerbread Men, walls, the dominant material      |
| Royal icing         | `#fff4ec` (`#e3cfc4`) | Piping, drips, roof snow, the light value          |
| Strawberry frosting | `#e2589b` (`#a8336c`) | Roofs, the faction colour, the Taffy Wranglers     |
| Candy-cane red      | `#e03a3e` (`#9c2229`) | Stripes with icing white: the one signature accent |
| Mint                | `#7fd6b5` (`#3f9a7c`) | Peppermint hoods, shutters, small accents          |
| Sugar glass         | `#8fe3e8` (`#4fa9b3`) | The Dragon, windows, turrets                       |
| Licorice            | `#2b2230`             | Outlines stay black; licorice trim may use this    |

Sugarplum purple stays on the Sugarplum only, so the town never reads as
the Restless's violet. Sinister-sweet lives in details, never in gore: a
smile a little too wide, the warm glow of an oven door, a "Welcome" mat.

### 10.2 Creatures and heroes

| Id                  | Sprite key                | Canvas (px)                | Subject                                                                                            |
| ------------------- | ------------------------- | -------------------------- | -------------------------------------------------------------------------------------------------- |
| `gingerbread-man`   | `candy-gingerbread-man`   | 48 x 72, padded to 56 x 80 | a small gingerbread cookie soldier with white icing piping, gumdrop buttons and a candy-cane spear |
| `peppermint-archer` | `candy-peppermint-archer` | 56 x 80                    | a candy kid in a red-and-white peppermint-swirl hood with a candy-cane bow                         |
| `taffy-wrangler`    | `candy-taffy-wrangler`    | 56 x 80                    | a stretchy pink taffy cowpoke in a toffee hat, swinging a lasso of pulled taffy                    |
| `sugarplum`         | `candy-sugarplum`         | 56 x 80                    | a plump purple sugarplum fairy with spun-sugar wings and a lollipop wand, hovering                 |
| `gummy-bear`        | `candy-gummy-bear`        | 72 x 88 (large)            | a big translucent red gummy bear with a sugar crust and a wide friendly grin                       |
| `rock-candy-dragon` | `candy-rock-candy-dragon` | 88 x 104 (giant)           | a crystal dragon of pink and teal rock-candy facets with sugar-glass wings                         |
| `nutcracker`        | `hero-nutcracker`         | 72 x 88                    | a toy-soldier nutcracker captain with a big jaw and a tall hat, on a candy-striped rocking horse   |
| `confectioner`      | `hero-confectioner`       | 72 x 88                    | a sweet old baker in an apron with a giant wooden spoon, riding a marzipan pig                     |

Creature portraits are 1:1 head crops of the sprites (no calls); each class
and each named hero gets a 48 x 48 bust (V02_UNIT_ART). The tumbling
"reeled in" pull reuses the battle move animation. A Stuck stack needs the
condition's 16 px overlay; Afters needs the second Dragon slot on the
timeline bar.

### 10.3 Map town, backdrop and buildings

- **Map town, camp stage (fort 0-1), 3x2, 240 x 184:** a fat gingerbread
  cottage with a pink icing-dripped roof and a gumdrop chimney among packed
  little sweet-shop cottages, behind a candy-cane fence with the signature
  gate, an arch of two crossed candy canes, at the bottom centre over the
  entry cell.
- **Map town, fort stage (fort 2-3), 3x2, 240 x 184:** a tall tiered-cake
  palace with a cuckoo-clock tower whose hands stand at four (the central
  landmark), sugar-glass turrets and gingerbread houses packed round it,
  behind a thick gingerbread wall with the candy-cane arch gate between two
  lollipop towers. The camp stage must not have the clock tower.
- **Backdrop, 256 x 224 (generated 256 x 232, shown x2):** chocolate soil
  with sprinkles and a biscuit path (bead bzc.193; it was icing-white), a pale
  pink and mint sky, gumdrop hills and a sugar-glass castle on the
  horizon; lollipop trees and giant candy canes only at the edges.
- **Building sprites, 22 at 64 x 64**, one chunky toy building each, the
  accepted Candy fort town as style image. Ids are the section 9 names in
  kebab case.

| Building id         | Signature feature                                                         |
| ------------------- | ------------------------------------------------------------------------- |
| `village-hall`      | a small iced layer-cake hall with a pink frosting roof                    |
| `town-hall`         | the same hall grown, with a cuckoo-clock gable                            |
| `city-hall`         | the same hall grown again, under a tall tiered-cake dome                  |
| `candy-cane-fence`  | a row of fat candy canes with the arch gate                               |
| `gingerbread-wall`  | a thick gingerbread wall with icing battlements                           |
| `sugar-glass-keep`  | a round sugar-glass keep inside a gingerbread wall, with a lollipop tower |
| `marketplace`       | a sweet stall with a striped awning and jars of sweets                    |
| `resource-silo`     | a giant sugar jar with a cork lid                                         |
| `magic-guild`       | a spire of stacked macarons with a clock face                             |
| `tavern`            | a tea room with a giant teapot sign                                       |
| `gingerbread-house` | the classic gingerbread cottage studded with sweets                       |
| `mint-range`        | an archery butt painted as a peppermint swirl                             |
| `taffy-ranch`       | a pink barn with a taffy-pulling wheel                                    |
| `sugarplum-bower`   | a round plum-shaped bower with spun-sugar windows                         |
| `gummy-den`         | a wobbly mound of red jelly with a cave mouth                             |
| `rock-candy-grotto` | a cave of pink and teal sugar crystals                                    |
| `bread-oven`        | a domed brick oven with a glowing door                                    |
| `mint-press`        | a squat mint-green press with a crank                                     |
| `pulling-hooks`     | two big hooks with a loop of pink taffy between them                      |
| `bakery`            | a bakery with a giant pretzel sign                                        |
| `larder`            | a pantry cupboard bursting with jars, its door ajar                       |
| `the-four-oclock`   | a giant cuckoo clock tower stopped at four, a teacup on top               |

Two Candy buildings must not share a silhouette: the halls are cakes, the
Gingerbread House is a cottage, the Magic Guild a macaron spire, the Four
O'Clock a clock tower.

### 10.4 Every asset

Call estimates are per sample-then-batch practice (PIPELINE.md): Pixen
takes about US$0.01 a call, `generate-image-v2` about US$0.08 (the recorded
costs of the `faction-units`, `class-heroes`, `chunky-towns` and
`chunky-buildings` sets in `art/costs.jsonl`).

| Asset                          | Count | Size (px)                       | Studio set          | Calls (est.) |
| ------------------------------ | ----: | ------------------------------- | ------------------- | -----------: |
| Creature sprites               |     6 | as 10.2                         | `faction-units`     |  12-18 Pixen |
| Creature portraits             |     6 | 48 x 48 crops                   | (from the masters)  |            0 |
| Hero class sprites (mounted)   |     2 | 72 x 88                         | `class-heroes`      |    4-6 Pixen |
| Hero class busts               |     2 | 48 x 48                         | `class-heroes`      |    2-3 Pixen |
| Named-hero busts               |     8 | 48 x 48                         | `named-heroes`      |   9-12 Pixen |
| Map town, camp and fort        |     2 | 240 x 184 (generated 232 x 176) | `chunky-towns`      |       4-6 v2 |
| Town backdrop                  |     1 | 256 x 224 (generated 256 x 232) | `town-backdrops`    |       1-2 v2 |
| Building sprites               |    22 | 64 x 64                         | `chunky-buildings`  |       7-9 v2 |
| Faction outpost (2x2 site)     |     1 | 128 canvas, body about 105 x 90 | `map-objects`       |       1-2 v2 |
| Stuck condition icon           |     2 | 32 x 32 and 16 x 16             | `icons-conditions`  |         2 v2 |
| Flypaper Ribbon artifact icon  |     1 | 32 x 32                         | `icons-artifacts`   |         1 v2 |
| Sounds: recruit, victory, town |     3 | mp3 cues as SOUND.md            | `tools/art/sfx.mjs` | 3 ElevenLabs |

Total about 25-35 Pixen and 16-22 `generate-image-v2` calls, roughly US$2,
plus three sound calls. The optional candy ground (section 11) would add
about 15-20 calls (US$1-1.5).

## 11. Terrain

**Frosting** (bead bzc.115, the orchestrator's call to make the optional
candy ground; its look redone as chocolate by bead bzc.193, the user's pick):
the Kingdom's native terrain is its own candy ground. The terrain id stays
`frosting`; the interface calls it Chocolate. It is chocolate cake soil with
rainbow sprinkles and white sugar sparkles, its own art family
(`GROUND_FAMILY`: frosted, cotton-candy and lollipop groves with gumdrop
bushes and candy canes; chocolate mountains under cream and strawberry icing;
ten candy decorations, five props and candy scenery). It costs 125 a straight
step, like the sand (soft cocoa sticks to the boots); Candy heroes pay 100 on
it. Battles on it stand candy trees and small iced peaks.

The map generator turns one wild zone into a **candy zone** on some maps
(chance 0.3 / 0.4 / 0.5 on S / M / L, at most one; tier 1 or deeper;
frosting with grass or steppe patches), from a random stream of its own
after the volcanic, winter and desert zones (`gen/candy.ts`), so a map
that rolls none is unchanged; a candy zone never is or borders a
volcanic, winter or desert zone. Named maps get none unless they ask for
it (`landscapes: { candy: 1 }`). Candy faction outposts stand on frosting
while a frosting site is free, in their own zone or a candy zone (the
object stage's `preferFrosting` hook; the integration bead put the
Kingdom in the outpost pool). A map without a candy zone keeps its Candy
outposts where they would stand, on any ground of their zone.

The earlier plan, kept for the record: snow as icing sugar (snow costs
150, so the discount to 100 would have been the largest any faction has,
but snow lies only in the wild winter zone some maps have). Start zones
take their terrain from the
player's index, not the faction (`gen/config.ts`), so like every faction
the Kingdom usually starts on grass, jungle, steppe or wasteland; a native
terrain matters to a wandering hero, as for the Realm.

Faction outposts stand on their faction's native terrain
(CONTENT_MAP_OBJECTS 3.2); frosting lying only in the candy zone some maps
have, a Candy outpost on a map without one stands on any ground of its
zone (the last try of `preferFrosting`).

## 12. Neutrals, map and AI

- **Neutrals.** No Candy creature becomes a wandering guard: strays and
  caretakers keep that job. Candy creatures appear on the map as neutral
  Candy towns (garrison above), as Faction Outposts (tiers 1 to 4: four new
  outpost variants, 16 in all) and in the hero pool. A garrison with no hero
  takes its town's faction (RULES_V2 3.8), so a neutral Candy town's
  garrison sticks; an outpost's stock hired by another faction does not.
- **Map determinism.** The outpost pool (`rollContents`, every faction
  creature with growth) and `NEUTRAL_TOWN_FACTIONS` both draw from lists
  the new faction lengthens, so every generated map's outposts and neutral
  town factions shift. Bead 7 adds Candy to both deliberately and updates
  the named-map fingerprints in the same commit.
- **Battle AI** (the stack AI and its intents, AI.md):
  - Stuck removes walks from the legal moves, so the move generator needs
    no change; the evaluation should count "becomes Stuck" as a cost for
    an enemy shooter or caster walking next to a native, and as a gain for
    a native reaching one.
  - Run, Run, Lasso, Crystal Breath and Flies need nothing new: the
    rehearsal plays them, and the threat map reads the teleport walk.
  - Sitting Ducks: prefer Stuck targets.
  - Chewy: an attacker choosing between Gummy Bears and a neighbour should
    see the halved blow in the rehearsal, as it already sees every modifier.
- **Hero AI.** Crack! when two or more friendly stacks stand beside a stuck
  enemy; Come In, Dear on the strongest enemy shooter or caster within
  reach, toward the Gummy Bears or the Dragons; Appointment and Late Bell as
  ordinary pages; Echo a Stuck with Accord and Hush pages; Fuel Clock pages
  with enemy Bloom and Storm conditions.
- **Adventure AI.** First-week opening (`OPENINGS`): Mint Range, Town Hall,
  Candy-Cane Fence, Taffy Ranch. `WANDER_DAYS`: 2 (a Speed 5 early army, no
  faster than the Realm's). The general build order needs the Bakery after
  the Town Hall and the Larder once the Sugarplum Bower stands.

## 13. Balance plan

The numbers above are hand-set to the existing scales (ECONOMY 8.1, BALANCE
6). Confirming them needs the simulation runs of BALANCE.md section 1,
which under the standing rule need the **user's go-ahead** before they run.

**Expected matchups** and the numbers to tune were written for the
abilities before CREATURES_V3 (Reel In, Afters). CREATURES_V3 sections 4 and
5 give the measured targets for the new set; the stat changes of its section
5.2 are a later work item, and matchups need the sims (on the user's
go-ahead).

**What to measure next, in order:**

1. The Rock Candy Dragon: Crystal Breath at full damage against its price.
2. Stuck's clock (2) and Sticky's reach (melee only). Clock 1 is the first
   lever if the Kingdom locks melee armies too well.
3. Run, Run on a tier 1 that also sticks what it raids.
4. Sitting Ducks (x 150%) and Chewy (x 50%).
5. Guild weights and cap, the Bakery, and both Commands' reach (C + 4
   hexes for Come In, Dear).

**Round 6** ([BALANCE.md](BALANCE.md) section 12.6) measured the five
items: the Dragon, Sitting Ducks, Chewy, the guild and the Commands are
kept; Stuck's clock 1 overshot (the Kingdom without heroes fell to 32-37%
in the middle and late game) and stays 2; the Gingerbread Man went from 42
to 44 gold, which brought the Kingdom from 53-66% to 46-59% in every report
cell. The Bakery is outside the report harness and was not measured.

**Method.** The sim harness gains the Kingdom (`tests/sim/armies.ts`), then
`npm run sim:battles -- --mode report --seeds 20 --matrix` over the twelve
ordered pairings, `--mode tiers` and `--mode duels`, and balance mode by
leaning, with `--tweak` for each number above. Targets as in rounds 1 to
4: every faction cell within 35-65% (40-60% where it can be had), the
three existing factions' cells unmoved beyond the noise, the attacker at
45-55%. Results become a new section of BALANCE.md; changed numbers go back
into this document.

## 14. Implementation beads

Numbered in build order. "After" names prerequisites that must be
published first. Art beads take their ids, names and descriptions from this
document, so they can run beside bead 1.

| #   | Bead                                        | Profile                                         | Scope                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               | After         | Art calls (est.)       |
| --- | ------------------------------------------- | ----------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------- | ---------------------- |
| 1   | Candy data and rules                        | logic (unit tier: the battle engine is touched) | `FactionId` `candy`; the Stuck kind and the "cannot walk" modifier; Sticky; the six creatures, their abilities and the three Drills; Afters (round-end extra turn) and Chewy (per-round melee flag); the town tree with guild cap 4 and the weights of section 2; the two classes, Commands, named heroes; the Bakery, Larder and Four O'Clock; the Flypaper Ribbon and Pile On's change; glossary keywords; `available: false` until bead 7. Focused tests on hand-built battle states for each ability, the Stuck landing and its counters, Afters with Heartened | -             | 0                      |
| 2   | Candy creature art                          | asset-only                                      | Six sprites and their portrait crops, the Candy faction outpost, the Stuck icons (32 and 16 px) and the Flypaper Ribbon icon; registered in `src/assets/v02-units.ts`, `map-objects.ts` and `icons.ts`                                                                                                                                                                                                                                                                                                                                                              | -             | 12-18 Pixen, 4-5 v2    |
| 3   | Candy hero art                              | asset-only                                      | Nutcracker and Confectioner mounted sprites and busts; eight named-hero busts                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       | -             | 15-21 Pixen            |
| 4   | Candy town art                              | asset-only                                      | Map town camp and fort stages, the backdrop, 22 building sprites; `town-art.ts` and `town-buildings.ts` lists; a row in classes/towns.md                                                                                                                                                                                                                                                                                                                                                                                                                            | -             | 12-17 v2               |
| 5   | Candy ground (optional, on the user's call) | asset-only and logic                            | Frosting ground, its trees, peaks and decorations, a map-generator zone rule, the native terrain moved from snow                                                                                                                                                                                                                                                                                                                                                                                                                                                    | 1             | 15-20 (Pixflux and v2) |
| 6   | Candy AI                                    | logic                                           | Battle AI valuations and ability use (section 12), hero AI Commands, `OPENINGS`, `WANDER_DAYS`, build order; focused AI tests on hand-built states                                                                                                                                                                                                                                                                                                                                                                                                                  | 1             | 0                      |
| 7   | Candy integration                           | cross-cutting                                   | `available: true`; setup list and hint line (`src/ui/app.ts`), gallery, magic wheel (data-driven: check it draws the Kingdom at 126 degrees), the hero pool and tavern, neutral towns and outposts (with named-map fingerprints), the outpost fallback terrain, the three faction sounds, sim armies, `ai/match.ts`; doc updates (ECONOMY 1, 3, 6.2 and 8.1, RULES_V2 1.3 and 3.8, CONTENT_SPELLS 2, CONTENT_HEROES 2 and 4, CONTENT_ARTIFACTS, CONTENT_MAP_OBJECTS). A muted browser screenshot of setup, the town screen and a battle                             | 1, 2, 3, 4, 6 | 3 ElevenLabs           |
| 8   | Candy balance                               | cross-cutting                                   | Section 13's runs and tuning; BALANCE.md section; numbers back into this document. Simulations only with the user's go-ahead                                                                                                                                                                                                                                                                                                                                                                                                                                        | 7             | 0                      |

Beads 2, 3 and 4 may run in parallel with each other and with bead 1. Bead
1 is the largest; if it runs long it splits cleanly into 1a (engine: Stuck
and "cannot walk", round-end extra turns, the per-round melee flag) and 1b
(faction data on top).

## 15. Notable calls

| Call                                                                              | Why                                                                                                                                                                                                                        |
| --------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| The faction is called the Candy Kingdom (orchestrator's call), id `candy`         | The user's words; the concept's "Sweetlands" sketch is superseded                                                                                                                                                          |
| The birthright is Sticky (melee makes Stuck), not the concept's Edible            | Stuck is a rule a spectator sees in one round, a thing other rules can move and burn, and the pull's partner; Edible spent creatures for good and needed a new verb                                                        |
| Stuck is a condition that stops walking only, never acting                        | It cannot lock a stack out of the battle, so it is not a Hold; a stuck stack always has someone in reach                                                                                                                   |
| Clock 4, Accord 3, Hush 2, Bloom 1, Storm 0; guild cap 4 (5 since bead bzc.303)   | The widest empty arc of the wheel, midway between the Realm and the Restless; Storm is opposed to both main schools; tier 5 Double Time with Afters is too much to build                                                   |
| The Kingdom pulls (Reel In, Come In, Dear) where the Horde pushes                 | One clear physical verb per faction; pushes and pulls meet at Cannonball (6.3)                                                                                                                                             |
| The tier 6 is a dragon whose bent rule is a round-end second turn                 | A Clock-shaped top tier that pays off holding enemies in place; a dragon for the Realm's Dragonslayer to meet                                                                                                              |
| The tier 5 is a tank (Chewy) rather than a second damage dealer                   | Someone has to stand beside the stuck enemy and take its blows                                                                                                                                                             |
| Candy creatures leave sweets; the Larder eats them                                | Law 6 at last has its sweets; the sinister note lives in a special building                                                                                                                                                |
| The Bakery grows creatures instead of paying income                               | A Heroes horde building gives the town its own economy; flagged for the balance bead                                                                                                                                       |
| Native terrain Frosting, a candy ground of its own (bead bzc.115)                 | The orchestrator called the optional bead; supersedes "Snow as icing, no new ground". Frosting costs 125 (as the sand), 100 for Candy natives                                                                              |
| Tight Knot lengthens the Wranglers' replies' Stuck too (bead bzc.189)             | "His Stuck lasts 3 rounds": one rule for every Stuck they make                                                                                                                                                             |
| The Dragon's flight is its own ability, Flies (bead bzc.189)                      | Mist and Rotors are other creatures' names for the same teleport walk                                                                                                                                                      |
| Eight named heroes, not six                                                       | The other factions have eight; the hero pool and the portrait list keep one shape                                                                                                                                          |
| Appointment, not Late Bell, as the Confectioner's page                            | The battle AI casts damage better than set-up (BALANCE 7)                                                                                                                                                                  |
| Flypaper Ribbon and the Pile On change are added outside the faction              | The admission rule needs makers and users of Stuck beyond the Kingdom                                                                                                                                                      |
| Reel In and Come In, Dear pull "re-aimed" (bead 1)                                | Tow's straight-line pull leaves a stack off the six lines short of contact; the pull now picks its direction again at each hex, still stopping before a blocker or stack                                                   |
| The Larder and The Four O'Clock ride on natives as abilities (bead 1)             | As the Great Flinger gives Cannonball: the battle resolver adds `larder` and `the-four-oclock` to the owner's natives; no new side flags                                                                                   |
| Battle-start abilities run after the armies' start rules (bead 1)                 | Hot from the Oven and The Four O'Clock use a new ability hook, run in field order before Morale and Luck                                                                                                                   |
| The Bakery's +8 counts before any +50% growth (bead 1)                            | It raises the dwelling's base growth to 23, as the doc's "grows 23" reads; the Keystone's bonus then applies to 23                                                                                                         |
| Until bead 7 the Kingdom stays off maps, the pool and the gallery (bead 1)        | `available: false` now also keeps its named heroes out of the hero pool and its content out of the gallery; Candy outposts and the Flypaper Ribbon are held off generated maps, so no fingerprint moves                    |
| Named-hero ids are the first distinctive word of each name (bead 1)               | `kernel`, `brittle`, `walnut`, `humbug`, `praline`, `treacle`, `fondant`, `gingersnap`, as the hero art bead registers them                                                                                                |
| Afters' second timeline slot is left to bead 7 (bead 1)                           | The engine exports `aftersDue(state)`, the stacks that will take it, for the timeline bar to draw                                                                                                                          |
| The AI reads three ability hints: `aiPull`, `aiMeleeMakes`, `aiWalkOnto` (bead 6) | Reel In, Sticky and the Larder tell the battle AI what they do without the AI naming Candy content; other factions' choices change only against Candy or Stuck                                                             |
| Bakery rank 22, Larder rank 45 in the build order (bead 6)                        | After the Town Hall and the Mint Range, before the fence; the Larder right after the Sugarplum Bower, before the Gummy Den. The balance bead may move both                                                                 |
| Keystone halls are built for every faction, and the Keystone goes home (bead 6)   | The AI dug Keystones and never built a hall; The Four O'Clock needed it, and fixing it only for Candy would be a special case                                                                                              |
| Afters is drawn as a second tile at the end of the round's turns (bead 7)         | A dashed gold frame with a "+" in the turn queue, before the next round's divider; the Dragons' own tile carries it too while they take the Afters turn, and the status line says "Afters, no walking"                     |
| No outpost terrain fallback is needed (bead 7)                                    | The generator places Faction Outposts on any terrain (their catalogue row has no preferred terrain), so Candy outposts need no snow; bead bzc.115 stands them on frosting while a frosting site is free (`preferFrosting`) |
| The Hourglass Marches pins its two unpinned neutral towns' factions (bead 7)      | Adding Candy to the neutral towns moved Bangwhistle to Candy and Sexton's Rest to the Horde; the map's design is one neutral town per original faction, so their edits now name goblins and undead                         |
| The wheel wraps a long faction name and lowers the Lost World's box (bead 7)      | At 126 degrees the Kingdom's card meets the stage's right edge and the "Without magic" box; "The Candy Kingdom" takes two lines and the box moved 16 px down                                                               |
| The recruit sound is one glockenspiel strike (bead 7)                             | The first take (wrapper crinkles) was too peaky to play as loud as the other recruit sounds; victory is a music-box chord with bells, the town a cuckoo clock's ticking and chime                                          |

**Engine asks** (no new noun or verb; the first two are the only new
mechanics): a "cannot walk" modifier for the condition hook list (RULES_V2
1.3), read by every walk and every rule that replaces one; an extra turn
taken at round end instead of at once, with the cap of one per round
unchanged (Afters); a per-round "struck in melee" flag (Chewy); the
birthright attachment "on a native's Strike" adding a condition (RULES_V2
3.8 lists added Strikes and modifiers); Reel In reuses Tow's pull and Hurl's
HP limit; the Larder reuses Feast's "on ending a walk on a feature".
