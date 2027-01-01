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

| Pickup           | Amount                                   | Start region target              |
| ---------------- | ---------------------------------------- | -------------------------------- |
| Wood pile        | 5-10 wood                                | 3-4 within 1 day of the town     |
| Ore pile         | 3-6 ore                                  | 1-2 within 1 day                 |
| Essence crystals | 2-4 essence                              | 1 within 1 day, more further out |
| Gold pile        | 300-800 gold, in steps of 100            | 2-3 within 1 day                 |
| Treasure chest   | The player chooses: 1000 gold or 1000 XP | 1 within 1 day                   |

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
| Magic Guild 2 | 1500 gold, 5 wood, 5 ore, 1 essence   | Magic Guild 1                  | Three tier 2 spells                                         |
| Magic Guild 3 | 2000 gold, 5 wood, 5 ore, 2 essence   | Magic Guild 2                  | Three tier 3 spells; lifts curses for 2000 gold             |
| Magic Guild 4 | 2500 gold, 10 wood, 10 ore, 4 essence | Magic Guild 3, City Hall       | Two tier 4 spells                                           |
| Magic Guild 5 | 3500 gold, 10 wood, 10 ore, 6 essence | Magic Guild 4                  | Two tier 5 spells                                           |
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
440 to 470 and the Triceratops 1310 to 1450. Bead bzc.323.5 gave the
Gingerbread Man and the Sugarplum more to do and changed them from 44 to 48
and from 470 to 500.

| Tier | Realm                          | Restless                    | Horde                         | Candy                               | Deepforge                        | Lost World              |
| ---: | ------------------------------ | --------------------------- | ----------------------------- | ----------------------------------- | -------------------------------- | ----------------------- |
|    1 | Squire 42 (0.53)               | Skeleton 40 (0.53)          | Goblin 30 (0.50)              | Gingerbread Man 50 (0.67)           | Tinker 44 (0.56)                 | Caveman 44 (0.63)       |
|    2 | Longbowman 115 (0.88)          | Ghoul 115 (1.01)            | Bomb Chucker 100 (0.77)       | Peppermint Archer 115 (0.88)        | Rivet Gunner 115 (0.94)          | Spitter 125 (0.92)      |
|    3 | Man-at-Arms 200 (1.00)         | Banshee 220 (1.20)          | Wolf Rider 200 (1.40)         | Taffy Wrangler 230 (1.64)           | Gyrocopter 220 (1.45)            | Raptor 250 (1.81)       |
|    4 | Friar 450 (1.18)               | Gravecaller 440 (1.17)      | Boomshaman 470 (1.44)         | Sugarplum 600 (1.41)                | Mortar 470 (1.09)                | Shaman 470 (1.24)       |
|    5 | Knight 1000 (1.28)             | Vampire 1100 (1.57)         | Ogre 1300 (1.43)              | Gummy Bear 1350 (1.65)              | Steam Tank 1200 + 2 o (1.06)     | Triceratops 1450 (1.65) |
|    6 | Dragonslayer 3000 + 2 e (1.27) | Late King 1900 + 1 e (1.29) | Orc Warboss 3000 + 2 o (1.43) | Rock Candy Dragon 5000 + 3 e (1.39) | Ironclad 2600 + 3 o + 1 e (1.23) | T-Rex 6000 + 4 e (1.55) |

| Per week, all six dwellings |  Realm | Restless |  Horde |  Candy | Deepforge | Lost World |
| --------------------------- | -----: | -------: | -----: | -----: | --------: | ---------: |
| Fight value                 |   9152 |     8574 |   8860 |   8416 |      8816 |       8384 |
| Gold                        |   9823 |     9985 | 10,680 | 10,995 |      9471 |     11,271 |
| Gold-equivalent of all      | 10,623 |   10,585 | 10,980 | 11,595 |    10,771 |     12,071 |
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

**The table** (bead bzc.294). Total XP needed for level L:

```text
XP(1) = 0
XP(L) = 100 x (L - 1) x (L + 20) - 1200   for L >= 2
```

