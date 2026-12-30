# Faction: The Realm (Humans)

Status: canonical for v0.2 (bead `border_marches-bzc.5`, 2026-11-24).
Written in the terms of [RULES_V2.md](RULES_V2.md), which governs. Damage
and kills follow [GAME_DESIGN.md section 9](GAME_DESIGN.md#9-battle-rules-deterministic).
Prices shared by every faction (halls, forts, guilds, Drills, the Keystone
Hall) are in [ECONOMY.md](ECONOMY.md#6-buildings-every-town-shares).

## 1. Identity

**Genre:** storybook chivalry, the Sunday-serial kind: tournaments, quests,
oaths sworn on sword hilts, a friar with a quarterstaff. The Realm is a whole
kingdom from a storybook nobody finished: castle, village, fairground and
unfinished quests all made landfall together.

**Tone:** earnest and a little pompous. Everyone has sworn an oath to
something or someone and will tell you about it. Brave, tidy, never grim.

**In the Marches:** the Realm assumes the Marches are a wilderness sent to
test it. It has claimed everything in sight in the name of a Queen nobody
has seen since the landfall, and its knights ride out to "rescue" other
landfalls whether they asked or not.

| Property       | Value                                                                                                                                                      |
| -------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Faction id     | `humans`                                                                                                                                                   |
| Native terrain | Grass (already 100 per step, so no discount: see section 11)                                                                                               |
| Faction colour | `#2f6fd0` (tabard blue)                                                                                                                                    |
| Hero classes   | Knight Errant (might), Enchanter (magic)                                                                                                                   |
| Remains, tags  | Every Realm creature leaves `corpse`; none has an excluded condition                                                                                       |
| Play style     | Hold the line. Stacks that stand together are hard to hurt; Squires shelter them from shots, Longbowmen answer anyone who charges them; Knights strike out |

## 2. Magic

| School | Bloom | Accord | Clock | Hush | Storm |
| ------ | ----: | -----: | ----: | ---: | ----: |
| Weight |     3 |      4 |     2 |    0 |     1 |

- **Magic Guild: five levels**, with the Realm's own eight spells always in
  it (Mend to Miracle at Dawn, [MAGIC_V3.md](MAGIC_V3.md) section 3). The
  weights above choose the guests; the heaviest school is Accord. Until bead
  bzc.303 the cap was level 4 and level 1 always held a Bloom page.
- **What the wheel gives the Realm.** Accord and Bloom are both opposed to
  Hush, so every Shaken or Jinxed the Restless put on a Realm stack is Fuel
  for a doubled heal or link spell. A Swear In link makes Share and shared
  healing work between any two stacks (section 3).

## 3. Faction trait: Shield Wall

> **Shield Wall.** +3 Defense for each other Realm-native stack adjacent to
> the defender, at most +6 (+9 with the Chapel of Oaths, section 9).

The birthright of v3 ([CREATURES_V3.md](CREATURES_V3.md) section 2; bead
`border_marches-bzc.188`). Every native stack has it; guests and summoned
stacks neither get it nor count. It bends no rule: it is a flat Defense
modifier, named in the damage preview and counted in the stack card's
standing Defense. Long Shadow does not stretch it.

**What the player does:** march as a block and never stand alone. The battle
AI counts the Defense when it weighs where its stacks stand and gives a
small extra worth to standing together.

**Sworn** is no longer the birthright: nobody starts Sworn. The condition
stays, made by the Enchanter's Command **Swear In** (section 7).

**Sworn** (condition kind): Accord, boon, link, no clock, size 0, no gate,
charge 10. While a stack bears it:

1. **Shared healing.** Whenever the bearer is the target of a Heal of X,
   the far end is then healed by the same X with the same "revives" clause,
   whether or not the bearer needed the healing. A Heal that arrived this
   way is never shared again.
2. **Change places.** On its turn, in place of its walk, the bearer may swap
   hexes with the far end (Move: swap). It may then attack an adjacent enemy
   or shoot, as after a walk. A swap counts as 0 hexes moved.

Notes:

- Both ends bear a Sworn, each counting toward its six conditions. When one
  end dies both conditions end (RULES_V2 1.4).
- Sworn is a thing (law 2): it can be ended, set off, and created between
  any two stacks.
- With the Enchanter's mighty feat One for All ([BUILDS.md](BUILDS.md)),
  what a Sworn stack attacks its partner strikes too, at half damage.
- Sworn is never Fuel (RULES_V2 2.4, since balance round 4;
  [BALANCE.md](BALANCE.md) section 10).

## 4. Roster

| Tier | Unit         |  HP | Atk | Def | Dmg | Speed | Shots | Growth/week | Cost                  |   FV | Ability       |
| ---: | ------------ | --: | --: | --: | --: | ----: | ----: | ----------: | --------------------- | ---: | ------------- |
|    1 | Squire       |  11 |   4 |   4 |   3 |     5 |     - |          14 | 42 gold               |   80 | Shield Bearer |
|    2 | Longbowman   |  13 |   5 |   4 |   4 |     4 |    12 |           9 | 115 gold              |  131 | Covering Fire |
|    3 | Man-at-Arms  |  21 |   6 |   7 |   7 |     5 |     - |           7 | 200 gold              |  200 | Guard         |
|    4 | Friar        |  41 |   8 |   8 |  11 |     5 |     - |           4 | 450 gold              |  382 | Caster: Mend  |
|    5 | Knight       |  80 |  13 |  12 |  15 |     8 |     - |           2 | 1000 gold             |  779 | Charge        |
|    6 | Dragonslayer | 210 |  17 |  16 |  38 |     6 |     - |           1 | 3000 gold + 2 essence | 2367 | Stand Fast    |

**Deeper tiers (bead `border_marches-bzc.253`, [BALANCE.md](BALANCE.md) section 17).** Tiers 4-6 are stronger and dearer: the Dragonslayer is the Realm's **elite**, a mid-weight tier 6 (210 health, between the light Late King and the heavyweight T-Rex and Rock Candy Dragon) that comes one a week; its Stand Fast makes those 210 health answer every blow. One week of all six dwellings: 9823 gold, 2 essence; fight value 9152 (10,163 gold before balance round 7 ([BALANCE.md](BALANCE.md) section 20), which made the Knight 1000 gold (1070) and the Dragonslayer 3000 (3200) for the Realm without heroes; 8823 gold, 1 essence and 8083 before bzc.253). Stats, costs and growth are those of [CREATURES_V3.md](CREATURES_V3.md) section 13 (bead `border_marches-bzc.191`), but the Squire (45 gold before), the Man-at-Arms (220) and the Knight (1000): balance round 6 ([BALANCE.md](BALANCE.md) section 12) made them cheaper, because the Realm without heroes won 21-33% in the middle and late game. The slowest creature has Speed 4, so a full army moves 1500 a day.

## 5. Abilities

"Adjacent" means sharing a hex edge (Long Shadow stretches it for these
abilities, not for the trait).

| Unit         | Ability           | Exact rule                                                                                                                                                                                                                                                                                                                              |
| ------------ | ----------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Squire       | **Shield Bearer** | Shot Strikes on another friendly stack adjacent to the Squires are x 50%. Several Shield Bearers do not add up.                                                                                                                                                                                                                         |
| Longbowman   | **Covering Fire** | Reaction: when an enemy makes a melee attack on another friendly stack adjacent to the Longbowmen, the Longbowmen, if they could shoot now, make a shot Strike on the attacker at x 50%. It uses one shot, resolves after the retaliation, and happens once an attack (not again at the second blow of an attacker that strikes twice). |
| Man-at-Arms  | **Guard**         | Retaliates twice a round. Riposte does not add a third.                                                                                                                                                                                                                                                                                 |
| Friar        | **Caster**        | Page: **Mend**, once a battle. `castPower` 1, `castDivisor` 2, `castCap` 8 (4 Friars cast at Power 3, 14 or more at Power 8).                                                                                                                                                                                                           |
| Knight       | **Charge**        | The MVP rule: +15% damage for each hex walked this turn before the attack (max +75% at 5 hexes). Retaliations, swaps and pushes count 0 hexes.                                                                                                                                                                                          |
| Dragonslayer | **Stand Fast**    | Retaliates against every melee attack, not once per round. Bends GAME_DESIGN 9.3.                                                                                                                                                                                                                                                       |

- **Mend** is the Bloom tier 1 single-stack heal at the RULES_V2 2.4 budget
  (heals 30 + 15 P since bead bzc.317, revives).

### 5.1 Drills

A Drill is bought once per player and then applies to all of that player's
stacks of the creature (ECONOMY 6.3).

| Drill building | Unit        | Ability            | Exact rule                                                                                                                                                                                                                |
| -------------- | ----------- | ------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Butts          | Longbowman  | **Double Shot**    | The Longbowmen's shots, Covering Fire's included, are x 125% (CREATURES_V3 14).                                                                                                                                           |
| Guardroom      | Man-at-Arms | **Bodyguard**      | Reaction: when an enemy stack adjacent to the Men-at-Arms makes a melee attack on another friendly stack adjacent to them, the Men-at-Arms, if they have a retaliation left, spend it on a retaliation Strike against it. |
| Tiltyard       | Knight      | **Follow Through** | On strike: after a melee attack that followed a walk of 5 or more hexes, the target is pushed 1 hex directly away from the Knights. A stack no longer adjacent to its attacker does not retaliate.                        |

A save made before bead bzc.188 that already holds the Butts keeps the old
Pin Down flag.

## 6. Combos

The Realm's five builds, with what each needs, are in [BUILDS.md](BUILDS.md).

The worked numbers below were computed with the creature stats from before
bead `border_marches-bzc.191` (the tests pin them,
`tests/core/battle/pinned-stats.ts`); the rules they show are unchanged.

Hero: a Knight Errant with Attack 2 and Defense 2. Enemy: Orc Brutes (HP 28,
Atk 9, Def 6, Dmg 6; GAME_DESIGN 8.1). These are worked on the real engine
in `tests/core/battle/faction-combos.test.ts`.

### 6.1 The block holds (Shield Wall, Guard)

12 Men-at-Arms stand with 30 Squires and 3 Knights next to them; two stacks
of 20 Brutes attack the Men-at-Arms.

| Step                       | In the block (Def +6) | As guests (no Shield Wall) |
| -------------------------- | --------------------- | -------------------------- |
| First Brute stack attacks  | 72: 2 die             | 96: 3 die                  |
| Guard: first retaliation   | 60: 2 Brutes          | 54: 1 Brute                |
| Second Brute stack attacks | 72: 3 die             | 96: 4 die                  |
| Guard: second retaliation  | 42: 1 Brute           | 30: 1 Brute                |

Five Men-at-Arms dead instead of seven, and both attackers were answered.

### 6.2 Lance and longbow (the three Drills)

4 Knights, 27 Longbowmen, 10 Men-at-Arms and 30 Squires; the Squires stand
next to the Longbowmen and the Men-at-Arms. 20 Brutes ahead, 10 on the
flank.

| Step                                             | Result                                      |
| ------------------------------------------------ | ------------------------------------------- |
| Knights charge 5 hexes                           | 162: 5 kills                                |
| Follow Through pushes the Brutes 1 hex           | No retaliation                              |
| Double Shot                                      | 111: **Brutes 11, top 7**                   |
| The flank Brutes attack the Squires (+6 Defense) | 42: 4 Squires; the Squires retaliate for 52 |
| Covering Fire                                    | 55 more, using the second shot              |
| Bodyguard (one of the Guard's two retaliations)  | 60 more: **flank Brutes 5, top 1**          |

### 6.3 Cross-faction: the vampire who swore an oath (guest Vampires)

An Enchanter hires 4 Vampires at a Restless outpost
([FACTION_UNDEAD.md](FACTION_UNDEAD.md#5-abilities)) and spends **Swear In**
on them and the Knights. The Knights are down to 2 with the top one at
30/85. The Vampires attack for 63; Life Drain heals them 31, and shared
healing gives the Knights the same 31 (top 61/85). The price: the Command
and guests bought from a far outpost.

## 7. Hero classes

Skill names are the kinds of [CONTENT_TAXONOMY.md](CONTENT_TAXONOMY.md)
section 3.2; the content bead fixes the final names. Weights are 0 to 10
(RULES_V2 3.3).

| Property        | Knight Errant (might)                | Enchanter (magic)                                                               |
| --------------- | ------------------------------------ | ------------------------------------------------------------------------------- |
| Starting stats  | Attack 2, Defense 2, Power 1, Lore 1 | Attack 1, Defense 1, Power 2, Lore 2                                            |
| Stat pattern    | D, A, D, P, A, D, L, A, D, L         | P, L, P, D, L, P, A, L, P, D                                                    |
| Starting skills | Leadership 1, Armour 1               | Bloom 1, Wellspring 1; page: Mend (the faction heal, shared by a Swear In link) |
| Starting army   | 13 Squires, 6 Longbowmen (FV 1826)   | 8 Squires, 3 Longbowmen, 2 Friars (FV 1797)                                     |
| Native terrain  | Grass                                | Grass                                                                           |
| Command         | Single Combat                        | Swear In                                                                        |

**Single Combat** (Knight Errant). Choose a friendly stack and an enemy
stack. The enemy gains **Challenged** naming the friendly stack, with clock
min(3, C + 1).

**Challenged** (condition kind): Accord, bane, link, charge 10. The bearer's
Strikes against any stack other than the far end are x 50%. It is not a
Hold. Makers so far: this Command. Users: any stack with strong
retaliation (a Dragonslayer answers every blow), Pass on, Set off, Fuel
for Hush and Storm pages.

**Swear In** (Enchanter). Up to C times: choose two stacks, neither bearing
Sworn; each gains Sworn naming the other. There is no requirement about
sides (law 5): swearing a Squire stack to the enemy's shooters and then
changing places is legal, and the enemy may change them back on its turn.

| Skill      | Knight Errant | Enchanter |     | Skill       | Knight Errant | Enchanter |
| ---------- | ------------: | --------: | --- | ----------- | ------------: | --------: |
| Bloom      |             2 |        10 |     | Fortune     |             4 |         4 |
| Accord     |             3 |         7 |     | Captaincy   |             6 |         4 |
| Clock      |             1 |         5 |     | Omens       |             2 |         5 |
| Hush       |             0 |         1 |     | Logistics   |             6 |         4 |
| Storm      |             1 |         2 |     | Pathfinding |             4 |         3 |
| Offence    |             6 |         2 |     | Scouting    |             3 |         3 |
| Armour     |             8 |         4 |     | Wellspring  |             1 |         8 |
| Archery    |             5 |         4 |     | Learning    |             3 |         5 |
| Riposte    |             6 |         2 |     | Estates     |             6 |         4 |
| Standards  |             6 |         6 |     | Mustering   |             5 |         3 |
| Tactics    |             6 |         3 |     | Parley      |             5 |         6 |
| Leadership |            10 |         6 |     | Scrollcraft |             2 |         5 |

## 8. Named heroes

Specialty forms and numbers are those of RULES_V2 3.7.

Each hero's special has a name of its own, and each hero a short life
story: both are in `src/data/hero-lore.ts` (bead bzc.296). A **Knack** is a
rule only that hero has (RULES_V2 3.7).

| Hero                      | Class         | Special            | Specialty                                                                               |
| ------------------------- | ------------- | ------------------ | --------------------------------------------------------------------------------------- |
| Sir Cuthbert the Unhorsed | Knight Errant | Back in the Saddle | Creature: Knights                                                                       |
| Wat Greenhood             | Knight Errant | Long Shot          | Creature: Longbowmen                                                                    |
| Dame Ysolde Brightlance   | Knight Errant | Eyes on Me         | Command: Single Combat counts C one higher                                              |
| Captain Aldous Ferrow     | Knight Errant | Roll Call          | Knack: after a battle he wins, each stack gets back a fifth of its losses, rounded down |
| Abbess Wilhelmina         | Enchanter     | Good as New        | Spell: Mend, at +3 Power                                                                |
| Master Tobias Quill       | Enchanter     | Fair Copy          | Spell: Share, for half the mana                                                         |
| Lady Rosamund of the Mere | Enchanter     | Still Waters       | Knack: 2 more mana a day; swamp costs her what grass does                               |
| Reeve Maud Pennywise      | Enchanter     | Every Last Penny   | Resource: 250 gold each day                                                             |

## 9. Town: the Castle

Starts with the Village Hall, the Squires' Hall, and a Tavern. One building
per day. Costs marked "common" are in
[ECONOMY.md](ECONOMY.md#6-buildings-every-town-shares).

| Building                    | Cost                                    | Requires        | Effect                                                                      |
| --------------------------- | --------------------------------------- | --------------- | --------------------------------------------------------------------------- |
| Village, Town, City Hall    | common                                  | common          | Income 500, 1000, 2000 gold a day                                           |
| Palisade                    | common (Fort 1)                         | -               | Fort level 1; needed for the Barracks                                       |
| Keep                        | common (Fort 2)                         | Palisade        | Fort level 2                                                                |
| Royal Castle                | common (Fort 3)                         | Keep, City Hall | Fort level 3 with its tower                                                 |
| Marketplace, Resource Silo  | common                                  | common          | Trade; +1 wood and +1 ore a day                                             |
| Magic Guild 1 to 5          | common                                  | common          | All five levels                                                             |
| Tavern                      | (start)                                 | -               | Hire heroes (RULES_V2 5.4)                                                  |
| Squires' Hall (T1)          | (start)                                 | -               | Squires                                                                     |
| Archery Range (T2)          | 800 gold, 5 wood, 2 ore                 | Squires' Hall   | Longbowmen                                                                  |
| Barracks (T3)               | 1200 gold, 5 wood, 5 ore                | Palisade        | Men-at-Arms                                                                 |
| Friary (T4)                 | 5000 gold, 10 wood, 5 ore, 3 essence    | Archery Range   | Friars                                                                      |
| Stables (T5)                | 12000 gold, 20 wood, 10 ore, 4 essence  | Barracks        | Knights                                                                     |
| Slayers' Lodge (T6)         | 25000 gold, 20 wood, 20 ore, 15 essence | Stables, Friary | Dragonslayers                                                               |
| Butts (Drill)               | 1000 gold, 5 wood                       | Archery Range   | Longbowmen gain Double Shot                                                 |
| Guardroom (Drill)           | 1500 gold, 5 ore                        | Barracks        | Men-at-Arms gain Bodyguard                                                  |
| Tiltyard (Drill)            | 2500 gold, 10 wood, 5 ore               | Stables         | Knights gain Follow Through                                                 |
| Tithe Barn (special)        | 1500 gold, 10 wood                      | Marketplace     | +250 gold a day                                                             |
| Chapel of Oaths (special)   | 3000 gold, 10 wood, 5 ore, 2 essence    | Friary          | While its owner holds it, in that player's battles Shield Wall may reach +9 |
| Round Table (Keystone Hall) | the Keystone                            | City Hall       | Common Keystone effects, and every army of its owner has Morale +2          |

Every building: 84,000 gold, 185 wood, 129 ore, 42 essence (26 buildings
with the three the town starts with and the Round Table). The tier 6 chain
(Archery Range, Palisade, Barracks, Friary, Stables, Slayers' Lodge) costs
46,000 gold, 75 wood, 42 ore and 22 essence. The tier 4-6 dwellings cost
Heroes prices since bead bzc.243 (were 2000, 3000 and 6000 gold); the
income arithmetic is [BALANCE.md section 14](BALANCE.md).

## 10. Art

| Unit         | Sprite                                                |
| ------------ | ----------------------------------------------------- |
| Squire       | New (a boy with a shield too big for him)             |
| Longbowman   | Pulp Wars `marksman`                                  |
| Man-at-Arms  | Pulp Wars `swordsman` (or `guard`)                    |
| Friar        | New                                                   |
| Knight       | Pulp Wars `knight`                                    |
| Dragonslayer | New (one very large knight with a trophy on his back) |

The `captain` and `fighter` sprites suit the Knight Errant's map sprite and
portraits; `catapult` is unused (no war machines in v0.2). Drills show as an
insignia, not a new sprite.

## 11. Notable calls

| Call                                                                               | Why                                                                                                              |
| ---------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------- |
| The faction is called the Realm, not the Vowed                                     | "Vow" is a rules word (RULES_V2 3.5); the Humans must read as humans at a glance                                 |
| Shared healing (the Sworn link) copies the offered amount, not the amount restored | One number in the rehearsal; lets a healthy healer feed its partner                                              |
| Swear In has no side requirement                                                   | Law 5; an oath with the enemy is the kind of trick the concept wants                                             |
| The Dragonslayer is a human, with unlimited retaliation as its bent rule           | The mirror of the T-Rex's Terror; it turns Single Combat into a trap                                             |
| Charge is the MVP rule, reused                                                     | Already implemented and tested                                                                                   |
| Guild capped at 4 (five levels since bead bzc.303); Hush weight 0                  | A might-leaning faction; Hush is the Realm's opposed school twice over                                           |
| Native terrain Grass gives no discount                                             | Grass and Steppe already cost 100; no terrain in the MVP list suits a storybook kingdom better                   |
| New condition kind Challenged, with one maker                                      | Needed for the Command; the content bead should add two makers (an artifact, a stray) to meet the admission rule |

**Engine asks** (no new noun or verb): a retaliation needs its target
adjacent when it resolves; a link kind with a heal-sharing hook and a swap
action (RULES_V2 1.4 foresees both); a reaction trigger "a stack linked to
me made a melee attack"; gates computed from the maker's count.
