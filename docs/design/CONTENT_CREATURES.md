# Content: strays and caretakers

Status: content for v0.2 (bead `border_marches-bzc.6`, 2026-11-24).

The neutral roster of v0.2: 21 strays and caretakers, and 2
creatures that exist only as summons. They replace the MVP's neutral
monsters as guards (the goblins and undead of GAME_DESIGN 8.1 become
factions) and are the guests a hero can hire.
[RULES_V2.md](RULES_V2.md) and [GAME_DESIGN.md](GAME_DESIGN.md) section 8
govern. Condition kinds are defined in [CONTENT_SPELLS.md](CONTENT_SPELLS.md). Faction
creatures are not in this document.

## 1. Stats

Stats are on the scale of GAME_DESIGN 8.1. FV is the fight value of
GAME_DESIGN 8.2 and is each creature's value for guard sizing. "Leaves"
is the remains tag; "Cannot bear" lists at most two condition kinds
(RULES_V2 1.2). Every creature occupies one hex. Neutral guards have no
birthright and no hero.

| Creature            | Tier | Kind               | HP  | Atk | Def | Dmg | Speed | Shots | FV   | Leaves  | Cannot bear       |
| ------------------- | ---- | ------------------ | --- | --- | --- | --- | ----- | ----- | ---- | ------- | ----------------- |
| **Bellhop**         | 1    | Stray              | 7   | 3   | 4   | 1   | 6     | -     | 36   | wreck   | Heartened, Shaken |
| **Whipping Boy**    | 1    | Stray              | 14  | 2   | 3   | 1   | 5     | -     | 47   | corpse  | -                 |
| **Gremlin**         | 1    | Stray              | 6   | 5   | 2   | 2   | 7     | -     | 47   | corpse  | -                 |
| **Lamplighter**     | 1    | Stray              | 9   | 4   | 3   | 2   | 4     | -     | 57   | corpse  | -                 |
| **Newsie**          | 1    | Stray              | 6   | 4   | 2   | 2   | 5     | 4     | 56   | corpse  | -                 |
| **Notary**          | 2    | Caretaker (Accord) | 16  | 5   | 6   | 3   | 5     | -     | 107  | nothing | Heartened, Shaken |
| **Crooner**         | 2    | Stray              | 12  | 6   | 3   | 3   | 5     | 4     | 109  | corpse  | -                 |
| **Bog Leech**       | 2    | Stray              | 15  | 7   | 4   | 3   | 6     | -     | 104  | nothing | -                 |
| **Loan Shark**      | 2    | Stray              | 14  | 6   | 5   | 4   | 5     | -     | 116  | corpse  | -                 |
| **Winder**          | 3    | Caretaker (Clock)  | 26  | 8   | 8   | 5   | 5     | -     | 205  | wreck   | Heartened, Shaken |
| **Groundskeeper**   | 3    | Caretaker (Bloom)  | 32  | 7   | 9   | 5   | 4     | -     | 228  | nothing | -                 |
| **Rigger**          | 3    | Caretaker (Storm)  | 22  | 9   | 5   | 5   | 6     | 4     | 223  | corpse  | -                 |
| **Gumshoe**         | 3    | Stray              | 24  | 9   | 6   | 6   | 5     | 4     | 263  | corpse  | -                 |
| **Deep-Sea Diver**  | 3    | Stray              | 34  | 8   | 10  | 6   | 3     | -     | 271  | wreck   | -                 |
| **Sexton**          | 4    | Caretaker (Hush)   | 45  | 10  | 10  | 9   | 5     | -     | 402  | nothing | -                 |
| **Lagoon Lurker**   | 4    | Stray              | 55  | 12  | 8   | 10  | 5     | -     | 469  | corpse  | -                 |
| **Fire-Eater**      | 4    | Stray              | 44  | 11  | 8   | 9   | 5     | -     | 388  | corpse  | Burning           |
| **Rime Walrus**     | 5    | Stray              | 115 | 14  | 14  | 17  | 4     | -     | 1061 | corpse  | Frozen            |
| **Tin Titan**       | 5    | Stray              | 130 | 15  | 16  | 17  | 4     | -     | 1199 | wreck   | Heartened, Shaken |
| **Prize Pumpkin**   | 5    | Stray              | 90  | 12  | 12  | 15  | 4     | -     | 808  | nothing | -                 |
| **Beanstalk Giant** | 6    | Stray              | 300 | 20  | 16  | 50  | 5     | -     | 3429 | corpse  | -                 |

The tier 5 and 6 strays since the deeper tiers (bead
`border_marches-bzc.253`, [BALANCE.md](BALANCE.md) section 17): the Beanstalk
Giant is a heavyweight as the T-Rex is (it was 160 health, fight value 1707),
the Tin Titan the heaviest tier 5 (100, 898), the Rime Walrus 95 (868) and
the Prize Pumpkin 85 (759) before. The tier 4 strays are as they were: the
map generator's picks hang on their fight values, so changing them would
re-roll every named map.