| Level |      XP | This level costs | XP before bzc.294 | It cost |
| ----: | ------: | ---------------: | ----------------: | ------: |
|     2 |    1000 |             1000 |              2200 |    2200 |
|     3 |    3400 |             2400 |              4600 |    2400 |
|     4 |    6000 |             2600 |              7200 |    2600 |
|     5 |    8800 |             2800 |            10,000 |    2800 |
|     6 |  11,800 |             3000 |            13,000 |    3000 |
|     7 |  15,000 |             3200 |            16,200 |    3200 |
|     8 |  18,400 |             3400 |            19,600 |    3400 |
|     9 |  22,000 |             3600 |            23,200 |    3600 |
|    10 |  25,800 |             3800 |            27,000 |    3800 |
|    11 |  29,800 |             4000 |            31,000 |    4000 |
|    12 |  34,000 |             4200 |            35,200 |    4200 |
|    13 |  38,400 |             4400 |            39,600 |    4400 |
|    14 |  43,000 |             4600 |            44,200 |    4600 |
|    15 |  47,800 |             4800 |            49,000 |    4800 |
|    16 |  52,800 |             5000 |            54,000 |    5000 |
|    17 |  58,000 |             5200 |            59,200 |    5200 |
|    18 |  63,400 |             5400 |            64,600 |    5400 |
|    19 |  69,000 |             5600 |            70,200 |    5600 |
|    20 |  74,800 |             5800 |            76,000 |    5800 |
|    25 | 106,800 |             6800 |           108,000 |    6800 |
|    30 | 143,800 |             7800 |           145,000 |    7800 |

Level 2 costs 1000, exactly a treasure chest taken as experience; level 3
costs 2400 and each later level 200 XP more than the one before. It is bead
bzc.262's table with 1200 XP off the first level, and every later level
costs what it did. There is no cap and no other change of formula.

### 9.1 Why it changed, twice

Bead bzc.294, the user: "level progression should be such that collecting
the first chest and taking exp should level you up 1 level. Then it gets
gradually slower but I feel that first level up took too long. Maybe the
exp from a chest was too low too". Under bead bzc.262's table level 2 was
2200 XP, three chests of 750. Now the chest gives 1000 XP and level 2 costs
1000; three chests (3000) stay at level 2, and the later levels keep their
costs. Rejected: 200 x (L - 1) x (L + 3) (1000, 2400, 4200, ...), because
its cheap third level gave two or more level-ups by day 2 on 51 of the 70
starts of 9.2 (23 on this table), the complaint of bead bzc.262.

Before that, bead bzc.262, the user: "the level progression is too fast.
I'm getting multiple level ups in the first 2 days. too much". The old table,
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
- That table is bead bzc.262's, before bead bzc.261's stronger guards were
  on the maps. Re-measured on today's maps and chests (bead bzc.294,
  `--guard-scale 1`), the numbers the pace of 9.4 is read from:

| By         | Guard XP                 | Fixed XP (median, p90) | Total                    | Fights |
| ---------- | ------------------------ | ---------------------- | ------------------------ | -----: |
| Day 2      | 476 / 948 / 1200         | 2000, 4000             | 1858 / 3013 / 5089       |      2 |
| End week 1 | 858 / 1950 / 2488        | 3000, 6500             | 2342 / 5089 / 8145       |      3 |
| End week 2 | 5793 / 7190 / 8694       | 5000, 10,500           | 8504 / 11,724 / 16,881   |      8 |
| End week 4 | 15,104 / 16,864 / 19,107 | 6000, 12,500           | 19,654 / 24,036 / 31,519 |     16 |
| End week 8 | 34,975 / 39,393 / 46,961 | 10,000, 21,000         | 42,509 / 50,156 / 64,247 |     32 |

### 9.3 Fixed XP

Bead bzc.294 raised the chests alone, to an XP for each gold offered: the
treasure chest 1000 (was 750), the rich one of rings 2-3 2000 (was 1500)
and the Sea Chest 1500 (was 1000). The Learning Stone (1000), the Castaway
(1000), the Sirens' Rock (2000), the Sphinx (2500), the belfries, sealed
boxes, seer huts and the named maps' events keep their XP, and an XP is
still worth 1.3 gold in a prize's value. A chest's value on the map stays
its gold, so no guard or placement moved.

