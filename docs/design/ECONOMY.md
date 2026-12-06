# Economy

Status: canonical for v0.2 (bead `border_marches-bzc.5`, 2026-11-24;
first written for the MVP in bead `border_marches-xaj.1`). It covers the
three v0.2 factions: [the Realm](FACTION_HUMANS.md),
[the Restless](FACTION_UNDEAD.md) and [the Goblin Horde](FACTION_GOBLINS.md).
The Candy Kingdom, the Deepforge and the Lost World joined them; the Lost
World is playable since bead `border_marches-bzc.217` with the numbers of
[FACTION_LOST_WORLD.md](FACTION_LOST_WORLD.md), and its MVP numbers stay in
[section 8.6](#86-the-lost-world-mvp-reference) as history.

One place per number: faction dwellings, Drills, specials and creature
costs live in the faction documents; this document has the resources,
income, mines, pickups, the buildings every town shares, the marketplace,
the sanity pass and the experience curve. Calendar rules are in
[GAME_DESIGN.md](GAME_DESIGN.md#5-calendar); hiring, capture and flags in
[RULES_V2.md section 5](RULES_V2.md#5-players-and-the-adventure-layer).

## 1. Resources

| Resource | Role                                                          | Rarity on the map                                    |
| -------- | ------------------------------------------------------------- | ---------------------------------------------------- |
| Gold     | Pays for most things: every building, creature and hired hero | Income from halls and gold mines, gold piles, chests |
| Wood     | The staple building material                                  | Common: most mines are sawmills, many wood piles     |
| Ore      | Forts, advanced dwellings, the heaviest creatures             | Less common                                          |
| Essence  | Magic: guilds, casters, tier 6 creatures, lifting curses      | Rare: few springs                                    |

Each faction leans on one resource, so a start region binds differently:

| Faction    | Leans on        | All buildings (gold / wood / ore / essence) | One week of creatures                |
| ---------- | --------------- | ------------------------------------------- | ------------------------------------ |
| Realm      | Gold and wood   | 83,500 / 175 / 124 / 38                     | 11,059 gold, 7 ore, 6 essence        |
| Restless   | Ore and essence | 87,000 / 127 / 162 / 56                     | 10,625 gold, 2 ore, 9 essence        |
| Horde      | Wood            | 75,200 / 214 / 87 / 30                      | 9340 gold, 11 wood, 3 ore, 4 essence |
| Candy      | Essence, gold   | 81,050 / 165 / 82 / 54                      | 10,880 gold, 1 ore, 9 essence        |
| Deepforge  | Ore, gold       | 81,800 / 135 / 160 / 36                     | 11,554 gold, 12 ore, 2 essence       |
| Lost World | Wood, essence   | 79,300 / 198 / 87 / 42                      | 9035 gold, 1 essence                 |

## 2. Starting resources

The same for every player (RULES_V2 5.8).

| Gold | Wood | Ore | Essence |
| ---: | ---: | --: | ------: |
| 7500 |   20 |  10 |       4 |

## 3. Income

Paid at the start of every day from day 2. A mine flagged today pays from
tomorrow, to whoever holds the flag (RULES_V2 5.6).

| Source                           | Daily income                                             |
| -------------------------------- | -------------------------------------------------------- |
| Village Hall (start)             | 500 gold                                                 |
| Town Hall                        | 1000 gold (replaces the Village Hall)                    |
| City Hall                        | 2000 gold (replaces the Town Hall)                       |
| Resource Silo                    | +1 wood, +1 ore                                          |
| Sawmill                          | +3 wood                                                  |
| Ore Pit                          | +2 ore                                                   |
| Essence Spring                   | +1 essence                                               |
| Gold Mine                        | +750 gold                                                |
| Keystone Hall                    | +2000 gold                                               |
| Tithe Barn (Realm special)       | +250 gold                                                |
| Essence Still (Restless special) | +1 essence on every even day                             |
| Loot Pile (Horde special)        | No daily income: gold equal to the XP of each battle won |
| Bakery (Candy special)           | No income: +8 Gingerbread Men a week in its town         |
| Deep Shaft (Deepforge special)   | +1 ore                                                   |
| Amber Pit (Lost World special)   | +1 essence on every even day                             |
| A hero with a Resource specialty | RULES_V2 3.7                                             |

## 4. Mines

Flagged by visiting; a flag is taken by the next visitor (RULES_V2 5.6). A
map has more sawmills than ore pits and few essence springs. Generator
targets (per player start region, adjusted to map size):

| Mine           | Count | Placement                                                                      |
| -------------- | ----- | ------------------------------------------------------------------------------ |
| Sawmill        | 3-4   | At least 1 unguarded within 1 day of the town                                  |
| Ore Pit        | 2     | At least 1 within 1 day, guarded lightly (ring 0)                              |
| Essence Spring | 1-2   | **Exactly 1 within 2 days**, guarded at the top of its ring; any other far out |
| Gold Mine      | 1-2   | Ring 1 or further, guarded at the top of its ring                              |

Guard rings are defined in
[GAME_DESIGN.md section 8.3](GAME_DESIGN.md#83-guard-sizing). Start regions
are the same for every faction: the lean in section 1 is the player's
problem to solve, by trade or by reaching further.

## 5. Pickups

Taken from a next cell (the pile blocks its own cell until then;
[RULES_V2 5.6](RULES_V2.md#56-mines-dwellings-and-flags)). Every amount is
fixed by the map seed when the map is generated (shown before pickup on
hover).

| Pickup           | Amount                                  | Start region target              |
| ---------------- | --------------------------------------- | -------------------------------- |
| Wood pile        | 5-10 wood                               | 3-4 within 1 day of the town     |
| Ore pile         | 3-6 ore                                 | 1-2 within 1 day                 |
| Essence crystals | 2-4 essence                             | 1 within 1 day, more further out |
| Gold pile        | 300-800 gold, in steps of 100           | 2-3 within 1 day                 |
| Treasure chest   | The player chooses: 1000 gold or 750 XP | 1 within 1 day                   |

## 6. Buildings every town shares

Names differ by faction (the faction documents list them); costs,
requirements and effects do not. One building per town per day.

### 6.1 Costs

| Building      | Cost                                  | Requires                       | Effect                                                      |
| ------------- | ------------------------------------- | ------------------------------ | ----------------------------------------------------------- |
| Village Hall  | (start)                               | -                              | Income 500 gold a day                                       |
| Town Hall     | 2500 gold, 5 wood, 2 ore              | -                              | Income 1000 gold a day                                      |
| City Hall     | 5000 gold, 10 wood, 5 ore, 3 essence  | Town Hall, Fort 1, Marketplace | Income 2000 gold a day                                      |
| Fort 1        | 2000 gold, 15 wood                    | -                              | Fort level 1 (RULES_V2 5.5); needed for the tier 3 dwelling |
| Fort 2        | 3000 gold, 10 wood, 10 ore            | Fort 1                         | Fort level 2                                                |
| Fort 3        | 5000 gold, 10 wood, 15 ore, 2 essence | Fort 2, City Hall              | Fort level 3 and its tower                                  |
| Marketplace   | 500 gold, 5 wood                      | -                              | Trade ([section 7](#7-marketplace))                         |
| Resource Silo | 1500 gold, 5 ore                      | Marketplace                    | +1 wood and +1 ore a day                                    |
| Magic Guild 1 | 1500 gold, 5 wood, 5 ore              | -                              | Four tier 1 spells; heroes here start the day at full mana  |
| Magic Guild 2 | 1500 gold, 5 wood, 5 ore, 1 essence   | Magic Guild 1                  | Three tier 2 spells, one a condition tool                   |
| Magic Guild 3 | 2000 gold, 5 wood, 5 ore, 2 essence   | Magic Guild 2                  | Three tier 3 spells; lifts curses for 2000 gold             |
| Magic Guild 4 | 2500 gold, 10 wood, 10 ore, 4 essence | Magic Guild 3, City Hall       | Two tier 4 spells (not the Horde)                           |
| Magic Guild 5 | 3500 gold, 10 wood, 10 ore, 6 essence | Magic Guild 4                  | One tier 5 spell (the Restless only)                        |
| Tavern        | (start)                               | -                              | Hire a hero for 2500 gold (RULES_V2 5.4)                    |

Fort levels do not change creature growth
([CONTENT_TAXONOMY.md](CONTENT_TAXONOMY.md) section 7.4). The MVP's
Stockade retired with the Lost World's rebuild (an old save drops it,
FACTION_LOST_WORLD 15).

On a naval map every tree also has the harbour: the Shipyard, Lighthouse
and Admiralty of [NAVAL.md section 5.7](NAVAL.md#57-harbour-buildings-in-towns),
named per faction, buildable only in a town with a dock. Other maps never
show them, and the faction documents' building counts and totals leave
them out.

### 6.2 The Keystone Hall

Built with the map's buried Keystone, which a hero must carry into the
town; it needs a City Hall, costs nothing else and takes the day's build.
Every Keystone Hall gives **+2000 gold a day** and **+50% creature growth in
its town**, by the remainder rule of
[FACTION_LOST_WORLD.md section 6](FACTION_LOST_WORLD.md#6-town), plus one
faction power:

| Faction    | Keystone Hall     | Power                                                                                                 |
| ---------- | ----------------- | ----------------------------------------------------------------------------------------------------- |
| Realm      | Round Table       | Every army of its owner has Morale +2                                                                 |
| Restless   | Hall of Ancestors | Its owner's native stacks can rise twice a battle (Rise Again)                                        |
| Horde      | The Great Flinger | Every native stack in its owner's armies has Cannonball                                               |
| Candy      | The Four O'Clock  | Every native stack in its owner's armies starts each battle Hastened, clock 1                         |
| Deepforge  | The Great Boiler  | Every native stack in its owner's armies starts each battle bearing Steam 1                           |
| Lost World | The Hot Springs   | Every native stack in its owner's armies starts each battle bearing Mending of 10 x its tier, clock 3 |

### 6.3 Drills

A Drill is a town building that gives one creature a second ability, with
no new sprite. Each faction has three, listed in its document.

- Building a Drill sets a permanent flag for the player: from then on
  **every stack of that creature in that player's armies and garrisons has
  the ability**, wherever it was recruited and whoever leads it. The flag
  survives the loss of the town.
- A battle reads each side's Drill flags at setup. Neutral stacks have
  none.
- A map **drill yard** sells the same flag to its visitor's player for
  twice the building's gold cost and no other resource (the Butts: 2000
  gold; the Tiltyard: 5000 gold).

## 7. Marketplace

Rates are fixed; more marketplaces do not change them. Trades between two
resources go through gold at these rates (10 wood buys 1 ore).

| Resource | Buy 1 for | Sell 1 for |
| -------- | --------: | ---------: |
| Wood     |  250 gold |    25 gold |
| Ore      |  250 gold |    25 gold |
| Essence  |  600 gold |    60 gold |

Other fixed prices, set in RULES_V2: a hero costs 2500 gold (5.4); lifting
a curse costs 2000 gold at a Magic Guild 3 or 1000 gold and 2 essence at a
map site (4.3); artifacts trade at their grade value (4.2).

## 8. Sanity pass

Hand calculations and a spreadsheet-style day ledger; no simulations of the
game. Assumptions for a normal start region, the same for every faction:
sawmill flagged day 2, ore pit day 4, essence spring day 5, second sawmill
day 8, gold mine day 9; week 1 pickups as in the tables below; from week 2
each week brings 2 gold piles (500 each), a chest taken as gold, a wood
pile (7), an ore pile (4) and essence crystals (3).

### 8.1 Creature costs across factions

Fight value (FV) is GAME_DESIGN 8.2. Gold per FV is the gold price alone.
Stats and prices are those of [CREATURES_V3.md](CREATURES_V3.md) section 13
(bead `border_marches-bzc.191`); the economy call is there. Balance round 6
([BALANCE.md](BALANCE.md) section 12) changed seven prices: the Squire 45
to 42, the Man-at-Arms 220 to 200, the Knight 1000 to 900, the Skeleton 42
to 40, the Boomshaman 380 to 400, the Ogre 950 to 1100 and the Gingerbread
Man 42 to 44. The deeper tiers ([BALANCE.md](BALANCE.md) section 17, bead
bzc.253) made tiers 4-6 stronger and dearer at about the same gold per fight
value; the T-Rex and the Rock Candy Dragon grow one every two weeks, the Late
King and the Steam Tank 1.5 a week. Balance round 7 ([BALANCE.md](BALANCE.md)
section 20, bead bzc.221) changed fourteen prices: the Knight 1070 to 1000,
the Dragonslayer 3200 to 3000, the Late King 2100 to 1900, the Taffy Wrangler
210 to 230, the Sugarplum 440 to 470, the Gummy Bear 1270 to 1350, the Mortar
490 to 470, the Steam Tank 1400 to 1200, the Ironclad 3200 to 2600, the
Caveman 40 to 44, the Spitter 115 to 125, the Raptor 220 to 250, the Shaman
440 to 470 and the Triceratops 1310 to 1450.

| Tier | Realm                          | Restless                    | Horde                         | Candy                               | Deepforge                        | Lost World              |
| ---: | ------------------------------ | --------------------------- | ----------------------------- | ----------------------------------- | -------------------------------- | ----------------------- |
|    1 | Squire 42 (0.53)               | Skeleton 40 (0.53)          | Goblin 30 (0.50)              | Gingerbread Man 44 (0.59)           | Tinker 44 (0.56)                 | Caveman 44 (0.63)       |
|    2 | Longbowman 115 (0.88)          | Ghoul 115 (1.01)            | Bomb Chucker 100 (0.77)       | Peppermint Archer 115 (0.88)        | Rivet Gunner 115 (0.94)          | Spitter 125 (0.92)      |
|    3 | Man-at-Arms 200 (1.00)         | Banshee 220 (1.20)          | Wolf Rider 200 (1.40)         | Taffy Wrangler 230 (1.64)           | Gyrocopter 220 (1.45)            | Raptor 250 (1.81)       |
|    4 | Friar 450 (1.18)               | Gravecaller 440 (1.17)      | Boomshaman 470 (1.44)         | Sugarplum 470 (1.10)                | Mortar 470 (1.09)                | Shaman 470 (1.24)       |
|    5 | Knight 1000 (1.28)             | Vampire 1100 (1.57)         | Ogre 1300 (1.43)              | Gummy Bear 1350 (1.65)              | Steam Tank 1200 + 2 o (1.06)     | Triceratops 1450 (1.65) |
|    6 | Dragonslayer 3000 + 2 e (1.27) | Late King 1900 + 1 e (1.29) | Orc Warboss 3000 + 2 o (1.43) | Rock Candy Dragon 5000 + 3 e (1.39) | Ironclad 2600 + 3 o + 1 e (1.23) | T-Rex 6000 + 4 e (1.55) |

| Per week, all six dwellings |  Realm | Restless |  Horde |  Candy | Deepforge | Lost World |
| --------------------------- | -----: | -------: | -----: | -----: | --------: | ---------: |
| Fight value                 |   9152 |     8574 |   8860 |   8416 |      8816 |       8384 |
| Gold                        |   9823 |     9985 | 10,680 | 10,385 |      9471 |     11,271 |
| Gold-equivalent of all      | 10,623 |   10,585 | 10,980 | 10,985 |    10,771 |     12,071 |
| Tier 6 chain, gold          | 46,000 |   46,000 | 43,200 | 45,950 |    46,000 |     46,000 |

- **A full week costs about 11,000 gold-equivalent** (wood and ore 150,
  essence 400; about 9,400 before the deeper tiers of bead bzc.253 and
  14,200 before bead bzc.191). Casters cost no essence; creature essence a
  week is 2 for the Realm and the Lost World, 1.5 for the Restless and the
  Candy Kingdom, 1 for the Deepforge and none for the Horde. Creature ore:
  the Horde 2 a week, the Deepforge 6, the others none.
- Fight value per 1000 gold mostly falls with tier (about 1800, 1100, 750,
  850, 650, 600), so cheap stacks are bought first; a week of a higher tier
  still beats a week of the tier below in battle, which fight value
  understates.
- The Lost World (playable since bead bzc.217) is the rebuild of
  FACTION_LOST_WORLD.md: its fight value on paper is the lowest (8384),
  because the formula sees none of Running Start, Spear Toss, Pounce, Gore
  or Roar (FACTION_LOST_WORLD 4).

The week 1 ledgers (8.2) and tier 6 dates (8.3) below were computed with
the prices before bead bzc.191 and before the tier 4-6 dwellings went to
Heroes prices (bead bzc.243: 4500-5000, 11,000-12,000 and 24,000-25,000
gold, with 15-20 essence for the tier 6). Since then the tier 4 dwelling
no longer fits in week 1 beside the City Hall, and **the tier 6 dwelling
comes in week 4 for a player who recruits every week and saves for it,
week 5 for one who also builds the rest of the town**:
[BALANCE.md section 14](BALANCE.md) has that ledger and supersedes 8.3's
dates. 8.2 and 8.3 are kept as history.

### 8.2 Week 1: build and recruit paths

Values are after the day's actions. Every path builds the Town Hall first
and buys every creature it can.

**Realm**

| Day | Pickups and mines        | Build         | Recruit       | Gold | Wood | Ore | Essence |
| --: | ------------------------ | ------------- | ------------- | ---: | ---: | --: | ------: |
|   1 | wood 7, gold 500         | Town Hall     | 14 Squires    | 4856 |   22 |   8 |       4 |
|   2 | gold 600, flag Sawmill   | Archery Range | 9 Longbowmen  | 4621 |   17 |   6 |       4 |
|   3 | essence 3, wood 6        | Palisade      | -             | 3621 |   11 |   6 |       7 |
|   4 | ore 4, chest (1000 gold) | Barracks      | 7 Men-at-Arms | 2741 |    9 |   5 |       7 |
|   5 | flag Essence Spring      | Friary        | 4 Friars      |  141 |    2 |   7 |       1 |
|   6 | wood 8                   | Marketplace   | -             |  641 |    8 |   9 |       2 |
|   7 | gold 400                 | -             | -             | 2041 |   11 |  11 |       3 |

**Restless**

| Day | Pickups and mines        | Build           | Recruit        | Gold | Wood | Ore | Essence |
| --: | ------------------------ | --------------- | -------------- | ---: | ---: | --: | ------: |
|   1 | wood 7, gold 500         | Town Hall       | 15 Skeletons   | 4870 |   22 |   8 |       4 |
|   2 | gold 600, flag Sawmill   | Charnel Pit     | 9 Ghouls       | 4635 |   20 |   3 |       4 |
|   3 | essence 3, wood 6        | Iron Railings   | -              | 3635 |   14 |   3 |       7 |
|   4 | ore 4, chest (1000 gold) | Wailing Tower   | 6 Banshees     | 2875 |   12 |   2 |       7 |
|   5 | flag Essence Spring      | Marketplace     | -              | 3375 |   10 |   4 |       7 |
|   6 | wood 8                   | Funeral Parlour | 4 Gravecallers |  375 |   21 |   1 |       1 |
|   7 | gold 400                 | -               | -              | 1775 |   24 |   3 |       2 |

**Horde**

| Day | Pickups and mines        | Build        | Recruit          | Gold | Wood | Ore | Essence |
| --: | ------------------------ | ------------ | ---------------- | ---: | ---: | --: | ------: |
|   1 | wood 7, gold 500         | Town Hall    | 20 Goblins       | 4700 |   22 |   8 |       4 |
|   2 | gold 600, flag Sawmill   | Powder Shed  | 10 Bomb Chuckers | 4500 |   14 |   8 |       4 |
|   3 | essence 3, wood 6        | Stakes       | -                | 3500 |    8 |   8 |       7 |
|   4 | ore 4, chest (1000 gold) | Wolf Kennels | 8 Wolf Riders    | 2980 |    3 |  12 |       7 |
|   5 | flag Essence Spring      | Marketplace  | -                | 3480 |    1 |  14 |       7 |
|   6 | wood 8                   | Hex Hut      | 4 Boomshamans    | 1160 |    2 |  16 |       2 |
|   7 | gold 400                 | -            | -                | 2560 |    5 |  18 |       3 |

| Week 1                           |                    Realm |                                     Restless |                                 Horde |
| -------------------------------- | -----------------------: | -------------------------------------------: | ------------------------------------: |
| Gold in (start, income, pickups) |                   16,000 |                                       16,000 |                                16,000 |
| Spent on buildings               |                     9000 |                                         9000 |                                  8500 |
| Spent on creatures               |                     4959 |                                         5225 |                                  4940 |
| Army bought, fight value         |                     4308 |                                         4061 |                                  4194 |
| Binding resource                 | Gold (141 left on day 5) | Ore (the Funeral Parlour waits a day for it) | Wood (the Hex Hut waits a day for it) |

Findings:

- **Each faction binds on its own resource in week 1**, which is the
  intended tension: the Realm on gold, the Restless on ore, the Horde on
  wood. All three reach four dwellings and a Marketplace by day 6.
- The Restless path works only with the ore pit flagged by day 4; without
  it the Funeral Parlour slips to week 2 or needs 500 gold of bought ore.
- The Horde path works with exactly two wood piles by day 3, like the
  Lost World's. It ends the week with 18 ore it has little use for:
  selling is poor value, so the Marketplace matters less to it than
  the second sawmill.
- **A second hero in week 1 costs 2500 gold**, about one dwelling and its
  first stock. The Realm cannot afford it on this path; the Restless and
  the Horde can on day 5, when they are waiting for a resource, at the
  price of some tier 4 recruits on day 6. Its starting army (FV about 1800) is worth 1400 to 1700 gold of creatures, so more than half the fee
  comes back as troops.
- The Magic Guild 1 (1500 gold, 5 wood, 5 ore) fits on day 7 for the Realm
  and the Horde; the Restless are short of ore again.

### 8.3 When can the player field a tier 6 creature?

A greedy ledger (`tests/sim/ledger.ts`, recomputed for round 4's
prices): build the Town Hall, then the tier 6 chain in tree order, one
building a day as soon as it is affordable, no trading; from week 2 the
pickups of the section header arrive on the week's days 1 to 5.

| Scenario                                | Realm: Lodge, first Dragonslayer | Restless: Mausoleum, first Late King | Horde: Boss Tent, first Warboss |
| --------------------------------------- | -------------------------------- | ------------------------------------ | ------------------------------- |
| Rush: recruit in week 1 only, then save | day 12, **day 14**               | day 14, **day 15**                   | day 12, **day 13**              |
| Recruit everything affordable every day | day 20, **day 22**               | day 20, **day 22**                   | day 15, **day 18**              |
| Rush with no essence spring             | day 12, day 14                   | day 19, day 26                       | day 12, day 13                  |

With the prices the hand ledger used (before bzc.24) the same script gives day 13, 15 and 13 for the
rush, 22, 21 and 19 for recruiting everything, and reproduces 8.2 to the
gold piece. Its no-spring row is earlier than the old hand ledger's (day
27 and 34 for the Realm and the Restless) because it counts the weekly
essence crystals; without them the Realm and the Restless wait for a
bought or found essence.

Answer (before bead bzc.243; see the note above 8.2): **a tier 6
creature at the end of week 2 for a player who rushes, and in week 3 to 4
for one who keeps recruiting**, the same pace as the
Lost World's T-Rex (day 15). The Horde is a few days faster and does not
need the spring; the Restless depend on it most.

### 8.4 Steady state

- Full weekly recruitment costs about 9,000 gold for each faction. A City
  Hall (14,000 a week) covers it and saves towards the next building; a Town
  Hall alone (7000 a week) covers the first four tiers.
- One ore pit covers every faction's creature ore, and one essence spring (7
  a week) covers every faction's creatures (at most 1 essence a week):
  essence is now for dwellings, guilds and specials.
- Wood is spent on buildings only. Guilds, forts and Drills are the wood
  sinks: a v0.2 town takes 117 to 169 wood against the MVP town's 80.
- New gold sinks beside creatures: heroes (2500 each, up to 8), the fort
  and guild chains (10,000 and 5000 to 11,000), Drills and specials (7300
  to 9500), drill yards, curse lifting and artifact traders. A player with
  two towns still cannot buy everything by week 6, which is the point.

### 8.5 Adjustments

Changed from the MVP: the Palisade's follow-up (Stockade, +50% growth) is
replaced by a plain Fort 2 and Fort 3; growth bonuses move to the Keystone
Hall. The City Hall now also needs a Marketplace. Guild, Drill, special
and Keystone prices are new. No income, mine, pickup or marketplace number
changed. The generator guarantees of the MVP pass still hold and are still
needed: **one essence spring within 2 days, two or more wood piles within 1
day, and an ore pit within 1 day**.

### 8.6 The Lost World (MVP reference)

History: the MVP's Lost World, replaced by the rebuild of
[FACTION_LOST_WORLD.md](FACTION_LOST_WORLD.md) (beads bzc.212 and bzc.217;
its numbers are in sections 1, 3, 6.2 and 8.1 above). Kept for old saves
and the record.

| Bundle                                                           |  Gold | Wood | Ore | Essence |
| ---------------------------------------------------------------- | ----: | ---: | --: | ------: |
| Every building in the town                                       | 30000 |   80 |  44 |      13 |
| The T6 chain                                                     | 18000 |   55 |  27 |      10 |
| One full week of all six dwellings (14, 9, 7, 4, 2, 1 creatures) | 10230 |    0 |   8 |       6 |

Its week 1 path (Town Hall, Spitter Nest, Palisade, Raptor Pen, Spirit
Lodge, Marketplace) spends 14,030 of 16,000 gold and binds on gold and
wood; its first T-Rex arrives on day 15 with one essence spring.

## 9. Experience curve

The rule is [RULES_V2.md section 3.2](RULES_V2.md#32-experience-and-levels);
this section records why. Feats come every third level, so the curve sets
how many a hero drafts in a game; the target is level 14 to 15 and five
feats by the end of week 8.

**The table** (bead bzc.262). Total XP needed for level L:

```text
XP(L) = 100 x (L - 1) x (L + 20)
```

| Level |     XP |     | Level |     XP |     | Level |      XP |
| ----: | -----: | --- | ----: | -----: | --- | ----: | ------: |
|     2 |   2200 |     |     9 | 23,200 |     |    16 |  54,000 |
|     3 |   4600 |     |    10 | 27,000 |     |    17 |  59,200 |
|     4 |   7200 |     |    11 | 31,000 |     |    18 |  64,600 |
|     5 | 10,000 |     |    12 | 35,200 |     |    19 |  70,200 |
|     6 | 13,000 |     |    13 | 39,600 |     |    20 |  76,000 |
|     7 | 16,200 |     |    14 | 44,200 |     |    25 | 108,000 |
|     8 | 19,600 |     |    15 | 49,000 |     |    30 | 145,000 |

Level 2 costs 2200 and each level costs 200 XP more than the one before
(2400 for level 3, 2600 for level 4): the old formula's shape with every
level 1800 XP dearer (it is 100 x (L - 1) x (L + 2) + 1800 x (L - 1)).
There is no cap and no change of formula at any level.

### 9.1 Why it changed

The user (bead bzc.262): "the level progression is too fast. I'm getting
multiple level ups in the first 2 days. too much". The old table,
100 x (L - 1) x (L + 2), put level 2 at 400 XP and level 3 at 1000. Its
supply estimate (9.5) counted guards and took the chest as gold, but a
start's first two days also hold a chest and one or two Learning Stones,
and the guards near home pay about 450 XP each (600 with bead bzc.261's
stronger guards). Measured (9.2), the median start's main hero held about
3200 XP by day 2: level 5, four level-ups.

### 9.2 The supply, measured

`node tests/xp-supply.ts` measures it statically, with no battle and no
simulation, on every start of the seven named maps and of three random
seeds per size (S, SM, M, L, XL): 70 starts. From the start town a greedy
tour walks the map's own paths at a starting hero's 1500 movement points a
day and takes the nearest XP it may take:

- a guard (a neutral stack, a bank's or a guarded site's keepers) pays its
  creatures' HP, times 1.3 for bead bzc.261's stronger guards; it may be
  fought when its strength is at most 1.3 times a main hero's army at that
  time (BALANCE.md 19.1: about 4050 on day 1 with a first purchase, 5210 on
  day 4, 9576 on day 11), the ratio at which BALANCE.md 19.2 finds a class's
  own week winning;
- attrition (BALANCE.md 19.4): at most four fights a week, two by day 2;
- fixed XP: a chest taken as XP, a Learning Stone, a Sphinx's XP gift, the
  Sirens' Rock, a bank's, a box's or an event's XP prize;
- a guard's zone of control is a wall until the guard is beaten.

Weeks 4 and 8 leave out enemy heroes, towns and seer huts, so they are a
floor. P10 / median / p90 of the 70 starts:

| By         | Guard XP (x 1.3)         | Fixed XP (median, p90) | Total                    | Fights |
| ---------- | ------------------------ | ---------------------- | ------------------------ | -----: |
| Day 2      | 1227 / 1476 / 1658       | 1750, 3250             | 2076 / 3158 / 4852       |      2 |
| End week 1 | 2566 / 3002 / 3635       | 2750, 6000             | 4121 / 6058 / 9139       |      4 |
| End week 2 | 6000 / 6865 / 7982       | 4250, 8000             | 7812 / 10,733 / 14,746   |      8 |
| End week 4 | 12,969 / 14,872 / 17,490 | 6000, 10,750           | 16,379 / 21,205 / 27,409 |     16 |
| End week 8 | 29,753 / 33,342 / 40,340 | 8750, 15,500           | 36,829 / 42,822 / 53,704 |     32 |

- Fixed XP is more than half of the first week's supply: chests and
  Learning Stones lie near every home, and unevenly (a start in ten has
  twice the median's).
- The floors agree with the old estimate's later weeks times 1.3 (19,500
  by week 4 and 47,000 by week 8, enemy heroes and towns included).
- Re-measured on the maps of bead bzc.261 itself (`--guard-scale 1`): its
  stronger mine and treasure guards wait longer for an army big enough, so
  the first week has fewer fights (median 3) and less XP (p10 / median /
  p90 1544 / 2578 / 4408 by day 2, 2092 / 4556 / 7302 by week 1), and the
  later weeks pay a little more (11,114 by week 2, 23,119 by week 4 and
  48,717 by week 8, medians). On this table: levels 1 / 2 / 2 by day 2 (6
  of the 70 starts take two), 1 / 2 / 4 by week 1 (level 3 early in week
  2), 4 / 5 / 6 by week 2, 7 / 8 / 10 by week 4 and 13 / 14 / 16 by week 8.

### 9.3 Fixed XP stays

The chest (750 XP), the Learning Stone (1000), the Sphinx (2500), the
belfries, sealed boxes, seer huts, sea sites and the named maps' events
keep their XP, and an XP is still worth 1.3 gold in a prize's value. A
chest is now about a third of an early level (2200-2600), not nearly two.

Doubling every fixed amount with the curve (and halving an XP's value, so
no prize moved) was measured too, with 100 x (L - 1) x (L + 25) for the
same median pace: a chest would be about half an early level, but the
uneven fixed XP near home would decide the first days. A tour that takes
every chest as XP and every Learning Stone takes two levels by day 2 on 27
of the 70 starts that way, against 9 on this table, so the user's "too
much" decided it.

### 9.4 The pace

Levels of the 70 starts' main heroes, p10 / median / p90:

| End of | Old curve    | New curve                                           | Target               | Feats (median) |
| ------ | ------------ | --------------------------------------------------- | -------------------- | -------------: |
| Day 2  | 4 / 5 / 6    | 1 / 2 / 3                                           | at most one level-up |              0 |
| Week 1 | 6 / 7 / 9    | 2 / 3 / 4                                           | about 3              |              1 |
| Week 2 | 8 / 9 / 11   | 4 / 5 / 6                                           | 5-6                  |              1 |
| Week 4 | 12 / 14 / 16 | 7 / 8 / 10 (about 9 with enemy heroes and towns)    | about 10             |              2 |
| Week 8 | 18 / 20 / 22 | 12 / 13 / 15 (about 15 with enemy heroes and towns) | 14-15                |              4 |

- The median start takes one level by day 2 and its first feat (level 3)
  at the end of week 1. A tour that takes every chest as XP and every
  Learning Stone still takes two levels by day 2 on 9 of the 70 starts,
  those with two or three Learning Stones and a chest within two days; on
  the old curve every start took two or more and 46 of them four or more.
- The Command's second step (C = 2 at level 5) comes in week 2 as before;
  the Library (level 8) in week 4 instead of week 2; seer huts' level
  quests (5 to 8) and quest gates (level 6) in weeks 2 to 4.
- A hired hero starts at level 1 with no XP: level 2 is a chest and a
  Learning Stone and a fight, or four early fights. A prisoner is raised to
  its level (3, 5 or 7) on this curve.
- The adventure AI reads levels, not XP (a main hero below level 10 with
  4000 gold takes a chest as XP); it is unchanged.
- The battle harness's week N heroes (tests/sim/attrition.ts `WEEK_LEVEL`:
  levels 2, 5, 7, 10, 12, and 14 for week 6) assume the old pace; on this
  curve the middle of weeks 1-6 is about levels 2, 4, 6, 8, 9 and 11.
- If the supply moves (guard strength, map density), re-measure with
  tests/xp-supply.ts: the 20 sets the early levels, the 100 the late ones.

### 9.5 Before bead bzc.262

The v0.2 table, 100 x (L - 1) x (L + 2), replaced the MVP table of
GAME_DESIGN 6.1, which did not fit feats. It was sized on an estimate of
about 1800 XP in week 1 (four guards near home of about 450 XP each, the
chest taken as gold), 4800 by week 2, 15,000 by week 4 and 36,000 by week
8, for level 4 at the end of week 1, 11 at week 4 and 18 at week 8. Bead
bzc.250 re-checked the guards' XP under attrition (BALANCE.md 19.4). The
estimate left out the Learning Stones and the chest's XP near home, which
the measurement of 9.2 counts.

## 10. Changes

| Change                                                                                                                           | Why                                                                                                     |
| -------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------- |
| Hall incomes are totals that replace each other; no income on day 1; mines pay from the day after flagging                       | MVP brief left them unstated                                                                            |
| Resource-to-resource trades go through gold at the listed rates                                                                  | "Trade resources at fixed rates" gave only gold rates                                                   |
| Start-region generator targets for mines and pickups                                                                             | The sanity passes depend on them                                                                        |
| Pickup amounts shown on hover before collection                                                                                  | Deterministic pillar: no hidden numbers                                                                 |
| v0.2: halls, forts, the Marketplace, Silo and guilds cost the same in every faction                                              | "Normalised across factions": a faction's lean shows in its dwellings, Drills and creatures only        |
| v0.2: forts are three plain levels; no growth building below the Keystone Hall                                                   | RULES_V2 5.5 and the taxonomy; growth bonuses are the Keystone's prize                                  |
| v0.2: the City Hall needs a Marketplace as well as Fort 1                                                                        | Gives the cheapest building a place in every opening                                                    |
| v0.2: guild levels cost 0, 1, 2, 4, 6 essence                                                                                    | Essence is the magic resource; a level 5 guild is a 13-essence project                                  |
| v0.2: Drills are per-player flags, sold on the map at twice the gold                                                             | No drilled and undrilled stacks to track; a captured or lost town cannot split an army's abilities      |
| v0.2: the Keystone Hall gives +2000 gold, +50% growth and one faction power, and costs only the Keystone                         | The grail building of the taxonomy (7.3)                                                                |
| v0.2: the XP table becomes 100 x (L - 1) x (L + 2)                                                                               | Section 9; the rule is in RULES_V2 3.2 and GAME_DESIGN 6.1 points to it                                 |
| v0.2 round 2 (bzc.36): Goblin 38, Vampire 1200, Late King 3000, Dragonslayer 4000; 8.2 and 8.3 recomputed by tests/sim/ledger.ts | Simulated battles ([BALANCE.md](BALANCE.md) section 8); the ledgers had kept the pre-bzc.24 prices      |
| bzc.243: tier 4-6 dwellings at Heroes prices (about 5000, 12,000 and 25,000 gold; the tier 6 with 15-20 essence)                 | The tier 6 came in week 2; the user's call is not before week 4-5 ([BALANCE.md](BALANCE.md) section 14) |
| bzc.262: the XP table becomes 100 x (L - 1) x (L + 20); fixed XP amounts stay                                                    | "Multiple level ups in the first 2 days"; section 9 measures the supply                                 |