## 2. Abilities

One ability each ([CREATURES_V3.md](CREATURES_V3.md) 3.6, bead
`border_marches-bzc.190`). Almost all are passive: only Tend and Night
Shift (and the sea guardians' Siren Song) are activated. The neutral
creatures of GAME_DESIGN 8.1 that are not faction records have theirs too:
the Orc Brute's **Bully** (+50% damage to a stack with fewer creatures than
it was deployed with) and the Troll's Regenerate. The four shooters carry
4 shots, and the map places a shooting guard stack at three quarters of its
count (MAP_COMPOSITION 12).

| Creature            | Ability                     | Rule                                                                                                                                                                                           | Kinds                  |
| ------------------- | --------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------- |
| **Bellhop**         | **Thick Skin**              | Retaliates twice a round.                                                                                                                                                                      | -                      |
| **Whipping Boy**    | **Takes a Beating**         | Retaliates twice a round.                                                                                                                                                                      | -                      |
| **Gremlin**         | **Skittish**                | Strikes and returns: after its attack and the retaliation it walks back to where it started.                                                                                                   | -                      |
| **Lamplighter**     | **Torch**                   | Its attack adds Burning of size equal to its count (at most 15), clock 2.                                                                                                                      | makes Burning          |
| **Newsie**          | **Extra, Extra**            | Shoots twice, a shot each.                                                                                                                                                                     | -                      |
| **Notary**          | **Objection**               | When melee-attacked, its retaliation comes before the blow (first strike).                                                                                                                     | -                      |
| **Crooner**         | **Croon**                   | Its shot adds Mollified 30, clock 2.                                                                                                                                                           | makes Mollified        |
| **Bog Leech**       | **Bloodsucker**             | Its melee attack heals it for half the damage dealt, reviving.                                                                                                                                 | -                      |
| **Loan Shark**      | **Interest**                | Its melee attack strikes twice.                                                                                                                                                                | -                      |
| **Winder**          | **Wind Down**               | Its melee attack adds Slowed 1, clock 2.                                                                                                                                                       | makes Slowed           |
| **Groundskeeper**   | **Tend** (activated)        | Once per battle, instead of attacking, an adjacent stack gains Mending of size 2 x the Groundskeepers' count (at most 60) and Thorned of size equal to their count (at most 30), both clock 3. | makes Mending, Thorned |
| **Rigger**          | **Close Work**              | May shoot with an enemy next to it; none of its Strikes is halved for a shooter in melee.                                                                                                      | -                      |
| **Gumshoe**         | **Wounding Shot**           | A stack it strikes has -3 Defense until the end of the next round (Venomed 3).                                                                                                                 | makes Venomed          |
| **Deep-Sea Diver**  | **Diving Suit**             | Shots do half damage to it.                                                                                                                                                                    | -                      |
| **Sexton**          | **Night Shift** (activated) | Creature caster (RULES_V2 2.6): one page, Second Shift, cast once a battle, with castPower 1, castDivisor 3 and castCap 8.                                                                     | uses remains           |
| **Lagoon Lurker**   | **Ambush**                  | When melee-attacked, its retaliation comes before the blow (first strike).                                                                                                                     | -                      |
| **Fire-Eater**      | **Fire Breath**             | Its melee attack also strikes the enemy on the hex behind the target, in full. Not retaliated.                                                                                                 | -                      |
| **Rime Walrus**     | **Blubber**                 | The first melee Strike on it each round does half damage.                                                                                                                                      | -                      |
| **Tin Titan**       | **Bulwark**                 | Other friendly stacks adjacent to it have +2 Defense. Two Bulwarks do not add up.                                                                                                              | -                      |
| **Prize Pumpkin**   | **Regrowth**                | At its turn start its top creature heals to full health.                                                                                                                                       | -                      |
| **Beanstalk Giant** | **Stomp**                   | After its melee Strike, every other stack adjacent to the target takes Harm equal to a quarter of that Strike's damage.                                                                        | -                      |

The rules the strays had before (Carry, Stamp, Tow, Breath, Cold Front and
the others) stay registered so old battle saves load; no creature has them.

## 3. Where they live

"Ring" is the guard ring of GAME_DESIGN 8.3 in which the generator uses
the creature as a guard. A **hut** is a Stray Hut and a **lodge** a
Caretaker Lodge (CONTENT_MAP_OBJECTS 3.2); **wild** creatures only guard,
or join from a Landfall Wreck. Stock is refilled to the weekly number on
day 1 of each week and does not pile up. Hire cost is FV x 1.5, rounded
to 5 gold.

