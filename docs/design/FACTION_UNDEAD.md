# Faction: The Restless (Undead)

Status: canonical for v0.2 (bead `border_marches-bzc.5`, 2026-11-24).
Written in the terms of [RULES_V2.md](RULES_V2.md), which governs. Damage
and kills follow [GAME_DESIGN.md section 9](GAME_DESIGN.md#9-battle-rules-deterministic).
Prices shared by every faction are in
[ECONOMY.md](ECONOMY.md#6-buildings-every-town-shares).

## 1. Identity

**Genre:** graveyard comedy: the creaking-door horror matinee played for
laughs. A whole churchyard county made landfall with its dead still in
residence, and nobody has told them they are finished.

**Tone:** deadpan, punctual and house-proud. The Restless hold committee
meetings, keep visiting hours and take being killed as a minor
inconvenience. Spooky the way a ghost train is spooky, never gory.

**In the Marches:** the Hush engine exists to let finished things end, and
the Restless are its largest unfinished business. The Sextons keep sending
polite reminders. The Restless keep getting up.

| Property       | Value                                                                                                                      |
| -------------- | -------------------------------------------------------------------------------------------------------------------------- |
| Faction id     | `undead`                                                                                                                   |
| Native terrain | Wasteland (100 per straight step instead of 150)                                                                           |
| Faction colour | `#7a4fb5` (shroud violet)                                                                                                  |
| Hero classes   | Revenant (might), Mortician (magic)                                                                                        |
| Tags           | Every Restless creature cannot bear Heartened or Shaken (RULES_V2 6). Remains are in the roster                            |
| Play style     | Trade freely. One stack goes in to die first and gets up again; what rose is still yours; the Late King strikes unanswered |

## 2. Magic

| School | Bloom | Accord | Clock | Hush | Storm |
| ------ | ----: | -----: | ----: | ---: | ----: |
| Weight |     0 |      1 |     3 |    4 |     2 |

- **Magic Guild: five levels**, with the Restless' own eight spells always in
  it (Last Breath to The Long Night, [MAGIC_V3.md](MAGIC_V3.md) section 3).
  The weights above choose the guests; the heaviest school is Hush.
- **What the wheel gives the Restless.** Hush is opposed to Bloom and
  Accord. The Ghouls' Grave Rot (Venomed, a Bloom bane) is home-made Fuel
  on an enemy stack (a Sworn link on a Realm stack is not Fuel, since
  balance round 4). Clock pages Echo the Shaken and Jinxed the faction
  hands out.

## 3. Faction trait: Rise Again

> **Rise Again.** When a native stack that is not summoned dies and its death
> leaves remains, an event is scheduled for the start of the next round: the
> stack **gets up**. It keeps its id and reappears on its remains, which are
> consumed (on the nearest free hex if a stack stands there), with a third of
> the health it started the battle with, rounded up (whole creatures, the
> rest on the top one) and no conditions. Once per stack per battle (twice
> with the Hall of Ancestors). What stands of it after a battle won is kept.
> If the remains are used or replaced before the event fires, the event is
> cancelled.

Attachment: on a native's death (RULES_V2 3.8). The rule it bends: RULES_V2
1.10, "a stack that dies is removed at once". The birthright of v3
([CREATURES_V3.md](CREATURES_V3.md) section 2; bead `border_marches-bzc.188`)
replaces Not Done Yet, which counted a third of the stack's number and
crumbled after the battle.

- A third of the health, not of the count: a lone Late King gets up with 57
  of 170 HP. (After the battle the top creature heals, as for any stack.)
- The event is drawn on the timeline. A risen stack joins the queue of the
  round it returns in. Shots left and once-per-battle uses stay as they
  were when it died. Its creatures give the enemy no XP a second time.
- Every Restless creature leaves remains, so every one can rise. A stack
  still waiting to get up when the battle ends has not risen and is lost.
- Fire, a Second Shift or any rule that uses or replaces the remains denies
  the return: this is the counter.

**What the player does:** send one stack in to die first and trade freely.
The battle AI counts a stack that can still rise as losing less by being
hit, and an enemy one as a worse target.

## 4. Roster

| Tier | Unit        |  HP | Atk | Def | Dmg | Speed | Shots | Growth/week | Cost                  |   FV | Remains  | Ability                            |
| ---: | ----------- | --: | --: | --: | --: | ----: | ----: | ----------: | --------------------- | ---: | -------- | ---------------------------------- |
|    1 | Skeleton    |  13 |   6 |   4 |   2 |     4 |     - |          15 | 40 gold               |   76 | `bones`  | Bony                               |
|    2 | Ghoul       |  17 |   7 |   5 |   3 |     6 |     - |           9 | 115 gold              |  114 | `corpse` | Two Claws                          |
|    3 | Banshee     |  20 |   7 |   6 |   4 |     5 |     8 |           7 | 220 gold              |  184 | `corpse` | Wail                               |
|    4 | Gravecaller |  31 |  10 |   9 |  12 |     5 |     - |           4 | 440 gold              |  376 | `corpse` | Caster: Second Shift, Final Demand |
|    5 | Vampire     |  65 |  11 |  10 |  18 |     8 |     - |           2 | 1100 gold             |  701 | `corpse` | Life Drain, Mist                   |
|    6 | Late King   | 140 |  16 |  12 |  27 |     8 |     - |         1.5 | 1900 gold + 1 essence | 1476 | `bones`  | Royal Dread                        |

**Deeper tiers (bead `border_marches-bzc.253`, [BALANCE.md](BALANCE.md)
section 17).** Tiers 4-6 are stronger and dearer, but the Late King is the
**light, fast** tier 6: 140 health, Speed 8 and 1.5 a week (one, then two),
the cheapest tier 6 at 1900 gold and 1 essence (2100 before balance round 7 ([BALANCE.md](BALANCE.md) section 20), for the Restless's middle game); Royal Dread, not bulk, is
his weight. One week of all six dwellings: 9985 gold, 1.5 essence; fight
value 8574 (10,285 gold before round 7; 8975 gold, 1 essence and 7582 before bzc.253). The
slowest creature has Speed 4, so a full army moves 1500 a day.
Stats, costs and growth are those of [CREATURES_V3.md](CREATURES_V3.md) section 13 (bead `border_marches-bzc.191`),
but the Skeleton: 40 gold since balance round 6 ([BALANCE.md](BALANCE.md)
section 12; it was 42, and the Restless won 35-41% early).

## 5. Abilities

"Remains" means a `corpse` or `bones` feature of any owner.

| Unit        | Ability          | Exact rule                                                                                                                                                                                                  |
| ----------- | ---------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Skeleton    | **Bony**         | Shot Strikes against the Skeletons are x 50% (the MVP rule).                                                                                                                                                |
| Ghoul       | **Two Claws**    | The Ghouls' melee attack strikes twice (CREATURES_V3 3.8): a defender with one retaliation answers only the first blow.                                                                                     |
| Banshee     | **Wail**         | The Banshees' shot also makes a shot Strike at x 50% on each enemy stack adjacent to the target. Friends are never hit.                                                                                     |
| Gravecaller | **Caster**       | Page: **Second Shift**, once a battle (the card calls it Raise the Dead). `castPower` 1, `castDivisor` 2, `castCap` 8.                                                                                      |
| Gravecaller | **Final Demand** | What the Gravecallers hit in melee (attack or retaliation) gains Reckoning of half the HP it lost, clock 2; on a stack that already owes, the debt grows by that much and its date stands (bead bzc.323.3). |
| Vampire     | **Life Drain**   | The Vampires are healed half the damage their Strikes deal, rounded down, reviving: attacks, retaliations and what a rule makes them strike (since bead bzc.323.3; before, only their attack).              |
| Vampire     | **Mist**         | The Vampires fly: their walk is a teleport to any free hex within their Speed; stacks, features and hazards between do not affect it.                                                                       |
| Late King   | **Royal Dread**  | Stacks the Late Kings attack do not retaliate.                                                                                                                                                              |

- **Second Shift** is the Hush tier 2 raise at the RULES_V2 2.4 summon
  budget: it consumes one remains and summons Shades worth 30 + 15 P HP on
  that hex (4 Gravecallers, Power 3: 75 HP, 9 Shades). If the spell list
  names the raise differently, the Gravecaller lists that page. A hero's
  Second Shift raises 40 + 20 P HP since bead bzc.306; the Gravecallers keep
  their number.
- Summoned stacks leave nothing and do not get up.

### 5.1 Drills

A Drill is bought once per player and then applies to all of that player's
stacks of the creature (ECONOMY 6.3).

| Drill building | Unit     | Ability           | Exact rule                                                                                                      |
| -------------- | -------- | ----------------- | --------------------------------------------------------------------------------------------------------------- |
| Bone Yard      | Skeleton | **Well Stitched** | Rise Again returns half the health the Skeletons started with, rounded up. It does not add to the Family Crypt. |
| Rot Cellar     | Ghoul    | **Grave Rot**     | A stack without shots struck by the Ghouls in melee (attack or retaliation) gains Venomed, size 3, clock 2.     |
| Drawing Room   | Vampire  | **Charm**         | Retaliations against the Vampires deal x 50% damage.                                                            |

A save made before bead bzc.188 that already holds the Bone Yard or the
Drawing Room keeps the old Spare Parts or Mesmerise flag.

## 6. Combos

The worked numbers below were computed with the creature stats from before
bead `border_marches-bzc.191` (the tests pin them,
`tests/core/battle/pinned-stats.ts`); the rules they show are unchanged.

Worked on the real engine in `tests/core/battle/faction-combos.test.ts`.
Enemy: Orc Brutes (HP 28, Atk 9, Def 6, Dmg 6).

### 6.1 The wake (Wail, Rise Again, Two Claws)

Hero: a Revenant with Attack 3 and Defense 1. Army: 12 Skeletons, 12 Ghouls,
10 Banshees. 20 Brutes with two stacks of 6 beside them.

| Step                                  | Result                                            |
| ------------------------------------- | ------------------------------------------------- |
| Banshees shoot the big stack          | 60, and Wail does 30 to each stack beside it      |
| The big stack wipes out the Skeletons | 118: bones, and their return is on the timeline   |
| Round 2 start: Rise Again             | A third of 108 HP: **4 Skeletons** on their bones |
| Ghouls attack the big stack           | 41, the retaliation (117), then the second claw   |
| The battle is won                     | The 4 Skeletons that rose are still the hero's    |

### 6.2 Rot, then Last Rites (Grave Rot, Two Claws, Royal Dread)

Hero: a Mortician with Attack 1 and Defense 1 (level 1, so C = 1). Army: 2
Late Kings and 12 Ghouls with Grave Rot; 12 Brutes; bones beside them.

| Case                          | Result                                                             |
| ----------------------------- | ------------------------------------------------------------------ |
| No Last Rites: Ghouls attack  | 37, then the retaliation (75, 4 Ghouls die), then 28               |
| Last Rites on the bones first | The Brutes are Shaken and Jinxed: they do not retaliate            |
| Ghouls attack                 | 47, and the second claw through the rot (Defense 3) for 54         |
| Late Kings attack             | 157: 6 more die; no retaliation (Royal Dread would deny it anyway) |

### 6.3 Cross-faction: the guest who got up (One More Time)

A Revenant hires a guest stack (a Dragonslayer, say) and spends **One More
Time** on it. If it dies and leaves remains it gets up with a third of its
health, and since what rose is kept after a battle won, the Command saves
part of a stack that would otherwise be gone.

### 6.4 Builds

Five ways to play, with the feats that make them, are in
[BUILDS.md](BUILDS.md#the-restless), proven in
`tests/core/battle/builds-restless.test.ts`. The exact rules of the four
feats made for them:

| Feat                  | Exact rule                                                                                                                                                                                                    |
| --------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **As I Was Saying**   | When a stack gets up by a scheduled return, it Strikes each enemy next to where it stands (2 hexes with Long Shadow), in field order, at the damage of the number it started the battle with. No retaliation. |
| **Seconds, Please**   | An attack by a stack with Life Drain (melee), Bloodthirsty or the Bloodstone Ring strikes twice, as Two Claws does; never three times.                                                                        |
| **Joint and Several** | When a Reckoning or an Appointment falls due on an enemy stack, each stack of its side next to it takes the same Harm. A debt Co-signer sends to the enemy counts.                                            |
| **Room for One More** | The Sexton's Spade's rule at 15%; the two add up.                                                                                                                                                             |

The battle AI doubles what a stack that attacks twice may do, counts what a
stack about to get up will do to its neighbours (so it steps away from the
enemy's bones), and sends a debt where the most stacks pay it.

## 7. Hero classes

Skill names are the kinds of [CONTENT_TAXONOMY.md](CONTENT_TAXONOMY.md)
section 3.2; the content bead fixes the final names.

| Property        | Revenant (might)                     | Mortician (magic)                                                                      |
| --------------- | ------------------------------------ | -------------------------------------------------------------------------------------- |
| Starting stats  | Attack 3, Defense 1, Power 1, Lore 1 | Attack 1, Defense 1, Power 2, Lore 2                                                   |
| Stat pattern    | A, D, A, P, A, D, L, A, D, P         | P, L, P, A, L, P, D, P, L, A                                                           |
| Starting skills | Offence 1, Riposte 1                 | Hush 1, Wellspring 1; page: Last Breath (the Hush tier 1 single-stack Harm, 20 + 10 P) |
| Starting army   | 16 Skeletons, 5 Ghouls (FV 1786)     | 9 Skeletons, 3 Ghouls, 2 Gravecallers (FV 1778)                                        |
| Native terrain  | Wasteland                            | Wasteland                                                                              |
| Command         | One More Time                        | Last Rites                                                                             |

**One More Time** (Revenant). Choose up to C friendly stacks that are not
summoned. Each gains the visible badge _gets up_: the next time it dies and
leaves remains, it gets up exactly as by Rise Again, even if it is a
guest or has already got up. The badge is a per-battle flag, not a
condition.

**Last Rites** (Mortician). Choose one remains feature. It is consumed, and
every enemy stack within C hexes of it gains Shaken (clock 2) and Jinxed
(size 25, clock 2).

| Skill      | Revenant | Mortician |     | Skill       | Revenant | Mortician |
| ---------- | -------: | --------: | --- | ----------- | -------: | --------: |
| Bloom      |        0 |         0 |     | Fortune     |        3 |         2 |
| Accord     |        1 |         2 |     | Captaincy   |        7 |         5 |
| Clock      |        2 |         6 |     | Omens       |        6 |         8 |
| Hush       |        4 |        10 |     | Logistics   |        6 |         4 |
| Storm      |        2 |         4 |     | Pathfinding |        6 |         4 |
| Offence    |        8 |         2 |     | Scouting    |        4 |         5 |
| Armour     |        5 |         3 |     | Wellspring  |        2 |         8 |
| Archery    |        3 |         4 |     | Learning    |        4 |         6 |
| Riposte    |        8 |         3 |     | Estates     |        3 |         3 |
| Standards  |        3 |         0 |     | Mustering   |        5 |         3 |
| Tactics    |        5 |         3 |     | Parley      |        1 |         1 |
| Leadership |        0 |         0 |     | Scrollcraft |        2 |         6 |

Leadership is 0 because natives cannot bear Heartened; Bloom is 0 because
it is the faction's opposed school with no weight in its guild. The
Mortician's Standards (Long Shadow) is 0 since bead bzc.323.3: nothing in its
army works on what is next to it.

## 8. Named heroes

Each hero's special has a name of its own, and each hero a short life
story: both are in `src/data/hero-lore.ts` (bead bzc.296). A **Knack** is a
rule only that hero has (RULES_V2 3.7).

| Hero                        | Class     | Special            | Specialty                                                           |
| --------------------------- | --------- | ------------------ | ------------------------------------------------------------------- |
| Sir Mortimer Stillstanding  | Revenant  | Never Lie Down     | Creature: Skeletons                                                 |
| The Dowager Countess Agatha | Revenant  | The Guest List     | Creature: Vampires                                                  |
| Colonel Bartholomew Dust    | Revenant  | Up You Get         | Command: One More Time counts C one higher                          |
| Old Jeb the Gravedigger     | Revenant  | Deep Digging       | Resource: 1 essence every second day                                |
| Mr Graves, Funeral Director | Mortician | Forwarding Address | Spell: Pass on, for half the mana                                   |
| Madame Ophelia Veil         | Mortician | Anybody There?     | Spell: Second Shift                                                 |
| Doctor Ignatius Crane       | Mortician | Quiet, Please      | Knack: the strongest enemy stack that shoots starts Hushed, clock 2 |
| Widow Hester Blackwood      | Mortician | A Good Cry         | Creature: Banshees                                                  |

## 9. Town: the Churchyard

Starts with the Village Hall, the Potter's Field, and a Tavern. One
building per day. Costs marked "common" are in
[ECONOMY.md](ECONOMY.md#6-buildings-every-town-shares).

| Building                          | Cost                                    | Requires               | Effect                                                                                                                 |
| --------------------------------- | --------------------------------------- | ---------------------- | ---------------------------------------------------------------------------------------------------------------------- |
| Village, Town, City Hall          | common                                  | common                 | Income 500, 1000, 2000 gold a day                                                                                      |
| Iron Railings                     | common (Fort 1)                         | -                      | Fort level 1; needed for the Wailing Tower                                                                             |
| Lych Wall                         | common (Fort 2)                         | Iron Railings          | Fort level 2                                                                                                           |
| Black Gate                        | common (Fort 3)                         | Lych Wall, City Hall   | Fort level 3 with its tower                                                                                            |
| Marketplace, Resource Silo        | common                                  | common                 | Trade; +1 wood and +1 ore a day                                                                                        |
| Magic Guild 1 to 5                | common                                  | common                 | All five levels                                                                                                        |
| Tavern                            | (start)                                 | -                      | Hire heroes                                                                                                            |
| Potter's Field (T1)               | (start)                                 | -                      | Skeletons                                                                                                              |
| Charnel Pit (T2)                  | 800 gold, 2 wood, 5 ore                 | Potter's Field         | Ghouls                                                                                                                 |
| Wailing Tower (T3)                | 1200 gold, 5 wood, 5 ore                | Iron Railings          | Banshees                                                                                                               |
| Funeral Parlour (T4)              | 5000 gold, 10 ore, 5 essence            | Charnel Pit            | Gravecallers                                                                                                           |
| Manor (T5)                        | 12000 gold, 10 wood, 15 ore, 6 essence  | Wailing Tower          | Vampires                                                                                                               |
| Royal Mausoleum (T6)              | 25000 gold, 10 wood, 25 ore, 20 essence | Manor, Funeral Parlour | Late Kings                                                                                                             |
| Bone Yard (Drill)                 | 1000 gold, 5 ore                        | Iron Railings          | Skeletons gain Well Stitched                                                                                           |
| Rot Cellar (Drill)                | 1000 gold, 5 wood, 1 essence            | Charnel Pit            | Ghouls gain Grave Rot                                                                                                  |
| Drawing Room (Drill)              | 2500 gold, 5 ore, 2 essence             | Manor                  | Vampires gain Charm                                                                                                    |
| Essence Still (special)           | 2000 gold, 5 wood, 5 ore                | Marketplace            | +1 essence on every even day                                                                                           |
| Family Crypt (special)            | 3000 gold, 10 ore, 2 essence            | Funeral Parlour        | While its owner holds it, that player's native stacks get up with half the health they started with instead of a third |
| Hall of Ancestors (Keystone Hall) | the Keystone                            | City Hall              | Common Keystone effects, and its owner's native stacks can rise twice a battle                                         |

Every building: 84,000 gold, 127 wood, 157 ore, 54 essence (26 buildings
with the three the town starts with and the Hall of Ancestors). The tier 6
chain (Charnel Pit, Iron Railings, Wailing Tower, Funeral Parlour, Manor,
Royal Mausoleum) costs 46,000 gold, 42 wood, 60 ore and 31 essence. The
tier 4-6 dwellings cost Heroes prices since bead bzc.243 (were 2000, 3000
and 6000 gold); the income arithmetic is
[BALANCE.md section 14](BALANCE.md).

## 10. Art

| Unit        | Sprite                                                         |
| ----------- | -------------------------------------------------------------- |
| Skeleton    | Pulp Wars `skeleton`                                           |
| Ghoul       | Pulp Wars `ghoul`                                              |
| Banshee     | Pulp Wars `banshee`                                            |
| Gravecaller | Pulp Wars `necromancer`                                        |
| Vampire     | Pulp Wars `vampire`                                            |
| Late King   | New (a crowned skeleton carried on a litter, mid-proclamation) |

`zombie`, `wight`, `lich` and `abomination` are free for strays and guards.
A risen stack needs a small "risen" badge; the timeline needs a get-up
event icon.

## 11. Notable calls

| Call                                                                     | Why                                                                                                        |
| ------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------- |
| A stack gets up with a third of its health, rounded up                   | Readable, and a lone creature cannot rise whole                                                            |
| What rose is kept after a battle won (CREATURES_V3)                      | The user's rule that travelling the map must not wear the army down; before, getting up never saved anyone |
| A stack still waiting to get up when the battle ends is lost             | Only what stands is yours; the rule reads off the board                                                    |
| The Hall of Ancestors gives a second rise                                | Its old power ("risen stay") became the base rule                                                          |
| One More Time is a badge, not a condition                                | Condition kinds have no on-death hook (RULES_V2 1.3)                                                       |
| Second Shift and Last Breath are named here before the spell list exists | The Gravecaller and the Mortician need pages; both are defined by their RULES_V2 2.4 budget                |
| No zombie, lich or abomination in the roster                             | Six slots; the others suit strays                                                                          |

**Engine asks** (no new noun or verb): the get-up event of RULES_V2 3.8
with a health rule set by data and modifiers (Family Crypt, Well Stitched,
the Hall of Ancestors); a settable per-stack "gets up" flag; XP that never
counts a creature twice.
