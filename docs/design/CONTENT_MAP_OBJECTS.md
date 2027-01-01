# Content: adventure-map objects

Status: content for v0.2 (bead `border_marches-bzc.6`, 2026-11-24).

62 object types for v0.2 (53 core, 9 stretch), grouped as in
CONTENT_TAXONOMY section 6. [RULES_V2.md](RULES_V2.md) section 5,
[GAME_DESIGN.md](GAME_DESIGN.md) sections 7 and 8 and
[ECONOMY.md](ECONOMY.md) govern. The map generator places objects from
this table by value. Strays and caretakers are in [CONTENT_CREATURES.md](CONTENT_CREATURES.md);
artifacts in [CONTENT_ARTIFACTS.md](CONTENT_ARTIFACTS.md).

## 1. Conventions

- **Footprint** is width x height in cells. The entrance is the bottom
  centre cell (bottom left for an even width); the other cells are
  impassable. A 1x1 object is entered or collected by stepping onto it.
  "Blocks a passage" means the generator puts it in a one-cell gap.
- **Visit rule**: what happens when a hero enters. Everything a visit
  would give is shown on hover first, except a Sealed Box.
- **Reset**: "once per hero" and "once per player" are remembered and
  shown on hover ("already visited").
- **Terrain** is where the generator prefers to put it; "Any" has no
  preference.
- **Weight** is the relative frequency in the generator's fill pass, 1 to 10. "rule" means placed by a rule (ECONOMY 4 for mines, a count per
  map, or a map's own design) and not by weight.
- Every seeded content (which skill, spell, artifact, schedule, size) is
  fixed at generation from the map seed.

## 2. Values and guards