| Creature            | Terrain             | Ring | Dwelling | Weekly stock | Hire cost (gold) |
| ------------------- | ------------------- | ---- | -------- | ------------ | ---------------- |
| **Bellhop**         | Grass, Steppe       | 0-1  | hut      | 8            | 55               |
| **Whipping Boy**    | Grass, Badlands     | 0-1  | hut      | 8            | 70               |
| **Gremlin**         | Badlands, Wasteland | 0-1  | hut      | 8            | 70               |
| **Lamplighter**     | Steppe, Wasteland   | 0-1  | wild     | -            | -                |
| **Newsie**          | Grass, Steppe       | 0-1  | hut      | 8            | 85               |
| **Notary**          | Grass, Steppe       | 0-2  | lodge    | 5            | 160              |
| **Crooner**         | Grass, Jungle       | 0-2  | hut      | 5            | 165              |
| **Bog Leech**       | Jungle, Wasteland   | 0-2  | wild     | -            | -                |
| **Loan Shark**      | Steppe, Badlands    | 0-2  | hut      | 5            | 175              |
| **Winder**          | Steppe, Badlands    | 1-2  | lodge    | 3            | 310              |
| **Groundskeeper**   | Jungle, Grass       | 1-2  | lodge    | 3            | 340              |
| **Rigger**          | Badlands, Steppe    | 1-2  | lodge    | 3            | 335              |
| **Gumshoe**         | Grass, Badlands     | 1-2  | hut      | 3            | 395              |
| **Deep-Sea Diver**  | Jungle, Wasteland   | 1-2  | wild     | -            | -                |
| **Sexton**          | Wasteland, Badlands | 1-3  | lodge    | 2            | 605              |
| **Lagoon Lurker**   | Jungle, Wasteland   | 1-3  | wild     | -            | -                |
| **Fire-Eater**      | Steppe, Badlands    | 1-3  | hut      | 2            | 580              |
| **Rime Walrus**     | Steppe, Wasteland   | 2-3  | wild     | -            | -                |
| **Tin Titan**       | Badlands, Steppe    | 2-3  | wild     | -            | -                |
| **Prize Pumpkin**   | Grass, Jungle       | 2-3  | wild     | -            | -                |
| **Beanstalk Giant** | Grass, Jungle       | 3    | wild     | -            | -                |

Guards are picked from the creatures of the cell's terrain and ring, by
the count rule of GAME_DESIGN 8.3 (a count between about 5 and 50). A
caretaker guards its own school's sites wherever they stand.

**Sea.** The Bog Leech, the Deep-Sea Diver and the Lagoon Lurker are
**Swimmers** (NAVAL.md 3.1) and also guard the cells of a sea, in the
rings above (NAVAL.md 4.4). The eight sea guardians (Jellyfish to Kraken)
are in [NAVAL.md](NAVAL.md) section 4 and `src/data/sea.ts`, not in this
roster: the land fill never draws them, only the sea fill of a naval map.

## 4. Summoned creatures

Made only by spells and abilities. They are `summoned`: they leave no
remains, give no XP and vanish when the battle ends (RULES_V2 1.7).

| Creature     | Made by          | HP  | Atk | Def | Dmg | Speed | FV  | Cannot bear       | Ability                                                                      |
| ------------ | ---------------- | --- | --- | --- | --- | ----- | --- | ----------------- | ---------------------------------------------------------------------------- |
| **Seedling** | Summoned (Bloom) | 6   | 3   | 3   | 2   | 4     | 45  | -                 | **Gone to Seed**: When it dies its hex receives brambles of size 4, clock 3. |
| **Shade**    | Raised (Hush)    | 8   | 5   | 3   | 3   | 6     | 69  | Heartened, Shaken | **Fade**: When it dies its hex receives mist, clock 2.                       |

Seedlings come from Sprout; Shades from Second Shift, Everybody Up and
the Sexton. The Hermit Crab (Conch of the Deep, a Swimmer with Carapace)
is NAVAL.md 4.3's.

## 5. Decisions made here

| Decision                                                                                           | Why                                                                                          |
| -------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------- |
| 21 neutral creatures: 5 of tier 1, 4 of tier 2, 5 of tier 3, 3 of tier 4, 3 of tier 5, 1 of tier 6 | Guards for every ring, with the strong verbs at low tiers as the concept asks                |
| The Sexton is the one neutral creature caster                                                      | Shows RULES_V2 2.6 with a single page                                                        |
| Wild strays cannot be hired from huts                                                              | Tier 5 and 6 guests come only from a Landfall Wreck, so they stay rare                       |
| Wind-up and tin creatures cannot bear Heartened or Shaken                                          | The constructs' tags of RULES_V2 6                                                           |
| The Mirror Carp of the concept is left out                                                         | "Returns the first spell cast on it" needs a redirect verb for spells that the grammar lacks |