What bead bzc.262 tried, on its own curve: doubling every fixed amount
with the curve (and halving an XP's value, so no prize moved) was measured too, with 100 x (L - 1) x (L + 25) for the
same median pace: a chest would be about half an early level, but the
uneven fixed XP near home would decide the first days. A tour that takes
every chest as XP and every Learning Stone takes two levels by day 2 on 27
of the 70 starts that way, against 9 on its own table, so the user's "too
much" decided it.

### 9.4 The pace

Levels of the 70 starts' main heroes, p10 / median / p90, on the supply
measured on today's maps (9.2). "Guards only" takes every chest as gold and
visits nothing that gives XP; "everything" takes every chest as XP and
every Learning Stone, Sphinx and prize on the way. A player is between.

| End of | Before bzc.294, everything | Guards only  | Everything   | Feats (median) |
| ------ | -------------------------- | ------------ | ------------ | -------------: |
| Day 2  | 1 / 2 / 2                  | 1 / 1 / 2    | 2 / 2 / 3    |              0 |
| Week 1 | 1 / 2 / 4                  | 1 / 2 / 2    | 2 / 3 / 4    |            0-1 |
| Week 2 | 4 / 5 / 6                  | 3 / 4 / 4    | 4 / 5 / 7    |              1 |
| Week 4 | 7 / 8 / 10                 | 7 / 7 / 8    | 8 / 9 / 11   |            2-3 |
| Week 8 | 13 / 14 / 16               | 12 / 13 / 14 | 13 / 15 / 18 |            4-5 |

- One chest as XP and the median start's two fights by day 2 (1000 + 948)
  is level 2: one level-up. With at most 1000 fixed XP, none of the 70
  starts reaches level 3 by day 2.
- A tour that takes everything has one level-up by day 2 on 45 of the 70
  starts, two on 21, three on 2 and none on 2. Two or more need Learning
  Stones or other fixed XP besides the chest and the fights.
- The Command's second step (C = 2 at level 5) comes in week 2 as before;
  the Library (level 8) in weeks 3 to 4; seer huts' level quests (5 to 8)
  and quest gates (level 6) in weeks 2 to 4.
- A hired hero starts at level 1 with no XP: level 2 is a chest, a Learning
  Stone or two early fights. A prisoner is raised to its level (3, 5 or 7)
  on this curve.
- The adventure AI reads levels, not XP (a main hero below level 10 with
  4000 gold takes a chest as XP); it is unchanged.
- An XP bonus (a skill's or an artifact's percentage) applies to a chest
  too: one chest of any kind still stops at level 2 (a rich one with +20%
  is 2400), but three ordinary ones with +20% are 3600, level 3.
- A saved hero keeps its level and its XP. One whose XP passes a level on
  this curve gets it with its next XP (at most one level that way), with
  its choices. Chests on a saved map keep the amounts they were saved with.
- The battle harness's week N heroes (tests/sim/attrition.ts `WEEK_LEVEL`:
  levels 2, 5, 7, 10, 12, and 14 for week 6) are within about two levels
  of this pace.
- If the supply moves (guard strength, map density), re-measure with
  tests/xp-supply.ts, which prints the levels too.

### 9.5 Before bead bzc.262

The v0.2 table, 100 x (L - 1) x (L + 2), replaced the MVP table of
GAME_DESIGN 6.1, which did not fit feats. It was sized on an estimate of
about 1800 XP in week 1 (four guards near home of about 450 XP each, the
chest taken as gold), 4800 by week 2, 15,000 by week 4 and 36,000 by week
8, for level 4 at the end of week 1, 11 at week 4 and 18 at week 8. Bead
bzc.250 re-checked the guards' XP under attrition (BALANCE.md 19.4). The
estimate left out the Learning Stones and the chest's XP near home, which
the measurement of 9.2 counts.

### 9.6 The first fights (beads bzc.321.5 and bzc.325.4)

Bead bzc.321.5 put two small fights by nearly every start
(MAP_COMPOSITION.md 20). Both together paid 741 XP (median of the starts that have both; p10 610, p90 1043,
most 1155): alone they rarely reach level 2 (1000 XP). The supply of 9.2,
measured the same way (`--guard-scale 1`) right before and after, p10 /
median / p90:

| By         | Guard XP before          | Guard XP now             | Total before             | Total now                |
| ---------- | ------------------------ | ------------------------ | ------------------------ | ------------------------ |
| Day 2      | 480 / 947 / 1200         | 710 / 917 / 1043         | 1903 / 2976 / 5016       | 1741 / 2908 / 4654       |
| End week 1 | 858 / 1793 / 2518        | 1432 / 1809 / 2200       | 2146 / 4886 / 8145       | 2834 / 4753 / 8234       |
| End week 2 | 5793 / 7269 / 8694       | 4700 / 6190 / 7477       | 8667 / 11,661 / 16,881   | 7261 / 9940 / 16,697     |
| End week 4 | 14,617 / 16,956 / 19,349 | 12,497 / 15,538 / 18,350 | 19,654 / 24,036 / 31,661 | 16,726 / 21,746 / 29,818 |

The first week's median does not move, since the tour already took its capped
number of fights; the poorest starts gain. Median levels hold on day 2 (2) and
at the ends of weeks 1 (3) and 2 (5), and fall by one at the end of week 4 (9
to 8). The later drop has two likely causes, not separated: the tour spends
capped fights on the small guards, and other creatures of the same strength
hold less health.

Bead bzc.325.4 made them three, over gold, a chest and a trinket. Measured the
same way right before and after, p10 / median / p90:

| By         | Guard XP before          | Guard XP now             | Total before             | Total now                |
| ---------- | ------------------------ | ------------------------ | ------------------------ | ------------------------ |
| Day 2      | 710 / 917 / 1043         | 678 / 856 / 1080         | 1741 / 2908 / 4654       | 1934 / 3006 / 4823       |
| End week 1 | 1432 / 1809 / 2200       | 1523 / 1861 / 2172       | 2834 / 4753 / 8234       | 3512 / 5482 / 9023       |
| End week 2 | 4700 / 6190 / 7477       | 4687 / 5861 / 7206       | 7261 / 9940 / 16,697     | 7517 / 10,337 / 16,935   |
| End week 4 | 12,497 / 15,538 / 18,350 | 12,646 / 14,584 / 17,648 | 16,726 / 21,746 / 29,818 | 17,565 / 21,613 / 30,762 |

The guarded chest lifts the first week, most for the poorest starts: 65 of the
70 end it at level 3 or more, 55 before. The median levels stay (2, 3, 5 and 8
at day 2 and weeks 1, 2 and 4). Against the supply before bead bzc.321.5 the
total is 11% lower at the end of week 2 and 10% lower at the end of week 4.
Decision (bead bzc.321.20): the later weeks' XP stays as it is. The only
median level this costs is one at week 4, a fair price for a first week of
fights that can be won.

Bead bzc.325.5 sizes the three to the faction that plays there
(MAP_COMPOSITION.md 20.8), when a game starts, so the tables above, measured on
maps, do not show it. The three together pay about 2000 XP, 1300 before (median
of 20 starts of Small+ games); for the undead about 1100. Level 2 (1000 XP)
comes with the second fight.

## 10. Changes

| Change                                                                                                                                       | Why                                                                                                     |
| -------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------- |
| Hall incomes are totals that replace each other; no income on day 1; mines pay from the day after flagging                                   | MVP brief left them unstated                                                                            |
| Resource-to-resource trades go through gold at the listed rates                                                                              | "Trade resources at fixed rates" gave only gold rates                                                   |
| Start-region generator targets for mines and pickups                                                                                         | The sanity passes depend on them                                                                        |
| Pickup amounts shown on hover before collection                                                                                              | Deterministic pillar: no hidden numbers                                                                 |
| v0.2: halls, forts, the Marketplace, Silo and guilds cost the same in every faction                                                          | "Normalised across factions": a faction's lean shows in its dwellings, Drills and creatures only        |
| v0.2: forts are three plain levels; no growth building below the Keystone Hall                                                               | RULES_V2 5.5 and the taxonomy; growth bonuses are the Keystone's prize                                  |
| v0.2: the City Hall needs a Marketplace as well as Fort 1                                                                                    | Gives the cheapest building a place in every opening                                                    |
| v0.2: guild levels cost 0, 1, 2, 4, 6 essence                                                                                                | Essence is the magic resource; a level 5 guild is a 13-essence project                                  |
| v0.2: Drills are per-player flags, sold on the map at twice the gold                                                                         | No drilled and undrilled stacks to track; a captured or lost town cannot split an army's abilities      |
| v0.2: the Keystone Hall gives +2000 gold, +50% growth and one faction power, and costs only the Keystone                                     | The grail building of the taxonomy (7.3)                                                                |
| v0.2: the XP table becomes 100 x (L - 1) x (L + 2)                                                                                           | Section 9; the rule is in RULES_V2 3.2 and GAME_DESIGN 6.1 points to it                                 |
| v0.2 round 2 (bzc.36): Goblin 38, Vampire 1200, Late King 3000, Dragonslayer 4000; 8.2 and 8.3 recomputed by tests/sim/ledger.ts             | Simulated battles ([BALANCE.md](BALANCE.md) section 8); the ledgers had kept the pre-bzc.24 prices      |
| bzc.243: tier 4-6 dwellings at Heroes prices (about 5000, 12,000 and 25,000 gold; the tier 6 with 15-20 essence)                             | The tier 6 came in week 2; the user's call is not before week 4-5 ([BALANCE.md](BALANCE.md) section 14) |
| bzc.262: the XP table becomes 100 x (L - 1) x (L + 20); fixed XP amounts stay                                                                | "Multiple level ups in the first 2 days"; section 9 measures the supply                                 |
| bzc.294: the XP table becomes 100 x (L - 1) x (L + 20) - 1200 from level 2; chests give an XP for each gold: 1000, rich 2000, Sea Chest 1500 | The first chest taken as experience is the first level (section 9.1)                                    |