The guard strengths below are the base; bead bzc.181 raises the guards of
valuable things, of medium and larger banks and of deeper passes to classes
([MAP_COMPOSITION.md section 11](MAP_COMPOSITION.md#11-bead-bzc181-stronger-guards-bottlenecks-more-stuff)).

Value is in gold-equivalents, on one scale with artifact values: 1 gold
is 1, a wood 100, an ore 150, an essence 500, 1 XP 1.3, a +1 primary stat 1500. A site that gives something to every hero is valued for about two
heroes.

| Value                            | Guard                                                                                         |
| -------------------------------- | --------------------------------------------------------------------------------------------- |
| Below 1500                       | None: free for the taking                                                                     |
| 1500 or more                     | One neutral stack on its approach with target FV = 60% of the value, sized as GAME_DESIGN 8.3 |
| A bank or the vault              | No map guard; the fight inside is 60% of the prize                                            |
| A buried thing                   | Never guarded; it is hidden                                                                   |
| A passage with nothing behind it | By ring, GAME_DESIGN 8.3                                                                      |

Placement by ring, so that guards match what a hero of that distance can
beat:

| Ring (GAME_DESIGN 8.3) | Object values placed there | Resulting guard FV |
| ---------------------- | -------------------------- | ------------------ |
| 0, up to 1 day         | Up to 2000                 | 0 to 1200          |
| 1, 1-2 days            | 2000 to 5000               | 1200 to 3000       |
| 2, 2-4 days            | 5000 to 13000              | 3000 to 8000       |
| 3, beyond 4 days       | Above 13000                | 8000 and up        |

ECONOMY 4's start-region guarantees override this table (one unguarded
Sawmill, a lightly guarded Ore Pit, one Essence Spring within two days).
The map bead owns the final sizing; this table is the data it reads.

## 3. The objects

### 3.1 Mines and producers (8)

| Object                     | Footprint | Visit rule                                                       | Reset                                 | Reward                                                                               | Value         | Terrain           | Weight |
| -------------------------- | --------- | ---------------------------------------------------------------- | ------------------------------------- | ------------------------------------------------------------------------------------ | ------------- | ----------------- | ------ |
| **Sawmill**                | 2x2       | Visiting flags it for the player (RULES_V2 5.6).                 | Flag held until another player visits | +3 wood each day                                                                     | 1200          | Jungle, Grass     | rule   |
| **Ore Pit**                | 2x2       | Visiting flags it.                                               | Flag                                  | +2 ore each day                                                                      | 1500          | Badlands, Steppe  | rule   |
| **Essence Spring**         | 2x2       | Visiting flags it.                                               | Flag                                  | +1 essence each day                                                                  | 5000          | Wasteland, Jungle | rule   |
| **Gold Mine**              | 2x2       | Visiting flags it.                                               | Flag                                  | +750 gold each day                                                                   | 6000          | Badlands, Steppe  | rule   |
| **Haunted Mine** (stretch) | 2x2       | Visiting flags it; Sextons stand beside it as an ordinary guard. | Flag                                  | Double the daily yield of a seeded mine kind (6 wood, 4 ore, 2 essence or 1500 gold) | 2 x that mine | Wasteland         | 1      |
| **Windmill**               | 2x2       | The first hero to visit each week collects.                      | Weekly, day 1                         | This week's entry of a seeded schedule: 3-6 wood or 2-4 ore                          | 600           | Grass, Steppe     | 4      |
| **Water Wheel**            | 2x2       | The first hero to visit each week collects.                      | Weekly, day 1                         | 1000 gold                                                                            | 1000          | Grass, Jungle     | 3      |
| **Orchard**                | 2x2       | The first hero to visit each week collects.                      | Weekly, day 1                         | This week's entry of a seeded schedule: 1-2 essence or 500 gold                      | 800           | Jungle, Grass     | 3      |

### 3.2 External dwellings (3)

| Object              | Footprint | Visit rule                                                                                                     | Reset                                                     | Reward                                                                                    | Value                             | Terrain                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | Weight |
| ------------------- | --------- | -------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------- | ----------------------------------------------------------------------------------------- | --------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------ |
| **Faction Outpost** | 2x2       | Visiting flags it; the flag-holder recruits with a hero on its cell at the creature's normal cost.             | Stock refilled to one week's growth on day 1 of each week | One native creature of tier 1-4 (24 variants, six factions, set by the faction documents) | 1500 / 2000 / 3000 / 4500 by tier | Any (the generator places outposts on any terrain, so a Candy outpost needs no snow; bead bzc.117); on a map with a candy zone a Candy outpost stands on frosting while a frosting site is free (bead bzc.115), on a map with a volcanic zone a Deepforge outpost on volcanic ground (bead bzc.135, `gen/native-ground.ts`), and on a map with a jungle zone a Lost World outpost on jungle (bead bzc.217); the named maps' generated outposts leave the Deepforge out (bead bzc.135) and keep their Lost World outposts where they were authored, off the jungle (`nativeGroundWithout`, bead bzc.217) | 5      |
| **Stray Hut**       | 1x1       | Visiting flags it; the flag-holder hires with a hero on its cell.                                              | Stock refilled on day 1 of each week                      | One stray (8 variants, CONTENT_CREATURES)                                                 | 1500 / 2000 / 3000 / 4500 by tier | The stray's terrain                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     | 6      |
| **Caretaker Lodge** | 2x2       | Locked until the visiting player completes its errand (a seer-hut quest, below); then it works as a stray hut. | Stock refilled on day 1 of each week                      | One caretaker (5 variants, one per school)                                                | 2000 / 3000 / 4500 by tier        | The caretaker's terrain                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | 3      |

### 3.3 Visitable buildings (18)

| Object                    | Footprint | Visit rule                                                                                                                                       | Reset                                  | Reward                   | Value             | Terrain                           | Weight |
| ------------------------- | --------- | ------------------------------------------------------------------------------------------------------------------------------------------------ | -------------------------------------- | ------------------------ | ----------------- | --------------------------------- | ------ |
| **Stat Shrine**           | 1x1       | Each hero once: +1 to its stat (4 variants: Attack, Defense, Power, Lore).                                                                       | Once per hero                          | +1 primary stat          | 1500              | Any                               | 6      |
| **Learning Stone**        | 1x1       | Each hero once: +1000 XP.                                                                                                                        | Once per hero                          | 1000 XP                  | 1000              | Any                               | 5      |
| **Arena**                 | 2x2       | Each hero once: choose +2 Attack or +2 Defense.                                                                                                  | Once per hero                          | +2 to one stat           | 3000              | Steppe, Badlands                  | 2      |
| **Library** (stretch)     | 2x2       | Each hero of level 8 or more once: +1 to all four stats.                                                                                         | Once per hero                          | +4 stat points           | 6000              | Any                               | 1      |
| **Tree of Knowledge**     | 1x1       | Each hero once: gains XP to its next level, for a seeded price (free, 2000 gold or 4 essence).                                                   | Once per hero                          | One level                | 3000              | Jungle, Grass                     | 2      |
| **Academy** (stretch)     | 2x2       | Each hero once: pay 2000 gold for +1 to either stat of a seeded pair (Attack and Defense, or Power and Lore).                                    | Once per hero                          | +1 stat for gold         | 1000              | Any                               | 2      |
| **Tutor's Hut**           | 1x1       | Each hero once: learns its seeded skill at rank 1, if it has fewer than six skills, lacks that skill and no vow bars it.                         | Once per hero                          | One skill                | 2000              | Any                               | 4      |
| **School Shrine**         | 1x1       | Each hero once: learns its seeded spell as a page if it can, otherwise receives it as a scroll (3 variants: tier 1, 2 or 3).                     | Once per hero                          | One spell                | 800 / 1500 / 2500 | Any                               | 8      |
| **Hermit**                | 1x1       | Each hero once: either forgets one skill of its choice (the slot is freed and its ranks are lost) or has its next skill offer redrawn.           | Once per hero                          | Steering                 | 1000              | Wasteland, Jungle                 | 2      |
| **Rally Camp**            | 1x1       | +1 Morale until the hero's next battle ends.                                                                                                     | Each visit; does not stack with itself | +1 Morale                | 300               | Any                               | 5      |
| **Wishing Well**          | 1x1       | +1 Luck until the hero's next battle ends.                                                                                                       | Each visit; does not stack with itself | +1 Luck                  | 300               | Any                               | 5      |
| **Oasis**                 | 2x2       | +1 Morale until the hero's next battle ends and +400 movement points today.                                                                      | Once per day per hero                  | +1 Morale, +400 movement | 500               | Sand, Wasteland, Badlands, Steppe | 3      |
| **School Temple**         | 2x2       | +2 Power for pages of its school until the hero's next battle ends (5 variants).                                                                 | Each visit; does not stack with itself | +2 Power for one school  | 500               | Any                               | 4      |
| **Mana Well**             | 1x1       | Sets the hero's mana to its maximum.                                                                                                             | Once per day per hero                  | Full mana                | 800               | Any                               | 4      |
| **Stables**               | 2x2       | +300 movement points on each remaining day of this week, starting today.                                                                         | Once per week per hero                 | +300 movement a day      | 1000              | Grass, Steppe                     | 3      |
| **Sanctuary** (stretch)   | 2x2       | One hero may stand inside; a hero inside cannot be attacked and cannot attack from it.                                                           | Each visit                             | Safety                   | 300               | Any                               | 1      |
| **Observatory** (stretch) | 1x1       | Reveals the cells in a disc of radius 12 around it.                                                                                              | Each visit                             | Sight                    | 800               | Badlands, Steppe                  | 2      |
| **Scholar**               | 1x1       | The first hero to visit receives one seeded gift: a spell (page or scroll), +1 to a stat, or rank 1 of a skill; the scholar then leaves the map. | One-time                               | One gift                 | 1500              | Any                               | 4      |

### 3.4 Banks and the vault (7)

| Object                       | Footprint | Visit rule                                                                                                | Reset                                               | Reward                                                                                                                                        | Value               | Terrain             | Weight                  |
| ---------------------------- | --------- | --------------------------------------------------------------------------------------------------------- | --------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------- | ------------------- | ------------------- | ----------------------- |
| **Overgrown Greenhouse**     | 2x2       | A battle against Groundskeepers (Bloom); the winner takes the prize.                                      | One-time; guards killed stay dead if the hero loses | Small: 15 wood, 1000 gold. Medium: 20 wood, 5 essence, 2000 gold. Large: a Wonder, 30 wood, 8 essence, 3000 gold                              | 2500 / 6500 / 15000 | Jungle, Grass       | 3                       |
| **Sealed Registry**          | 2x2       | A battle against Notaries (Accord).                                                                       | One-time                                            | Small: a tier 2 scroll, 1900 gold. Medium: a tier 3 scroll, a Trinket, 3500 gold. Large: a Wonder, a tier 5 scroll, a Trinket, 5500 gold      | 2500 / 6500 / 15000 | Grass, Steppe       | 3                       |
| **Stopped Belfry**           | 2x2       | A battle against Winders (Clock).                                                                         | One-time                                            | Small: 1500 XP, 500 gold. Medium: 3000 XP, 2500 gold. Large: a Wonder, 6000 XP, 2000 gold                                                     | 2500 / 6500 / 15000 | Steppe, Badlands    | 3                       |
| **Quiet Yard**               | 2x2       | A battle against Sextons (Hush), who raise Shades.                                                        | One-time                                            | Small: 5 essence. Medium: 8 essence, 2500 gold. Large: a cursed Wonder, 12 essence, 5000 gold                                                 | 2500 / 6500 / 15000 | Wasteland, Badlands | 3                       |
| **Thunderstruck Pylon Yard** | 2x2       | A battle against Riggers (Storm).                                                                         | One-time                                            | Small: 10 ore, 1000 gold. Medium: 20 ore, 3500 gold. Large: a Wonder, 30 ore, 5500 gold                                                       | 2500 / 6500 / 15000 | Badlands, Steppe    | 3                       |
| **Landfall Wreck**           | 2x2       | A battle against the strays of its terrain.                                                               | One-time                                            | Small: strays worth FV 1200 join, 700 gold. Medium: strays worth FV 3000 join, 2000 gold. Large: strays worth FV 6000 join and a Marvel piece | 2500 / 6500 / 15000 | Any                 | 4                       |
| **Keepers' Vault**           | 3x2       | A battle against a mixed caretaker guard; the winner is shown three seeded treasures and carries out one. | One-time                                            | Each treasure: a Marvel piece, a Wonder and 5000 gold                                                                                         | 16000               | Any                 | rule: at most 1 per map |

### 3.5 One-time treasure (6, and the Mystery Bag of bead bzc.105)

| Object                | Footprint | Visit rule                                                                        | Reset    | Reward                                                   | Value                                            | Terrain             | Weight |
| --------------------- | --------- | --------------------------------------------------------------------------------- | -------- | -------------------------------------------------------- | ------------------------------------------------ | ------------------- | ------ |
| **Resource Pile**     | 1x1       | Taken from a next cell by the first hero to reach it (4 variants).                | One-time | 5-10 wood, 3-6 ore, 2-4 essence, or 300-800 gold         | 100 a wood, 150 an ore, 500 an essence, 1 a gold | Any                 | 10     |
| **Treasure Chest**    | 1x1       | The hero chooses gold or XP; the rich chest of rings 2-3 holds a Trinket instead. | One-time | 1000 gold or 1000 XP; 2000 gold or 2000 XP; or a Trinket | 1000 / 2000 / 2000                               | Any                 | 7      |
| **Campfire**          | 1x1       | Taken from a next cell (bead bzc.49).                                             | One-time | 400-600 gold and 4-6 wood or ore                         | 1000                                             | Any                 | 4      |
| **Loose Artifact**    | 1x1       | Picked up into the backpack; a cursed one is labelled before pickup.              | One-time | One artifact or consumable                               | The artifact's value                             | Any                 | 5      |
| **Loose Scroll**      | 1x1       | Picked up into the scroll case.                                                   | One-time | One scroll                                               | 300 / 600 / 1000 / 1500 / 2500 by tier           | Any                 | 5      |
| **Fallen Adventurer** | 1x1       | The hero takes a seeded Wonder and has -2 Morale until its next battle ends.      | One-time | A Wonder                                                 | 4500                                             | Wasteland, Badlands | 2      |
| **Mystery Bag**       | 1x1       | Opened from a next cell; its artifact is hidden until then (bead bzc.105).        | One-time | A Trinket (or a Wonder), never cursed, never a piece     | The grade's value (2000 / 4500)                  | Any                 | rule   |

Loose artifacts lie on the map in full view (bead bzc.105): the map draws
each as its own 32 px icon resting on a small cloth, and its hover card
names it, shows its grade, slot and rule text, and warns of a curse.

#### The Mystery Bag (bead bzc.105)

A purple sack with a gold question mark: the one artifact pickup whose
artifact is a surprise. Its map card, the walk messages and the AI's quest
search never name the artifact; opening it shows the usual pickup dialog
with the artifact's icon. A hero with a full backpack leaves it sealed.

- The artifact is a pure function of the map seed, the object's id and its
  grade (`mysteryArtifact(seed, id, grade)` in `src/core/map/mystery.ts`):
  a wearable Trinket or Wonder, never cursed, never a Marvel piece.
- Catalogue type `mystery-bag` (`src/data/objectTypes.ts`), map object kind
  `artifact`, 1x1, vanishes, weight 0: the fill never places it.
- Placing it (bead bzc.110, the generator): build the object with
  `mysteryItem(map, id, x, y, { grade })` (`grade` is `"trinket"`, the
  default, or `"wonder"`; `data` may add guard bookkeeping) and push it
  into `map.objects`. It stores the artifact in `data.artifact` and the
  grade's value in `data.value` at creation. A bare
  `{ type: "mystery-bag" }` object of kind `artifact` also works: the rules
  derive the same artifact from the seed on the visit
  (`mysteryArtifactOf(map, obj)`). Its cell must be passable open land, as
  for any pickup. Quests that ask for an artifact on the map
  (`gen/quests.ts`) should skip Mystery Bags (`isMystery(obj)`), since the
  player cannot see which artifact it holds.

### 3.6 Hidden treasure (3)

| Object              | Footprint   | Visit rule                                                                                                 | Reset           | Reward                                   | Value                | Terrain | Weight            |
| ------------------- | ----------- | ---------------------------------------------------------------------------------------------------------- | --------------- | ---------------------------------------- | -------------------- | ------- | ----------------- |
| **Obelisk**         | 1x1         | Each player once: uncovers one more share of that player's puzzle map (shares = obelisks on the map, 4-8). | Once per player | A share of the puzzle                    | 500                  | Any     | rule: 4-8 per map |
| **Buried Keystone** | 1x1, hidden | Dug up by any hero on its cell (digging, section 4); goes to the backpack.                                 | One-time        | The Keystone, built into a Keystone Hall | 30000, never guarded | Any     | rule: 1 per map   |
| **Buried Cache**    | 1x1, hidden | Dug up by any hero on its cell.                                                                            | One-time        | 2000 gold and a Trinket                  | 4000, never guarded  | Any     | rule: 3-6 per map |

### 3.7 Quests, gates, prisons (5)

| Object               | Footprint             | Visit rule                                                                                                                                                   | Reset           | Reward                | Value                             | Terrain | Weight |
| -------------------- | --------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ | --------------- | --------------------- | --------------------------------- | ------- | ------ |
| **Keymaster's Tent** | 1x1                   | The visiting player holds the key of its colour from then on (4 colours).                                                                                    | Once per player | A key                 | 0                                 | Any     | rule   |
| **Border Gate**      | 1x1, blocks a passage | Passable only to heroes of a player who holds its colour's key.                                                                                              | Permanent       | Passage               | 0                                 | Any     | rule   |
| **Seer Hut**         | 1x1                   | Shows a quest (6 kinds, section 5) and its reward; the first player to complete it and return is paid.                                                       | One-time        | One of 8 reward kinds | The reward's value; never guarded | Any     | 4      |
| **Quest Gate**       | 1x1, blocks a passage | Shows a quest; passable to a player once that player has completed it.                                                                                       | Once per player | Passage               | 0                                 | Any     | rule   |
| **Prison**           | 1x1                   | Frees a seeded named hero of level 3, 5 or 7 (by ring), who joins the visiting player with its class's starting army if that player has fewer than 8 heroes. | One-time        | A hero                | 4500 / 5500 / 6500                | Any     | 1      |

### 3.8 Services (6)

| Object                           | Footprint | Visit rule                                                                                                                                 | Reset                               | Reward         | Value | Terrain   | Weight                                                |
| -------------------------------- | --------- | ------------------------------------------------------------------------------------------------------------------------------------------ | ----------------------------------- | -------------- | ----- | --------- | ----------------------------------------------------- |
| **Trading Post**                 | 2x2       | Trades resources at the marketplace rates of ECONOMY 7.                                                                                    | Each visit                          | Trade          | 0     | Any       | 2                                                     |
| **Tollhouse**                    | 2x2       | Sells 3 seeded artifacts, consumables or scrolls at value; buys artifacts and scrolls at half value and creatures at half their hire cost. | Stock redrawn on day 1 of each week | Trade          | 0     | Any       | 3                                                     |
| **Drill Yard**                   | 2x2       | Sells the Drill of a creature in the hero's army, as its player's flag, for twice the Drill building's gold (ECONOMY 6.3).                 | Each visit                          | Drills         | 0     | Any       | 3 in middle and town zones; 1 per map (S, M), 1-2 (L) |
| **Curse-Lifter's Shrine**        | 1x1       | Lifts one worn cursed artifact for 1000 gold and 2 essence (RULES_V2 4.3).                                                                 | Each visit                          | A curse lifted | 0     | Any       | 2                                                     |
| **Roadside Inn** (stretch)       | 2x2       | Sells one seeded rumour for 250 gold: the 5x5 area of a buried cache the player has not heard of. With none left it sells nothing.         | A new rumour on day 1 of each week  | A rumour       | 0     | Any       | 2                                                     |
| **Altar of Sacrifice** (stretch) | 1x1       | The hero gives up creatures for XP equal to their total HP, or an artifact for XP equal to half its value.                                 | Each visit                          | XP             | 0     | Wasteland | 1                                                     |

### 3.9 Teleports (3)

| Object                         | Footprint | Visit rule                                                                                                    | Reset           | Reward          | Value | Terrain | Weight              |
| ------------------------------ | --------- | ------------------------------------------------------------------------------------------------------------- | --------------- | --------------- | ----- | ------- | ------------------- |
| **Two-Way Waystone**           | 1x1       | A hero that steps on it appears on its twin of the same colour, if that cell is free; no extra movement cost. | Each visit      | Travel          | 0     | Any     | rule: in pairs      |
| **One-Way Waystone** (stretch) | 1x1       | A hero that steps on the entrance appears on the exit; the exit is an ordinary cell.                          | Each visit      | Travel          | 0     | Any     | rule: 1/2/3 (S/M/L) |
| **Pylon**                      | 1x1       | Visiting marks it for the player; Tow Line travels between marked pylons.                                     | Once per player | A Tow Line stop | 500   | Any     | rule: 3-5 per map   |

### 3.10 Events and signs (3)

| Object             | Footprint               | Visit rule                                                                                                                                                                                       | Reset                                           | Reward         | Value                                         | Terrain | Weight       |
| ------------------ | ----------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ----------------------------------------------- | -------------- | --------------------------------------------- | ------- | ------------ |
| **Event Tile**     | 1x1, shown as a shimmer | Fires its map-authored effect on the first hero to enter: gives or takes resources, XP, an artifact or creatures, or starts a fight.                                                             | One-time, or once per player if the map says so | Authored       | Its gift's value                              | Any     | map-authored |
| **Sealed Box**     | 1x1                     | Opened from a next cell by the first hero to reach it; contents are fixed by the seed and hidden: gold 2000-5000, 1500-4000 XP, a Trinket or Wonder, creatures, or "a fight" for a larger prize. | One-time                                        | Seeded, hidden | 2000-6000; a fight inside is 60% of its prize | Any     | 3            |
| **Sign** (stretch) | 1x1                     | Shows its text.                                                                                                                                                                                  | Each visit                                      | Text           | 0                                             | Any     | map-authored |

### 3.11 Winter sites (4, bead bzc.87)

Placed only by the winter rule (weight 0 in the fill): each snow zone gets
a Frost Giant's Barrow, a Walrus Rookery and an Aurora Spire, and a
Hunter's Lodge in it or next door, from their own random stream, right
after the start kits and on snow while any snow site is free. A map that
rolls no winter zone has none of them and is generated exactly as before
(named maps never roll winter).

| Object                   | Footprint | Visit rule                                                                                                                                                                                          | Reset                | Reward                                                                                                          | Value                                   | Terrain | Weight      |
| ------------------------ | --------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------- | --------------------------------------------------------------------------------------------------------------- | --------------------------------------- | ------- | ----------- |
| **Frost Giant's Barrow** | 2x2       | A bank: a battle against Rime Walruses (60% of its value in fight value, as every bank); the winner takes the giant's hoard.                                                                        | One-time             | Small: a Trinket, 500 gold. Medium: a Trinket, 10 ore, 3000 gold. Large: a Wonder, a Trinket, 15 ore, 5000 gold | 2500 / 6500 / 15000 (size by zone tier) | Snow    | winter rule |
| **Aurora Spire**         | 1x1       | The hero gains one rank of the spire's school skill (seeded school; rank 1 if it lacks the skill and has a free slot) and its mana is refilled. A refusal (mastered, no slot, a vow) uses no visit. | Once per hero        | A school rank and full mana                                                                                     | 3000 (guarded)                          | Snow    | winter rule |
| **Hunter's Lodge**       | 2x2       | Snowshoes: snow costs the hero 100 a step (150 - 50) until its next battle ends; the hunters guide it: +300 movement today.                                                                         | Once a week per hero | Movement                                                                                                        | 1000                                    | Snow    | winter rule |
| **Walrus Rookery**       | 2x2       | A dwelling: entering flags it; the player's heroes hire Rime Walruses here, 2 a week at 1300 gold each (FV 868 x 1.5). Rime Walruses keep watch beside it.                                          | Flag                 | Rime Walruses                                                                                                   | 4500 (guarded by Rime Walruses)         | Snow    | winter rule |

Balance: the barrow's prizes are worth its bank value like the six banks
(a Trinket 2000, a Wonder 5000, ore 150); the spire sits between the
Tutor's Hut (2000, rank 1 only) and the Library (6000); the lodge is a
Stables for snow; the rookery is the only place to hire the tier-5 Rime
Walrus, priced like the caretakers (FV x 1.5) and guarded like the
Haunted Mine.

### 3.12 Desert sites (4, bead bzc.88)

Placed only in the desert zones some random maps roll (src/core/map/gen/desert.ts): weight 0 in the fill, so a map without a desert has none. Each desert zone gets a Sphinx, a Sun Temple, a Sunken Tomb and an Oasis (as room allows; the first desert of a large map a second tomb); the Pyramid is one to a map, in the deepest desert zone, placed first. The tombs' guards are the Restless dead (undead faction creatures as neutral stacks).

| Object          | Footprint | Visit rule                                                                                                                                                                                                                                                                                                  | Reset          | Reward                                                                                               | Value       | Terrain | Weight              |
| --------------- | --------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------- | ---------------------------------------------------------------------------------------------------- | ----------- | ------- | ------------------- |
| **Pyramid**     | 3x2       | A battle against the Restless dead (Vampires, Banshees and Ghouls, 60% of its value in fight value); the winner takes the pharaoh's treasure.                                                                                                                                                               | One-time       | A Wonder, a tier 4 or 5 spell (a page if the hero can learn it, else a scroll), 5 essence, 5000 gold | 15000       | Sand    | rule: at most 1/map |
| **Sphinx**      | 2x2       | Asks a riddle with four answers, one right: one of three riddles seeded on the site (src/data/riddles.ts), chosen by the hero. Right: a rank in the hero's lowest skill that can rise (its seeded gift), or 2500 experience (the other gift, or no skill can rise). Wrong: no movement left today, nothing. | Each hero once | A skill rank or 2500 XP                                                                              | 3000        | Sand    | rule: 1 per desert  |
| **Sun Temple**  | 2x2       | +2 Attack until the end of the hero's next battle; visiting again adds no more.                                                                                                                                                                                                                             | Each visit     | +2 Attack                                                                                            | 600         | Sand    | rule: 1 per desert  |
| **Sunken Tomb** | 2x2       | A battle against the Restless dead (small: Skeletons and Ghouls; medium: Ghouls and Banshees).                                                                                                                                                                                                              | One-time       | Small: a Trinket, 1000 gold. Medium: a Trinket, a tier 3 scroll, 2 essence, 2500 gold                | 2500 / 6500 | Sand    | rule: 1 per desert  |

### 3.13 Candy sites (3, bead bzc.124)

Placed only in the candy zones some random maps roll (bead bzc.115,
src/core/map/gen/candy.ts `candySites`): weight 0 in the fill, so a map
without a candy zone has none and is generated exactly as before (named
maps never roll a candy zone). Each candy zone gets a Gingerbread Cottage,
a Sugar Fountain and a Sweet Shop, in that order, from their own random
streams, right after the start kits and on frosting while a frosting site
is free (the last try takes the zone's grass or steppe patches); a narrow
candy zone of a small map may hold only the cottage. They are buildings:
like every site they never stand on a road (bead bzc.95) or in a passage
(bead bzc.110). The cottage's guards are the Candy Kingdom's creatures as
neutral stacks.

| Object                  | Footprint | Visit rule                                                                                                                                                                                                                                                                | Reset                                  | Reward                                                                                         | Value                                                              | Terrain  | Weight                 |
| ----------------------- | --------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------- | ---------------------------------------------------------------------------------------------- | ------------------------------------------------------------------ | -------- | ---------------------- |
| **Gingerbread Cottage** | 2x2       | A bank: a battle against the candy witch's sweet guards (60% of its value in fight value; medium: Taffy Wranglers, Peppermint Archers, Gingerbread Men; large: a Rock Candy Dragon or two, Gummy Bears, Sugarplums).                                                      | One-time                               | Always a Wonder. Medium: a Wonder, 1500 gold. Large: a Wonder, a Trinket, 4 essence, 6000 gold | 6500 / 15000 (medium at tier 1, large at tier 3, either at tier 2) | Frosting | rule: 1 per candy zone |
| **Sugar Fountain**      | 2x2       | Sugar rush: every stack of the hero's army has +1 Speed until the end of the hero's next battle; visiting again adds no more.                                                                                                                                             | Each visit; does not stack with itself | +1 Speed for the army                                                                          | 800                                                                | Frosting | rule: 1 per candy zone |
| **Sweet Shop**          | 2x2       | Three candied potions seeded at generation (three different ones of the eight potion consumables: Bottled Cheer, Road Cordial, Witch-Hazel ...). Each hero takes one free each week; any more cost their value in gold. A full backpack refuses and keeps the free treat. | Free treat once a week per hero        | A potion a week                                                                                | 1000                                                               | Frosting | rule: 1 per candy zone |

Balance: the cottage is a medium or large bank on the bank scale (a
Wonder 5000, a Trinket 2000, essence 500) and the only bank whose prize
always holds a Wonder; the fountain gives what no other site gives (Speed,
the stack-stats effect of the feats) for the next battle only, priced
above the Sun Temple's +2 Attack (600); the shop is a weekly free potion
(400 to 1000) per hero, like the Stables' weekly service (1000), and a
store for more. The fountain and the shop are worth less than 1200, so
they stand unguarded. The AI values the cottage like any bank, the
fountain like the other non-stacking blessings (0 once the hero has the
rush), the shop only for a hero with an unused treat and room in its
backpack, and takes the dearest potion free; it does not buy.

### 3.14 Volcanic sites (3, bead bzc.125)

The hellish plains: placed only in the volcanic zones some random maps roll
(src/core/map/gen/volcanic.ts): weight 0 in the fill, so a map without a
volcanic zone has none of them and is generated exactly as before. Each
volcanic zone gets a Brimstone Pit, an Infernal Forge and a Shrine of
Embers, as room allows, rolled and ordered from their own random streams
(`volcanic-sites`, `volcanic-place`), right after the start kits and on the
lava while any lava site is free. They follow the generator's rules for
every building: never on a road (bead bzc.95) and always leaving a way
round (bead bzc.110). The Brimstone Pit's fiends are Fire-Eaters and
Gremlins (the imps of the lava fields) as neutral stacks.

| Object               | Footprint | Visit rule                                                                                                                                                                                                                                                                                                     | Reset          | Reward                                                                                                       | Value                                   | Terrain  | Weight                |
| -------------------- | --------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------- | ------------------------------------------------------------------------------------------------------------ | --------------------------------------- | -------- | --------------------- |
| **Infernal Forge**   | 2x2       | Reforging: the hero gives one of its Trinkets (worn or carried, never a cursed one) and pays 1000 gold and 2 essence; it gets the forge's seeded Wonder (shown on hover) in its place: worn in the same slot when the Wonder fits it, else in the backpack. A hero with no Trinket, or no room, uses no visit. | Each hero once | A Trinket made a Wonder                                                                                      | 2500 (guarded)                          | Volcanic | rule: 1 per lava zone |
| **Brimstone Pit**    | 2x2       | A bank: a battle against Fire-Eaters and Gremlins (60% of its value in fight value, as every bank); the winner takes the brimstone.                                                                                                                                                                            | One-time       | Small: a Trinket, 1 essence. Medium: a Trinket, 5 essence, 2000 gold. Large: a Wonder, 10 essence, 5000 gold | 2500 / 6500 / 15000 (size by zone tier) | Volcanic | rule: 1 per lava zone |
| **Shrine of Embers** | 1x1       | Ember Brand until the end of the hero's next battle: Strikes by its stacks deal 20% more, and Strikes against them 10% more; visiting again adds no more.                                                                                                                                                      | Each visit     | +20% damage dealt, +10% taken                                                                                | 600                                     | Volcanic | rule: 1 per lava zone |

Balance: the forge turns a Trinket (2000) and 2000 of resources into a
Wonder (5000), a gain of about 1000 per hero, so it is valued like the
Aurora Spire's guarded few thousand for two heroes; the AI values it only
when one of its heroes holds a Trinket and the player can pay. The pit is
the essence bank of the lava, worth its bank value exactly (essence 500, a
Trinket 2000, a Wonder 5000). The shrine is a Sun Temple with a bargain:
more damage than +2 Attack gives a small army, paid for in damage taken.

### 3.15 Swamp sites (3, bead bzc.126)

Placed only in the swamp zones some random maps roll (src/core/map/gen/swamp.ts): weight 0 in the fill, so a map without a swamp has none of them and is generated exactly as before (named maps never roll a swamp). Each swamp zone gets a Drowned Temple, a Witch's Hut and a Hag's Cauldron, rolled and placed from their own random streams right after the start kits, on swamp ground while a swamp site is free, off roads and never closing a passage (beads bzc.95 and bzc.110). The temple's guards are bog creatures: Bog Leeches, Deep-Sea Divers and Lagoon Lurkers (CONTENT_CREATURES strays, whose homes now include the swamp).

| Object             | Footprint | Visit rule                                                                                                                                                                                                                                                                                        | Reset          | Reward                                                                                                                                                        | Value                                           | Terrain | Weight            |
| ------------------ | --------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------- | ------- | ----------------- |
| **Witch's Hut**    | 2x2       | The witch on stilts teaches one of her two seeded skills (a school of magic and one other), the hero's choice, for 1500 gold and 2 essence: one more rank if the hero has the skill, rank 1 if it has a free slot. A refusal (mastered, no slot, a vow) is shown on the choice and costs nothing. | Each hero once | A skill rank of the hero's choice, paid                                                                                                                       | 2500 (guarded)                                  | Swamp   | rule: 1 per swamp |
| **Drowned Temple** | 2x2       | A bank: a battle against bog creatures (60% of its value in fight value; small: Bog Leeches and Deep-Sea Divers; medium: Divers and Lagoon Lurkers; large: all three); the winner takes the drowned offerings.                                                                                    | One-time       | Small: 2 essence, a tier 2 scroll, 900 gold. Medium: a Trinket, 4 essence, a tier 3 scroll, 1500 gold. Large: a Wonder, 8 essence, a tier 4 scroll, 4500 gold | 2500 / 6500 / 15000 (small or medium at tier 1) | Swamp   | rule: 1 per swamp |
| **Hag's Cauldron** | 1x1       | The hero may drink the brew. Four times in six a blessing: +1 to one primary stat for good; otherwise the hag's curse: -1 Morale and -1 Luck until the end of the hero's next battle. The odds are on the card; the outcome is fixed by the game seed, the cauldron and the hero.                 | Each hero once | +1 stat, or a curse                                                                                                                                           | 1000 (unguarded)                                | Swamp   | rule: 1 per swamp |

Balance: the hut sits between the Tutor's Hut (2000, rank 1 of one skill, free) and the Aurora Spire (3000, a school rank and mana, free): a choice of two skills and a rank above 1, for a price worth about half its value (the AI values it at half, and only while the treasury can pay). The temple's prizes are worth its bank values like the six banks (a Trinket 2000, a Wonder 5000, an essence 500, scrolls at SCROLL_VALUE). The cauldron's expected worth is two thirds of a stat point (1500) less a small curse, about 1000, so it stands unguarded; it is the map's one gamble with stated odds, like a Sealed Box whose contents are a surprise.

### 3.16 Sea and coastal objects (20, bead bzc.151)

The twenty objects of [NAVAL.md](NAVAL.md) section 5 (its tables are the rules): two producers, two dwellings and the Shipwright, six visitable sites, three banks, four floating pickups, the Moored Boat and the Whirlpool. Weight 0 in the fill: only the sea fill of a naval map (NAVAL 8.6, the generator's bead) places them, so every other map is generated exactly as before. Rows in `src/data/objectTypes.ts` (terrain `water` for a sea entrance, `[]` for a coastal one) and `SEA_ROWS` in `src/data/mapObjects.ts`; numbers in `src/data/sea-objects.ts`; rules in `src/core/game/sites.ts`; seeded contents in `src/core/map/gen/sea-contents.ts`. Notes in NAVAL.md 19.

## 4. Banks, digging and the Keystone

**Bank sizes.** A bank's size is fixed by the seed and shown on hover with
its guard and prize. A guard of up to three stacks deploys split into five
(GAME_DESIGN 8.3, bead bzc.252).

| Size           | Prize value | Guard FV | Usual ring |
| -------------- | ----------- | -------- | ---------- |
| Small          | 2500        | 1500     | 0-1        |
| Medium         | 6500        | 4000     | 1-2        |
| Large          | 15000       | 9000     | 2-3        |
| Keepers' Vault | 16000       | 9600     | 3          |

A Quiet Yard's Sextons cast Second Shift on their own dead; a Landfall
Wreck's guard is the strays of its terrain
([CONTENT_CREATURES.md](CONTENT_CREATURES.md#3-where-they-live)).

**Digging.** Any hero may dig on a passable cell that holds no object. It
needs the hero's full movement points for the day and sets them to 0. It
finds whatever is buried on that cell, or nothing. The Keystone needs a
free backpack slot. A Collapsible Shovel digs for 300 movement points
instead.

**Obelisks and the puzzle.** Each player has its own puzzle map: the 7x7
area around the Keystone's cell, cut into as many shares as the map has
obelisks. Each obelisk a player visits uncovers that player's next share
in a seeded order, the Keystone's own cell last. The pieces are pictures on
a torn treasure map (`src/ui/treasure-map.ts`): it opens at the obelisk and
again with P or the button beside End turn, which is there from the first
piece on. Only the whole map lifts the fog from the real land and puts a
cross on it; before that the player has to recognise the place (bead bzc.325.2).

**The Keystone.** One per map. It is carried in the backpack, has no slot
and no effect, cannot be sold or destroyed, and passes to the winner like
any artifact (RULES_V2 4.4). A hero that brings it to a town of its
player may build the faction's Keystone Hall (faction documents). It is
the "named artifact" of the scenario victory in RULES_V2 5.9.

**Buried caches** are found by a rumour (Roadside Inn, Tollhouse), a
Dog-Eared Map or the Dowse spell. Rumours and Messages in a Bottle speak of
places, not coordinates: "just south of Oathmere, by the lake"
(`src/core/game/places.ts`). They name only towns the player knows and land
it has seen or the tale itself uncovers, and every word is true of the map.
What was told stays on the map and the minimap as a dashed red ring
(`src/core/game/leads.ts`) until the thing is dug up; a second tale of the
same thing narrows the ring to the land both speak of. Quests, waystones and
docks speak of places in the same words.

**The hunt** (bead bzc.325.3). The treasure may lie anywhere in the 5x5 area,
every cell as likely as another. A hole dug there in vain says how near it is,
and the ring shrinks to the cells that still fit: ground that can be dug, at
the distance every hole told of. With one cell left a red cross marks it. The
holes stay on the map, with flames or frost in them.

| Ground      | In the hole    | Squared distance | That is                           |
| ----------- | -------------- | ---------------- | --------------------------------- |
| Burning hot | three flames   | 1                | beside it                         |
| Hot         | two flames     | 2                | corner to corner                  |
| Warm        | one flame      | up to 5          | two cells off, or a knight's move |
| Cool        | one crystal    | up to 10         | about three cells                 |
| Cold        | two crystals   | up to 16         | about four cells                  |
| Ice cold    | three crystals | more             | farther                           |

Three digs at most find it with good play, always digging inside the ring.
Three words could not do that: they tell at most 13 cells apart in three digs,
and there are 25. The six bands do it for all 2^25 - 1 ways in which water,
things and the map's edge can take cells away
(`tests/core/game/digging.test.ts`). On open ground, digging at random inside the ring takes
2.8 digs on average and never more than five. The first dig matters most:
the middle of the ring is a poor one, the middle of a side a good one.
Computer players get the same answers and dig where three are enough
(`digTargets`).

## 5. Quests and rewards

Seer Huts, Quest Gates and Caretaker Lodges share these.

| Quest kind           | Done when                                                           |
| -------------------- | ------------------------------------------------------------------- |
| Bring an artifact    | Arrive carrying the named artifact; it is taken.                    |
| Bring creatures      | Arrive with at least the named count of a creature; they are taken. |
| Bring resources      | Pay the named resources.                                            |
| Reach a level        | Arrive with a hero of at least the named level.                     |
| Defeat a named guard | Defeat the marked neutral stack shown on the map.                   |
| Visit a site         | Visit the named site with any hero, then return.                    |

| Reward kind       | Range                                                               |
| ----------------- | ------------------------------------------------------------------- |
| XP                | 1000-5000                                                           |
| Gold              | 1000-5000                                                           |
| A resource        | 5-20 wood or ore, or 3-10 essence                                   |
| A stat            | +1 or +2 to one primary stat                                        |
| A skill rank      | +1 rank in a named skill the hero can take                          |
| An artifact       | A Trinket, Wonder or Marvel piece                                   |
| A spell or scroll | A page if the hero can learn it, otherwise a scroll                 |
| Creatures         | Strays or caretakers that join, including a Caretaker Lodge opening |

A quest's cost and its reward are both shown, and the generator keeps the
reward's value within a quarter of the cost's value (a guard's FV counts
as value / 60%). A Caretaker Lodge's errand is always "bring resources",
"defeat a named guard" or "visit a site".

## 6. Decisions made here

| Decision                                                                                                                                                                                                                                                                                                                                                                  | Why                                                                                                                            |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------ |
| 62 types: the taxonomy's 61 plus the Pylon                                                                                                                                                                                                                                                                                                                                | Tow Line (RULES_V2 2.8) needs pylons on the map                                                                                |
| One value scale shared with artifacts; guard FV = 60% of value; free below 1500                                                                                                                                                                                                                                                                                           | "Some resources free for the taking, better ones behind a guardian in proportion"                                              |
| Weekly producers are first come, first served                                                                                                                                                                                                                                                                                                                             | A reason to route past them and to deny them                                                                                   |
| Stables give +300 a day for the rest of the week                                                                                                                                                                                                                                                                                                                          | Inside the flat modifier range of RULES_V2 3.9; a daily +400 next to a town would be free                                      |
| Digging needs the full day's movement                                                                                                                                                                                                                                                                                                                                     | A dig is a day, as in Heroes; the shovel is the exception                                                                      |
| School shrines stop at tier 3                                                                                                                                                                                                                                                                                                                                             | Tiers 4 and 5 come from guilds, scrolls and banks                                                                              |
| The Event Tile is drawn as a shimmer                                                                                                                                                                                                                                                                                                                                      | Nothing on the map is invisible; its effect is the surprise                                                                    |
| Stray huts have 8 variants and lodges 5                                                                                                                                                                                                                                                                                                                                   | Five above the taxonomy's 8 in all, so that every caretaker has a lodge and eight strays can still be hired                    |
| A Drill Yard offers only the Drills of creatures in the visiting hero's army                                                                                                                                                                                                                                                                                              | The doc's "applies to the visiting hero's stacks"; the flag it sells still covers every army of the player                     |
| The generator places Drill Yards from the fill (weight 3, middle and town zones, one per zone, never in a pocket), capped per map and topped up to one; value 0, so unguarded like the other services; the named maps have them since bead bzc.50                                                                                                                         | A paid service, not treasure: one or two per map are enough; the named maps were re-authored on the denser generator with them |
| One-way waystones: both ends in different middle or neutral-town zones, the exit no deeper (tier) than the entrance, both at least a day's movement from every start, off pockets, guards' zones and (entrance) roads and one-cell ways; next to no other object where the zone has room; the named maps have them since bead bzc.50                                      | A shortcut that never skips a guard into richer land and is never a fairness hazard near a home                                |
| Second Helping needs the dwelling under the hero to fly the caster's flag                                                                                                                                                                                                                                                                                                 | Stepping on an outpost or hut flags it anyway; a locked lodge stays locked                                                     |
| Desert sites (bead bzc.88): the Pyramid is a large bank (15000) one to a map; the Sunken Tomb a small or medium one; the Sphinx (3000) is a once-per-hero riddle whose wrong answer costs the day's movement; the Sun Temple (600) a non-stacking +2 Attack like the Rally Camp's Morale; the Oasis also goes in every desert zone                                        | Rewards on the existing bank and shrine scale; a riddle needs a real cost to be a choice, but never a lost resource or skill   |
| The Sphinx's riddles are original, four answers each, three seeded per site, one per hero by the hero's id; the AI guesses                                                                                                                                                                                                                                                | Answerable by reading, varied between heroes, and not a lookup table for the AI                                                |
| Volcanic sites (bead bzc.125): the Infernal Forge reforges a Trinket into one seeded Wonder for 1000 gold and 2 essence, each hero once; the Brimstone Pit is a three-size essence bank of Fire-Eaters and Gremlins; the Shrine of Embers a non-stacking Ember Brand (+20% damage dealt, +10% taken)                                                                      | An upgrade for a price, an essence bank and a bargain buff: three things no other site does, each on the existing value scale  |
| Candy sites (bead bzc.124): a Gingerbread Cottage bank that always holds a Wonder (medium or large, never small), a Sugar Fountain (+1 Speed to every stack until the next battle ends, not stacking) and a Sweet Shop (three seeded potions, one free a week per hero, more at value); placed first in their zone, ahead of the Candy outposts that also prefer frosting | Three mechanics no other site has (a sure Wonder, Speed, a potion shop); the zone's own sites matter more than a stray outpost |

## 7. Density (bead bzc.50)

"The map was too empty": the generator's fill was doubled and the named
maps re-authored on it. Visitable objects (everything but towns, hero
starts and neutral stacks) per 100 passable cells, generated maps with the
default players per size, seeds 1-8 (`src/core/map/density.ts`):

| Map                          | Before: visitable | Before: all | Before: objects | After: visitable | After: all | After: objects |
| ---------------------------- | ----------------- | ----------- | --------------- | ---------------- | ---------- | -------------- |
| S (36x36, 2 players)         | 11.1              | 15.3        | 103             | 21.5             | 26.9       | 181            |
| M (48x48, 3 players)         | 10.9              | 14.9        | 176             | 20.8             | 26.5       | 313            |
| L (72x72, 4 players)         | 9.9               | 13.4        | 349             | 21.4             | 27.4       | 712            |
| The Keepers' Toll (M, 2)     | 11.2              | 15.6        | 190             | 23.0             | 29.5       | 356            |
| The Hourglass Marches (L, 3) | 10.3              | 14.2        | 375             | 20.7             | 27.4       | 721            |

(Sizes as they were named then: M 48x48 and L 72x72 are SM and M since bead
bzc.147.)

"All" counts neutral stacks too. Catalogue types on the named maps: 48 and
56 of 62 before, 57 and 59 after.

| Decision                                                                                                                                                                                                                                                                                                                                                                                                                                             | Why                                                                                                         |
| ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------- |
| Fill density per 100 open cells: start 26, middle 20, neutral-town 22, Hold 24 (was 9, 10, 9, 10); pockets hold 3-5 prizes (was 2-3)                                                                                                                                                                                                                                                                                                                 | About twice the things to do in every zone; start zones most, since they are what a player sees first       |
| A 2x2 or larger fill object with no room left gets a seeded single-cell stand-in from the same zone's weights                                                                                                                                                                                                                                                                                                                                        | Narrow valleys hold few big footprints; the zone still gets its share                                       |
| Pickups, by the game's own rule (`isPickup` in src/core/game/site-state.ts: resource piles, chests, campfires, loose artifacts and scrolls, fallen adventurers, scholars, prisons, sealed boxes; not event tiles or buried treasure), are placed as if they block their cell: never on a road, never where they would cut a way or wall in another pickup, preferring nooks and side pockets; a pocket's pickup is taken only from inside the pocket | Pickups are taken from a cell beside them (the user's request); a blocking pickup must never seal a passage |
| A guarded pickup's guard holds every open cell beside it in its zone of control                                                                                                                                                                                                                                                                                                                                                                      | Taking it from beside must still mean the fight                                                             |
| A single-cell prize's guard keeps itself and its zone of control off the roads; roads between towns go round the zones of control of the big sites' guards where they can                                                                                                                                                                                                                                                                            | Denser maps put many prizes beside the roads; a side prize's guard must not stand across the road           |
| A Haunted Mine keeps at least as far from every start as the plain mine of its resource                                                                                                                                                                                                                                                                                                                                                              | ECONOMY 4: one Essence Spring near home, not three                                                          |
| With few open loops between zones (small maps), one-cell room-wall gaps in wild zones that a gate can close without cutting anything off take gates; a map with a single gate site has a seeded border or quest gate                                                                                                                                                                                                                                 | Every map size has its gates                                                                                |
| The Keepers' Vault, when its zone is short of room at the full ring distance, tries again at half the distance                                                                                                                                                                                                                                                                                                                                       | Medium maps had no vault on most seeds                                                                      |
| Coverage: every placeable type appears on S seeds 1-14, M 1-6 and L 1-4 (`tests/core/map/density.test.ts`); event tiles and signs are map-authored and the vault is a rule of M and L                                                                                                                                                                                                                                                                | "Everything in the gallery should be on the map"                                                            |
| The decoration bead places on what is left: about half of passable ground has no object and no road (two thirds before; seeds 1-6 of each size)                                                                                                                                                                                                                                                                                                      | Room for butterflies and logs                                                                               |
