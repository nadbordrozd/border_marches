# Creatures v3: faction tactics, abilities, attrition and tier value

Status: built (plan items 0 to 12, beads `border_marches-bzc.187` to
`bzc.191`; proposal `bzc.180`, 2026-11-28). Sections 1 to 9 are the proposal;
sections 10 to 13 say what was built. **For stats, costs and measurements
section 13 replaces 5.2 to 5.5.** Numbers come from `tools/balance/duels.ts`
([section 9](#9-the-measuring-tool-and-its-limits)): stack duels and
army-against-guard fights through the real battle engine.

## Summary

Each faction gets **one trait that every one of its creatures has**, and each
creature gets **one ability**, mostly passive. Nothing needs a new control.

| Faction    | Trait             | In one line                                                                                               | What the player does                    |
| ---------- | ----------------- | --------------------------------------------------------------------------------------------------------- | --------------------------------------- |
| Realm      | **Shield Wall**   | +3 Defense for each other Realm stack next to it (at most +6).                                            | March as a block; never stand alone.    |
| Restless   | **Rise Again**    | Once a battle, a wiped-out stack gets up next round with a third of its health; what rose is still yours. | Send one in to die first; trade freely. |
| Horde      | **Gang Up**       | +3 Attack for each other Horde stack next to the target (at most +9).                                     | Surround one target at a time.          |
| Candy      | **Sticky**        | What a Candy stack hits in melee cannot walk until the end of the next round.                             | Pin their fighters, then shoot or run.  |
| Deepforge  | **Stoke**         | Defend builds steam: the next blow hits 50% harder (two Defends 100%, three 150%).                        | Wait, Defend, let them come.            |
| Lost World | **Running Start** | +2 Attack for each hex it runs before a melee attack (at most +8).                                        | Keep your distance, then charge.        |

Abilities below. "Drill" is the town building that upgrades a creature: it
is the only creature upgrade the game has.

**Realm**

| Tier | Creature     | Ability                                                            | Drill adds                                        |
| ---: | ------------ | ------------------------------------------------------------------ | ------------------------------------------------- |
|    1 | Squire       | Shield Bearer: shots at friends next to them do half damage.       | -                                                 |
|    2 | Longbowman   | Covering Fire: shoots an enemy that attacks a friend next to them. | Butts, Double Shot: shots deal +25%.              |
|    3 | Man-at-Arms  | Guard: retaliates twice a round.                                   | Guardroom, Bodyguard (as today).                  |
|    4 | Friar        | Mend (cast once): heals a stack, raising its fallen.               | -                                                 |
|    5 | Knight       | Charge: +15% damage per hex run before attacking (as today).       | Tiltyard, Follow Through: from a walk of 5 hexes. |
|    6 | Dragonslayer | Stand Fast: retaliates against every attack (as today).            | -                                                 |

**Restless**

| Tier | Creature    | Ability                                                                                                                               | Drill adds                                             |
| ---: | ----------- | ------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------ |
|    1 | Skeleton    | Bony: shots do half damage to them (as today).                                                                                        | Bone Yard, Well Stitched: rise with half their health. |
|    2 | Ghoul       | Two Claws: attacks twice.                                                                                                             | Rot Cellar, Grave Rot: no longer on shooters.          |
|    3 | Banshee     | Wail: the shot also hits enemies next to the target for half.                                                                         | -                                                      |
|    4 | Gravecaller | Raise the Dead (cast once): raises Shades from remains. Final Demand: half its damage falls due again a round later (bead bzc.323.3). | -                                                      |
|    5 | Vampire     | Life Drain: heals half the damage it deals. It also flies.                                                                            | Drawing Room, Charm: retaliations do half damage.      |
|    6 | Late King   | Royal Dread: what he attacks cannot retaliate.                                                                                        | -                                                      |

**Horde**

| Tier | Creature     | Ability                                                                                                                                   | Drill adds                                       |
| ---: | ------------ | ----------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------ |
|    1 | Goblin       | Dirty Fighting: no retaliation if another goblin stack is by the target.                                                                  | Mosh Pit, Sharp Sticks: ignore half the Defense. |
|    2 | Bomb Chucker | Splash Bomb: also hits enemies next to the target for half.                                                                               | Pitch Vats, Fire Pots: Burning 1 per Chucker.    |
|    3 | Wolf Rider   | Savage Bite: what it bites has -3 Defense for a round (as today).                                                                         | Racing Track, Hit and Run (as today).            |
|    4 | Boomshaman   | Thunderclap (cast once): blasts an area. Boom Stick: what it attacks is blown back 2 hexes, too far away to strike back (bead bzc.323.4). | -                                                |
|    5 | Ogre         | Smash: +50% damage to a stack that has already retaliated this round.                                                                     | -                                                |
|    6 | Orc Warboss  | Cleave: also hits every other enemy next to him for half.                                                                                 | -                                                |

**Candy**

| Tier | Creature          | Ability                                                                                                                               | Drill adds                                       |
| ---: | ----------------- | ------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------ |
|    1 | Gingerbread Man   | Run, Run: strikes and runs home; after a run of 2 or more hexes nobody strikes back.                                                  | Bread Oven, Hot from the Oven (as today).        |
|    2 | Peppermint Archer | Sitting Ducks: +50% damage to stuck stacks (bzc.323.5).                                                                               | Mint Press, Cool Mint: every other volley.       |
|    3 | Taffy Wrangler    | Lasso: what he attacks cannot retaliate.                                                                                              | Pulling Hooks, Tight Knot: Stuck lasts 3 rounds. |
|    4 | Sugarplum         | Late Bell (cast once): the target acts last. Nighty-Night (once a battle): what she attacks falls asleep until hurt (bead bzc.323.5). | -                                                |
|    5 | Gummy Bear        | Chewy: the first melee blow each round does half (as today).                                                                          | -                                                |
|    6 | Rock Candy Dragon | Crystal Breath: also hits the stack behind the target. It flies.                                                                      | -                                                |

**Deepforge**

| Tier | Creature     | Ability                                                      | Drill adds                                             |
| ---: | ------------ | ------------------------------------------------------------ | ------------------------------------------------------ |
|    1 | Tinker       | Patch Up (once): heals a machine, rebuilding its fallen.     | Scrap Heap, Full Toolbox: heals twice as much.         |
|    2 | Rivet Gunner | Hot Rivets: what he shoots burns (as today).                 | Rivet Forge, Red-Hot Rivets (as today).                |
|    3 | Gyrocopter   | Spotter: friendly shots at stacks next to it +25%. It flies. | -                                                      |
|    4 | Mortar       | Shellburst: also hits enemies next to the target for half.   | Powder Magazine, Armour Piercing: ignores 40% Defense. |
|    5 | Steam Tank   | Ram: its steamed blow pushes the target away (as today).     | -                                                      |
|    6 | Ironclad     | Turret: shoots even with enemies next to it (as today).      | -                                                      |

**Neutrals and sea guardians**: [section 3.6](#36-neutrals) and
[3.7](#37-sea-guardians).

**Headline measurements** (today, then proposed):

| Measure                                               | Today            | Proposed          |
| ----------------------------------------------------- | ---------------- | ----------------- |
| Same-faction tier pairs where the lower week wins     | 7 of 25          | 0 of 25           |
| Week of tier 4 against week of tier 3 (cross-faction) | tier 4 wins 1/25 | tier 4 wins 23/25 |
| Army lost to an easy guard, early / mid / late        | 5 / 6 / 1 %      | 3 / 3 / 1 %       |
| Army lost to an equal-value guard, early / mid / late | 64 / 33 / 16 %   | 45 / 21 / 16 %    |
| Army lost to an easy **shooting** guard               | 14 to 18 %       | 6 to 8 %          |

## Notable calls (please overrule any)

1. **Sworn and Launched are replaced** by Shield Wall and Gang Up. Sticky,
   Stoke and getting up are kept because they already are one-line traits.
2. **Rise Again saves creatures.** Today a stack that got up crumbles after
   the battle, so the trait never protects the army. Proposed: it rises with
   a third of its health (not of its count, so a lone King cannot rise
   whole) and what rose stays.
3. **One caster or activated creature per faction** (5 of 30, today 9), with
   a single spell each. The condition-juggling pages (Share, Pass on, Set
   off, Wind) leave the creatures.
4. **Cut from creatures:** Attend, link-based Covering Volley, Paragon,
   Feast, Keen, Long Live the King, Royal Displeasure, Cannonball (stays
   with the Great Flinger), hex-targeted and friendly-fire bombs, Hurl,
   Sugar Rush, Reel In, Afters, delayed mortar shells, Mesmerise. Seven
   Drills change with them (Pin Down, Spare Parts, Mob, Mesmerise, Long
   Pull, Salvage, Incendiary Shells).
5. **The tier target is looser than "keeps 15 to 40%"**: the higher week
   wins every same-faction pair and keeps 13 to 90% (mean 49%). Forcing
   every pair to about 30% would need a Late King with 73 health instead of
   170 and tier 6 weeks no stronger than tier 3 weeks
   ([section 5.1](#51-today)).
6. **Higher tiers get cheaper.** A full week costs about 10,000 gold
   instead of 14,000; casters no longer cost essence. If the economy should
   stay as tight as today, keep prices and raise the stats instead.
7. **Growth is unchanged** except the Banshee (6 to 7).
8. **Neutral shooters carry 4 shots** and a shooting guard stack is placed at
   three quarters of its count.
9. **No upgraded creature records.** Upgrades stay as Drills; adding upgraded
   forms with better stats is a later choice.
10. **"Shield Wall" moves** from the Man-at-Arms to the whole Realm; the
    Man-at-Arms becomes the Guard.

## 1. Diagnosis of today's roster

### 1.1 Which creatures have a real ability

"Real" here: it does something in an ordinary fight with no hero magic, no
Drill and no set-up from another system.

| Faction   | Real                                     | Needs set-up, bookkeeping or a click                                                     |
| --------- | ---------------------------------------- | ---------------------------------------------------------------------------------------- |
| Realm     | Man-at-Arms, Knight, Dragonslayer (half) | Squire (activated, HP gate), Longbowman (needs a Sworn link), Friar (2 pages), Paragon   |
| Restless  | Skeleton, Vampire                        | Ghoul and Late King (remains), Banshee (gate, remains count), Gravecaller (2 pages)      |
| Horde     | Bomb Chucker, Wolf Rider, Orc Warboss    | Goblin (only when pushed), Ogre (activated every turn), Boomshaman (2 pages)             |
| Candy     | Gummy Bear, Archer, Dragon               | Gingerbread and Wrangler (activated), Sugarplum (2 pages)                                |
| Deepforge | Rivet Gunner, Gyrocopter, Ironclad       | Tinker (activated), Mortar (lands next round), Steam Tank (only with Steam)              |
| Neutrals  | Most sea guardians, a few strays         | 10 strays have a button (Breath every turn), plus the Sexton's cast and the Siren's song |

So about 14 of 30 faction creatures do something by themselves, 9 of 30 ask
for a click (30%), and among the 29 neutrals 12 do (41%). Several stray
passives only matter against magic (Sabotage, Pressure Suit, Drag Under,
Light Up, Dead to Rights).

### 1.2 What is convoluted

- **HP gates** (Attend, Wail, Sugar Rush, Pin Down, Mesmerise, Stamp, Cold
  Front): whether the ability works depends on count arithmetic.
- **Links** (Sworn, Covering Volley, Bodyguard's spending of retaliations,
  Latch, Takes the Blame): invisible pairs set by army slot order.
- **Counting things on the field** (Keen counts remains, Paragon boons,
  Royal Displeasure banes, Long Live the King consumes remains).
- **Friendly fire as a feature** (Bomb, Stomp, Launched, Cannonball, Hurl):
  the Horde's plan is to hit itself.
- **Time tricks** (Lob lands next round, Afters adds a turn slot, Late Bell,
  Wind).
- **Condition tools** on creature casters (Share, Pass on, Set off, Wind):
  they only matter if conditions are already in play.

### 1.3 What a player does differently today

| Faction   | Today's difference                                             | Without heroes' magic                      |
| --------- | -------------------------------------------------------------- | ------------------------------------------ |
| Realm     | Orders army slots for Sworn pairs; uses Attend for extra turns | Little: swap places now and then           |
| Restless  | Lets stacks die and eats remains                               | Rise is automatic; the creatures are lost  |
| Horde     | Throws and bombs its own goblins                               | Little until an Ogre and positioning exist |
| Candy     | Sticks, reels in, takes afters                                 | Distinct, but click-heavy                  |
| Deepforge | Defends to stoke, lobs shells, patches machines                | Distinct, but two separate delay systems   |

## 2. Faction traits

A trait belongs to native creatures only (as birthrights do today), shows in
the damage preview as a named bonus, and needs no new control.

| Trait       | Exact rule                                                                                                                                                                                             | Engine                                                                   |
| ----------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------ |
| Shield Wall | Defense +3 for each other Realm-native stack adjacent to the defender, at most +6.                                                                                                                     | `defenseModifier`, exists                                                |
| Rise Again  | Once per battle a dead native stack that leaves remains returns at the next round start with a third of its starting health (rounded up), on its remains. Its survivors are kept if the battle is won. | `getUp`, exists; count by health and no crumbling are small rule changes |
| Gang Up     | Attack +3 for each other Horde-native stack adjacent to the target, at most +9; melee, shots and retaliations.                                                                                         | `attackModifier`, exists                                                 |
| Sticky      | As today; the clock reads "until the end of the next round".                                                                                                                                           | exists                                                                   |
| Stoke       | As today.                                                                                                                                                                                              | exists                                                                   |

They differ in what the player looks at: own neighbours (Realm), own losses
(Restless), the target's neighbours (Horde), the enemy's feet (Candy), the
clock (Deepforge). Long Shadow does not stretch traits.

Every Restless creature must leave remains, so the Banshee's tag becomes
`corpse`.

## 3. Creature abilities

Primitive column: **exists** = an engine rule already does it; **hook** = new
content on existing registry hooks; **P1** to **P4** = the new engine
primitives of [3.8](#38-new-engine-primitives). **A** marks an activated
ability.

### 3.1 Realm

| Creature     | Ability (Drill in brackets) | Rule                                                                                       | Primitive                   |
| ------------ | --------------------------- | ------------------------------------------------------------------------------------------ | --------------------------- |
| Squire       | Shield Bearer               | Shots at a friendly stack adjacent to them do 50% damage. Does not stack.                  | hook (`damageMultiplier`)   |
| Longbowman   | Covering Fire (Double Shot) | When an enemy melee-attacks a friend adjacent to them, they shoot it at 50%, using a shot. | hook (`onStrike`); Drill P1 |
| Man-at-Arms  | Guard (Bodyguard)           | Two retaliations a round.                                                                  | P2; Drill exists            |
| Friar        | Mend **A**                  | Today's page, once per battle. Share is removed.                                           | exists                      |
| Knight       | Charge (Follow Through)     | As today.                                                                                  | exists                      |
| Dragonslayer | Stand Fast                  | Unlimited retaliation. Paragon is removed.                                                 | exists                      |

### 3.2 Restless

| Creature    | Ability (Drill in brackets) | Rule                                                                                   | Primitive               |
| ----------- | --------------------------- | -------------------------------------------------------------------------------------- | ----------------------- |
| Skeleton    | Bony (Well Stitched)        | Shots do 50%. Drill: Rise Again returns half their health.                             | exists; Drill is a flag |
| Ghoul       | Two Claws (Grave Rot)       | Its melee attack strikes twice.                                                        | P1; Drill exists        |
| Banshee     | Wail                        | Its shot also strikes each enemy adjacent to the target at 50%. Friends are never hit. | hook (shared "splash")  |
| Gravecaller | Raise the Dead **A**        | Today's Second Shift. Pass on is removed.                                              | exists                  |
| Vampire     | Life Drain, flies (Charm)   | As today (Drain, Mist). Drill: no retaliation, replacing Mesmerise.                    | exists                  |
| Late King   | Royal Dread                 | Stacks he attacks cannot retaliate.                                                    | exists (`terror`)       |

### 3.3 Horde

| Creature     | Ability (Drill in brackets)   | Rule                                                                                                         | Primitive                                  |
| ------------ | ----------------------------- | ------------------------------------------------------------------------------------------------------------ | ------------------------------------------ |
| Goblin       | Dirty Fighting (Sharp Sticks) | No retaliation while another Horde stack is adjacent to the target. Drill: ignore half the target's Defense. | exists (`preventsRetaliation`); Drill hook |
| Bomb Chucker | Splash Bomb (Fire Pots)       | Shot plus 50% on enemies adjacent to the target. No hex targeting, no friendly fire.                         | hook ("splash")                            |
| Wolf Rider   | Savage Bite (Hit and Run)     | As today (Worry).                                                                                            | exists                                     |
| Boomshaman   | Thunderclap **A**             | Today's page. Set off is removed. It still hits friends: a spell rule.                                       | exists                                     |
| Ogre         | Smash                         | +50% melee damage against a stack that has retaliated this round. Replaces Hurl.                             | hook (`damageMultiplier`)                  |
| Orc Warboss  | Cleave                        | After its attack, 50% on every other enemy adjacent to it. No friendly fire.                                 | exists (Many Arms)                         |

### 3.4 Candy

| Creature          | Ability (Drill in brackets)  | Rule                                                                      | Primitive                      |
| ----------------- | ---------------------------- | ------------------------------------------------------------------------- | ------------------------------ |
| Gingerbread Man   | Run, Run (Hot from the Oven) | After its attack and the retaliation it returns to the hex it started on. | P3; Drill exists               |
| Peppermint Archer | Sitting Ducks (Cool Mint)    | As today.                                                                 | exists                         |
| Taffy Wrangler    | Lasso (Tight Knot)           | No retaliation. Drill: its Stuck lasts 3 rounds (replaces Long Pull).     | exists; Drill hook             |
| Sugarplum         | Late Bell **A**              | Today's page. Wind is removed.                                            | exists                         |
| Gummy Bear        | Chewy                        | As today.                                                                 | exists                         |
| Rock Candy Dragon | Crystal Breath, flies        | Its melee attack also strikes the enemy on the hex behind the target.     | hook ("breath"); flight exists |

### 3.5 Deepforge

| Creature     | Ability (Drill in brackets)   | Rule                                                                   | Primitive               |
| ------------ | ----------------------------- | ---------------------------------------------------------------------- | ----------------------- |
| Tinker       | Patch Up **A** (Full Toolbox) | As today. Drill: 8 HP per Tinker instead of 4 (replaces Salvage).      | exists; Drill hook      |
| Rivet Gunner | Hot Rivets (Red-Hot Rivets)   | As today.                                                              | exists                  |
| Gyrocopter   | Spotter, flies                | As today.                                                              | exists                  |
| Mortar       | Shellburst (Armour Piercing)  | An ordinary shot plus 50% on adjacent enemies, at once (replaces Lob). | hook ("splash", pierce) |
| Steam Tank   | Ram                           | As today; it is the payoff of Stoke.                                   | exists                  |
| Ironclad     | Turret                        | As today.                                                              | exists                  |

Activated creatures: Friar, Gravecaller, Boomshaman, Sugarplum, Tinker: 5
of 30.

### 3.6 Neutrals

Guards should be readable and beatable without loss by good play, so none
of them denies retaliation. Neutral shooters carry 4 shots (today 6 or 8),
and the generator places a shooting guard at 75% of its count.

| Tier | Creature        | Ability                                         | Primitive         |
| ---: | --------------- | ----------------------------------------------- | ----------------- |
|    1 | Bellhop         | Thick Skin: retaliates twice.                   | P2                |
|    1 | Whipping Boy    | Takes a Beating: retaliates twice.              | P2                |
|    1 | Gremlin         | Skittish: strikes and returns.                  | P3                |
|    1 | Lamplighter     | Torch: what it hits burns.                      | hook              |
|    1 | Newsie          | Extra, Extra: shoots twice.                     | P1                |
|    2 | Notary          | Objection: when attacked, strikes first.        | P4                |
|    2 | Crooner         | Croon: what it shoots hits softer (as today).   | exists            |
|    2 | Bog Leech       | Bloodsucker: heals half the damage it deals.    | exists (`drain`)  |
|    2 | Loan Shark      | Interest: attacks twice.                        | P1                |
|    3 | Winder          | Wind Down: what it hits loses 1 Speed.          | exists (Slowed)   |
|    3 | Groundskeeper   | Tend **A**: heals a neighbour (as today).       | exists            |
|    3 | Rigger          | Close Work: no penalty with enemies next to it. | exists (`turret`) |
|    3 | Gumshoe         | Wounding Shot: target -3 Defense.               | exists (`venom`)  |
|    3 | Deep-Sea Diver  | Diving Suit: shots do half damage.              | exists (`bony`)   |
|    4 | Sexton          | Night Shift **A** (as today).                   | exists            |
|    4 | Lagoon Lurker   | Ambush: when attacked, strikes first.           | P4                |
|    4 | Fire-Eater      | Fire Breath: also hits the stack behind.        | hook ("breath")   |
|    5 | Rime Walrus     | Blubber: first melee blow each round does half. | exists (`chewy`)  |
|    5 | Tin Titan       | Bulwark: friends next to it +2 Defense.         | exists            |
|    5 | Prize Pumpkin   | Regrowth: its top creature heals each turn.     | exists            |
|    6 | Beanstalk Giant | Stomp: hurts everything next to the target.     | exists            |
|    3 | Orc Brute       | Bully: +50% against a stack that has lost some. | exists            |
|    4 | Troll           | Regenerate (as today).                          | exists            |

Goblin, Skeleton, Bomb Chucker, Wolf Rider, Ogre and Orc Warboss guards are
the faction creatures' records and follow them, without the faction trait.

### 3.7 Sea guardians

Unchanged: they are already mostly passive and readable. Jellyfish (Stinging
Bell), Drowned Sailor (Dead Weight), Giant Crab (Carapace), Corsair (Swing
Across), Siren (Siren Song **A**), Hammerhead (Blood in the Water), Sea
Serpent (Coil), Kraken (Many Arms). Neutral activated abilities: Groundskeeper,
Sexton, Siren: 3 of 29. Summoned creatures are also unchanged. The Lost
World's roster was rebuilt on these rules by its own design
([FACTION_LOST_WORLD.md](FACTION_LOST_WORLD.md), beads bzc.212 and bzc.217;
section 15 below).

### 3.8 New engine primitives

| Id  | Primitive         | Rule                                                                                                                        | Used by                                |
| --- | ----------------- | --------------------------------------------------------------------------------------------------------------------------- | -------------------------------------- |
| P1  | Strikes twice     | Strike, then the retaliation, then the second strike if both live. A shooter spends a shot for each.                        | Ghoul, Newsie, Loan Shark, Double Shot |
| P2  | Retaliates twice  | A retaliation limit of 2 on the creature (`retaliationLimit` already handles the hero rule).                                | Man-at-Arms, Bellhop, Whipping Boy     |
| P3  | Strike and return | After the attack and its retaliation the stack goes back to its starting hex, automatically. Built on the Hit and Run walk. | Gingerbread Man, Gremlin               |
| P4  | First strike      | When melee-attacked, its retaliation resolves before the attack (and uses up the retaliation).                              | Notary, Lagoon Lurker                  |

Splash (adjacent enemies at 50%), breath (the hex behind) and pierce are not
engine primitives: they are shared content helpers on `onStrike` and
`defenseModifier`.

## 4. Avoiding attrition

### 4.1 Method

Army fight value lost, in whole creatures (the top creature heals after a
battle), including a total loss as 100%. Armies: early = one week of tiers 1
to 4, hero 2/2; mid = two weeks of tiers 1 to 5, hero 4/4; late = four weeks
of all six, hero 7/7. Heroes have Attack and Defense only: no spells,
artifacts or Command, so real losses are lower than shown (BALANCE.md
measured 6% early with a full hero). Guards: four creature types per stage,
split into three stacks, at 0.5 ("easy") and 1.0 ("equal value") of the
army's fight value. The guard sizing rule produces 0.5 to 1.25
([BALANCE.md](BALANCE.md) section 4).

"Auto" is the game's battle AI on both sides (what auto-combat does). "Good"
is the better, fight by fight, of that and a cautious script (shoot first,
wait for the guard, trade only when it pays).

### 4.2 Today

Auto / good, percent of army lost:

| Stage, guard | Realm   | Restless | Horde   | Candy   | Deepforge | All     |
| ------------ | ------- | -------- | ------- | ------- | --------- | ------- |
| early 0.5    | 5 / 5   | 5 / 5    | 3 / 3   | 6 / 6   | 5 / 4     | 5 / 5   |
| early 1.0    | 90 / 90 | 75 / 75  | 47 / 40 | 49 / 49 | 67 / 67   | 65 / 64 |
| mid 0.5      | 3 / 3   | 5 / 4    | 6 / 6   | 8 / 8   | 10 / 6    | 7 / 6   |
| mid 1.0      | 22 / 21 | 37 / 37  | 28 / 28 | 42 / 42 | 39 / 38   | 34 / 33 |
| late 0.5     | 0 / 0   | 1 / 1    | 1 / 1   | 3 / 3   | 0 / 0     | 1 / 1   |
| late 1.0     | 14 / 14 | 28 / 28  | 10 / 10 | 22 / 22 | 6 / 6     | 16 / 16 |

**What produces the losses** (share of all value taken, today):

| Faction   | Guard attacks | Retaliation | Guard shots | Area, burns |
| --------- | ------------: | ----------: | ----------: | ----------: |
| Realm     |            37 |          42 |          18 |           3 |
| Restless  |            50 |          38 |          11 |           2 |
| Horde     |            25 |          48 |          26 |           1 |
| Candy     |            28 |          49 |          19 |           3 |
| Deepforge |            44 |          14 |          40 |           2 |

- **Retaliation is the largest cause** for three factions. Today no
  playable creature denies it without a Drill.
- **Shooting guards** cost 14% (Crooner) and 18% (Gumshoe) at 0.5, against
  0 to 3% for every other guard type.
- The Restless get nothing back: a risen stack crumbles afterwards.
- Few things bring fallen creatures back without a hero: the Friar's page,
  Life Drain, Feast (needs remains) and Patch Up (machines only).

### 4.3 What lets good play avoid losses in the new design

| Lever             | Who has it                                                                                              |
| ----------------- | ------------------------------------------------------------------------------------------------------- |
| Shooters          | Every faction: Longbowman, Banshee, Bomb Chucker, Peppermint Archer, Rivet Gunner, Mortar, Ironclad     |
| No retaliation    | Late King, Taffy Wrangler, ganged-up Goblins, Charm Vampires, Follow Through Knights                    |
| Flying            | Vampire, Rock Candy Dragon, Gyrocopter: reach the guard's shooters on round 2                           |
| Strike and return | Gingerbread Man                                                                                         |
| Healing           | Mend, Life Drain, Patch Up                                                                              |
| Getting up        | Every Restless stack, and it keeps what rose                                                            |
| Not being hit     | Shield Wall and Shield Bearer (Realm), Sticky (guards cannot reach shooters), Stoke (wait out of reach) |
| First turn        | Speed 6 to 8 creatures in each faction                                                                  |
| Guard composition | Neutral shooters have 4 shots and smaller stacks; no neutral guard denies retaliation                   |

### 4.4 Proposed result

| Stage, guard | Realm   | Restless | Horde   | Candy   | Deepforge | All     |
| ------------ | ------- | -------- | ------- | ------- | --------- | ------- |
| early 0.5    | 5 / 5   | 1 / 1    | 3 / 2   | 5 / 4   | 3 / 1     | 3 / 3   |
| early 1.0    | 65 / 65 | 48 / 47  | 44 / 35 | 31 / 31 | 49 / 49   | 47 / 45 |
| mid 0.5      | 1 / 1   | 4 / 3    | 4 / 3   | 3 / 3   | 3 / 2     | 3 / 3   |
| mid 1.0      | 21 / 21 | 21 / 21  | 19 / 19 | 27 / 27 | 21 / 19   | 22 / 21 |
| late 0.5     | 2 / 1   | 0 / 0    | 2 / 2   | 0 / 0   | 1 / 0     | 1 / 1   |
| late 1.0     | 27 / 27 | 14 / 14  | 18 / 18 | 15 / 15 | 9 / 5     | 16 / 16 |

Easy shooting guards fall from 14 to 18% to 6 to 8%. Of the 120 fights, 2
are lost by both ways of playing (today 7) and 29 are won without losing a
creature (today 26). Retaliation is still the largest cause after the
guard's own attacks: 20 to 60% of the damage taken.

### 4.5 Targets

To be checked with the same tool after implementation ("good" column):

| Target                                             | Early | Mid | Late |
| -------------------------------------------------- | ----- | --- | ---- |
| Easy guard (0.5): all-faction mean lost, at most   | 4%    | 3%  | 1%   |
| Easy guard: worst faction, at most                 | 6%    | 4%  | 2%   |
| Equal-value guard (1.0): all-faction mean, at most | 45%   | 25% | 20%  |
| Easy shooting guard, at most                       | 8%    | 8%  | 3%   |
| Auto-combat loses at most this many points more    | 5     | 5   | 5    |

An equal-value guard is an even fight on paper, so a heavy loss early is
correct; the player is meant to come back with more. One result moves the
wrong way: the Realm's late equal-value fight (14% today, 27% proposed).
Retest it after the AI fix.

## 5. Tier value

### 5.1 Today

Week of growth in fight value, gold-equivalent price of that week (wood and
ore 150, essence 400), and fight value per 1000 gold:

| Tier | Realm             | Restless          | Horde             | Candy             | Deepforge         |
| ---: | ----------------- | ----------------- | ----------------- | ----------------- | ----------------- |
|    1 | 910 / 644 / 1413  | 930 / 630 / 1476  | 1160 / 800 / 1450 | 855 / 600 / 1425  | 924 / 644 / 1435  |
|    2 | 981 / 1035 / 948  | 963 / 1035 / 930  | 1090 / 1100 / 991 | 972 / 1080 / 900  | 1017 / 1080 / 942 |
|    3 | 1477 / 1680 / 879 | 1200 / 1560 / 769 | 1088 / 1520 / 716 | 1302 / 1680 / 775 | 1155 / 1610 / 717 |
|    4 | 940 / 3200 / 294  | 968 / 3600 / 269  | 856 / 3120 / 274  | 912 / 3320 / 275  | 1168 / 2520 / 463 |
|    5 | 1750 / 2700 / 648 | 1472 / 3200 / 460 | 1746 / 2800 / 624 | 1714 / 3000 / 571 | 1774 / 2900 / 612 |
|    6 | 2277 / 5250 / 434 | 2167 / 4500 / 482 | 1896 / 3700 / 512 | 1750 / 4950 / 354 | 2343 / 5400 / 434 |

Duels, one week against one week, the winner's share of hit-point value left
(negative: the lower tier wins):

| Pair    | Realm | Restless | Horde | Candy | Deepforge | Higher wins, any against any |
| ------- | ----: | -------: | ----: | ----: | --------: | ---------------------------: |
| T2 v T1 |   +82 |      -24 |   -38 |   +47 |       +83 |                        17/25 |
| T3 v T2 |   +66 |      +40 |   +56 |   +70 |       +59 |                        25/25 |
| T4 v T3 |   -70 |      -95 |   -26 |   -65 |       -81 |                         1/25 |
| T5 v T4 |   +95 |      +87 |   +65 |   +89 |       +91 |                        25/25 |
| T6 v T5 |   +41 |      +60 |   +44 |   +40 |       +93 |                        24/25 |

- **Tier 4 is the broken step in every faction**: the casters cost the most
  per point of fight value in the game and lose to the tier 3 week by 26 to
  95 points. Nobody has a reason to build the dwelling except the spell.
- The Ghoul and Bomb Chucker weeks lose to their tier 1 weeks.

A finding that shapes the fix: the Attack and Defense spread (4 at tier 1
to 20 at tier 6) is worth far more in a fight than in the fight value
formula. A throwaway tuning run that scaled health and damage until every
step kept about 30% ended with tier 6 weeks of 940 to 1300 fight value, no
more than tier 3 weeks. So the proposal keeps the shape of today's high
tiers and repairs the broken steps.

### 5.2 Proposed stats

Attack / Defense / damage / HP / Speed / shots, growth, cost. Bold: changed.
Casters get one page.

| Creature          | Atk    | Def    | Dmg    | HP      | Speed | Shots | Growth | Cost (today in brackets)                    |
| ----------------- | ------ | ------ | ------ | ------- | ----- | ----: | -----: | ------------------------------------------- |
| Squire            | 4      | 5      | 2      | **11**  | **5** |     - |     14 | **45** (46)                                 |
| Longbowman        | **7**  | **4**  | 3      | **14**  | 4     |    12 |      9 | 115                                         |
| Man-at-Arms       | 8      | 9      | 5      | **24**  | 5     |     - |      7 | **220** (240)                               |
| Friar             | **11** | **10** | **9**  | **45**  | 5     |     - |      4 | **400** (400 + 1 essence)                   |
| Knight            | 15     | 14     | 15     | 85      | 8     |     - |      2 | **1100** (1050 + 2 ore)                     |
| Dragonslayer      | **19** | **19** | **30** | 180     | 6     |     - |      1 | **2600 + 1 essence** (4000 + 3 ore + 2 ess) |
| Skeleton          | 5      | 4      | 2      | **10**  | 4     |     - |     15 | 42                                          |
| Ghoul             | 6      | 5      | **2**  | **18**  | 6     |     - |      9 | 115                                         |
| Banshee           | **8**  | 5      | 5      | 20      | 5     | **8** |  **7** | **220** (260)                               |
| Gravecaller       | **11** | **10** | **9**  | **46**  | **5** |     - |      4 | **400** (500 + 1 essence)                   |
| Vampire           | 14     | 13     | 14     | **80**  | 8     |     - |      2 | **1150** (1200 + 1 essence)                 |
| Late King         | 19     | 18     | **30** | **150** | 6     |     - |      1 | **2600 + 1 essence** (3000 + 2 ore + 3 ess) |
| Goblin            | 4      | 2      | 2      | **7**   | 5     |     - |     20 | **30** (40)                                 |
| Bomb Chucker      | 6      | 3      | 3      | **13**  | 4     |     8 |     10 | **100** (110)                               |
| Wolf Rider        | 7      | 5      | 4      | **21**  | 8     |     - |      8 | **200** (190)                               |
| Boomshaman        | **10** | **8**  | **9**  | **42**  | 5     |     - |      4 | **380** (380 + 1 essence)                   |
| Ogre              | 14     | **13** | **17** | **100** | **5** |     - |      2 | **1100** (950 + 3 wood)                     |
| Orc Warboss       | 18     | **16** | **31** | **185** | 6     |     - |      1 | **2600 + 2 ore** (2500 + 5 wood + 3 ore)    |
| Gingerbread Man   | 4      | 3      | 2      | **10**  | 6     |     - |     15 | **42** (40)                                 |
| Peppermint Archer | 7      | 3      | 3      | 11      | 5     |    10 |      9 | **115** (120)                               |
| Taffy Wrangler    | 8      | 6      | 5      | **19**  | 6     |     - |      7 | **210** (240)                               |
| Sugarplum         | **11** | **10** | **10** | **54**  | 6     |     - |      4 | **400** (430 + 1 essence)                   |
| Gummy Bear        | **13** | **14** | 14     | **85**  | 4     |     - |      2 | **1100** (1100 + 1 essence)                 |
| Rock Candy Dragon | **19** | **17** | **30** | **170** | 7     |     - |      1 | **2700 + 1 essence** (3600 + 1 ore + 3 ess) |
| Tinker            | **4**  | 5      | 2      | **10**  | 4     |     - |     14 | **44** (46)                                 |
| Rivet Gunner      | **6**  | **4**  | 3      | 12      | 4     |     8 |      9 | **115** (120)                               |
| Gyrocopter        | 8      | 5      | 5      | 20      | 7     |     - |      7 | **220** (230)                               |
| Mortar            | **10** | **9**  | **8**  | **36**  | **4** |     6 |      4 | **420** (480 + 1 ore)                       |
| Steam Tank        | **14** | **16** | **15** | **105** | **4** |     - |      2 | **1100 + 1 ore** (1150 + 2 ore)             |
| Ironclad          | **17** | **17** | **24** | **135** | 4     |     8 |      1 | **2500 + 2 ore + 1 ess** (4000 + 4 ore + 2) |

Drills keep their prices. Starting armies must be recounted to stay near
fight value 1800, and Mortar and Steam Tank at Speed 4 make a Deepforge army
move 1500 a day.

### 5.3 Proposed week values and duels

| Tier | Realm              | Restless           | Horde              | Candy              | Deepforge         |
| ---: | ------------------ | ------------------ | ------------------ | ------------------ | ----------------- |
|    1 | 952 / 630 / 1511   | 975 / 630 / 1548   | 980 / 600 / 1633   | 900 / 630 / 1429   | 910 / 616 / 1477  |
|    2 | 1134 / 1035 / 1096 | 837 / 1035 / 809   | 1130 / 1000 / 1130 | 972 / 1035 / 939   | 1017 / 1035 / 983 |
|    3 | 1421 / 1540 / 923  | 1442 / 1540 / 936  | 1176 / 1600 / 735  | 1162 / 1470 / 790  | 1155 / 1540 / 750 |
|    4 | 1652 / 1600 / 1033 | 1668 / 1600 / 1043 | 1476 / 1520 / 971  | 1904 / 1600 / 1190 | 1656 / 1680 / 986 |
|    5 | 1750 / 2200 / 795  | 1572 / 2300 / 683  | 1938 / 2200 / 881  | 1622 / 2200 / 737  | 1984 / 2500 / 794 |
|    6 | 2131 / 3000 / 710  | 1912 / 3000 / 637  | 2045 / 2900 / 705  | 2000 / 3100 / 645  | 1921 / 3200 / 600 |
| week | 9040 / 10005       | 8406 / 10105       | 8745 / 9820        | 8560 / 10035       | 8643 / 10571      |

| Pair    | Realm | Restless | Horde | Candy | Deepforge | Higher wins, any against any |
| ------- | ----: | -------: | ----: | ----: | --------: | ---------------------------: |
| T2 v T1 |   +13 |      +41 |   +59 |   +13 |       +90 |                        21/25 |
| T3 v T2 |   +56 |      +69 |   +63 |   +47 |       +63 |                        25/25 |
| T4 v T3 |   +73 |      +31 |   +69 |   +21 |       +52 |                        23/25 |
| T5 v T4 |   +60 |      +46 |   +55 |   +35 |       +46 |                        25/25 |
| T6 v T5 |   +39 |      +55 |   +35 |   +33 |       +61 |                        24/25 |

**Target:** every same-faction pair positive (met: 25 of 25), mean between
+35 and +55 (measured 49), cross-faction the higher week wins at least 20 of
25 (met). The tier tuning work item should pull the outliers (Deepforge T2,
+90; Realm and Horde T4, about +70) towards the mean.

### 5.4 Dwellings and affordability

Only tier 5 and 6 dwellings change (tier 1 to 4 keep their costs):

| Faction   | Tier 5 dwelling: new (today)                    | Tier 6 dwelling: new (today)                      |
| --------- | ----------------------------------------------- | ------------------------------------------------- |
| Realm     | 3000 g, 10 w, 5 o (4000 g, 10 w, 10 o)          | 6000 g, 10 w, 10 o, 4 e (8000 g, 10 w, 10 o, 6 e) |
| Restless  | 3000 g, 5 w, 5 o, 2 e (4000 g, 5 w, 10 o, 2 e)  | 6000 g, 5 w, 10 o, 4 e (8000 g, 5 w, 10 o, 6 e)   |
| Horde     | 2800 g, 10 w, 5 o (3500 g, 15 w, 5 o)           | 5500 g, 15 w, 10 o, 3 e (7000 g, 20 w, 10 o, 3 e) |
| Candy     | 3000 g, 10 w, 3 o, 2 e (3800 g, 10 w, 3 o, 3 e) | 6000 g, 10 w, 5 o, 4 e (8000 g, 10 w, 5 o, 8 e)   |
| Deepforge | 3000 g, 5 w, 10 o (4000 g, 5 w, 10 o)           | 6000 g, 10 w, 10 o, 4 e (8000 g, 10 w, 15 o, 4 e) |

What a dwelling buys: weekly fight value per 1000 gold, counting the
building spread over four weeks plus that week's creatures.

| Faction   | Tier 4 today / new | Tier 5 today / new | Tier 6 today / new |
| --------- | ------------------ | ------------------ | ------------------ |
| Realm     | 220 / 618          | 393 / 498          | 265 / 377          |
| Restless  | 211 / 645          | 297 / 434          | 283 / 350          |
| Horde     | 207 / 580          | 395 / 560          | 276 / 371          |
| Candy     | 207 / 708          | 362 / 446          | 210 / 360          |
| Deepforge | 324 / 598          | 398 / 520          | 268 / 328          |

Value per gold still falls with tier (so cheap stacks are bought first), but
each dwelling adds a bigger week than the one before, and with weekly
recruitment at about 10,000 gold a City Hall (14,000 a week) covers a full
week and saves towards the next building. Essence demand drops to the tier 6
creature and the guild, which settles the Restless shortage (ECONOMY 8.4).

### 5.5 Faction evenness

Same-tier weeks against the other four factions (mean signed share left):

|       Tier | Realm | Restless | Horde | Candy | Deepforge |
| ---------: | ----: | -------: | ----: | ----: | --------: |
|          1 |   -27 |      -15 |    +2 |    +4 |       +36 |
|          2 |    -3 |      +30 |    +1 |   -15 |       -12 |
|          3 |    -4 |       +1 |    -8 |    +8 |        +4 |
|          4 |   +16 |      -13 |   -27 |   +31 |        -6 |
|          5 |   +16 |      -38 |    -7 |    +6 |       +23 |
|          6 |    -8 |      +26 |   -21 |    -3 |        +5 |
|       mean |    -2 |       -1 |   -10 |    +5 |        +8 |
| today mean |   +10 |      -12 |    -3 |    -7 |       +12 |

A whole week of all six against another faction's (AI both sides): today's
means run from -12 (Horde) to +12 (Realm); proposed from -15 (Deepforge) to
+15 (Restless). That figure is the least trustworthy one here: 14 of 60
battles stalled to the round limit (28 of 60 today). Faction balance needs
its own pass after implementation.

## 6. Conflicts with heroes, spells, artifacts and towns

Hero magic, spells and artifacts stay as they are.

| Item                                       | Conflict                                                            | Suggested handling                                                 |
| ------------------------------------------ | ------------------------------------------------------------------- | ------------------------------------------------------------------ |
| Enchanter's Swear In                       | Still makes Sworn, but nobody starts Sworn                          | Works unchanged                                                    |
| Chapel of Oaths (town)                     | Only Swear In makes pairs now                                       | New effect: Shield Wall may reach +9                               |
| Kaboom, area pages, Thunderclap            | Without Launched they hurt your own goblins                         | Launch Ramp grants Launched to natives                             |
| Great Flinger (town)                       | Cannonball fires only on pushes (Heave-Ho)                          | Keep                                                               |
| Hall of Ancestors (town)                   | "Risen stay" becomes the base rule                                  | New effect: natives can rise twice a battle                        |
| Last Rites, One More Time, Family Crypt    | None (Family Crypt matches Well Stitched)                           | Keep; Well Stitched and the Crypt do not add up                    |
| Overpressure, Pocket Boiler, Scalding      | None, Stoke stays                                                   | Keep                                                               |
| Crack!, Come In Dear, Pile On, Flypaper    | None, Sticky stays                                                  | Keep                                                               |
| Long Shadow skill                          | New adjacency abilities                                             | Applies to creature abilities, not faction traits                  |
| Condition "three makers, three users" rule | Removing Attend, Wail, Sugar Rush, Pin Down removes makers          | Rerun `condition-users.test.ts`; accept or adjust in faction items |
| Lodges, huts, banks                        | Strays lose their activated abilities, which hired strays also lose | Accept                                                             |

## 7. Implementation plan

In order. Every item: `npm run typecheck`, `npm run lint`, the listed tests,
and the item's own docs. Ruleset or save version bumps are named by the
orchestrator.

| #   | Work item                                                                           | Files                                                                                                                              | Tests                                                                   |
| --- | ----------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------- |
| 0   | AI engages when only melee is left (bug, [9](#9-the-measuring-tool-and-its-limits)) | `core/battle/ai.ts`                                                                                                                | new case in `tests/core/battle/ai-v2.test.ts`                           |
| 1   | P1 strikes twice                                                                    | `registry.ts`, `engine.ts`, `resolve.ts`, `ai.ts`, `ui/battle/preview.ts`                                                          | new `tests/core/battle/primitives.test.ts`, `property.test.ts`          |
| 2   | P2 retaliates twice, P4 first strike                                                | `registry.ts`, `resolve.ts`, `rules.ts`, `ai.ts`, preview                                                                          | `primitives.test.ts`, `preview-no-strike.test.ts`                       |
| 3   | P3 strike and return                                                                | `registry.ts`, `engine.ts`, `ai.ts`, `ui/battle/actions.ts`                                                                        | `primitives.test.ts`                                                    |
| 4   | Shared hooks: splash, breath, pierce, adjacent bonus                                | new `core/battle/creature-abilities.ts`, preview outline                                                                           | `primitives.test.ts`                                                    |
| 5   | Realm                                                                               | `data/factions.ts`, `data/factionCreatures.ts`, `factions/humans.ts`, `factionTowns.ts` (Drill, Chapel), FACTION_HUMANS.md         | `faction-abilities`, `birthrights`, `worked-combos`, `factions-data`    |
| 6   | Restless (and Rise Again)                                                           | as above plus `resolve.ts` (`getUpCount`), `resolver.ts` (risen kept), Hall of Ancestors, RULES_V2 1.12 and 3.8, FACTION_UNDEAD.md | the same plus `resolver.test.ts`                                        |
| 7   | Horde                                                                               | `factions/goblins.ts`, data, Mosh Pit, Launch Ramp, FACTION_GOBLINS.md                                                             | the same set                                                            |
| 8   | Candy                                                                               | `factions/candy.ts`, data, Pulling Hooks, AI hints for Reel In and Afters removed, FACTION_CANDY.md                                | `candy`, `ai-candy`, `candy-data`                                       |
| 9   | Deepforge                                                                           | `factions/dwarves.ts`, data, two Drills, shell schedule and UI markers removed, FACTION_DWARVES.md                                 | `dwarves`, `ai-dwarves`, `dwarves-data`                                 |
| 10  | Neutrals and guard shooters                                                         | `data/strays.ts`, `stray-abilities.ts`, `core/map/gen/guards.ts`, CONTENT_CREATURES.md                                             | `stray-abilities`, `sea-abilities`, map generator tests (fingerprints)  |
| 11  | Stats, costs, dwellings, starting armies                                            | `data/factionCreatures.ts`, `factionTowns.ts`, `classes.ts`, ECONOMY.md                                                            | data tests; rerun the duel tool and record against sections 4.5 and 5.3 |
| 12  | UI text pass                                                                        | `ui/info-tips.ts`, `ui/town.ts`, `ui/gallery.ts`, `ui/battle/info.ts`                                                              | `tests/ui`, a muted screenshot of a creature card                       |

Removed abilities' code can stay registered until item 12 so old saves load.
Faction items 5 to 9 can run in parallel after item 4. After item 11 the
tool's prototype (`tools/balance/proposal.ts`) is deleted and `current`
measures the real game.

## 8. UI text

Every creature card states, in this order, the creature's ability and its
faction trait, each as a bold name and one sentence. Drill abilities appear
greyed with the Drill's name until built.

Trait lines:

- **Shield Wall.** +3 Defense for each Realm stack next to it (at most +6).
- **Rise Again.** Once a battle, gets up after dying with a third of its health, and stays.
- **Gang Up.** +3 Attack for each other goblin stack next to the target (at most +9).
- **Sticky.** What it hits in melee cannot walk until the end of the next round.
- **Stoke.** Defend to build steam: the next blow hits 50% harder per Defend, up to 150%.
- **Running Start.** +2 Attack for each hex it runs before a melee attack (at most +8).

Ability lines (new or changed; unchanged abilities keep their names, with
these shorter sentences):

| Ability         | Card text                                                                     |
| --------------- | ----------------------------------------------------------------------------- |
| Shield Bearer   | Shots at friendly stacks next to it do half damage.                           |
| Covering Fire   | Shoots an enemy that attacks a friend next to it, for half.                   |
| Double Shot     | A second arrow: shots deal 25% more damage.                                   |
| Guard           | Retaliates twice a round.                                                     |
| Two Claws       | Attacks twice.                                                                |
| Wail            | Its shot also hits enemies next to the target for half.                       |
| Charm           | Retaliations against it deal half damage.                                     |
| Well Stitched   | Rises with half of its health.                                                |
| Royal Dread     | What he attacks cannot retaliate.                                             |
| Dirty Fighting  | No retaliation if another goblin stack is next to the target.                 |
| Sharp Sticks    | Ignores half of the target's Defense.                                         |
| Splash Bomb     | Also hits enemies next to the target for half.                                |
| Smash           | +50% damage to a stack that has already retaliated.                           |
| Cleave          | Also hits every other enemy next to him for half.                             |
| Run, Run        | Strikes and runs home. After a run of 2 or more hexes nobody can strike back. |
| Lasso           | What he attacks cannot retaliate.                                             |
| Tight Knot      | His Stuck lasts 3 rounds.                                                     |
| Crystal Breath  | Also hits the stack behind the target.                                        |
| Shellburst      | Also hits enemies next to the target for half.                                |
| Full Toolbox    | Patch Up heals twice as much.                                                 |
| Armour Piercing | Ignores 40% of the target's Defense.                                          |
| Thick Skin      | Retaliates twice a round.                                                     |
| Takes a Beating | Retaliates twice a round.                                                     |
| Ambush          | When attacked, strikes first.                                                 |
| Skittish        | Strikes and returns to where it started.                                      |
| Torch           | What it hits burns.                                                           |
| Objection       | When attacked, strikes first.                                                 |
| Wind Down       | What it hits loses 1 Speed.                                                   |
| Close Work      | Fights at full strength with enemies next to it.                              |

The battle preview already names each modifier it applies, so splash,
breath and trait bonuses need no new panel. Splash and breath should outline
the extra hexes on hover, as area shots do today.

## 9. The measuring tool and its limits

```text
node tools/sim/run-ts.mjs tools/balance/duels.ts
node tools/sim/run-ts.mjs tools/balance/duels.ts --rules drilled --section tiers,peers --detail
```

Options: `--rules current,drilled` (the game's creatures without or with
every Drill), `--section roster,values,tiers,peers,armies,guards`,
`--seeds 3`, `--detail`. The full run is about 1620 duels, 60 army battles
and 240 guard fights, in well under a minute. Every battle runs from a fixed
obstacle seed, so the same code prints the same tables. No adventure map or
game is played.

| File                     | Holds                                              |
| ------------------------ | -------------------------------------------------- |
| `tools/balance/duels.ts` | The sections and tables                            |
| `tools/balance/fight.ts` | One battle, the scripted policies, loss accounting |
| `tools/balance/units.ts` | The roster, read from `src/data`                   |

The prototype of the proposal (`proposal.ts`) is deleted; the tables of
sections 4 and 5 that it produced are kept as the record of the proposal.

Limits that distort results:

- **The battle AI did not close in when each side was one melee stack** (both
  walked around until the round limit, seen with Ghouls against Skeletons;
  fixed by bead bzc.187, section 10.5). Duels still use a scripted all-in
  fighter, so the numbers above stay comparable; it asks the AI only for
  casts and activated abilities. It does not swap, wait cleverly or kite.
- **First strike and Speed weigh heavily in a duel** of two single stacks, so
  a duel is a pointer, not the worth of a creature in an army.
- **The AI knows nothing about the new traits' positioning** (Shield Wall,
  Gang Up), and it rarely stokes well: Realm, Horde and Deepforge results in
  army battles are likely low or noisy.
- **Losses against guards are an upper bound.** The cautious script beat
  auto-combat only in a few fights; a person blocks, lures and casts.
- **Sample size:** three obstacle seeds per duel and side, one per guard
  fight. Differences of a few points are noise.

## 10. As built: plan items 0 to 4 (bead bzc.187)

No creature uses any of this yet; the faction items assign it. Examples are
in `tests/core/battle/primitives.test.ts`.

### 10.1 Primitives: flags of `AbilityDef`

| Flag                                        | Primitive             |
| ------------------------------------------- | --------------------- |
| `strikesTwice: "melee" / "shot" / "attack"` | P1, strikes twice     |
| `retaliations: 2`                           | P2, retaliates twice  |
| `firstStrike: true`                         | P4, first strike      |
| `strikeAndReturn: true`                     | P3, strike and return |

```ts
registerAbility({
  id: "two-claws",
  name: "Two Claws",
  description: "Attacks twice.",
  strikesTwice: "melee",
});
```

- **Strikes twice.** The second blow comes after everything the first one
  caused, if both stacks live, the attacker can act and (melee) they are
  still adjacent or (shot) it has a shot left and may shoot. It is a step of
  its own: on-strike rules fire again (splash, Stuck, Bodyguard, a hook
  like Covering Fire), and a defender with one retaliation answers only the
  first blow. Charge counts for both blows. (Double Shot no longer uses this: section 14.)
- **Retaliates twice.** The larger of the ability and the hero rules
  (Riposte) counts; they do not add. Bodyguard may spend both.
- **First strike.** Melee attacks only, and only if the defender could
  retaliate at all (not against Royal Dread, Lasso, a Hold). It uses one
  retaliation and is the only reply to that blow. With two retaliations it
  answers two blows first. It can kill the attacker before the blow.
- **Strike and return.** After the attack, the retaliation and every
  reaction, the stack walks back to where its turn's attack started, within
  its Speed. It stays if it is Stuck or the hex is taken. It replaces a walk
  after the attack (Hit and Run), so no choice is offered.

### 10.2 Shared hooks: `core/battle/creature-abilities.ts`

Spread the result into an ability; all are exported by
`core/battle/index.ts`.

| Helper                                                               | Gives                                                       |
| -------------------------------------------------------------------- | ----------------------------------------------------------- |
| `splash({ label, on, percent = 50, around = "target" })`             | Wail, Splash Bomb, Shellburst; `around: "self"` is Cleave   |
| `breath({ label, on = "melee", percent = 100 })`                     | Crystal Breath, Fire Breath                                 |
| `pierce(percent = 50)`                                               | Armour Piercing, Sharp Sticks                               |
| `adjacentBonus({ id, label, stat, per, max, counts?, longShadow? })` | Shield Wall (`stat: "defense"`), Gang Up (`stat: "attack"`) |

```ts
registerAbility({
  id: "wail",
  name: "Wail",
  description: "Its shot also hits enemies next to the target for half.",
  ...splash({ label: "Wail", on: "shot" }),
});
```

- Splash and breath hit **enemies only**. A shot's extra Strikes are shots
  (Bony halves them); a melee attack's are `special` Strikes, never
  retaliated. Retaliations do not spread. They are area effects, so a
  Launched stack is thrown instead. Long Shadow does not widen them.
- `pierce` takes its share of the Defense after every other modifier, before
  Defend; the largest on a stack counts. It applies to all of its Strikes.
- `adjacentBonus` counts other stacks of the owner's side that have the same
  ability (so a trait on every native counts natives), unless `counts` says
  otherwise; `max` may be a function (Chapel of Oaths). It reaches one hex
  unless `longShadow` is set.
- Everything else the abilities need is an existing hook:
  `preventsRetaliation` (Dirty Fighting, Lasso), `damageMultiplier` (Smash
  reads `defender.retaliatedThisRound`; Shield Bearer), `onStrike` with
  `fx.spendShot` and `fx.strike` (Covering Fire).

### 10.3 What the AI and auto-resolve know

Auto-resolve and the AI run the real engine, so every rehearsed attack has
the whole effect of all of the above. Their quicker estimates know less:
strikes twice is counted in the threat map; splash and breath only in fast
mode's ranking of targets; strike and return in its ranking of attack
hexes. First strike, retaliates twice and adjacency are not foreseen in the
threat map, so the AI does not yet manoeuvre for Gang Up or Shield Wall.

### 10.4 Preview and animation

`previewAttack` adds `secondStrike`, `secondRetaliation`, `firstStrike`,
`otherStrikes` and `returnsTo`; `damage` and `kills` are the totals on the
target. The tooltip shows both blows ("Strikes twice: 83 + 68"), one line
for each other stack struck, "first" before a first strike's reply and
"then runs back"; it names each modifier by the ability's label, and a
retaliation denied by an ability by that ability. Hovering a target outlines
the splash or breath hexes. The other lines also show for older area rules
(Bomb Chucker, Many Arms, Bodyguard). A first striker floats "First
strike"; the rest uses the ordinary lunge, shot and walk animations. The
stack info card's standing Attack and Defense do not include
`adjacentBonus` yet.

### 10.5 The battle AI closing in (item 0)

See [AI.md](AI.md), "Melee standoffs and the last rounds".

## 11. As built: plan items 5 and 6 (bead bzc.188)

The Realm and the Restless play as sections 2, 3.1, 3.2, 6 and 8 say, with
today's stats, costs and growth (item 11). Rules settled while building:

- **Ids.** Traits `shield-wall` and `rise-again`; abilities `shield-bearer`,
  `covering-fire`, `guard`, `two-claws`, `wail`, `royal-dread`; Drills
  `double-shot`, `well-stitched`, `charm`. The old ids stay registered.
- **Covering Fire** answers once an attack: an attacker that strikes twice
  is not shot again at its second blow (`StrikeContext.followUp`).
- **Rise Again** counts health (`getUpHealth`, `resolve.ts`); this and
  "what rose is kept" also hold for One More Time. A stack still waiting to
  get up when the battle ends is lost. The last-stand rule replaces the
  old "keep one crumbling creature".
- **Casters' cards** name their ability from `casterCard` (Mend, Raise the
  Dead). Creature cards list the ability, then the faction trait. Greyed
  Drill lines on cards are left to item 12.
- **Saves.** A player who built the Butts, Bone Yard or Drawing Room before
  this keeps the old Drill flag (Pin Down, Spare Parts, Mesmerise).
- **Conditions.** Mollified, Hushed and Slowed fall to two users
  (CONTENT_SPELLS 2): accepted.
- **Name clash.** The hero feat "Shield Wall" (Shielded stacks retaliate
  without limit) had the trait's name; bead bzc.191 renamed it (13.1).
- **AI.** [AI.md](AI.md), "Shield Wall and Rise Again".

## 12. As built: plan item 10 (bead bzc.190)

Neutrals and guard shooters play as sections 3.6, 3.7, 4.3 and 8 say, with
today's stats, costs and growth (item 11). Rules settled while building:

- **Ids.** `thick-skin`, `takes-a-beating`, `skittish`, `torch`,
  `extra-extra`, `objection`, `bloodsucker`, `interest`, `wind-down`,
  `close-work`, `wounding-shot`, `diving-suit`, `ambush`, `fire-breath`,
  `blubber`, `bulwark`, `regrowth`, `bully`. Croon, Tend, Night Shift and
  Stomp keep theirs. The old stray ids stay registered.
- **Torch** burns with 1 Harm per Lamplighter (at most 15), clock 2.
  **Wind Down** goes with the Winder's melee attack, not its retaliation.
  **Wounding Shot** is Venom: every Strike of the Gumshoes, shot or not.
- **Activated neutrals:** Groundskeeper, Sexton, Siren (3 of 29).
- **Casters' cards:** Thunderclap and Late Bell join Mend and Raise the
  Dead; Night Shift says what it casts. Sea guardians are unchanged; the
  Lost World was rebuilt later (section 15).
- **Guard shooters.** Every drawn stack of shooters, of any faction, is
  three quarters of its count (`guardCount`, MAP_COMPOSITION 12). Fixed
  stacks keep theirs (caretaker banks' Riggers, the Hold's Bomb Chuckers).
- **No answer.** Guards within a day of a start neither deny retaliation
  nor strike first (`NO_ANSWER_ABILITY_IDS`). Farther out some creatures
  drawn as guards do, against the wish of 3.6.
- **Fight value** does not count abilities or the number of shots, so it is
  unchanged.
- **Measured** with today's stats (`duels.ts --rules current --section
guards`, good play, all factions): army lost to an easy guard 3 / 2 / 1 %
  (early / mid / late), to an equal one 46 / 20 / 17 %; easy shooting guards
  6 % (Crooner) and 7 % (Gumshoe). Item 11 measures again.

## 13. As built: plan items 11 and 12 (bead bzc.191)

Stats, growth, costs, dwellings, starting armies and card text are in, and
measured with the same tool (`tools/balance/duels.ts`, now reading only the
game's data; the prototype `proposal.ts` is deleted). These numbers replace
the proposal of 5.2 to 5.4.

### 13.1 Calls

- **Tiers are only slightly stronger.** The Attack/Defense spread between
  tiers is compressed: about 3 to 6 at tier 1 and 11 to 15 at tier 6
  (proposal: 2 to 19, before: 2 to 20). Health and damage were then fitted
  so each step wins its duel keeping about 15 to 40% of its value. A higher
  week is therefore often worth little more, or less, in fight value: a
  single big creature hits at full strength until it falls, which fight
  value does not count.
- **Growth** is the proposal's (only the Banshee changed, 6 to 7) and so are
  **Speed** and **shots**.
- **Economy: a full week costs about 9,400 gold-equivalent** (wood and ore
  150, essence 400; proposal about 10,000, before about 14,200). Tiers 1 to
  4 cost what 5.2 proposed. Tier 5 and 6 creatures are cheaper than proposed
  (a tier 5 week about 2000, a tier 6 week 2300 to 2800) so that the price
  steps match the small strength steps. Dwellings are as 5.4.
- **Starting armies** keep their creatures with fewer of them (fight value
  1766 to 1826). **Neutral town garrisons** are recounted to about their old
  fight value (Squires 16 + Longbowmen 7, Skeletons 21 + Ghouls 7, Goblins
  28 + Bomb Chuckers 7, Gingerbread Men 20 + Archers 7, Tinkers 19 + Gunners
  7). The Hold keeps its counts (29,928).
- **Recruit week** (guard classes, MAP_COMPOSITION 11) rose from about 3200
  to 3470, so classed guards rose with the recruits. A hero with three weeks
  of tiers 1 to 3 still cannot beat the strongest guards
  (`tests/core/ai/guard-curve.test.ts`). Guard creatures, counts and
  strengths moved on every map; no object or ground moved (map pins updated).
- **Feat renamed.** The hero feat "Shield Wall" is now **Return in Kind**
  (same id and rule).
- **Old saves** get the new Drill flag for the seven changed Drill buildings
  when loaded (`RENAMED_DRILL_FLAGS`, `core/game/migrate.ts`). The removed
  abilities stay registered.
- **Cards.** A creature's card shows its ability, then the faction trait,
  then its Drill, greyed with the building's name until built. The screens
  say "trait" where they said "birthright".

### 13.2 Stats and costs

| Creature          | Atk | Def | Dmg |  HP | Speed | Shots | Growth | Cost (gold)              |   FV |
| ----------------- | --: | --: | --: | --: | ----: | ----: | -----: | ------------------------ | ---: |
| Squire            |   4 |   4 |   3 |  11 |     5 |     - |     14 | 42                       |   80 |
| Longbowman        |   5 |   4 |   4 |  13 |     4 |    12 |      9 | 115                      |  131 |
| Man-at-Arms       |   6 |   7 |   7 |  21 |     5 |     - |      7 | 200                      |  200 |
| Friar             |   7 |   8 |  10 |  37 |     5 |     - |      4 | 400                      |  337 |
| Knight            |  12 |  11 |  13 |  72 |     8 |     - |      2 | 900                      |  658 |
| Dragonslayer      |  14 |  13 |  35 | 153 |     6 |     - |      1 | 2400 + 1 essence         | 1720 |
| Skeleton          |   6 |   4 |   2 |  13 |     4 |     - |     15 | 40                       |   76 |
| Ghoul             |   7 |   5 |   3 |  17 |     6 |     - |      9 | 115                      |  114 |
| Banshee           |   7 |   6 |   4 |  20 |     5 |     8 |      7 | 220                      |  184 |
| Gravecaller       |  10 |   9 |  11 |  28 |     5 |     - |      4 | 400                      |  342 |
| Vampire           |  10 |  10 |  17 |  60 |     8 |     - |      2 | 1000                     |  639 |
| Late King         |  15 |  12 |  28 | 142 |     6 |     - |      1 | 2200 + 1 essence         | 1482 |
| Goblin            |   6 |   4 |   2 |   8 |     5 |     - |     20 | 30                       |   60 |
| Bomb Chucker      |   7 |   4 |   3 |  15 |     4 |     8 |     10 | 100                      |  130 |
| Wolf Rider        |   8 |   4 |   5 |  16 |     8 |     - |      8 | 200                      |  143 |
| Boomshaman        |  10 |   7 |   7 |  33 |     5 |     - |      4 | 400                      |  281 |
| Ogre              |  11 |  10 |  19 |  74 |     5 |     - |      2 | 1100                     |  769 |
| Orc Warboss       |  15 |  11 |  34 | 161 |     6 |     - |      1 | 2300 + 2 ore             | 1702 |
| Gingerbread Man   |   6 |   3 |   3 |   9 |     6 |     - |     15 | 44                       |   75 |
| Peppermint Archer |   7 |   3 |   3 |  16 |     5 |    10 |      9 | 115                      |  130 |
| Taffy Wrangler    |   6 |   7 |   4 |  18 |     6 |     - |      7 | 210                      |  140 |
| Sugarplum         |   9 |  10 |  11 |  36 |     6 |     - |      4 | 400                      |  388 |
| Gummy Bear        |  11 |  12 |  10 |  90 |     4 |     - |      2 | 1000                     |  645 |
| Rock Candy Dragon |  14 |  13 |  31 | 167 |     7 |     - |      1 | 2300 + 1 essence         | 1691 |
| Tinker            |   3 |   6 |   2 |  15 |     4 |     - |     14 | 44                       |   79 |
| Rivet Gunner      |   5 |   4 |   3 |  15 |     4 |     8 |      9 | 115                      |  122 |
| Gyrocopter        |   8 |   4 |   6 |  15 |     7 |     - |      7 | 220                      |  152 |
| Mortar            |  10 |   8 |   6 |  41 |     4 |     6 |      4 | 420                      |  373 |
| Steam Tank        |   9 |  14 |  15 |  93 |     4 |     - |      2 | 1000 + 1 ore             |  803 |
| Ironclad          |  11 |  14 |  20 | 107 |     4 |     8 |      1 | 1600 + 2 ore + 1 essence | 1301 |

Costs are in gold unless named. Dwellings: as 5.4 (only tiers 5 and 6
changed).

### 13.3 Week values

Fight value of a week / its price in gold-equivalent / fight value per 1000
gold. The prices in 13.2 and these rows carry balance round 6
([BALANCE.md](BALANCE.md) section 12: Squire 45 to 42, Man-at-Arms 220 to
200, Knight 1000 to 900, Skeleton 42 to 40, Boomshaman 380 to 400, Ogre 950
to 1100, Gingerbread Man 42 to 44); the
dwelling table below is still bzc.191's.

| Tier | Realm              | Restless          | Horde              | Candy              | Deepforge          |
| ---: | ------------------ | ----------------- | ------------------ | ------------------ | ------------------ |
|    1 | 1120 / 588 / 1905  | 1140 / 600 / 1900 | 1200 / 600 / 2000  | 1125 / 660 / 1705  | 1106 / 616 / 1795  |
|    2 | 1179 / 1035 / 1139 | 1026 / 1035 / 991 | 1300 / 1000 / 1300 | 1170 / 1035 / 1130 | 1098 / 1035 / 1061 |
|    3 | 1400 / 1400 / 1000 | 1288 / 1540 / 836 | 1144 / 1600 / 715  | 980 / 1470 / 667   | 1064 / 1540 / 691  |
|    4 | 1348 / 1600 / 843  | 1368 / 1600 / 855 | 1124 / 1600 / 703  | 1552 / 1600 / 970  | 1492 / 1680 / 888  |
|    5 | 1316 / 1800 / 731  | 1278 / 2000 / 639 | 1538 / 2200 / 699  | 1290 / 2000 / 645  | 1606 / 2300 / 698  |
|    6 | 1720 / 2800 / 614  | 1482 / 2600 / 570 | 1702 / 2600 / 655  | 1691 / 2700 / 626  | 1301 / 2300 / 566  |
| week | 8083 / 9223        | 7582 / 9375       | 8008 / 9600        | 7808 / 9465        | 7667 / 9471        |

Weekly fight value per 1000 gold, counting the dwelling spread over four
weeks plus that week's creatures (before bead bzc.191 in brackets):

| Faction   | Tier 4    | Tier 5    | Tier 6    |
| --------- | --------- | --------- | --------- |
| Realm     | 504 (220) | 397 (393) | 316 (265) |
| Restless  | 529 (211) | 384 (297) | 293 (283) |
| Horde     | 442 (207) | 486 (395) | 327 (276) |
| Candy     | 577 (207) | 375 (362) | 328 (210) |
| Deepforge | 539 (324) | 445 (398) | 263 (268) |

### 13.4 Tier duels (against 5.3)

One week against one week, the winner's share of hit-point value left.

| Pair    | Realm | Restless | Horde | Candy | Deepforge | Higher wins, any against any |
| ------- | ----: | -------: | ----: | ----: | --------: | ---------------------------: |
| T2 v T1 |   +28 |      +32 |   +24 |   +40 |       +21 |                        18/25 |
| T3 v T2 |   +31 |      +16 |   +44 |   +32 |       +39 |                        24/25 |
| T4 v T3 |   +38 |      +21 |   +36 |   +19 |       +38 |                        19/25 |
| T5 v T4 |   +38 |      +38 |   +37 |   +33 |       +38 |                        24/25 |
| T6 v T5 |   +30 |      +37 |   +29 |   +35 |       +38 |                        25/25 |

All 25 same-faction pairs are won by the higher week (before: 19), mean +32,
from +16 to +44 (one pair above 40: Wolf Riders over Bomb Chuckers). The
cross-faction aim of 20 of 25 is missed by one or two in two rows, the price
of small steps.

**With every Drill built** on both sides 7 of 25 pairs go to the lower tier,
because a strong Drill outweighs one tier: Double Shot (drilled Longbowmen
beat drilled Men-at-Arms by 94), Sharp Sticks and Fire Pots, Charm, and
tiers without a Drill facing drilled ones. Drills were not retuned here;
section 14 retunes them.

### 13.5 Faction evenness

Same-tier weeks against the other four factions (mean signed share left):

|             Tier | Realm | Restless | Horde | Candy | Deepforge |
| ---------------: | ----: | -------: | ----: | ----: | --------: |
|                1 |   -31 |      -16 |    -6 |   +21 |       +33 |
|                2 |   -10 |      +15 |    -2 |   +18 |       -21 |
|                3 |    +8 |      -23 |   +26 |   -14 |        +2 |
|                4 |   +16 |      -13 |   -33 |   +17 |       +13 |
|                5 |    -8 |      -23 |   -21 |    +9 |       +42 |
|                6 |    +1 |      +22 |    -5 |    -2 |       -16 |
|             mean |    -4 |       -6 |    -7 |    +8 |        +9 |
|    drilled, mean |    +9 |       +1 |    -4 |    -6 |        +2 |
| before (bzc.190) |    -2 |      -13 |    -6 |    -3 |       +24 |

A whole week of all six against another faction's (AI both sides, no hero):
Realm -2, Restless +11, Horde +14, Candy +1, Deepforge -24 (before: -4, +9,
-6, -11, +12; 14 of 60 battles reach the round limit). The AI does not stoke
well, which is likely part of the Deepforge's figure; faction balance in
armies still needs its own pass.

### 13.6 Attrition (against 4.5)

Auto / good, percent of army lost:

| Stage, guard | Realm   | Restless | Horde   | Candy   | Deepforge | All     |
| ------------ | ------- | -------- | ------- | ------- | --------- | ------- |
| early 0.5    | 4 / 3   | 3 / 3    | 3 / 2   | 4 / 2   | 2 / 2     | 3 / 2   |
| early 1.0    | 60 / 60 | 41 / 41  | 31 / 31 | 33 / 33 | 41 / 37   | 41 / 40 |
| mid 0.5      | 2 / 2   | 2 / 1    | 4 / 2   | 4 / 4   | 4 / 3     | 3 / 2   |
| mid 1.0      | 25 / 25 | 22 / 22  | 17 / 17 | 31 / 31 | 19 / 17   | 23 / 23 |
| late 0.5     | 1 / 1   | 1 / 1    | 2 / 2   | 0 / 0   | 1 / 1     | 1 / 1   |
| late 1.0     | 23 / 23 | 21 / 17  | 18 / 18 | 19 / 17 | 2 / 2     | 17 / 15 |

| Target (good play)                  | Aim, early / mid / late | Measured                 |
| ----------------------------------- | ----------------------- | ------------------------ |
| Easy guard, all-faction mean        | 4 / 3 / 1 %             | 2 / 2 / 1 %              |
| Easy guard, worst faction           | 6 / 4 / 2 %             | 3 / 4 / 2 %              |
| Equal-value guard, all-faction mean | 45 / 25 / 20 %          | 40 / 23 / 15 %           |
| Easy shooting guard                 | 8 / 8 / 3 %             | Crooner 8 %, Gumshoe 7 % |
| Auto-combat at most this much worse | 5 points                | 2 at most (all-faction)  |

No fight of the 120 is lost by both ways of playing (before: 2). The Realm's
easy early guard costs 4 / 3 % and its late equal-value fight 23 % (before
35 %).

## 14. As built: Drill retune (bead bzc.195)

The aim: a fully drilled week of tier N+1 beats a fully drilled week of tier
N, and a drilled tier N week does not beat an undrilled tier N+1 week by a
large margin, while each Drill stays worth building. No stat, cost, growth
or dwelling changed, so the undrilled tables of section 13 stand.

### 14.1 Drills

| Drill (building)                  | Before                          | Now                                                      |
| --------------------------------- | ------------------------------- | -------------------------------------------------------- |
| Double Shot (Butts)               | shoots twice, a shot each       | shots deal x 125% (Covering Fire's too); one arrow spent |
| Follow Through (Tiltyard)         | push after a walk of 4 or more  | push after a walk of 5 or more                           |
| Grave Rot (Rot Cellar)            | Venomed 3 on every stack struck | Venomed 3 only on a stack without shots                  |
| Charm (Drawing Room)              | the target cannot retaliate     | retaliations against the Vampires deal x 50%             |
| Fire Pots (Pitch Vats)            | Burning 2 per Chucker, 3 rounds | Burning 1 per Chucker, 2 rounds                          |
| Cool Mint (Mint Press)            | Slowed 1 on every shot          | Slowed 1 on every other volley, the first included       |
| Armour Piercing (Powder Magazine) | ignores half of the Defense     | ignores 40% of the Defense                               |

Sharp Sticks and the other seven Drills are unchanged: none of them beats
the tier above by more than 2 points (drilled Goblins edge undrilled Bomb
Chuckers by 1, section 13.4's note notwithstanding). Charm no longer denies retaliation, so it left
`NO_ANSWER_ABILITY_IDS` (no guard has it).

**Grave Rot's rule** is a call made for the numbers: the Banshee's lead over
the Ghoul week is +16 and any extra damage turns it over, however small the
Venom. Rot that takes no hold on shooters keeps the Drill as it was against
everything else.

### 14.2 Measured

One week against one week, the winner's share of hit-point value left;
negative: the lower tier wins. Every Drill built on both sides.

| Pair    | Before (Realm / Restless / Horde / Candy / Deepforge) | Now                         |
| ------- | ----------------------------------------------------- | --------------------------- |
| T2 v T1 | +97 / +49 / +83 / +60 / +54                           | +69 / +49 / +58 / +40 / +54 |
| T3 v T2 | -94 / -23 / -50 / -8 / +39                            | +18 / +16 / +31 / +32 / +39 |
| T4 v T3 | +38 / +21 / +36 / +19 / +45                           | +38 / +21 / +36 / +19 / +38 |
| T5 v T4 | +94 / +84 / +37 / +33 / -10                           | +67 / +75 / +37 / +33 / +13 |
| T6 v T5 | -17 / -17 / +29 / +35 / +38                           | +27 / +15 / +29 / +35 / +38 |

Inversions: 7 of 25 before, **0 of 25** now (mean +37, from +13 to +75).

Each changed Drill and Sharp Sticks alone. "Worth": the drilled week
against the same week undrilled. "Above": the undrilled week of the next
tier against the drilled week, same faction (negative: the drilled lower
tier wins).

| Drill           | Worth, before / now | Above, before / now |
| --------------- | ------------------- | ------------------- |
| Double Shot     | +65 / +21           | -94 / +18           |
| Follow Through  | +18 / +10           | -17 / +27           |
| Grave Rot       | +9 / +9             | -23 / +16           |
| Charm           | +55 / +22           | -17 / +15           |
| Sharp Sticks    | +30 / +30           | -1 / -1             |
| Fire Pots       | +58 / +44           | -50 / +31           |
| Cool Mint       | +33 / +16           | -8 / +32            |
| Armour Piercing | +27 / +23           | -10 / +13           |

The worst "above" of any Drill is -2 (Well Stitched Skeletons against
Ghouls). Against **other** factions' undrilled weeks a drilled week can
still win on average: Well Stitched Skeletons against tier 2 (-28), Fire
Pots against tier 3 (-8), Sharp Sticks against tier 2 (-6).

With every Drill built the losses to guards are still no higher than
without (all factions, good play, early / mid / late: easy 2 / 2 / 1 %,
equal value 36 / 17 / 13 %; before this bead 2 / 2 / 0 and 33 / 16 / 12;
undrilled 3 / 2 / 1 and 40 / 23 / 15). Same-tier weeks across factions,
drilled means (13.5): Realm 0, Restless -2, Horde -4, Candy -2, Deepforge +8
(before +9, +1, -4, -6, +2).

### 14.3 Deepforge and Stoke

Deepforge's whole-week result (13.5, -24) depends mostly on how the battle
is played, not on its numbers: with the AI on both sides it is -24 (fast
mode) and -14 (full mode), with the duel tool's cautious script on both
sides +6, and without the Stoke trait -40. So no stat changed. The battle AI
now holds ([AI.md](AI.md), "Deepforge"): early on, a stoking stack whose
side out-shoots an enemy that has shooters Defends instead of walking up.

| Measure (duel tool, no Drills)                      | Before        | Now            |
| --------------------------------------------------- | ------------- | -------------- |
| Week of six, Deepforge's mean (fast mode)           | -24           | -17            |
| Against Realm / Restless / Horde / Candy            | -41/-38/-7/-8 | -24/-39/-10/+5 |
| Week of six, Realm / Restless / Horde / Candy means | -2/+11/+14/+1 | -6/+11/+15/-2  |
| Early easy guard, Deepforge, auto / good            | 2 / 2         | 3 / 3          |
| Early easy guard, all factions                      | 3 / 2         | 3 / 3          |

The other rows of 13.6 are unchanged and the targets of 4.5 are still met.
The rule gains in fast mode only; full mode stays near -15. Most of what is
left is the Restless fight, lost however it is played (-13 to -39), so
faction balance in armies still needs its own pass. With every Drill built
Deepforge's mean is -26 (before -24).

## 15. The Lost World (beads bzc.212 and bzc.217)

The Lost World is rebuilt on this document's rules by
[FACTION_LOST_WORLD.md](FACTION_LOST_WORLD.md) and playable since its
integration bead (bzc.217). Its trait is **Running Start** (+2 Attack for
each hex between where a native began its turn and where it attacks from,
at most +8; section 3 of that document), an Attack modifier on the native's
own melee Strike, as Gang Up is. One ability a creature, one activated:

| Tier | Creature    | Ability       | Kind                                                     |
| ---: | ----------- | ------------- | -------------------------------------------------------- |
|    1 | Caveman     | Spear Toss    | a battle-start shot Strike at x 50% on the strongest foe |
|    2 | Spitter     | Blinding Spit | its shot puts Jinxed 0 on the stack hit for the round    |
|    3 | Raptor      | Pounce        | strikes twice after a run of 3 (P1, conditional)         |
|    4 | Shaman      | War Paint     | the faction's activated creature: a Bloom page (cast)    |
|    5 | Triceratops | Gore          | the attack pushes the stack struck 1 hex (Ram's push)    |
|    6 | T-Rex       | Roar          | enemy Strikes next to it at x 75% (an aura)              |

Its stats, prices and tier value are in sections 4 and 4.1 of that
document (week of six: 9035 gold and 1 essence, fight value 7351). Its
balance bead (bzc.218, [BALANCE.md](BALANCE.md) section 11) measured it
against sections 4.5 and 5.3: tier ladder +41, +40, +26, +23, +38 (after
the Shaman's Damage 10 to 9; the T5 v T4 step was +11), no inversion
plain or drilled. Attrition, good play, three obstacle seeds: easy guard
2 / 3 / 2 % (early, mid, late), equal-value guard 31 / 23 / 17 %; auto-combat
at most 5 points worse, after the battle AI's `waitFor` 0.05 to 0.1 (it was
7 early).
