# Naval layer: ships, sea battles, sea guardians and sea sites

Status: design for v0.2 (bead `border_marches-bzc.148`, 2026-11-27).
Implementation beads follow from section 14; bead 1's API (ships and sea
movement, bzc.149) is section 16, bead 2's (the town harbour, bzc.150)
section 17.

The user: "Design naval stuff. getting on / off ships, naval combat, a bunch
of sea specific guardians and buildings and resources, some spells and
abilities. add it all".

This document adds a sea to the adventure map and a deck to the battle
field. It is written in the terms of [RULES_V2.md](RULES_V2.md), which
governs; it bends a few numbered rules and says which (section 2.9). Sister
documents: [GAME_DESIGN.md](GAME_DESIGN.md) (movement 7.1, zones of control
7.2, guards 8), [CONTENT_CREATURES.md](CONTENT_CREATURES.md),
[CONTENT_SPELLS.md](CONTENT_SPELLS.md),
[CONTENT_ARTIFACTS.md](CONTENT_ARTIFACTS.md),
[CONTENT_HEROES.md](CONTENT_HEROES.md),
[CONTENT_MAP_OBJECTS.md](CONTENT_MAP_OBJECTS.md), [ECONOMY.md](ECONOMY.md),
[MAP_COMPOSITION.md](MAP_COMPOSITION.md) and [AI.md](AI.md).

## 1. Scope

Heroes-inspired, not copied: a hero buys or finds a ship, sails it with its
own movement budget, lands on a shore, and fights at sea on a deck with
water between the two sides. Sea guardians swim; pirates swing across.

| In                                                                                  | Out (and why)                                                                                   |
| ----------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------- |
| One kind of ship; shipyards in coastal towns and on coasts; moored boats on the map | Ship classes, cargo, crew upgrades: one ship keeps the state small and the art to three sprites |
| Boarding, sailing, landing, capturing and sinking ships                             | Several heroes on one ship: one hero per cell (RULES_V2 5.1) stays true at sea                  |
| Battles on a deck, in open water, at a pier and on a beach (four layouts)           | Ship-to-ship gunnery on the adventure map: every fight is a hex battle                          |
| Eight sea guardians and one summoned crab; three existing strays learn to swim      | A naval faction: a later bead if the user wants one                                             |
| Twenty sea and coastal objects; three shared harbour buildings for every town       | A new resource: pearls, coral, driftwood and fish pay the four existing resources (section 6)   |
| Four adventure spells, one battle spell, a Journey skill, eight artifacts           | Flying heroes: the game has no flight on the map; Lily Road and ferries are its water crossings |
| Water modes for the generator: None, Coast, Inland Sea, Islands; a named naval map  | Tides that change the map, frozen seas, sea towns                                               |

**No new noun or verb** (RULES_V2 1, law 1). The sea in battle is a
blocking ground kind with one exception named by an ability flag (section
3.1); the deck gun is a scheduled event like the fort tower; the beach
landing is a battle-start rule; Swing Across is Mist. Every condition used
already exists.

## 2. Ships on the adventure map

### 2.1 Terms

| Term                | Meaning                                                                                                                                                                         |
| ------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Sea**             | A body of water cells (4-connected, shallow and deep together) of at least `seaMin` cells: 60 on S, 80 on M and larger. Smaller water is a **lake** and stays scenery, as today |
| **Naval map**       | A map whose `map.naval` flag is true: the generator sets it when its water mode is not None and a sea exists (section 8). Old saves and maps without the flag are not naval     |
| **Shore cell**      | A passable land cell with a sea cell among its 8 neighbours                                                                                                                     |
| **Afloat / ashore** | A hero aboard a ship stands on a sea cell and is afloat; every other hero is ashore                                                                                             |
| **Ship**            | A state entry `{ id, x, y, owner }` on a sea cell, with at most one hero aboard. `owner` is a player index or `null`                                                            |
| **Moored ship**     | A ship with no hero aboard. It blocks its cell for other ships and is drawn with its sail furled                                                                                |
| **Dock**            | The sea cell where a shipyard puts the ships it builds                                                                                                                          |

On a map that is not naval nothing in this document applies: no ships, no
sea objects, no sea guards, and the naval spells, skill and artifacts are
never drawn (section 7.5).

### 2.2 Getting a ship

| Way                           | Rule                                                                                                                                                                                                                                                |
| ----------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Shipyard** (town building)  | A coastal town (one with a dock, below) may build a Shipyard. In it the player buys a ship for **1000 gold and 10 wood** (500 gold and 5 wood with an Admiralty). The ship appears on the town's dock, owned and moored. Only when the dock is free |
| **Shipwright** (map building) | A neutral 3x2 building on a coast (section 5.3). Visiting flags it. The flag holder buys ships there at the same price, with a hero on its entrance; the ship appears on its dock                                                                   |
| **Moored boats**              | The generator moors a few neutral boats on coasts (section 8.6). Any hero may board one                                                                                                                                                             |
| **Capture**                   | Boarding a moored ship of another player takes it (2.5); winning a battle against a hero afloat takes its ship (3.7)                                                                                                                                |
| **Call the Boat**             | The adventure spell brings one of the player's moored ships to the hero, or builds one for the shipyard price when the player has none (section 7.1)                                                                                                |

**Docks.** A town's dock is computed when the game starts, not by the
generator, so maps keep their bytes: the sea cell nearest the town's
entrance by walking distance, at most four steps from it, that has a shore
cell next to it. Ties go to the lowest cell index. A town with no such cell
is **landlocked**: its Shipyard is shown greyed with that word. A
Shipwright's dock is the sea cell in front of its entrance, fixed by the
generator.

A ship is not a building and not a recruit: the one-building-per-day limit
does not apply, the free dock does. There is no cap on ships per player.

### 2.3 Boarding and landing

**Boarding.** A hero ashore boards by stepping from a shore cell onto a
moored ship's cell (a straight or diagonal step, never cutting a blocked
corner):

1. The step costs 100, or 141 diagonally, from the hero's land points.
2. The points left are **converted** to
   `floor(left x seaMax / landMax)`, where `seaMax` and `landMax` are the
   hero's two daily maxima (2.4). The hero is now afloat with those points.
3. The ship's owner becomes the hero's player (a neutral or another
   player's moored ship is taken; 2.5).

**Landing.** A hero afloat lands by stepping onto a free passable shore
cell next to its ship:

1. Without Seafaring: the hero lands with **0 movement points**. Landing
   ends its walk for the day.
2. With Seafaring rank 1 or more: its sea points are converted to land
   points the other way round (`floor(left x landMax / seaMax)`) and the
   step costs the shore cell's ordinary land cost (GAME_DESIGN 7.1, with
   native terrain and Trailcraft).
3. The ship stays where it was, moored, still owned by the hero's player.

A landing cell must be free and not a stop cell of something else: a pickup
cannot be landed on (it is taken from the ship, 2.6), a building's entrance
can (the landing then visits it, as any walk onto an entrance does), and a
cell in a land guard's zone of control can (the landing stops there and the
guard attacks, as on land). A path may contain any number of boardings and
landings; the path preview draws an anchor on each boarding and a ring with
"lands: day ends" on each landing that ends the day.

### 2.4 Sailing

**Step costs.** A ship moves in 8 directions over sea cells.

| Step                            | Straight | Diagonal | Notes                                                                            |
| ------------------------------- | -------: | -------: | -------------------------------------------------------------------------------- |
| Sea (shallow or deep)           |      100 |      141 | The one cost at sea; no native terrain, no Trailcraft                            |
| Along a current (2.4)           |       50 |       71 | From a cell of a current to the next cell of it                                  |
| Against or across a current     |      100 |      141 | Currents only ever help                                                          |
| Lake, land, a moored ship       |        - |        - | Impassable to a ship (landing is a step off the ship, 2.3)                       |
| Diagonal between two land cells |        - |        - | Not allowed: a ship never squeezes between two diagonal coasts (GAME_DESIGN 7.1) |

**Sea movement points per day.** A hero afloat at the start of the day gets
sea points instead of land points:

```text
seaMax = floor(1500 x (100 + sea percentages) / 100) + sea flat bonuses
seaMax = min(3000, seaMax), minus any Borrowed Day debt
```

| Source                         | Bonus                                                        |
| ------------------------------ | ------------------------------------------------------------ |
| Seafaring rank 1 / 2 / 3       | +10% / +20% / +30%                                           |
| Captain's Tricorne, the Locket | +15% each                                                    |
| Lighthouse (town building)     | +300 for each of the player's heroes, once however many      |
| Lighthouse (map site, flagged) | +200 each, at most three counted (+600)                      |
| Fair Wind                      | +200 + 50 x Power now, at most 700, once a day (section 7.1) |

The ship carries the army, so the slowest creature's Speed does not matter
at sea, and land bonuses (Wayfaring, boots, Stables, Oasis) do not apply.
`landMax` keeps its RULES_V2 3.9 formula. Both maxima are computed at the
start of the day and fixed for it, so conversions are exact. Borrowed Day,
Saved Hour and every other "gain or lose points now" rule act on the points
the hero has in its current element.

**Currents.** A current is a line of sea cells with a direction: a list of
cells, each next to the one before it (straight or diagonal), stored on the
map (`map.currents`). A step from a cell of a current to the next one costs
50 (71 diagonally): a road at sea. Every other step, against it, across it,
on or off it, costs as usual, so currents only ever help. Paths, the reach
highlight and the computer heroes take them through those costs. On every
explored current cell the map draws a thin streak with a small chevron head
and a shorter ripple, drifting downstream as part of the water (code, no
sprite), each off the middle and in its own time so they form no row; with
animated terrain off or reduced motion they rest, the chevrons still pointing
the way. Hovering a current says which way it runs and
what it costs. Built in bead bzc.173 (section 24).

**Whirlpools** are sea teleports (section 5.6): a ship that enters one
comes out at its twin and the army's weakest stack loses half its
creatures, unless the hero has Seafaring rank 2.

### 2.5 Ownership, capture and sinking

| Event                                              | What happens to the ship                                                                |
| -------------------------------------------------- | --------------------------------------------------------------------------------------- |
| The hero lands                                     | The ship stays moored, owned by the hero's player                                       |
| Any hero boards a moored ship                      | It becomes that hero's player's (a neutral boat or an enemy's unattended ship is taken) |
| A hero afloat is defeated by a hero (any battle)   | The winner's player takes the ship: it stays on its cell, moored, flagged to the winner |
| A hero afloat is defeated by neutrals, or retreats | The ship sinks (it leaves the map)                                                      |
| A hero afloat is dismissed                         | The ship stays moored, owned by the player                                              |
| Scuttle                                            | An empty ship within reach sinks (section 7.1)                                          |
| The player is eliminated                           | Its moored ships become neutral                                                         |

A ship never fights on its own: a moored ship cannot be attacked, only
boarded or scuttled. Ships are seen like heroes: a ship on an explored cell
is drawn flying its owner's flag (RULES_V2 5.10; section 10.1), and a moored
ship remembers nothing about who last sailed it.

### 2.6 What a hero afloat can do

| Action                     | Afloat                                                                                                                                                     |
| -------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Visit a sea building       | Step onto its entrance (a sea cell), as on land (RULES_V2 5.6)                                                                                             |
| Take a pickup              | From any next cell, sea or land: a pickup on a sea cell blocks that cell for ships; a pickup on a shore cell can be taken from a ship beside it            |
| Fight a sea guard          | Step into its zone of control or click it (section 2.7)                                                                                                    |
| Attack across the shore    | A hero afloat may attack a neutral stack or an enemy hero on an adjacent land cell: a **beach landing** battle (3.2). It stays aboard whatever the outcome |
| Meet                       | Two heroes of one player on adjacent cells meet as on land (RULES_V2 5.3), afloat or ashore                                                                |
| Enter a town               | No: towns are entered from land. Land first                                                                                                                |
| Dig, recruit at a dwelling | Only at sea dwellings' entrances (Siren Grotto); no digging at sea                                                                                         |
| Cast adventure spells      | Any, within each spell's own requirement                                                                                                                   |

A hero ashore may attack a hero afloat, or a sea stack, on an adjacent sea
cell: a **pier** battle (3.2). So a ship moored beside a hostile coast is not
a safe harbour.

### 2.7 Zones of control by element

A neutral stack's zone of control (GAME_DESIGN 7.2) covers only the cells
next to it **of its own element**: a stack on a sea cell guards the sea
cells around it, a stack on land the land cells around it. So a ship sails
past a land guard on the beach, and a hero walks the shore past a serpent in
the shallows. Clicking a stack of the other element from next to it is an
attack across the shore (2.6). A pickup's own cell counts by its element
for the "fought for" rule of RULES_V2 5.6.

### 2.8 Sight and fog

At sea a hero sees the same disc as on land (RULES_V2 3.9, radius 6), plus
+2 with Seafaring rank 2 and +2 with the Brass Sextant, within the cap of 12. Water hides nothing: sea guards, sea objects, currents, whirlpools and
ships are drawn on every explored cell as they are now (RULES_V2 5.10).
A flagged map Lighthouse reveals a disc of radius 10 around itself when
visited.

### 2.9 Rules this layer bends

| Rule                                               | Change                                                                                                                                                          |
| -------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| GAME_DESIGN 7.1, water impassable                  | Impassable on foot; ships sail it (2.4); Lily Road crosses shallow water (7.1)                                                                                  |
| GAME_DESIGN 7.2, zone of control                   | Covers only cells of the stack's own element (2.7)                                                                                                              |
| GAME_DESIGN 7.2, "the hero is always the attacker" | Unchanged. Against a sea stack from land, or a land stack from a ship, the hero still attacks                                                                   |
| RULES_V2 1.5, blocking ground                      | A blocking kind may name one ability flag whose bearers enter it: `sea` lets `swimmer` stacks walk, stand and be pushed there (3.1)                             |
| RULES_V2 1.12, battleground                        | The defender's cell still decides, now with a layout: sea cell gives a deck, open water or pier; land cell beside an attacking ship gives a beach landing (3.2) |
| RULES_V2 3.9, movement points                      | A second daily maximum for heroes afloat (2.4) and the conversions of 2.3                                                                                       |
| RULES_V2 5.6, pickups and buildings                | Unchanged, applied at sea; buildings may have a sea entrance (5.1)                                                                                              |
| RULES_V2 8.3, "not in v0.2: boats"                 | Superseded by this document                                                                                                                                     |

## 3. Naval battles

### 3.1 The sea in battle and Swimmer

**Ground kind `sea`.** Class `blocking`, school none, no size, no clock,
with one exception: it does not block a stack whose creature has the
**Swimmer** flag. For a swimmer a sea hex is open ground; for every other
stack it is a rock. In exact terms:

- A walk, push or pull of a non-swimmer stops before a sea hex (as before a
  rock); a swimmer walks, is pushed and pulled through and onto sea hexes.
- A teleport (Mist, Rotors, Swing Across) and a summon need a free hex: a
  sea hex is free only to a swimmer or a summon of a swimming creature.
- A blocking feature is never replaced (RULES_V2 1.5), so nothing burns,
  grows or lies on the water: fire, brambles, mist and remains are refused
  there, and a swimmer that dies on a sea hex leaves no remains (it sinks).
- Area spells and abilities reach stacks on sea hexes like any other.
- Hexes are not features: a gangplank, a deck or a pier hex is simply a hex
  with no feature, drawn over the deck texture.

**Swimmer** (new glossary keyword, an ability flag as Turret's `pointBlank`
is): "It may walk into, through and stand on sea hexes." On a land field a
swimmer is an ordinary walker. Swimmers: the seven sea guardians below
except the Corsair, the summoned Hermit Crab, and three strays that already
live in water: the Bog Leech, the Deep-Sea Diver and the Lagoon Lurker.

### 3.2 Layouts

The battle field stays 15 x 11 with deployment in columns 0 and 14
(GAME_DESIGN 9.1). The defender's cell decides the layout (RULES_V2 1.12):

| Attacker | Defender                                                 | Layout                                                                       |
| -------- | -------------------------------------------------------- | ---------------------------------------------------------------------------- |
| Afloat   | Afloat (a hero), or a sea stack that is not all swimmers | **Deck to deck**                                                             |
| Afloat   | A sea stack of swimmers only                             | **Open water**                                                               |
| Ashore   | Afloat, or any sea stack                                 | **Pier**: deck to deck or open water with the attacker's half on land        |
| Afloat   | Ashore (a hero or a land stack)                          | **Beach landing**: the defender's land field with the Wet Landing rule (3.4) |
| Ashore   | Ashore                                                   | Land, unchanged                                                              |

A non-swimming sea stack is a pirate crew (Corsairs): it stands on its own
ship. A hero ashore attacking a hero in a coastal town is the town battle of
RULES_V2 5.5, unchanged.

**Deck to deck.** Columns 0-5 are the attacker's deck, 6-8 the sea, 9-14
the defender's deck. Three **gangplanks** cross the sea, one in each band of
rows {1, 2}, {4, 5, 6} and {8, 9}, the row chosen by the battle seed; a
gangplank is its row's three sea hexes left without the `sea` feature. Each
deck has one **mast** (ground kind `mast`, blocking, drawn tall) on a seeded
hex in columns 2-4 (attacker) or 10-12 (defender), rows 3-7, and 0-1
**crates** (rock, drawn as crates) elsewhere on the deck outside the
deployment column. The seeded MVP obstacles are not used.

```text
col  0 1 2 3 4 5 6 7 8 9 0 1 2 3 4
r0   A . . . . . ~ ~ ~ . . . . . D
r1   A . . . . . ~ ~ ~ . . . . . D
r2   A . . . . . = = = . . . . . D     = gangplank (band 1-2)
r3   A . . . . . ~ ~ ~ . . . . . D
r4   A . . M . . ~ ~ ~ . . . . . D     M mast
r5   A . . . . . = = = . . c . . D     = gangplank (band 4-6), c crate
r6   A . . . . . ~ ~ ~ . . M . . D
r7   A . c . . . ~ ~ ~ . . . . . D
r8   A . . . . . ~ ~ ~ . . . . . D
r9   A . . . . . = = = . . . . . D     = gangplank (band 8-9)
r10  A . . . . . ~ ~ ~ . . . . . D
```

**Open water.** Columns 0-4 are the attacker's deck with one mast and no
crates; columns 5-14 are sea, with 2-4 seeded **reefs** (rock, blocking for
all) in columns 6-12. The swimmers deploy in column 14 on the water.

```text
col  0 1 2 3 4 5 6 7 8 9 0 1 2 3 4
r0   A . . . . ~ ~ ~ ~ ~ ~ ~ ~ ~ D
r2   A . . . . ~ ~ R ~ ~ ~ ~ ~ ~ D     R reef
r5   A . M . . ~ ~ ~ ~ ~ ~ R ~ ~ D
r8   A . . . . ~ ~ ~ ~ R ~ ~ ~ ~ D
```

Non-swimmers on the deck wait for the swimmers to come aboard or to the
rail, shoot them, or step across nothing: this is "repel boarders". Every
sea guardian is a melee stack, so it must come to the rail to fight (section
4.4 keeps it that way), and the deck gun (3.3) works for the ship.

**Pier.** As deck to deck or open water, but the attacker's half (columns
0-5, or 0-4) is land: the attacker's cell's ground texture, no mast, 0-2
rocks. The gangplanks become jetties.

**Beach landing.** The defender's ordinary land field (its terrain, seeded
obstacles) with the Wet Landing battle-start rule (3.4) on the attacker.

### 3.3 Deck guns

Every side that fights from a ship has a **deck gun**: a scheduled event at
every round start from round 2, drawn on the timeline as a cannonball tile,
that deals **Harm 20 + 15 x the hero's Seafaring rank** (+20 with an
Admiralty, section 5.8) to the **strongest** enemy stack. It is the fort
tower of RULES_V2 5.5 in every way: a visible event, Harm (no Strike), and
it stops when its side holds no living stack.

| Side                                     | Deck gun                 |
| ---------------------------------------- | ------------------------ |
| A hero afloat (deck to deck, open water) | Yes                      |
| A pirate crew (Corsairs on their ship)   | Yes, Harm 40             |
| A hero ashore at a pier                  | No                       |
| A hero afloat in a beach landing         | No: the crew went ashore |
| Swimmers                                 | No                       |

The ship's own side's gun fires at the side's strongest enemy as the
selector reads it at the event (RULES_V2 0.2), and a Turned stack is an
enemy of the side it currently fights against, as everywhere.

### 3.4 Wet Landing

A **beach landing** adds one battle-start rule, resolved as visible steps
after the artifacts' rules and before Morale and Luck (RULES_V2 4.6):
**every attacking stack starts Drenched 25, clock 2**. It reuses Drenched
(Harm taken x 125%) and so meets its users: Soaked Powder, Chain Lightning
(the Rime Walrus's Cold Front was a third user until bead
`border_marches-bzc.190`). Seafaring rank 3
removes it.

### 3.5 Deployment and Vanguard

Deployment rows are unchanged. Vanguard's rearranging (CONTENT_HEROES 1)
may place a stack only on a hex it could stand on: a non-swimmer never on a
sea hex. Within those limits the columns of the rule are the same.

### 3.6 Retreat and the round limit

Retreat is unchanged (RULES_V2 1.12); a hero that retreats from a ship
loses its ship (2.5). The round limit is unchanged: after round 15 the side
with more fight value left wins. A guard that never reaches the deck would
therefore be a stalemate decided by fight value; the battle AI makes sea
guards advance (section 12) and every sea guardian is melee, so this is the
exception, not the play.

### 3.7 After a naval battle

| Result                                     | Adventure map                                                                                                              |
| ------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------- |
| Attacker afloat wins against a sea stack   | The stack is removed; the hero stays afloat on its cell                                                                    |
| Attacker afloat wins against a hero afloat | The defender leaves the map (RULES_V2 5.2); its ship stays moored on its cell, now the winner's player's (2.5)             |
| Attacker ashore wins at a pier             | As above: the beaten hero's ship becomes the winner's, moored; the winner stays ashore and may board it next               |
| Beach landing won                          | The land stack is removed or the hero leaves the map; the winner stays aboard and must still land to take a town or a mine |
| A hero afloat loses (any battle)           | The hero leaves the map; its ship sinks if the winner is neutral, otherwise goes to the winner's player                    |

### 3.8 Engine and rendering changes

| Area                               | Change                                                                                                                                                                                                                                                                                                                                                           |
| ---------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `battle/standard.ts`, ground kinds | `sea` (blocking, `passableFor: "swimmer"`), `mast` (blocking, its own art); crates and reefs are `rock` with a look hint                                                                                                                                                                                                                                         |
| Walk, push, pull, teleport, summon | One test, "may this stack occupy this hex", replaces "is this hex blocked" in the walk graph, push and pull lines, teleport and summon landing; the AI's move generator and threat map use the same test                                                                                                                                                         |
| `battle/setup.ts`                  | `BattleSetup.layout` (`land`, `deck`, `open-water`, `pier-deck` or `pier-water`; default `land`) places the features of 3.2 from the seed (`deriveSeed(seed, "battle-layout")`) instead of the MVP obstacles; `deckGuns` per side                                                                                                                                |
| Scheduled events                   | `naval:deck-gun` beside the fort tower's event                                                                                                                                                                                                                                                                                                                   |
| Battle-start rules                 | Wet Landing as a side rule in the setup, before Morale and Luck                                                                                                                                                                                                                                                                                                  |
| Creature data                      | `swimmer: true` flag; the eight guardians, the Hermit Crab and their abilities (section 4)                                                                                                                                                                                                                                                                       |
| `game/battle.ts`                   | Chooses the layout from the two cells and their heroes' ships; applies 3.7; result carries `shipTaken` / `shipSunk`                                                                                                                                                                                                                                              |
| Battle render (`render/battle`)    | Ground "deck" (a plank texture) under the whole field; sea hexes drawn as one water region with the map's water code (ripples, glints) and a rail along deck edges except at gangplanks; masts tall and row-sorted; a deck gun sprite at the back rail of each ship side; swimmers on sea hexes drawn with their lower fifth below a waterline and a ripple ring |
| Battle UI                          | The deck gun on the timeline (cannonball tile) and in the rehearsal like the tower; the layout's name on the field banner ("Deck to deck", "Open water", "Pier", "Beach landing")                                                                                                                                                                                |

## 4. Sea guardians

### 4.1 Stats

Stats are on the scale of GAME_DESIGN 8.1; FV by GAME_DESIGN 8.2 (computed
exactly). Every creature occupies one hex. Neutral guards have no hero and
no birthright.

| Creature           | Tier | Swimmer | HP  | Atk | Def | Dmg | Speed | Shots | FV   | Leaves  | Cannot bear       |
| ------------------ | ---- | ------- | --- | --- | --- | --- | ----- | ----- | ---- | ------- | ----------------- |
| **Jellyfish**      | 1    | yes     | 6   | 4   | 2   | 2   | 5     | -     | 45   | nothing | -                 |
| **Drowned Sailor** | 2    | yes     | 15  | 6   | 5   | 3   | 4     | -     | 104  | bones   | Heartened, Shaken |
| **Giant Crab**     | 2    | yes     | 16  | 5   | 9   | 3   | 4     | -     | 118  | corpse  | -                 |
| **Corsair**        | 3    | no      | 24  | 9   | 6   | 5   | 6     | -     | 192  | corpse  | -                 |
| **Siren**          | 3    | yes     | 20  | 8   | 5   | 5   | 6     | -     | 165  | corpse  | -                 |
| **Hammerhead**     | 4    | yes     | 50  | 13  | 7   | 10  | 7     | -     | 447  | corpse  | -                 |
| **Sea Serpent**    | 5    | yes     | 110 | 15  | 12  | 18  | 7     | -     | 1046 | corpse  | -                 |
| **Kraken**         | 6    | yes     | 260 | 19  | 17  | 42  | 5     | -     | 2926 | corpse  | -                 |

Reference points: Bog Leech 104 and Loan Shark 116 (tier 2), Rigger 223 and
Gumshoe 263 (tier 3), Lagoon Lurker 469 (tier 4), Rime Walrus 1061 (tier 5),
Beanstalk Giant 3429 (tier 6). The Sea Serpent (95 health, 877) and the
Kraken (170, 1729) grew with the deeper tiers of bead bzc.253
([BALANCE.md](BALANCE.md) section 17). The sea is fast (four guardians at Speed 6-7)
and soft-skinned except the crabs: the deck gun and the shooters on deck are
the ship's answer.

### 4.2 Abilities

One ability each, one sentence in the grammar.

| Creature           | Ability                | Rule                                                                                                                                | Kinds           |
| ------------------ | ---------------------- | ----------------------------------------------------------------------------------------------------------------------------------- | --------------- |
| **Jellyfish**      | **Stinging Bell**      | It starts each battle bearing Thorned of size equal to its count (at most 20), clockless.                                           | makes Thorned   |
| **Drowned Sailor** | **Dead Weight**        | Its melee Strike adds Slowed 1, clock 2.                                                                                            | makes Slowed    |
| **Giant Crab**     | **Carapace**           | Shots deal half damage to it (the Skeletons' Bony under a crab's name).                                                             | -               |
| **Corsair**        | **Swing Across**       | The Corsairs' walk is a teleport to any free hex within their Speed, as the Vampires' Mist.                                         | -               |
| **Siren**          | **Siren Song**         | Once per battle, instead of attacking, it pulls an enemy stack within 6 hexes 3 hexes toward itself and adds Mollified 30, clock 2. | makes Mollified |
| **Hammerhead**     | **Blood in the Water** | Its Strikes are x 150% against a stack whose count is below its count at deployment.                                                | -               |
| **Sea Serpent**    | **Coil**               | Its melee Strike adds Stuck, clock 2.                                                                                               | makes Stuck     |
| **Kraken**         | **Many Arms**          | After its melee Strike, it makes a special Strike at x 50% against every other enemy stack adjacent to it.                          | -               |

Notes, in the terms of RULES_V2:

- **Swing Across** is the Mist rule with the sea rule of 3.1: a sea hex is
  not free to a Corsair, so pirates leap from deck to deck over the water
  but never land in it. On land it is plain Mist: Corsairs are good guests.
- **Siren Song** is the Rigger's Tow with a Mollified rider. A pull stops
  before a sea hex for a non-swimmer, so a lured stack ends at its own
  rail, where the Siren and her friends meet it.
- **Blood in the Water** reads counts, never HP (RULES_V2 1.8 forbids only
  Harm that reads HP; a Strike condition on a visible count is the
  Lamplighter's shape). A stack revived to its deployment count is safe
  again.
- **Many Arms** makes `special` Strikes (not retaliated, once per action,
  RULES_V2 1.8); they trigger on-strike rules like any Strike. The Kraken is
  the sea's Beanstalk Giant: worst when surrounded.
- **Coil** adds a maker of Stuck outside the Candy Kingdom, and the Ship's
  Anchor (7.4) another.

### 4.3 The summoned Hermit Crab

| Creature        | Made by                 | HP  | Atk | Def | Dmg | Speed | FV  | Swimmer | Ability                 |
| --------------- | ----------------------- | --- | --- | --- | --- | ----- | --- | ------- | ----------------------- |
| **Hermit Crab** | Conch of the Deep (7.4) | 10  | 4   | 8   | 2   | 4     | 72  | yes     | **Carapace** (as above) |

Summoned: no remains, no XP, gone when the battle ends (RULES_V2 1.7).

### 4.4 Where they live

"Sea" means the cells of a sea (2.1); every sea guardian guards only sea
cells. Hire cost is FV x 1.5, rounded to 5 gold (CONTENT_CREATURES 3).

| Creature           | Terrain                           | Ring | Dwelling             | Weekly stock | Hire cost (gold) |
| ------------------ | --------------------------------- | ---- | -------------------- | ------------ | ---------------- |
| **Jellyfish**      | Sea                               | 0-1  | wild                 | -            | -                |
| **Drowned Sailor** | Sea                               | 0-2  | wild (Shipwreck)     | -            | -                |
| **Giant Crab**     | Sea                               | 0-2  | wild (Coral Grotto)  | -            | -                |
| **Corsair**        | Sea (as a pirate ship)            | 1-2  | Pirate Cove          | 3            | 290              |
| **Siren**          | Sea                               | 1-2  | Siren Grotto         | 3            | 250              |
| **Hammerhead**     | Sea                               | 1-3  | wild                 | -            | -                |
| **Sea Serpent**    | Sea                               | 2-3  | wild                 | -            | -                |
| **Kraken**         | Sea                               | 3    | wild (Kraken's Deep) | -            | -                |
| Bog Leech          | Jungle, Wasteland, Swamp, **Sea** | 0-2  | wild                 | -            | -                |
| Deep-Sea Diver     | Jungle, Wasteland, Swamp, **Sea** | 1-2  | wild                 | -            | -                |
| Lagoon Lurker      | Jungle, Wasteland, Swamp, **Sea** | 1-3  | wild                 | -            | -                |

- Sea guards are picked and sized exactly as land guards (GAME_DESIGN 8.3,
  CONTENT_MAP_OBJECTS 2): by the cell's terrain (Sea) and ring, a count of
  about 5-50, split into five or six battle stacks. Distance for the ring
  is the start's path cost, sailing included (a landing that ends the day
  counts as the rest of that day).
- **Pirate ships.** A Corsair guard is drawn as a pirate ship with its crew
  (one sprite). It is a non-swimming sea stack, so its battle is deck to
  deck with its deck gun (Harm 40). A pirate guard may be mixed with
  swimmers by the generator only as Corsairs plus Sirens (the pirates'
  sirens), still deck to deck.
- **Any creature that can hold water (bead bzc.184).** A sea guard takes
  any creature of its tier that swims without shooting, or the Corsairs
  ([MAP_COMPOSITION.md section 12](MAP_COMPOSITION.md#12-bead-bzc184-guards-drawn-from-every-creature));
  and these guardians may guard on land too.
- **Melee only.** No sea guardian has shots. A shooting swimmer would sit
  in the water out of a melee army's reach until the round limit (3.6).
  Future sea content keeps this rule; a swimmer with shots needs a design
  for the open-water stalemate first.

### 4.5 Admission rule

No new condition kind. The guardians and the naval artifacts add makers and
users to existing kinds (CONTENT_SPELLS 2.3 keeps the tally):

| Kind      | New makers                                                   | New users |
| --------- | ------------------------------------------------------------ | --------- |
| Thorned   | Jellyfish                                                    | -         |
| Slowed    | Drowned Sailor                                               | -         |
| Mollified | Siren                                                        | -         |
| Stuck     | Sea Serpent, Ship's Anchor (Wonder)                          | -         |
| Shielded  | Ship's Anchor                                                | -         |
| Fired Up  | Corsair's Cutlass (Wonder)                                   | -         |
| Hastened  | Corsair's Cutlass                                            | -         |
| Drenched  | Wet Landing (rule), The Drowned Man's Locket (cursed Wonder) | -         |

## 5. Sea and harbour objects

### 5.1 Conventions

As CONTENT_MAP_OBJECTS 1 and 2 (values in gold-equivalents, guard FV 60% of
value, free below 1500), with one addition: each object names where its
entrance is.

- **Sea**: the entrance is a sea cell, visited by a ship (2.6). Its other
  cells may be sea or a rock islet the generator makes for it.
- **Coastal**: the entrance is a shore cell, visited from land; the object
  stands with its back to the sea.
- Weight 0 in the land fill: sea objects are placed only by the sea fill of
  a naval map (section 8.6). A map that is not naval has none and is
  generated exactly as before.

### 5.2 Producers

| Object              | Entrance | Footprint | Visit rule                        | Reset | Reward              | Value | Weight |
| ------------------- | -------- | --------- | --------------------------------- | ----- | ------------------- | ----- | ------ |
| **Pearl Bed**       | Sea      | 2x2       | Visiting flags it (RULES_V2 5.6). | Flag  | +1 essence each day | 5000  | 2      |
| **Fishing Village** | Coastal  | 2x2       | Visiting flags it.                | Flag  | +500 gold each day  | 4000  | 3      |

### 5.3 Dwellings and services

| Object           | Entrance | Footprint | Visit rule                                                                                                                                    | Reset                                   | Reward             | Value          | Weight     |
| ---------------- | -------- | --------- | --------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------- | ------------------ | -------------- | ---------- |
| **Pirate Cove**  | Coastal  | 2x2       | A dwelling: visiting flags it; the flag holder hires Corsairs with a hero on its entrance. Corsairs keep watch beside it (an ordinary guard). | Stock 3, refilled on day 1 of each week | Corsairs, 290 each | 3000 (guarded) | 2          |
| **Siren Grotto** | Sea      | 2x2       | A dwelling, as above, for Sirens; hired from a ship on its entrance.                                                                          | Stock 3, refilled weekly                | Sirens, 250 each   | 3000 (guarded) | 2          |
| **Shipwright**   | Coastal  | 3x2       | Visiting flags it; the flag holder buys ships here (2.2) with a hero on its entrance; each ship appears on its dock.                          | Flag                                    | Ships for sale     | 1500           | rule (8.6) |

### 5.4 Visitable sites

| Object                  | Entrance | Footprint                  | Visit rule                                                                                                                                                                     | Reset                                  | Reward                         | Value | Weight     |
| ----------------------- | -------- | -------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | -------------------------------------- | ------------------------------ | ----- | ---------- |
| **Buoy**                | Sea      | 1x1                        | +1 Morale until the hero's next battle ends (the sea's Rally Camp).                                                                                                            | Each visit; does not stack with itself | +1 Morale                      | 300   | 5          |
| **Mermaid Rock**        | Sea      | 1x1                        | +1 Luck until the hero's next battle ends (the sea's Wishing Well).                                                                                                            | Each visit; does not stack with itself | +1 Luck                        | 300   | 4          |
| **Lighthouse**          | Sea      | 1x1 on a rock islet of 2x2 | Visiting flags it and reveals a disc of radius 10 around it; the flag holder's heroes afloat get +200 sea movement each day (at most three lighthouses count).                 | Flag                                   | +200 sea movement a day, sight | 1500  | rule (8.6) |
| **Sirens' Rock**        | Sea      | 2x2                        | Each hero once may listen: +2000 XP, and each stack of its army loses a tenth of its creatures, rounded down. The card shows the exact losses first; sailing on costs nothing. | Once per hero                          | XP for creatures               | 1500  | 2          |
| **Shrine of the Tides** | Sea      | 1x1                        | Each hero once: learns its seeded naval spell (one of the five of section 7) as a page if it can, otherwise as a scroll.                                                       | Once per hero                          | One sea spell                  | 1500  | 3          |
| **Ferry Landing**       | Coastal  | 1x1, in pairs              | A hero ashore that steps on it is carried to its twin across the water for 300 movement points (at least 300 needed); no ship needed. Both ends on land.                       | Each visit                             | Travel                         | 0     | rule (8.6) |

### 5.5 Banks

Bank sizes and guard sizing are CONTENT_MAP_OBJECTS 4's (small 2500,
medium 6500, large 15000; guard 60% of the prize, up to three stacks,
fighting as five).

| Object            | Entrance | Footprint | Visit rule                                                                                                                                                     | Reset    | Reward                                                                                                                  | Value               | Weight              |
| ----------------- | -------- | --------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------- | ----------------------------------------------------------------------------------------------------------------------- | ------------------- | ------------------- |
| **Shipwreck**     | Sea      | 2x2       | A bank: a battle against the drowned crew (small: Drowned Sailors and Jellyfish; medium: Drowned Sailors; large: Drowned Sailors and Hammerheads); open water. | One-time | Small: 2000 gold, 5 wood. Medium: a Trinket, 3500 gold, 10 wood. Large: a Wonder, a Trinket, 6000 gold, 20 wood         | 2500 / 6500 / 15000 | 4                   |
| **Coral Grotto**  | Sea      | 2x2       | A bank: a battle against the reef's keepers (small: Giant Crabs; medium: Giant Crabs and Sirens; large: Giant Crabs and a Sea Serpent or two); open water.     | One-time | Small: 3 essence, 5 ore, 250 gold. Medium: 6 essence, 10 ore, 2000 gold. Large: a Wonder, 12 essence, 20 ore, 1000 gold | 2500 / 6500 / 15000 | 3                   |
| **Kraken's Deep** | Sea      | 3x2       | A bank: a battle against the Kraken and its Hammerheads; open water.                                                                                           | One-time | A Marvel piece, a Wonder and 5000 gold                                                                                  | 16000               | rule: at most 1/map |

Pearls (essence) and coral (ore) are the grotto's; ship's timbers (wood) and
coin (gold) the wreck's. Every prize equals its value on the shared scale
(essence 500, ore 150, wood 100, a Trinket 2000, a Wonder 5000, a piece
6000), as the other banks.

### 5.6 Treasure and teleports

| Object                  | Entrance | Footprint     | Visit rule                                                                                                                                                                                                     | Reset      | Reward                                                     | Value       | Weight     |
| ----------------------- | -------- | ------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------- | ---------------------------------------------------------- | ----------- | ---------- |
| **Flotsam**             | Sea      | 1x1 pickup    | Taken from a next cell (RULES_V2 5.6); amounts seeded and shown on hover.                                                                                                                                      | One-time   | Mostly wood, some gold or ore, now and then 2 essence (28) | 400-1100    | 10         |
| **Sea Chest**           | Sea      | 1x1 pickup    | The hero chooses gold or XP; the rich chest of rings 2-3 holds a Trinket and 500 gold.                                                                                                                         | One-time   | 1500 gold or 1500 XP; or a Trinket and 500 gold            | 1500 / 2500 | 6          |
| **Castaway**            | Sea      | 1x1 pickup    | A raft with a survivor: a seeded stray stack worth FV 400-900 of a hireable stray joins if the army has room (otherwise the hero takes 1000 XP instead).                                                       | One-time   | Strays, or 1000 XP                                         | 1500        | 3          |
| **Message in a Bottle** | Sea      | 1x1 pickup    | Marks on the map the 5x5 area of one seeded buried cache, or the cell of a Marvel piece if none is left (the Roadside Inn's rumour, free).                                                                     | One-time   | A rumour                                                   | 500         | 3          |
| **Moored Boat**         | Sea      | 1x1           | An empty neutral ship (2.2); becomes a ship in the state when the game starts.                                                                                                                                 | -          | A ship                                                     | 1000        | rule (8.6) |
| **Whirlpool**           | Sea      | 1x1, in pairs | A ship that steps on it comes out on its twin, if free, for no extra movement; the army's weakest stack (lowest stack FV, RULES_V2 0.2) loses half its creatures, rounded down; nothing with Seafaring rank 2. | Each visit | Travel at a price                                          | 0           | rule (8.6) |

The pickups are drawn floating (a bob and a ripple ring in code) and keep
the pickup seat of classes/map-objects.md.

### 5.7 Harbour buildings in towns

Three buildings every town shares (ECONOMY 6), buildable only in a town
with a dock (2.2). Names differ by faction; costs and effects do not.

| Building       | Cost                                | Requires              | Effect                                                                                                              |
| -------------- | ----------------------------------- | --------------------- | ------------------------------------------------------------------------------------------------------------------- |
| **Shipyard**   | 2000 gold, 10 wood                  | A dock                | Buy ships, 1000 gold and 10 wood each, onto the dock (2.2)                                                          |
| **Lighthouse** | 1500 gold, 5 ore                    | Shipyard              | +300 sea movement a day for every hero of the player afloat; one town Lighthouse counts however many the player has |
| **Admiralty**  | 3000 gold, 5 wood, 5 ore, 2 essence | Lighthouse, Town Hall | Ships here cost 500 gold and 5 wood; the deck guns of every hero of the player deal +20 Harm (one Admiralty counts) |

| Faction           | Shipyard       | Lighthouse          | Admiralty          |
| ----------------- | -------------- | ------------------- | ------------------ |
| The Realm         | Royal Docks    | Harbour Light       | Admiralty          |
| The Restless      | Bone Wharf     | Corpse-Candle Tower | Ghost Fleet Office |
| The Goblin Horde  | Raft Yard      | Bonfire Beacon      | Pirate King's Tent |
| The Candy Kingdom | Gumdrop Marina | Peppermint Light    | Licorice Admiralty |
| The Deepforge     | Dry Dock       | Lamp Engine         | Ironclad Board     |

The AI and the town screen treat a landlocked town's harbour buildings as
absent: the town tree shows them greyed with "landlocked".

## 6. Resources: none new

The sea pays the four existing resources, each in its own costume:

| Sea thing  | Pays    | Where                                              |
| ---------- | ------- | -------------------------------------------------- |
| Pearls     | Essence | Pearl Bed (+1 a day), Coral Grotto                 |
| Coral      | Ore     | Coral Grotto                                       |
| Driftwood  | Wood    | Flotsam, Shipwreck                                 |
| Fish, coin | Gold    | Fishing Village (+500 a day), Shipwreck, Sea Chest |

Why not a fifth resource: every cost table, the marketplace, the AI's
valuations, the resource bar and the economy sanity pass are built on four;
a sea-only resource would also be a resource half the maps never have. The
Pearl Bed is drawn with violet-white pearls so it reads as essence
(ART_DIRECTION: essence is violet).

## 7. Spells, skill and artifacts

### 7.1 Adventure spells

Once per day per hero, school rank for the tier, mana as RULES_V2 2.3; one
scaling number each (RULES_V2 2.8).

| Spell             | School | Tier | Mana | Other cost                      | Rule                                                                                                                                                                                                                                                  | Scales     |
| ----------------- | ------ | ---- | ---- | ------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------- |
| **Call the Boat** | Accord | 2    | 7    | 1000 gold, 10 wood if it builds | The hero, ashore on a shore cell, calls its player's nearest moored ship within 10 + 5 x P cells to a free sea cell next to it. If the player has none in reach, a new ship is built there for the shipyard price (refused without the money).        | 10 + 5 P   |
| **Scuttle**       | Hush   | 2    | 7    | -                               | One moored ship (any owner) within 6 + P cells of the hero sinks.                                                                                                                                                                                     | 6 + P      |
| **Lily Road**     | Bloom  | 3    | 10   | -                               | Until the day ends this hero may cross shallow water (not deep, not a whirlpool) at 200 a cell (283 diagonally) on lily pads, but may not stop on water: a path must end on land, and water cells in a sea stack's zone of control cannot be crossed. | -          |
| **Fair Wind**     | Storm  | 1    | 4    | -                               | The hero, afloat, gains 200 + 50 x P sea movement points now, at most 700.                                                                                                                                                                            | 200 + 50 P |

Lily Road is Green Road's water twin, made simpler: a walker never stands on
water, so no battle ever happens on a lily pad and no day-end rule is
needed.

### 7.2 Battle spell

| Spell          | Tier | School | Mana | Target           | Effect                                                                                                                                                                | Fuel doubles | Kinds                         |
| -------------- | ---- | ------ | ---- | ---------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------ | ----------------------------- |
| **Tidal Wave** | 4    | Storm  | 14   | One row of hexes | Every stack in the row, friend and foe, takes Harm 60 + 26 P and is pushed 2 hexes along the row away from the caster's edge of the field (hazards on the way apply). | The Harm     | uses fire, brambles (as Gust) |

A row is a straight hex line (odd rows offset, GAME_DESIGN 9.1). Stacks are
resolved in timeline order (RULES_V2 1.10), so a pushed stack may stop
against one not yet pushed. At sea the push stops non-swimmers at the rail:
the wave never drowns anyone. It works on land too.

### 7.3 Seafaring (Journey skill)

The tenth Journey skill (CONTENT_HEROES 1 lists nine; RULES_V2 3.4 allows
9-10).

| Skill         | Heroes analogue | Rank 1                                                                                                                 | Rank 2                                          | Rank 3                                     | Might | Magic |
| ------------- | --------------- | ---------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------- | ------------------------------------------ | ----- | ----- |
| **Seafaring** | Navigation      | +10% sea movement; landing is an ordinary step, not the end of the day (2.3); your deck gun deals 15 more Harm a rank. | +20%; +2 sight afloat; whirlpools take nothing. | +30%; your army never makes a Wet Landing. | 4     | 3     |

The deck gun's "+15 a rank" is already in 3.3's formula. On a map that is
not naval, Seafaring's weight is 0 in every offer (it is never drawn), and
a held Seafaring (a hero carried over in the pool) does nothing there.

### 7.4 Artifacts

| Artifact                     | Slot   | Grade         | Value | Rule                                                                                            | Kinds                    |
| ---------------------------- | ------ | ------------- | ----- | ----------------------------------------------------------------------------------------------- | ------------------------ |
| **Captain's Tricorne**       | Head   | Trinket       | 2000  | +15% sea movement.                                                                              | -                        |
| **Brass Sextant**            | Pocket | Trinket       | 2000  | +2 sight while afloat.                                                                          | -                        |
| **Mermaid's Comb**           | Pocket | Trinket       | 2000  | +1 Luck.                                                                                        | (Lucky through Luck)     |
| **Ship in a Bottle**         | Pocket | Wonder        | 4500  | Once a day the hero may cast Call the Boat without mana or school rank, at Power at least 2.    | -                        |
| **Ship's Anchor**            | Shield | Wonder        | 4500  | Battle start: your slowest stack starts Shielded 4, clock 3, and Stuck, clock 2.                | makes Shielded, Stuck    |
| **Conch of the Deep**        | Pocket | Wonder        | 5000  | Item act: summon Hermit Crabs worth 120 HP on a free hex (12 crabs; a sea hex is free to them). | summons                  |
| **Corsair's Cutlass**        | Weapon | Wonder        | 5000  | Battle start: your fastest stack starts Fired Up 3 and Hastened, both clock 2.                  | makes Fired Up, Hastened |
| **The Drowned Man's Locket** | Neck   | cursed Wonder | 4000  | +15% sea movement and +2 Defense; your strongest stack starts Drenched 50, clockless.           | makes Drenched           |

The Ship in a Bottle uses the existing `adventure-magic` effect (as the
spell-granting items do). The Locket follows The Albatross's pattern: worth
wearing, with a drawback that is a visible condition (RULES_V2 4.3).

### 7.5 Where naval content appears

To keep every existing map's seeded draws unchanged, naval content is a
**sea pool** that only naval maps draw from:

- The five spells enter a town's guild draw (RULES_V2 2.9) and the School
  Shrine and Scholar draws only on a naval map; the Shrine of the Tides
  draws only from them.
- The eight artifacts enter loose artifacts, banks, Mystery Bags and the
  Tollhouse only on a naval map; the sea banks and the Sea Chest prefer them
  (half of their Trinket and Wonder draws).
- Seafaring has weight 0 off naval maps (7.3).

The implementation must filter the pools before drawing (an item of weight
0 must not consume a random number), so that maps that are not naval keep
their fingerprints byte for byte.

## 8. Map generation

### 8.1 Water modes

The setup screen gains **Water**: None, Coast (the default), Inland Sea,
Islands, after Heroes III's "water content". The named maps set their own.

| Mode           | Sizes    | Water share | Shape                                                                                                                                            | Ships needed?                       |
| -------------- | -------- | ----------- | ------------------------------------------------------------------------------------------------------------------------------------------------ | ----------------------------------- |
| **None**       | all      | ponds only  | Today's generator with `coastChance` 0 and no lakes over `seaMin`                                                                                | No                                  |
| **Coast**      | all      | 8-15%       | Today's coast and lakes; a coast of `seaMin` or more becomes a sea with naval content                                                            | No: every zone is reachable on foot |
| **Inland Sea** | M, L, XL | 25-35%      | The zones form a ring round a central sea; the Hold's zone is an island in it; some neighbouring zones also have a sea link                      | For the Hold's island only          |
| **Islands**    | M, L, XL | 45-60%      | Every start zone is an island (two starts may share one on XL); middle zones are islands or island groups; the Hold's zone is the central island | Yes, from day 1                     |

S maps (36x36) are too small for a navy to pay: Coast only, and their
coasts are rarely large enough to be seas. The sizes are bead bzc.147's
Heroes sizes (S 36, M 72, L 108, XL 144); every per-size number below has
an XL entry.

### 8.2 Seas as zones

The zone graph (gen/zones.ts) gains **sea zones**: organic regions of water
made by the same warped Voronoi, with a tier like land zones (by distance
from the starts, sailing). A **coast link** joins a land zone to a sea zone
it touches; a **sea link** joins two land zones whose only way is by ship;
a **strait** joins two sea zones through a channel 1-3 cells wide.

- Inland Sea: one to three sea zones in the middle; the land ring keeps the
  usual land connections; the Hold's island has only coast links.
- Islands: one sea zone per pair of neighbouring islands, joined by straits;
  every island has coast links only.
- `tidyWater` keeps islands that are zones (it fills only stray islets
  smaller than `minBody x 4`, as today).

### 8.3 Shores and landing

Every island and every land zone with a coast link keeps **at least three
landing cells** (shore cells that are open, not entrances, not in a guard's
zone of control) spread along its coast, at least one within a day of the
zone's centre. The borders stage leaves gaps in coastal ranges for them
(the frame along the map edge stays). A zone whose coast is all cliff is
not given a coast link.

### 8.4 Access guarantees

| Mode       | Guarantee                                                                                                                                                                                                                                                                                          |
| ---------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Coast      | Each sea has one Shipwright on its coast in a middle zone, and 1-2 moored boats; towns beside it get docks                                                                                                                                                                                         |
| Inland Sea | Each start town is placed with a dock; one Shipwright per start zone's coast within 1 day of the town; one moored boat per start within 1 day; one Shipwright on the ring for each two middle zones                                                                                                |
| Islands    | Each start town has a dock and **starts with its Shipyard built**; one moored boat at each start's dock; each start island also holds the usual start kit (ECONOMY 4) on land. Middle islands hold their own mines; the generator never puts a start's guaranteed essence spring on another island |

The fairness test (`startFairness`) adds two measures with the named-map
bounds: **days to open sea** (the start town to its first sea cell beyond
its own dock zone, spread < 0.5 day) and **sea guard strength on the first
strait** (spread < 25% of FV).

### 8.5 Guarded straits

A strait is a pass at sea: the generator puts a sea guard in its narrowest
cell, sized by the sea zone it opens (GAME_DESIGN 8.3, the zone's tier), as
it guards passes between land zones. Coast links are never guarded (a ship
can land anywhere along a coast); the guards of an island's treasure stand
on its land as usual. On Islands maps the strait into the Hold's sea zone is
the strongest guard on the sea (a Kraken stack when the ring allows).

A strait guard's door opens two sea zones and no more: with every other
strait guard standing, beating one lets a ship from either of its two zones
to the other and nowhere else. Where a channel would also open on a third
zone (three zones meeting), the generator closes that side with reef rock
(bead bzc.173). A guard's fight value is at least 0.45 of the value it is
recorded as guarding; the straits that share the first-strait guard are all
recorded at the value that guard was sized by.

### 8.6 Sea content

After the land objects, a **sea fill** places sea objects by value in each
sea zone from their own random streams (`sea-objects`, `sea-place`), with
the land rules for buildings (a way round every building, never on the
only channel; beads bzc.95, bzc.110):

| Item           | Rule                                                                                                                                                                             |
| -------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Density        | About 1.5 visitable objects per 100 sea cells (land is about 3.5, CONTENT_MAP_OBJECTS 7): the sea is open water with islands of interest                                         |
| Lighthouses    | One per sea zone that has a coast, on a rock islet near the shore                                                                                                                |
| Shipwrights    | Section 8.4                                                                                                                                                                      |
| Moored boats   | Section 8.4, plus one in each middle zone with a sea link                                                                                                                        |
| Whirlpools     | In pairs on Inland Sea and Islands maps (M 1 pair, L 1-2, XL 2-3): both ends in different sea zones, the exit no deeper (tier) than the entrance, a day or more from every start |
| Ferry Landings | Pairs across a channel of 2-5 cells between two land zones that have no land link, on Coast and Inland Sea maps (M 0-1, L 1, XL 1-2)                                             |
| Currents       | One or two per sea zone on Inland Sea and Islands maps, 6-12 cells long, straight along the zone's long axis (2.4); clear of objects, sea guards, channels and docks             |
| Kraken's Deep  | At most one per map, L and XL Islands or Inland Sea maps, in the deepest sea zone                                                                                                |
| Pirate Coves   | On a coast of a middle zone, at most one per sea                                                                                                                                 |
| Guards         | Every sea object worth 1500 or more gets a sea guard on its approach, sized as on land                                                                                           |

Water cells keep the decorations stage clear (no props at sea); a few
passable sea decorations (a gull on a post, floating kelp, a bottle) may
come with the art bead's decorations.

After the fill, guarded sea clusters, islets and drift add to open water
on random maps (bead bzc.203, section 27): about double the things on the
water.

### 8.7 Determinism

Water None and Coast without a sea draw exactly what today's generator
draws for the same seed and size. Coast with a sea changes those maps on
purpose (the sea fill, docks): the bead that ships the sea fill updates the
fixed-seed fingerprints in the same commit. The named maps keep `naval:
false` (the Cartographer's Folly's northern sea stays scenery) except the
showcase of section 9.

## 9. Showcase map: The Saltglass Isles

`saltglass-isles`, Medium 72x72 (bzc.147's Medium), two players, Water:
Islands, authored like the Cartographer's Folly (generator defaults plus a
few forced pieces and edits):

- **Two home islands** of matching size: the Realm in the north-west, the
  Candy Kingdom in the south-east, each with its Shipyard built, a moored
  boat at the dock and the full start kit on land.
- **A ring of six middle islands**: a pirate island (Pirate Cove guarded by
  Corsairs, a Fishing Village), a reef island (Coral Grotto, Siren Grotto,
  Mermaid Rock), a lighthouse island with a Shipwright, a jungle island, a
  snowy islet with a Walrus Rookery (the sea's cold corner), and a swamp
  island linked to its neighbour by a Ferry Landing pair.
- **The Shipwreck Graveyard**: three Shipwrecks (small, medium, large) in
  one sea zone among reefs, guarded by Drowned Sailors.
- **The Hold's island** in the centre, behind the Kraken's Deep strait (the
  strongest sea guard) with a Lily Road lagoon on its far side: shallow
  water a Bloom hero can cross from the swamp island instead.
- One whirlpool pair (north to south), currents round the ring, a Buoy and
  a Shrine of the Tides on each half, Flotsam and Sea Chests along the
  routes, two Messages in a Bottle pointing at buried caches, signs at each
  start's dock.

Fairness bounds as the named-map test (section 8.4's two new measures
included). The map is the naval layer's browser smoke target (muted, under
the standing rule) and its screenshot set.

Built in bead bzc.161 (section 23 says how and where it differs).

## 10. Art

Direction: [ART_DIRECTION.md](../art/ART_DIRECTION.md) (bold chibi, black
outlines, sun at the bottom left, never mirrored) and
[classes/map-objects.md](../art/classes/map-objects.md) for sites. The sea
is chunky and cute: round boats like bath toys, fat sails, friendly
monsters with big eyes (the Kraken is a huge, smug purple octopus, not a
horror). Ids are the names above in kebab case.

### 10.1 Ships

| Asset         | Canvas (px) | Notes                                                                                                                                      |
| ------------- | ----------- | ------------------------------------------------------------------------------------------------------------------------------------------ |
| Ship, sailing | 96 x 88     | A plump little sloop seen from the low three-quarter view, round hull, one fat white sail and a bare masthead; a tiny captain at the wheel |
| Ship, moored  | 96 x 88     | The same hull with the sail furled and an anchor line; a bare masthead                                                                     |
| Pirate ship   | 96 x 88     | A darker, patched sloop with a black sail and a skull pennant, a few crew peeking over the rail (the Corsair guard on the map)             |

A sail keeps its own colour (cream white; the pirate's black): ownership is
shown only by the waving owner flag of towns and mines, flown from the
masthead sailing or moored; an unowned boat flies none, like an unowned mine
(bead bzc.192, user: "I don't love that boat's sails change color too. just
have the flag").

The hero is not drawn aboard (the captain stands in for it), as in Heroes;
the hero's portrait shows on hover. A ship points the way it sails, in eight
drawn facings, and keeps its heading when moored (bead bzc.290; the pirate
ship has one facing); the bob and the wake are code.

### 10.2 Every asset

Endpoints and costs as the Deepforge plan (Pixen about US$0.01 a call,
`generate-image-v2` about US$0.08).

| Asset                                                                                                          | Count | Size (px)                                     | Studio set         | Endpoint            | Calls (est.) |
| -------------------------------------------------------------------------------------------------------------- | ----: | --------------------------------------------- | ------------------ | ------------------- | -----------: |
| Sea guardian sprites                                                                                           |     8 | 56 x 80; Sea Serpent 72 x 88; Kraken 88 x 104 | `sea-units`        | Pixen               |        16-24 |
| Hermit Crab sprite                                                                                             |     1 | 56 x 80                                       | `sea-units`        | Pixen               |          2-3 |
| Guardian portraits                                                                                             |     9 | 48 x 48 crops                                 | (from the masters) | -                   |            0 |
| Ships (sailing, moored, pirate)                                                                                |     3 | 96 x 88                                       | `ships`            | Pixen               |          6-9 |
| Sea sites (Pearl Bed, Siren Grotto, Sirens' Rock, Shipwreck x3, Coral Grotto x3)                               |     9 | 128 x 128 (2x2)                               | `sea-objects`      | `generate-image-v2` |         9-12 |
| Kraken's Deep                                                                                                  |     1 | 200 x 144 (3x2)                               | `sea-objects`      | `generate-image-v2` |          1-2 |
| Coastal sites (Fishing Village, Pirate Cove; Shipwright 3x2)                                                   |     3 | 128 x 128; 200 x 144                          | `sea-objects`      | `generate-image-v2` |          3-4 |
| 1x1 sea sites (Buoy, Mermaid Rock, Lighthouse on its islet, Shrine of the Tides, Whirlpool rim, Ferry Landing) |     6 | 64 x 64 (lighthouse 64 x 96)                  | `sea-objects`      | `generate-image-v2` |          6-8 |
| Sea pickups (Flotsam, Sea Chest, Castaway, Message in a Bottle)                                                |     4 | 40 x 40                                       | `sea-objects`      | `generate-image-v2` |          4-5 |
| Harbour town buildings (3 per faction x 5)                                                                     |    15 | 64 x 64                                       | `chunky-buildings` | `generate-image-v2` |         8-10 |
| Battle: deck plank texture                                                                                     |     1 | 12-cell period, as classes/grounds.md         | `grounds-deck`     | Pixen               |          2-3 |
| Battle: mast, crates, deck gun                                                                                 |     3 | mast 48 x 112, crates 56 x 48, gun 48 x 40    | `battle-props`     | `generate-image-v2` |          3-4 |
| Icons: Swimmer keyword, Seafaring, 5 spells, 8 artifacts, deck-gun timeline tile                               |    16 | 32 x 32 (tile 16 x 16)                        | `icons-*`          | `generate-image-v2` |        16-18 |

Total about 26-39 Pixen and 50-63 `generate-image-v2` calls, roughly US$5,
plus the sounds of section 11. The sea hexes, the waterline crop, ripples,
wakes, the whirlpool's spin, currents, the lily pads of Lily Road and the
pickups' bob are drawn in code. The whirlpool sprite is only its rocky rim
and foam; the water inside spins in code.

Prompts, per subject (bold chibi, one oversized feature each):

| Id               | Subject                                                                                                  |
| ---------------- | -------------------------------------------------------------------------------------------------------- |
| `jellyfish`      | a round pink jellyfish with a sleepy smile and a skirt of curly stinging ribbons                         |
| `drowned-sailor` | a soggy skeleton sailor in a striped shirt and a tattered cap, seaweed on his bones, holding a boat hook |
| `giant-crab`     | a big orange crab with one huge claw raised, shell like a helmet, stalk eyes                             |
| `corsair`        | a cheerful pirate in a red bandana and eyepatch with a cutlass, a rope over her shoulder                 |
| `siren`          | a mermaid with long sea-green hair and a shell comb, mid-song, tail curled                               |
| `hammerhead`     | a grinning hammerhead shark leaping, the hammer head the oversized feature                               |
| `sea-serpent`    | a long teal sea serpent in three coils with a frilled crest                                              |
| `kraken`         | a huge smug purple octopus with a sailor's tattoo on one arm, arms curling up from the water             |
| `hermit-crab`    | a tiny hermit crab peeking out of a spiral shell                                                         |

## 11. Sounds

Through `tools/art/sfx.mjs` (ElevenLabs), at the level of SOUND.md's cues;
about 10 calls.

| Cue          | Sound                                       | When                                 |
| ------------ | ------------------------------------------- | ------------------------------------ |
| `board`      | A wooden creak and a small splash           | Boarding                             |
| `land`       | A splash and feet on wet sand               | Landing                              |
| `sail-step`  | A soft oar dip or a wave lap (two variants) | Map steps afloat (as the land steps) |
| `ship-built` | Hammering and a bell                        | A ship bought                        |
| `sink`       | A gurgle and bubbles                        | A ship scuttled or sunk              |
| `whirlpool`  | A swirling rush                             | Whirlpool travel                     |
| `deck-gun`   | A small cannon boom                         | The deck gun's event                 |
| `buoy-bell`  | A buoy bell                                 | Buoy and Lighthouse visits           |
| `siren-song` | A short eerie "la-la"                       | Siren Song                           |
| `tidal-wave` | A rising wave crash                         | Tidal Wave's delivery                |

## 12. AI

**Adventure AI** (src/core/ai):

- **Reach** (`reach.ts`) plans over land and sea: a target across water is
  reachable if the hero has a ship, can board one (own, neutral or an
  enemy's moored), can buy one at a town Shipyard or flagged Shipwright, or
  can Call the Boat. A landing that ends the day costs the rest of the day.
- **Buying a ship**: when the best targets the hero cannot reach on foot
  outweigh 1000 gold and 10 wood plus the days to the dock (the same value
  per day the planner already uses), and the player keeps one ship per hero
  that needs one. On Islands maps the first hero takes the starting boat on
  day 1 if its island's targets are taken or guarded beyond its strength.
- **Harbour building**: Shipyard ranks with the Marketplace when the town
  has a dock and the map is Inland Sea or Islands (with the Tavern's hero
  logic: a second hero needs a second ship); Lighthouse after the first
  ship; Admiralty late.
- **Sea objects** valued by the same table as land ones (value, guard,
  weekly and per-hero resets); a Whirlpool's loss is a cost in fight value,
  skipped with Seafaring 2; Sirens' Rock taken when the XP is worth more
  than the creatures by the planner's FV-to-XP rate.
- **Denial**: Scuttle an enemy's moored ship within reach of an AI town or a
  target the enemy is racing for; never scuttle its own.
- **Safety**: a ship next to a hostile shore can be stormed (2.6); the
  threat map counts enemy heroes ashore as threats to adjacent sea cells.
- **Knowledge**: the AI reads only explored cells (RULES_V2 5.10), sea
  included; the starting boat and Shipyard are its own.

**Battle AI** (src/core/battle/ai.ts, its fast mode and intents):

- Move generation and the threat map use the "may occupy" test of 3.8, so
  swimmers path through water and walkers see the gangplanks as the only
  ways across.
- **Sea guards advance**: neutral swimmers score approaching the enemy
  deck, never waiting in the water for the round limit (section 3.6).
- **Deck gun**: a scheduled event in the threat map, like the tower and the
  Deepforge's shells: the strongest stack expects the Harm.
- **Gangplanks**: holding a gangplank's deck end with a sturdy stack and
  shooting the crossing is scored by the existing reach and threat terms;
  no special rule.
- **Swing Across** is Mist; **Siren Song** is scored as the Rigger's Tow
  (pulling a shooter off its line, or a stack next to its friends); **Many
  Arms** scores each hex by the enemy stacks adjacent to it; **Blood in the
  Water** prefers wounded stacks; **Coil** prefers fast enemy melee stacks.
- **Hero AI**: Tidal Wave on the row that pushes the most enemy fight value
  into worse hexes (a hazard, the rail), Fuel as any Storm page.

## 13. Balance plan

The numbers are hand-set to the existing scales. Confirming them needs
simulations, which under the standing rule need the **user's go-ahead**.

**What to measure and tune, in order:**

1. Open water against all-melee armies: win rate and rounds of a melee
   hero's ship against swimmer guards of equal FV, with and without the deck
   gun. Levers: the deck gun's base Harm (20), reefs, the deck's width (5
   columns), a swimmer's Speed.
2. Deck to deck: attacker and defender at 45-55% for equal armies; the
   three gangplanks against shooter-heavy factions (the Deepforge, the
   Realm's Longbowmen). Levers: four gangplanks; sea width 3.
3. Landing ending the day without Seafaring: Islands games' pace (the day a
   player first lands on a middle island; target day 3-5 on M). Lever: land
   at half the remaining points instead.
4. Prices: ship 1000 gold + 10 wood, Shipyard 2000 + 10 wood, Lighthouse,
   Admiralty; the Pearl Bed (essence on a map type with few springs).
5. Seafaring's weight against the other Journey skills on naval maps; the
   whirlpool's half-stack loss.
6. The Kraken (1729 FV, Many Arms) against a tier 6 of each faction; the
   Siren's pull; the Corsairs' Mist at their price as guests.

**Method.** Battle sims (`npm run sim:battles`) gain the layouts and the
guardians; the AI-vs-AI harness gains Islands and Inland Sea maps at M.
Results become a BALANCE.md section; changed numbers come back here.

## 14. Implementation beads

Numbered in build order. "After" names prerequisites that must be
published first. Art beads take ids, sizes and subjects from this document
and can start at once.

| #   | Bead                               | Profile                                          | Scope                                                                                                                                                                                                                                                                                                                                                                                                                                                                              | After            | Art calls (est.)                 |
| --- | ---------------------------------- | ------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------- | -------------------------------- |
| 1   | Ships and sea movement core        | cross-cutting (state, save version, pathfinding) | `map.naval`, sea bodies (2.1); ship state and the Moored Boat object kind; boarding, landing and the conversions (2.3); sea movement maxima and step costs (2.4, currents excluded); ownership, capture and sinking outside battle (2.5); zones of control by element (2.7); pickups and sea entrances taken from ships (2.6); path planning across boardings and landings with the preview marks; a code-drawn placeholder ship; save migration. Focused tests on hand-built maps | -                | 0                                |
| 2   | Harbour: shipyards and docks       | logic + ui                                       | Docks (2.2), the Shipyard, Lighthouse and Admiralty in every faction's tree with names (5.7), buying ships in towns, the Shipwright map object and its purchase dialog, landlocked greying                                                                                                                                                                                                                                                                                         | 1                | 0                                |
| 3   | Sea objects and pickups            | logic                                            | The twenty objects of section 5 in `objectTypes.ts` and `mapObjects.ts` (weight 0 in the land fill), visit rules, hover cards, the whirlpool and ferry teleports, currents as data (stretch)                                                                                                                                                                                                                                                                                       | 1                | 0                                |
| 4   | Sea guardians data                 | logic (unit tier: battle abilities)              | The eight guardians and the Hermit Crab, their abilities (Stinging Bell, Dead Weight, Carapace, Swing Across, Siren Song, Blood in the Water, Coil, Many Arms), the `swimmer` flag and glossary keyword, Sea in the three strays' terrains, guard rings and dwellings data; abilities tested on land fields                                                                                                                                                                        | -                | 0                                |
| 5   | Naval battlefield                  | cross-cutting (battle engine)                    | The `sea` and `mast` kinds and the "may occupy" test in walk, push, pull, teleport, summon and the battle AI's move generator; the four layouts (3.2); deck guns; Wet Landing; layout choice and 3.7's results in `game/battle.ts`; battle rendering of deck, water region, rails, masts, guns and swimmers' waterline; battle AI rules of section 12 (sea guards advance, deck gun in the threat map). Focused tests on hand-built battles                                        | 1, 4             | 0                                |
| 6   | Naval spells, Seafaring, artifacts | logic                                            | Call the Boat, Scuttle, Lily Road, Fair Wind, Tidal Wave; Seafaring; the eight artifacts; the sea pool gating of 7.5 with fixed-seed tests that a non-naval map's guild, offers and loot are unchanged                                                                                                                                                                                                                                                                             | 5                | 0                                |
| 7   | Generator: seas, islands, sea fill | cross-cutting (generator, fingerprints)          | Water modes and the setup option (8.1), sea zones, coast and sea links, straits (8.2), landing cells (8.3), access guarantees and the two fairness measures (8.4), strait guards (8.5), the sea fill (8.6), per-size numbers for S, M, L, XL; fingerprints updated on purpose                                                                                                                                                                                                      | 2, 3, 4, bzc.147 | 0                                |
| 8   | Naval AI                           | logic                                            | Adventure AI of section 12 (reach over sea, buying ships, harbour build order, sea object values, Scuttle denial, ship safety) and the hero AI's Tidal Wave; battle-AI ability scoring (Siren Song, Many Arms, Blood in the Water, Coil). Focused AI tests on hand-built states                                                                                                                                                                                                    | 5, 6, 7          | 0                                |
| 9a  | Sea guardian art                   | asset-only                                       | Nine sprites and their portrait crops; registered in the unit art tables                                                                                                                                                                                                                                                                                                                                                                                                           | -                | 18-27 Pixen                      |
| 9b  | Ships and sea object art           | asset-only                                       | Three ship sprites, every sea and coastal site, the pickups (10.2), registered in `map-objects.ts`                                                                                                                                                                                                                                                                                                                                                                                 | -                | 6-9 Pixen, 23-31 v2              |
| 9c  | Harbour town buildings and icons   | asset-only                                       | Fifteen harbour building sprites; the sixteen icons                                                                                                                                                                                                                                                                                                                                                                                                                                | -                | 24-28 v2                         |
| 9d  | Battle deck art and sounds         | asset-only                                       | The deck texture, mast, crates and deck gun; the ten sounds of section 11                                                                                                                                                                                                                                                                                                                                                                                                          | -                | 2-3 Pixen, 3-4 v2, 10 ElevenLabs |
| 10  | The Saltglass Isles                | logic                                            | The named map of section 9 on the Islands generator, its edits and fairness numbers, its screenshots (muted browser)                                                                                                                                                                                                                                                                                                                                                               | 7, 8, 9a-9d      | 0                                |
| 11  | Naval balance                      | cross-cutting                                    | Section 13's runs and tuning; numbers back here. Simulations only with the user's go-ahead                                                                                                                                                                                                                                                                                                                                                                                         | 8                | 0                                |

**Parallel work.** Beads 1 and 4 start together (4 needs no ships). Once 1
publishes, 2 and 3 run in parallel; 5 runs once 1 and 4 are in. The four
art beads run beside all of these from the start, in separate worktrees.
Bead 7 also waits for bzc.147 (map sizes, in progress), which is changing
the generator's per-size tables. Integration stays serial. Every bead
updates the documents it changes (GAME_DESIGN 7.1's water row, RULES_V2
8.3's "not in v0.2: boats", CONTENT_CREATURES, CONTENT_SPELLS 2.3 and 4,
CONTENT_HEROES 1, CONTENT_ARTIFACTS, CONTENT_MAP_OBJECTS, ECONOMY 6, SOUND,
the art class docs).

## 15. Notable calls

| Call                                                                                                    | Why                                                                                                                                                                                   |
| ------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| One kind of ship, one hero per ship, no ship upgrades                                                   | Heroes' boat; one hero per cell holds; three sprites; harbour buildings carry the upgrades instead                                                                                    |
| Boarding is an ordinary step; landing ends the day unless the hero has Seafaring                        | Heroes II's landing cost makes an amphibious attack visible a day ahead; the conversions of Heroes III keep partial days fair; Seafaring gets a reason to exist                       |
| Sea movement is a fixed 1500 base, not the army's slowest Speed                                         | The ship carries the army; slow armies (the Deepforge) are not punished twice                                                                                                         |
| Zones of control only cover their own element                                                           | No land battle against a serpent, no sea battle against a beach troll by accident; crossing elements is always a choice (an attack across the shore)                                  |
| A hero ashore may storm a ship beside the shore                                                         | Heroes III's untouchable boat next to your town is a loophole; the pier layout makes it a fair fight                                                                                  |
| Four layouts: deck to deck, open water, pier, beach landing                                             | Each pairing of where the two sides stand gets a field that shows it; all fit the 15 x 11 field and deployment columns                                                                |
| The sea in battle is a blocking ground kind with a Swimmer exception                                    | No new noun or verb: rocks already block, Mist already jumps, pushes already stop; one flag decides who swims                                                                         |
| Three gangplanks in seeded rows, three sea columns                                                      | Melee armies cross in a turn or two; choke points make shooters and area spells matter at sea without shutting melee out                                                              |
| Deck guns as a scheduled Harm event (20 + 15 a Seafaring rank)                                          | The fort tower's shape; it gives a ship's side something against swimmers it cannot reach                                                                                             |
| Every sea guardian is melee                                                                             | A shooting swimmer in open water would stall a melee army until the round limit                                                                                                       |
| Eight guardians: Jellyfish, Drowned Sailor, Giant Crab, Corsair, Siren, Hammerhead, Sea Serpent, Kraken | Every guard ring has two or more; each ability reuses an existing condition or rule (Thorned, Slowed, Bony, Mist, Tow and Mollified, a count test, Stuck, Stomp-like special Strikes) |
| The Bog Leech, Deep-Sea Diver and Lagoon Lurker learn to swim and guard seas too                        | They already live in water; more variety in sea guards for no art                                                                                                                     |
| No new resource: pearls are essence, coral ore, driftwood wood, fish gold                               | Four resources run every table, the AI and the marketplace; a sea-only resource would be absent from most maps                                                                        |
| Harbour buildings are shared (Shipyard, Lighthouse, Admiralty), named per faction                       | ECONOMY 6's pattern; five factions times three sprites is the only faction cost                                                                                                       |
| Docks are computed when the game starts                                                                 | Existing maps keep their bytes; a town is coastal by geometry, not by a generator flag                                                                                                |
| Naval spells, Seafaring and sea artifacts are drawn only on naval maps                                  | A dry map never offers a useless skill or spell, and its seeded draws stay byte for byte                                                                                              |
| Lily Road never lets a walker stop on water                                                             | No battle on a lily pad, no day-end rule; Green Road's twin, simpler                                                                                                                  |
| Water modes None, Coast, Inland Sea, Islands; S maps Coast only                                         | Heroes III's water setting; a navy does not pay on 36 x 36                                                                                                                            |
| On Islands maps each start has its Shipyard built and a boat at the dock                                | No start is stranded on day 1; the race for the middle islands starts at once                                                                                                         |
| The Cartographer's Folly stays not naval; the Saltglass Isles is the naval showcase                     | The terrain showcase's fingerprints stay; a map built for ships shows them better                                                                                                     |
| Ferry Landings instead of a flying spell                                                                | A Heroes "fly" does not exist here; a ferry crosses a channel without a navy and is placed only where land zones have no land link                                                    |
| The Kraken is a smug purple octopus, the drowned are soggy and cheerful                                 | Pulp and cute, never grim (GAME_DESIGN 1)                                                                                                                                             |

**Open questions for the user** (nothing blocks the beads):

- A naval faction (pirates, merfolk) would use all of this; it is not
  proposed here.
- Whether landing should cost the rest of the day (chosen) or half the
  remaining points; bead 11 measures it.

## 16. Bead 1's API (bzc.149): ships and sea movement core

What the later beads build on. Everything is inert unless `map.naval` is
true: on a dry map no cell is sea, no hero is afloat, `state.ships` is
absent, `moveContext` has no `naval` part and every search, step and
save is exactly as before.

### 16.1 State and map

| Item                             | Where                    | Meaning                                                                                                                                                                                                                     |
| -------------------------------- | ------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `GameMap.naval?: boolean`        | `src/core/map/types.ts`  | The naval flag (2.1). `validateMap` accepts object entrances on water on a naval map (sea sites, moored boats) and refuses a boat on land                                                                                   |
| `MapObjectKind "boat"`           | `src/core/map/types.ts`  | A moored boat object (5.6, `BOAT_KIND`); `data.owner` optional (default neutral). Becomes a ship at the game start; never drawn, visited or blocking as an object. Bead 3 adds its catalogue row                            |
| `ShipState { id, x, y, owner }`  | `src/core/game/types.ts` | A ship. **Aboard is derived**: a hero is aboard when it is alive and stands on the ship's cell (only heroes afloat stand on sea cells). A ship with a hero aboard moves with it; a teleported or dead hero leaves it moored |
| `GameState.ships?`, `shipsMade?` | `src/core/game/types.ts` | Present on naval states; ids are `ship-<n>` from `shipsMade`                                                                                                                                                                |
| `HeroState.seaMaxMp?`            | `src/core/game/types.ts` | Today's sea maximum, fixed at the day start and on hiring. `hero.mp` is in sea points afloat, land points ashore; `hero.maxMp` stays the land maximum                                                                       |
| Events                           | `GameEvent`              | `ship-boarded` (from: the last owner), `ship-landed` (endsDay), `ship-captured` (owner, from), `ship-sunk` (why: defeat, retreat, scuttled)                                                                                 |

Save version stays 4: the fields are optional, a v4 save without them is a
dry game, and `readSave` runs `settleNavalState` (a naval state without a
ships list gets the map's boats).

### 16.2 `src/core/game/naval.ts`

| Function                                                                            | Use                                                                                                                                                                     |
| ----------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `isNavalMap`, `seaMask`, `isSeaCell`, `isShoreCell`, `seaMinFor`                    | The sea: 4-connected water bodies of `seaMinFor(map)` cells or more (60 when the map's side is 36 or less, else 80), cached per map                                     |
| `shipsOf`, `findShip`, `shipAt`, `heroAboard`, `isMoored`, `shipOfHero`, `isAfloat` | Where ships are and who is aboard                                                                                                                                       |
| `addShip(state, x, y, owner)`                                                       | A new moored ship, in place (bead 2's purchase onto a dock, bead 6's Call the Boat). Callers check the cell is a free sea cell                                          |
| `setShipOwner`, `sinkShip`, `scuttleShip`                                           | Ownership changes and sinking, in place, with events. `scuttleShip` refuses a ship with a hero aboard (bead 6 adds the spell's reach and mana)                          |
| `shipAfterDefeat(state, loser, winnerOwner, retreated, events)`                     | 2.5 and 3.7: a beaten hero's ship goes to the winning hero's player, or sinks after a retreat or a defeat by neutrals. Called by `heroLost` in `game/battle.ts`         |
| `neutraliseShips`                                                                   | An eliminated player's ships turn neutral (`eliminate` calls it)                                                                                                        |
| `shipsFromMap`, `settleNavalState`                                                  | Boats to ships at `newGame`; the load-time settle                                                                                                                       |
| `seaMovementBreakdown`, `seaMovementPoints`, `seaMaxOf`, `dailyMaxOf`               | 2.4: `1500 x (100 + sea-movement-percent) / 100 + sea-movement-flat + lighthouses`, at most 3000, minus the Borrowed Day debt                                           |
| `lighthouseBonus(state, player)`                                                    | +300 once for a town building `HARBOUR_LIGHTHOUSE` ("lighthouse"); +200 per flagged map site of type `MAP_LIGHTHOUSE_TYPE` ("lighthouse", `sites[id].owner`), at most 3 |
| `seafaringRank(hero)`                                                               | The rank of skill `SEAFARING_SKILL` ("seafaring"); from 1 a landing is an ordinary step                                                                                 |
| `toSeaPoints`, `toLandPoints`                                                       | The 2.3 conversions, floored                                                                                                                                            |
| `navalDayStart`, `fixDailyMaxima`                                                   | The day start (afloat: `mp = seaMax`; Stables add only to the land maximum afloat) and hiring                                                                           |
| `townDock(map, townId)`                                                             | 2.2's dock, computed from the map alone and cached (the same in every game: "computed when the game starts"); null when landlocked                                      |

Numbers live in `src/data/naval.ts`.

### 16.3 Movement and planning (`pathfinding.ts`, `adventure.ts`)

- `MoveContext.naval` (`NavalMove`: sea mask, moored ships by cell, both
  maxima, the points now, afloat, Seafaring rank) is set by `moveContext`
  on naval maps. Zones of control there cover only the stack's own
  element.
- `navalStepKind(ctx, from, to)` names an ordinary step: `walk`, `sail`
  (onto a free sea cell, no moored ship), `board` (a shore cell onto a
  moored ship) or `land` (onto a free land cell; a pickup is taken from
  the ship instead). `navalStepCost` prices it in the points it is paid
  in: sail 100 / 141, board 100 / 141 land points, land the ordinary land
  cost with Seafaring or -1 ("the rest of the day") without.
- `cutsCorner` is element-aware: at sea a corner is closed when it is not
  sea or object-blocked; across the shore only corners closed to both a
  walker and a ship cut.
- `findPath` plans over both graphs in **land-equivalent points** (sea
  points x landMax / seaMax; a day-ending landing costs the rest of that
  day), with the bzc.107 building detour, the bzc.77 / 79 through-guards
  planning and the pickup and attack rules unchanged; then
  `replayNavalSteps` sets each step's `day`, its exact `cost` and `left`.
  Naval steps carry `afloat`, `board` (the ship id), `land` and
  `endsDay`. `reachableCells` returns land-equivalent costs on naval maps.
- `moveHeroAlong` pays each step (`navalStep`): the ship sails along; a
  boarding converts and takes the ship; a landing converts or ends the
  day and leaves the ship moored. Attacks and pickups across the shore
  are ordinary attack and pickup steps.
- `heroBattle`: a hero afloat attacking a hero in its town gets a plain
  hero battle (no fort, no entry: a beach landing, 3.2, 3.7).

### 16.4 For the later beads

| Bead                      | Hook                                                                                                                                                                                                                                                                                                                                                                                              |
| ------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 2 Harbour                 | Use building id `"lighthouse"` (or change `HARBOUR_LIGHTHOUSE`); buy with `addShip(state, dock.x, dock.y, player)` when `shipAt(dock)` is undefined and no hero stands there; `townDock` for docks and "landlocked"                                                                                                                                                                               |
| 3 Sea objects             | Sea entrances already work (a ship sails onto them; stops, buildings and visits as on land). A whirlpool or other move of a hero afloat must move its ship too (`shipOfHero` before, then set `ship.x/y`). Currents (done in bzc.173, section 24): a cheaper `sail` in `navalStepCost` and a lower `hScale` in `findNavalPath`. Map Lighthouse: type `"lighthouse"`, flagged in `sites[id].owner` |
| 4 Sea guardians           | Sea stacks are monsters on sea cells; their zone already covers only sea cells                                                                                                                                                                                                                                                                                                                    |
| 5 Naval battlefield       | Choose the layout from `isAfloat(state, attacker)` and `isSeaCell(map, defender cell)`; the field still uses the defender cell's terrain (water draws as grass) until then. Ship results are already applied by `heroLost`                                                                                                                                                                        |
| 6 Spells, skill           | Seafaring: skill id `"seafaring"` with `sea-movement-percent` effects; Tricorne and Locket: `sea-movement-percent`; Fair Wind: add to `hero.mp` when `isAfloat`; Call the Boat: `addShip` or move a moored ship; Scuttle: `scuttleShip`; sight bonuses afloat in `sightRadius`                                                                                                                    |
| 8 Naval AI                | `src/core/ai/reach.ts` still plans on land only (its own search over `canEnter`); use `navalStepKind` / `navalStepCost` or `findPath`. `SimpleAi` already plans with `findPath` and may board                                                                                                                                                                                                     |
| 9b Ship art (bzc.158, in) | `src/render/map/ship-art.ts` draws `SHIP_ART.sailing` (a hero aboard) and `SHIP_ART.moored` in their own colours, with the owner flag at `SHIP_ART[look].mast` (bzc.192; none on an unowned boat), and hides the hero aboard (the art's captain stands in). The code placeholder is only a fallback when the image is missing                                                                     |

### 16.5 Calls made in bead 1

| Call                                                                                                  | Why                                                                                            |
| ----------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------- |
| Aboard is derived from position, no `hero` field on a ship                                            | Teleports, dismissals and defeats leave a ship moored without touching it; one source of truth |
| No save version bump                                                                                  | Every naval field is optional; dry v4 saves load unchanged                                     |
| A landing without Seafaring needs at least 1 point left and uses them all                             | "Lands with 0 points" read as Heroes II's landing; 0 points means the walk waits for tomorrow  |
| A hero ashore may take a pickup floating beside the shore                                             | RULES_V2 5.6 unchanged ("from a next cell"); 2.6 only lists what a ship can do                 |
| A hero afloat attacking a hero in its town gets no fort and does not enter                            | 3.2 makes it a beach landing; 3.7: the winner stays aboard                                     |
| Mixed paths are ordered in land-equivalent points with the day-ending landing as the rest of that day | A time order across both elements; the replay then gives exact points and days                 |
| The ship art hides the hero aboard; only the code placeholder (a fallback) draws it on deck           | NAVAL 10.1: the art's captain stands in for the hero                                           |
| Docks computed from the map on demand (cached), not stored                                            | Same result as at the game start, nothing in the save                                          |
| Battles at sea keep the defender cell's terrain until bead 5                                          | The layouts are bead 5's; nothing breaks meanwhile                                             |

## 17. Bead 2's API (bzc.150): the town harbour

| Item                                                     | Where                             | Meaning                                                                                                                                                                                                                                        |
| -------------------------------------------------------- | --------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Building ids `shipyard`, `lighthouse`, `admiralty`       | `src/data/factionTowns.ts`        | In every v0.2 tree after the faction's own buildings, before the Keystone building; `BuildingDef.harbour` names the role; the Admiralty has `special: "admiralty"`                                                                             |
| `HARBOUR_*`, `SHIP_PRICE`, `ADMIRALTY_*`                 | `src/data/naval.ts`               | The ids, the ship prices (1000 gold + 10 wood; 500 + 5 with the town's Admiralty) and the Admiralty's flag and +20 deck gun Harm                                                                                                               |
| `BuildStatus` `not-naval`, `landlocked`                  | `src/core/game/town.ts`           | A harbour building on a dry map, or in a town without a dock; command errors `cannot-build` and `landlocked`                                                                                                                                   |
| `buyShip`, `shipBuyStatus`, `shipBuyReason`, `shipPrice` | `src/core/game/harbour.ts`        | Buying at a town's Shipyard onto its dock; refusals `not-naval`, `not-owner`, `landlocked`, `no-shipyard`, `dock-occupied`, `resources`, each with a sentence                                                                                  |
| `dockOccupant`                                           | `src/core/game/harbour.ts`        | What keeps a new ship off a dock: a ship, a living hero, a sea guard, an uncollected pickup or an entrance                                                                                                                                     |
| `deckGunBonus(specials)`, `playerDeckGunBonus`           | `src/core/game/harbour.ts`        | Bead 5: add to the deck gun's Harm from the side's `specials` (battle setups already carry `playerSpecials`)                                                                                                                                   |
| `buildingShown(map, faction, id)`                        | `src/core/game/harbour.ts`        | False for a harbour building on a dry map: the town screen (`shownTree`) and its "Opens" lists hide them, so a dry town looks as before                                                                                                        |
| Game action `{ type: "buy-ship", townId }`               | `src/core/game/controller.ts`     | For the naval AI (bead 8); event `ship-bought` (townId, shipId, player, x, y)                                                                                                                                                                  |
| Town screen                                              | `src/ui/town.ts`, `town-build.ts` | Harbour cards beside the specials in the Build dialog, "Buy a ship" on the town's bar (coastal towns only) and on the built Shipyard's detail, greyed "No sea here" cards; the harbour sprites are art bead 9c's (`docs/art/classes/towns.md`) |

Calls made in bead 2:

| Call                                                                               | Why                                                                                                    |
| ---------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------ |
| The Admiralty's half price counts in its own town only                             | 5.7 says "ships here"; the deck gun bonus is the player-wide part                                      |
| The AI's build queue skips the harbour until bead 8                                | Dry and naval AI games keep their build order; bead 8 ranks the harbour                                |
| The Harbour row closes the hall, after the dwellings                               | Everything a dry town shows stays in place; the hall scrolls to it at 1280 x 800 (four or five guilds) |
| A dock is taken by a ship, a hero, a sea guard, a pickup or an entrance            | A new ship needs an empty sea cell, as `addShip`'s callers must check                                  |
| The Shipwright map object and its purchase dialog are left to the sea-objects bead | This bead's prompt covered the town harbour; `buyShip`'s rules can be reused there                     |

## 18. Bead 5's API (bzc.153): naval battlefields

| Item                                                                              | Where                                                                                                                                                                                                                                                                                                                                                                                             |
| --------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `BattleLayout` (`land`, `deck`, `open-water`, `pier-deck`, `pier-water`, `beach`) | `core/battle/types.ts`. `BattleSetup.layout` (engine) and the game setup's `layout` / `attackerTerrain`; `BattleState.layout` only when not `land`, so land states are byte for byte as before                                                                                                                                                                                                    |
| Ground kinds `sea` (blocking, `passableFor: "swimmer"`) and `mast`                | `core/battle/standard.ts`; crates and reefs are `rock` with `GroundFeature.look` `"crate"` / `"reef"`                                                                                                                                                                                                                                                                                             |
| "May this stack occupy this hex"                                                  | `blocksCreature(feature, creature)` and `blockingHexesFor(state, creature)` in `resolve.ts`: the walk graph (Mist and Swing Across included), push, pull, teleport, summon, get-up, swaps, Vanguard's zone and the battle AI's distance tables (a second table for Swimmers)                                                                                                                      |
| Layouts                                                                           | `core/battle/naval-field.ts`: `layoutGround(layout, seed)` from `deriveSeed(seed, "battle-layout")`, `fieldZones`, `gangplankRows`, `fieldHexKinds`, `LAYOUT_NAMES`                                                                                                                                                                                                                               |
| Deck gun                                                                          | `BattleArmySetup.deckGun` (Harm); scheduled at battle start for round 2, effect `naval:deck-gun` re-schedules itself each round while its side holds a living stack; `strongestEnemy` picks by fight value, field order on a tie                                                                                                                                                                  |
| Wet Landing                                                                       | `BattleArmySetup.wetLanding`: Drenched 25 for 2 rounds on every stack of the side, after the abilities' battle-start hooks and before Morale and Luck (rule id `naval:wet-landing`)                                                                                                                                                                                                               |
| Layout choice                                                                     | `navalSetup` in `core/game/battle.ts` (only on naval maps), the table of 3.2; guns 20 + 15 per Seafaring rank, +20 with an Admiralty (`deckGunBonus` of the side's specials, bead 2), pirates (a sea stack not all Swimmers) 40; Wet Landing unless Seafaring 3. Numbers in `src/data/naval.ts`                                                                                                   |
| Rendering                                                                         | `render/battle/naval.ts`: deck, masts, crates, reefs and deck guns from the art of bead 9d (`src/assets/battle-pieces.ts`, by `NAVAL_PIECE_KEYS`, code drawers as the fallback; [classes/battle-props.md](../art/classes/battle-props.md)); water with glints, gangplanks and jetties, rails and foam in code; Swimmers on water drawn with their lower fifth below a waterline and a ripple ring |
| UI                                                                                | The layout's banner at the start; the deck gun as a cannonball tile on the round boundary of the turn queue; `?view=battle&naval=<layout>&steps=N` in the debug view; `tests/ui/naval-battle-check.mjs` takes muted screenshots of each layout                                                                                                                                                    |

Calls made in bead 5: a gangplank's deck ends and the deployment columns
never hold a crate or rock; a layout feature is never laid under a stack
placed by hand that it would block; the deck guns sit on the rail above
row 0 (the field's margins are too narrow beside the deployment columns);
sea guards advance by the
AI's existing "guards press" rule, with no new term.

## 19. Bead 3's API (bzc.151): the sea objects

What bead 3 built on beads 1 and 2, for the beads after it.

| Item                                                                                                           | Where                              | Meaning                                                                                                                                                                                               |
| -------------------------------------------------------------------------------------------------------------- | ---------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Catalogue rows (weight 0), `SEA_ROWS`                                                                          | `objectTypes.ts`, `mapObjects.ts`  | The twenty types of section 5; kinds: producers `mine`, the two dwellings `dwelling`, banks `bank`, Ferry Landing and Whirlpool `teleport`, Moored Boat `boat`, the rest `site`                       |
| `SEA_OBJECT_TYPE_IDS`, `SEA_PRODUCERS`, `SEA_DWELLINGS` and the rest                                           | `src/data/sea-objects.ts`          | The numbers of section 5                                                                                                                                                                              |
| `seaContents(type, rng, tier)`                                                                                 | `src/core/map/gen/sea-contents.ts` | Seeded `data` for the sea fill (bead 7): bank sizes, crews from the sea guardians and prizes; Flotsam, Sea Chest and Castaway contents; the Shrine of the Tides' spell; a Pirate Cove's Corsair watch |
| Placement data the sea fill sets                                                                               | object `data`                      | `dock: [x, y]` of a Shipwright (else the lowest-index sea cell beside it), `pair` of a Ferry Landing or Whirlpool                                                                                     |
| `mineResourceOf`, `mineIncome`, `mineName`                                                                     | `site-state.ts`                    | A producer's resource, daily yield (Pearl Bed 1 essence, Fishing Village 500 gold) and name, used by income and every card                                                                            |
| `whirlpoolLoss`, `sirensRockLosses`, `lossFv`, `twinOf`, `shipwrightDock`, `shipwrightRefusal`, `bottleTarget` | `sites.ts`                         | The rules' readers, for the cards and the naval AI (bead 8)                                                                                                                                           |
| `chestTerms`, `takeChest`                                                                                      | `adventure.ts`                     | A Sea Chest uses the treasure chest's choice at its own prices                                                                                                                                        |

| Call                                                                                                                                                                   | Why                                                                                                                      |
| ---------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------ |
| Pearl Beds and Fishing Villages are map object kind `mine`                                                                                                             | "Ownership and flags like mines": income, flags, the AI and the cards come with it                                       |
| The Shipwright sells at the town Shipyard's `SHIP_PRICE` (1000 gold and 10 wood; no Admiralty discount), as a site choice, with `dockOccupant`'s rule for a taken dock | 2.2: "at the same price"; one constant and one dock rule for both; the Admiralty halves prices only in its own town (17) |
| A whirlpool whose twin holds a ship or hero leaves the ship where it went in, and takes nothing                                                                        | "Comes out on its twin, if free"; a blocked twin is a wasted step, not a loss                                            |
| Sirens' Rock spares stacks under ten (a tenth rounded down) and shows the exact losses on its card and its one choice                                                  | 5.4: "the card shows the exact losses first; sailing on costs nothing"                                                   |
| A Message in a Bottle points at a seeded buried cache's 5x5 area, else a loose Marvel piece's cell, chosen at the visit                                                | The Roadside Inn's rumour, seeded by the game and the bottle so a reload cannot change it                                |
| Until bead 6 adds the naval spells, a Shrine of the Tides teaches a Storm spell of tier 1-3                                                                            | Its seeded spell must exist; `seaContents` switches to the five naval spells as soon as they are in                      |
| The Kraken's Deep's crew is Krakens (about 36% of the guard) and two stacks of Hammerheads                                                                             | 60% of 16000 in up to three stacks; one Kraken alone would be a third of the guard                                       |
| Sea objects have no sounds of their own yet: crossings use the waystone's, finds the treasure's, flags the flag's                                                      | The naval sounds are bead 9d's                                                                                           |
| Currents are not in bead 3                                                                                                                                             | Nothing places them before the generator's bead; bead bzc.173 added them (section 24)                                    |

## 20. Bead 6's API (bzc.154): naval spells, Seafaring and sea artifacts

| Item                                         | Where                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| -------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Call the Boat, Scuttle, Lily Road, Fair Wind | `core/magic/catalog.ts` (`naval: true`; Scuttle's target kind `ship`), effects in `core/magic/adventure.ts`, rules in `core/magic/naval-spells.ts` (`callTheBoat`, `callBerths`, `scuttleTargets`, `scuttleError`, `fairWindGain`); event `ship-called`                                                                                                                                                                                                                                          |
| Tidal Wave                                   | `core/magic/spells.ts` (`naval: true`), target rule `row` in `core/magic/targets.ts` (`rowHexes`; the battle AI aims it at each row holding an enemy); the battle screen shows the whole row as its footprint                                                                                                                                                                                                                                                                                    |
| Lily Road                                    | Day flag `lilyRoadDay` (magic store); `MoveContext.lily`, `isLilyCell`, `lilyStepCost` and step kind `lily` in `core/game/pathfinding.ts`; on naval maps the search has a second node per water cell for the hero on foot there; `moveHeroAlong` never leaves a hero on water                                                                                                                                                                                                                    |
| Seafaring                                    | `src/data/skills.ts` (the 25th id, Journey); weight from `SEAFARING_WEIGHT` (`core/game/hero.ts skillWeight`); `skillOffers` skips it off naval maps; effects `sea-movement-percent` and `sea-sight`                                                                                                                                                                                                                                                                                             |
| Sea artifacts                                | `src/data/artifacts.ts` (`naval: true`, `isNavalArtifact`); new effect kinds `sea-sight` (read by `sightRadius(hero, afloat)` and `naval.ts heroSight`) and `free-adventure-spell` (`freeAdventureSpells`, `isFreeAdventureCast`)                                                                                                                                                                                                                                                                |
| Conch of the Deep                            | Item act `conch-of-the-deep`, registered by `registerSpells` (it summons the magic's `HERMIT_CRAB`); `isFreeHexFor(state, hex, creature)` in `core/magic/targets.ts` lets a Swimmer summon land on a sea hex; keyword `hermit-crab`                                                                                                                                                                                                                                                              |
| The sea pool                                 | Guild: `guildSpells(..., naval)`, `townGuild(seed, town, naval)`; generator: `withNavalPools(naval, fn)` / `navalPoolsOn()` (`core/map/gen/naval-pools.ts`) gate `pickArtifact`, `pickSpell`, School Shrines, Scholars, tutors, witches, Tollhouses and volcanic loot; `pickSeaArtifact` gives the sea banks and the Sea Chest their half; `mysteryPool(grade, naval)`, `mysteryArtifactOf` reads `map.naval`; `battleSpellsOfTier(tier, naval)`, `navalSpellsOfTier`, `drawableSkillIds(naval)` |
| Icons                                        | Art bead 9c (bzc.159): every naval spell, Seafaring and sea artifact has its own icon (`docs/art/classes/icons.md`); the catalogue lists them by game id (`art/review/icon-catalogue-build.mjs`)                                                                                                                                                                                                                                                                                                 |

Calls made in bead 6:

| Call                                                                                                                                               | Why                                                                                                                                                        |
| -------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------- |
| The Ship in a Bottle uses a new effect kind, `free-adventure-spell`, not `adventure-magic`                                                         | `adventure-magic` is Wayfinder's numbers for every adventure spell; the Bottle names one spell, needs no page, no rank and no mana, and sets a Power floor |
| Call the Boat calls the nearest own empty ship by Chebyshev distance, to the first free sea cell beside the hero (straight first), or a chosen one | 7.1 says "within 10 + 5 x P cells"; straight berths are boarded without a corner                                                                           |
| A called ship need not share the hero's sea                                                                                                        | It is magic; 7.1 names only a distance                                                                                                                     |
| Lily Road crosses any shallow water, sea or lake, and the whole crossing (with the step off it) must fit in today's points                         | "Never stop on water" and "until the day ends": a walk that would end on the pads goes back to its last cell ashore                                        |
| From lily pads the hero neither boards, fights nor takes a pickup                                                                                  | Each would leave it standing on water                                                                                                                      |
| Tidal Wave's Harm is not an area Strike (Launched does not dodge it)                                                                               | A row has no centre; it is resolved stack by stack like Gust                                                                                               |
| Fair Wind is uncapped by the 3000 daily cap                                                                                                        | 7.1 caps the gain at 700, not the total                                                                                                                    |
| Off a naval map Seafaring's held ranks are never raised either                                                                                     | 7.3: weight 0 off naval maps; offering a useless rank would consume a draw                                                                                 |
| School Shrines and Scholars on a naval map may also teach the four naval adventure spells                                                          | 7.5 puts the five spells into those draws; on other maps they teach battle spells as before                                                                |
| The generator's naval pools are a switch (`withNavalPools`) the water modes (bead 7) turn on                                                       | No generated map is naval yet; every existing map's draws are unchanged (pinned named-map features hold)                                                   |

## 21. Bead 7's API (bzc.155): seas, islands and the sea fill

What the generator's water modes built on beads 1-6, for the naval AI
(bead 8) and the Saltglass Isles (bead 10).

| Item                                   | Where                                  | Meaning                                                                                                                                                                                                                       |
| -------------------------------------- | -------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `GenerateOptions.water` (`WaterMode`)  | `src/core/map/generate.ts`             | `"none"` (the default: today's generator byte for byte, never naval), `"coast"`, `"inland"`, `"islands"`; `waterModesFor(size)` / `waterModeFor(size, mode)`: Inland Sea and Islands on M, L, XL, else Coast                  |
| `GenerateInfo.sea` (`SeaReport`)       | `src/core/map/gen/sea.ts`              | The mode made, seas, share, sea zones (cells, tier, coast, hold), `seaZoneOf`, straits (channel, guard id), landings per coast-linked zone, start docks, objects placed by type, sea guards, unplaced                         |
| `config.sea`                           | `src/core/map/gen/config.ts`           | The per-size numbers below; Water None never reads them                                                                                                                                                                       |
| Carving                                | `src/core/map/gen/sea-water.ts`        | Coast: one or two coasts along map edges in the water stage. Inland Sea and Islands: the sea carved into the zone layout before the towns, each zone keeping a core of land; `GenState.seaPass` then makes the generator sail |
| The sea stage                          | `src/core/map/gen/sea.ts` (`placeSea`) | After the land objects: sea zones, reefs and straits, landings, access, rules, fill and guards; `prepareShores` sets landings aside before the land objects; `settleSeaMap` adds the Islands boats on the finished map        |
| Map data                               | objects                                | Strait guards: `data.strait` (and `data.holdStrait` into the Hold's moat); Islands start towns: `data.shipyard` (newGame builds the Shipyard); a Shipwright's `data.dock`; Ferry Landing and Whirlpool `data.pair`            |
| `StartFairness.openSea`, `firstStrait` | `src/core/map/fairness.ts`             | Naval maps only: days to the first deep sea cell (walking to the shore and sailing), and the fight value of the nearest strait guard that is not the Hold's; `travelCosts(..., { sail: true })`                               |
| Setup                                  | `src/ui/app.ts`                        | `GameSetup.water`, the Water row (Inland Sea and Islands greyed below Medium), `?water=` in the address, the last choice remembered in the browser (`WATER_SETTING_KEY`)                                                      |
| `withNavalPools`                       | `generate.ts`                          | A naval mode generates inside bead 6's naval pools; Water None outside them                                                                                                                                                   |
| Tools                                  | `tools/map-poster.mjs`, `?view=map`    | `--water` / `&water=`; `tests/ui/water-check.mjs` takes the muted setup and new-game screenshots                                                                                                                              |

**Per-size numbers** (`config.sea`):

| Item                                      | S           | SM          | M      | L                   | XL                  |
| ----------------------------------------- | ----------- | ----------- | ------ | ------------------- | ------------------- |
| Modes offered                             | None, Coast | None, Coast | all    | all                 | all                 |
| Coast: coasts (map edges)                 | 1           | 1           | 1      | 2                   | 2                   |
| Coast: water share                        | 8-15%       | 8-15%       | 8-15%  | 8-15%               | 8-15%               |
| Inland Sea: share                         | -           | -           | 25-35% | 25-35%              | 25-35%              |
| Inland Sea: sea zones                     | -           | -           | 1-2    | 2-3                 | 3                   |
| Islands: share                            | -           | -           | 45-60% | 45-60%              | 45-60%              |
| Islands: sea zones (with the Hold's moat) | -           | -           | 4-5    | 8-10                | 14-17               |
| Whirlpool pairs (Inland, Islands)         | -           | -           | 1      | 1-2                 | 2-3                 |
| Ferry pairs (Coast, Inland)               | 0           | 0           | 0-1    | 1                   | 1-2                 |
| Kraken's Deep                             | -           | -           | -      | 1 (Inland, Islands) | 1 (Inland, Islands) |
| Moored boats per sea (Coast)              | 1-2         | 1-2         | 1-2    | 1-2                 | 1-2                 |

Everywhere: 1.5 visitable sea objects per 100 sea cells; three landing cells
or more per coast-linked zone (five set aside before the land objects);
straits 1-3 cells wide; a sea guard on every sea object worth 1500 or more
but the access objects.

**Generation time** (one core, this machine, seeds 1-2): S 30-50 ms; M
200-300 ms; L 0.7-1.1 s; XL 1.8 s (Coast), 2.5-2.9 s (Islands), 3-4 s
(Inland Sea). Water None is today's: M about 200 ms, L about 700 ms, XL
about 1.9 s.

**Fairness** (section 8.4's two measures, `startFairness`): on M Inland Sea
and Islands maps (seeds 1-12) the first strait's guard is the same for
every start (one shared stack on every strait out of a start's home
waters), and the days to open sea are within half a day on 23 of 24 maps
(Islands M seed 4 spreads 0.57 days). Coast maps are not held to it: a
coast lies along one or two edges, so some starts are far from it by
design.

Calls made in bead 7:

| Call                                                                                                                                                                          | Why                                                                                                                                                                                                                |
| ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Water None is today's generator byte for byte (its lakes and short coasts stay scenery, never naval), and it is the default, in the generator and in setup                    | 8.1 named Coast the default, but Coast changes every map (8-15% water against today's 2-4%); the orchestrator asked that a default random map be today's unless a sea is asked for. The setup remembers the choice |
| Coast is a new, larger coast from its own stream, not today's coast promoted                                                                                                  | Today's coasts are 2-4% of the map, rarely a sea; 8.1 asks 8-15%                                                                                                                                                   |
| Seas are split into sea zones grown from far-apart seeds; a strait is a reef of grey rock (mountains in 2x2 blocks, wood where no block fits) along the seam with one channel | 8.2's straits need the sea zones parted; ships cannot squeeze between two land corners, so a 4-connected reef seals                                                                                                |
| Islands: the Hold's moat is a sea zone of its own, so its straits are the strongest (Krakens at ring 3)                                                                       | 8.5; the Hold's island reads as behind a ring of rocks                                                                                                                                                             |
| The waters off each start belong to one sea zone; a start's first straits share one guard                                                                                     | No reef across a dock; the 25% bound on the first strait                                                                                                                                                           |
| Open sea is the first deep cell (no land beside it), not the first cell of another zone                                                                                       | Computable from the map alone, and fair to measure; the zone-based reading spread a day between starts                                                                                                             |
| Shipwrights, moored boats, Ferry Landings and Whirlpools are never guarded                                                                                                    | They are the access guarantees of 8.4                                                                                                                                                                              |
| A Shipwright that finds no room takes a second, looser try (over shore wood or rock, beside a landing); a coast that still has none gets a short way cut to it (bead bzc.173) | 3x2 buildings on a crowded coast; every Coast sea has one                                                                                                                                                          |
| A start town too far from its sea gets a 4-connected inlet up to three steps from its door                                                                                    | 8.4's dock for every Inland Sea and Islands start                                                                                                                                                                  |
| A coast of a few cells of cliff is no coast link                                                                                                                              | 8.3; landings are counted for the zones whose coast had them                                                                                                                                                       |
| Sea decorations are not placed (currents came in bzc.173)                                                                                                                     | Follow-up: the art has none yet                                                                                                                                                                                    |
| Two starts never share an island on XL                                                                                                                                        | Simpler and fairer; XL islands are big enough                                                                                                                                                                      |

## 22. Bead 8's API (bzc.156): the naval AI

| Item                                                                                           | Where                         | Meaning                                                                                                                                                                                                  |
| ---------------------------------------------------------------------------------------------- | ----------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `reachFor(..., options)`, `ReachOptions.moored`                                                | `src/core/ai/reach.ts`        | On a naval map the AI's reach boards, sails, lands and crosses Lily Road's pads (pathfinding.ts's steps), in land-equivalent points; `moored` adds imagined ships (a dock, a berth). Dry maps: unchanged |
| `landPointsNow(state, hero)`                                                                   | `src/core/ai/reach.ts`        | The hero's points now in land-equivalent points (sea points x landMax / seaMax afloat)                                                                                                                   |
| `HarbourPlan`, `HARBOUR_RANK`, `SEAWARD_SHARE`                                                 | `src/core/ai/economy.ts`      | The harbour in the build order: towns with a dock only; Shipyard 40 on a seaward map (sea a fifth of the map or more), else 88; Lighthouse 64 after the first ship, else 104; Admiralty 98               |
| `harbourPlan`, `seaShare`, `shipsToScuttle`                                                    | `src/core/ai/naval-ai.ts`     | The plan's harbour part (nothing on a dry map); the sea's share of the map; the rivals' moored ships worth Scuttle                                                                                       |
| `AdventureAi` `buyShips`, `shipPays`, `callBoat`, `scuttle`, `fairWind`, `lilyRoad`, `toShore` | `src/core/ai/adventure-ai.ts` | Section 12's adventure rules (docs/design/AI.md, "The naval AI")                                                                                                                                         |
| `AiWeights.seaGuardsAdvance`, `deckGunsOn`                                                     | `src/core/battle/ai.ts`       | Neutral Swimmers on a field with sea fear no reach; the deck guns still to fire are a term of the board                                                                                                  |
| `worthMovingOn`, `endTurnWarnings`                                                             | `src/ui/hints.ts`             | Measure a hero afloat against its sea maximum (`dailyMaxOf`)                                                                                                                                             |

Calls made in bead 8:

| Call                                                                                                                                                             | Why                                                                                                                                                             |
| ---------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| A ship is bought or called when the planner, run again with it, finds a target it opens that scores 1.2 times its best now, the price spread over the days to it | Section 12's "outweigh 1000 gold and 10 wood plus the days to the dock" in the planner's own unit (value per day of travel), fights estimated as for any target |
| Only for a hero with no sea cell in its reach                                                                                                                    | "One ship per hero that needs one": a hero that can already board a ship needs none                                                                             |
| The Shipyard is early when the sea is a fifth of the map or more                                                                                                 | The water mode is not in the state; Coast is 8-15% water, Inland Sea 25-35%, Islands 45-60%                                                                     |
| Scuttle only a rival player's ship within 15 cells of our towns or with its owner's hero within 4                                                                | Section 12's denial; a neutral boat may still be ours to take                                                                                                   |
| Sea guards advance as a new weight (`seaGuardsAdvance`): no fear of reach                                                                                        | Bead 5 left it to "guards press", but a Swimmer kept out of a deck's reach to the round limit (a fixed open-water battle ended in round 15, now in round 3)     |
| Whirlpools and Ferry Landings are not planned as travel                                                                                                          | A ferry needs 300 points left on arrival and a whirlpool takes troops; a follow-up can add them to the reach as waystones are                                   |

## 23. Bead 10 (bzc.161): the Saltglass Isles

`saltglass-isles` in `src/data/named-maps.ts`: seed 3174 on today's
generator with Water Islands, six middle zones (two of them neutral towns,
one beside each start), one winter and one swamp zone, plus hand edits.
Tests: `tests/core/map/saltglass.test.ts` and the named-map tests.

| Item                                                                 | Where                      | Meaning                                                                                                                                                                    |
| -------------------------------------------------------------------- | -------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `NamedMapGen.water`, `startTerrains`, `middleTerrains`, `seaWeights` | `src/data/named-maps.ts`   | A `current` named map may ask for a water mode, its starts' grounds, the middle zones' grounds and sea fill weights. The other named maps set none and build byte for byte |
| Edit op `terrain`                                                    | `src/core/map/named.ts`    | Repaints cells on a naval map (reef, channel, spit, lagoon); painted open ground gets no decoration; deep water touching land turns shallow                                |
| `add`, `guard` on water                                              | `src/core/map/named.ts`    | Sea objects and sea guardians on a naval map; a coastal object may keep its back on the water                                                                              |
| A fresh map object                                                   | `buildNamedMap`            | Seas and docks are cached per map object, and the generator reads them before the edits                                                                                    |
| `startFairness` on naval maps                                        | `src/core/map/fairness.ts` | Every measure sails (a ship at hand assumed): on Islands everything off the home island lies across water                                                                  |
| `clearDockWays`                                                      | `gen/sea.ts`               | Shared by the generator and the named builder                                                                                                                              |

**What is on it.** The Realm (grass, north-west) and the Candy Kingdom
(frosting and steppe, south-east), each with its Shipyard, a boat at the
dock and a sign. Round the Hold: a jungle island with Parrotwhistle (Goblin),
the snowy islet with a Walrus Rookery (north-east), the lighthouse island
with Lamp Quay (Deepforge), the Shipwright and a Lighthouse (east), the
reef island with a medium Coral Grotto, a Siren Grotto and Mermaid Rocks
(south), the swamp island (south-west) with a Ferry Landing to the reef
island, and the pirate island with a Pirate Cove and a Fishing Village
(west). Three Shipwrecks and their Drowned Sailor watches among reefs in the
south-western waters; the Kraken (8, 13832) in the one channel into the
Hold's waters, north-east, with the Kraken's Deep outside it; the Lily
lagoon south-west of the Hold, three pads (600 movement points) from a spit
of the swamp island; a whirlpool pair (north and south); a Shrine of the
Tides (Lily Road) and a Message in a Bottle on each half; three event
tiles, one guarded at the Hold.

**Fairness** (`startFairness`, sailing; named-map bounds in brackets),
Realm / Candy: nearest neutral town 1.67 / 1.53 days (< 2); mines wood
0.43 / 0.50, ore 0.75 / 0.53, gold 1.08 / 1.44, essence 0.94 / 0.72 days
(spreads at most 0.36, < 0.75); free loot ratio 0.96 (> 0.85); free mines 1
and 1; sites ratio 0.82 (> 0.75); fights ratio 0.94 (> 0.85); start to start
3.9 days (> 3); open sea 0.45 / 0.39 days (spread < 0.5); first strait 1650
and 1650 (within 25%); the Kraken 1.95 / 1.94 days. 45% water, 465 objects,
98 neutral stacks, 15 banks, 3 or more landings on every island.

Calls made in bead 10:

| Call                                                                                                                                | Why                                                                                                                                          |
| ----------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------- |
| The ring current is eight 12-cell stretches clockwise along the outer waters (bead bzc.173)                                         | Section 9's "currents round the ring": one circuit round all the islands, clear of guards, objects and docks, alike in sense for both starts |
| Two neutral towns, on the jungle and the lighthouse islands                                                                         | Section 9 names none, but the named maps want a neutral town within two days of each start                                                   |
| The Realm's ground is grass and the Candy Kingdom's frosting                                                                        | A showcase map; the other grounds come from the middle islands                                                                               |
| One channel into the Hold's waters, north-east; the generator's other straits there are reef                                        | "Behind the Kraken's Deep strait" reads as one door, and north-east is as far from one dock as from the other                                |
| The generator's whirlpool pair is moved: its end inside the Hold's waters was a back door                                           | One door by ship                                                                                                                             |
| The Kraken's Deep is a bank beside the strait (a Medium map's generator places none) and its guard is a Kraken stack in the channel | Both halves of "the Kraken's Deep strait"                                                                                                    |
| The swamp island gets a path to its north-eastern arm and a spit into the reef; the lagoon is three cells                           | The generator's swamp lies too far from the Hold for one day's pads (200 a cell)                                                             |
| Both Shrines of the Tides teach Lily Road                                                                                           | Alike for both starts, and the lagoon needs the spell                                                                                        |
| The Ferry Landing pair spans about five cells of water between the swamp and the reef island                                        | The islands' facing shores (8.6's 2-5 cells is the generator's rule)                                                                         |
| The starts' free loot is evened with 800 gold by the Candy Kingdom's town                                                           | The named maps' fairness bounds                                                                                                              |
| The map's straits stay closed by its edits: `seaByHand` turns off the generator's strait sealing and its currents (bead bzc.173)    | Sealing the northern strait in the generator re-drew the whole sea fill the edits name by place; the hand-set rock is already there          |

## 24. Bead bzc.173: currents and the generator follow-ups

| Item                                        | Where                                             | Meaning                                                                                                                                                                                        |
| ------------------------------------------- | ------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `GameMap.currents?: SeaCurrent[]`           | `src/core/map/types.ts`                           | Naval maps only; absent on dry maps and older saves (the save stays v4). `validateMap` wants open water, each cell next to the one before, none used twice                                     |
| `currentNext`, `isWithCurrent`, `currentAt` | `src/core/game/naval.ts`                          | Cell to next cell downstream (cached per map); whether a step is along a current; the way it runs at a cell                                                                                    |
| `CURRENT_STEP_COST` (50)                    | `src/data/naval.ts`                               | `navalStepCost` charges it on a sail step along a current; `findNavalPath` scales its heuristic by it on a map with currents; `travelCosts` (sailing) counts it                                |
| `placeCurrents`                             | `src/core/map/gen/sea-currents.ts`                | Per sea zone on Inland Sea and Islands: `config.sea.<mode>.currents` (1-2) of `currentLength` (6-12) cells, along the long axis (turned when there is no room), from the `sea-currents` stream |
| `sealStraits`                               | `src/core/map/gen/sea-straits.ts`                 | The strait rule of 8.5; draws no random number, so a map without a stray door is unchanged                                                                                                     |
| `currentCells`, `currentMarks`              | `src/render/map/current-art.ts`                   | The drifting streaks and chevrons the map view draws over the water                                                                                                                            |
| `NamedMapGen.seaByHand`, edit op `current`  | `src/data/named-maps.ts`, `src/core/map/named.ts` | A named map that sets its sea's straits and currents itself                                                                                                                                    |

**What changed on generated maps** (Water None and dry named maps are byte
for byte as before): Inland Sea and Islands maps gain currents; maps where a
strait guard also opened a third sea zone (about 7 in 24 Medium Islands
seeds, 2 in 8 Large) gain reef rock there, and their sea fill re-draws;
the shared first-strait guards are recorded at the value they were sized by;
a strait guard that rounding left under 0.45 of its value gains creatures;
Coast seas without a Shipwright (about 1 in 15 Medium seeds) get one; an
Inland Sea whose far start pushed it past its share (up to 40%) is narrowed
away from its middle.

Calls made:

| Call                                                                                              | Why                                                                                                  |
| ------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------- |
| A current is a list of cells, not a direction and a line: only the step to the next cell is cheap | One rule for straight, diagonal and bending currents                                                 |
| No minimum depth or fog rule; a boat may lie on a current, an object may not stand on one         | Currents are water: seen once explored (2.8), sailed like any sea                                    |
| A zone with no 6-cell run of open water gets no current                                           | Short currents would read as noise                                                                   |
| A stray door is closed with rock rather than by moving the channel or adding a guard              | Changes only the maps that leaked; one door, one guard (8.5)                                         |
| The first-strait guard keeps its strength; its recorded value drops to the one it was sized by    | Raising the shared guard to the deepest zone's value would triple the first fight on some Large maps |
| The computer plans nothing special for currents                                                   | It takes them through the path costs                                                                 |

## 25. Bead bzc.201: nothing floats above or stands on the water

The user (round 13): flotsam's drop shadow "looks like it levitates above
water"; "the buoy does this well", "the siren's rock is good ... and so does
pearl bed"; the sea chest "looks nonsensical"; the siren grotto and the
lighthouse lack "the white foamy line"; the lighthouse, shipwreck and
whirlpool are too small; and "what we don't want to have is a jellyfish that
appears to be standing on the surface of the water". Rule: every sprite on
the sea sits **in** the water (cut at a waterline, foam and ripples round
it) or stands on a rock or islet with a white foam line round it, and
nothing on the water casts a ground shadow. Render only: maps, rules, saves
and fingerprints are unchanged. Absorbs bzc.171's "foam ring under sea
sites without a foam band".

| Item                                   | Where                            | Meaning                                                                                                             |
| -------------------------------------- | -------------------------------- | ------------------------------------------------------------------------------------------------------------------- |
| `SEA_SITE_LOOKS`, `SEA_CREATURE_LOOKS` | `src/render/map/sea-look.ts`     | The treatment of each sea object type and sea creature: `own`, `collar`, `sink` (depth, waterline), `perch`, `ship` |
| `paintSea`, `seaBox`                   | `src/render/map/sea-paint.ts`    | Pure pixels: the painted copy of a sprite and where it lies; cached per key by the map view on first draw           |
| `objectEntries(objects, onWater)`      | `src/render/map/scene.ts`        | A monster on a water cell is drawn by `seaMonsterEntry`; sea sites and pickups by their type; none has a shadow     |
| `placeSeaScenery`                      | `src/render/map/sea-scenery.ts`  | Small things afloat on open water of naval maps (art class doc: decorations.md "Sea scenery")                       |
| `?view=map&map=sea`                    | `src/render/map/sea-showcase.ts` | A review map with every sea site, pickup and sea-guarding creature                                                  |

Audit of every sprite that can stand on water:

| Sprite                                                                                                                                 | Before                                  | Now                                                                                                                          |
| -------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------- |
| Buoy, Mermaid Rock, Pearl Bed, Sirens' Rock                                                                                            | Own foam band; ground shadow            | Unchanged art, no shadow                                                                                                     |
| Whirlpool                                                                                                                              | 60 x 50, own foam; shadow               | New art 95 x 64 (`whirlpool-b#0`), own foam rim, no shadow                                                                   |
| Lighthouse                                                                                                                             | 55 x 80, no foam; shadow                | New art 69 x 103 (`lighthouse-b#2`) and a foam collar; no shadow                                                             |
| Siren Grotto, Shrine of the Tides, Coral Grotto (3 sizes), Kraken's Deep                                                               | No foam; shadow                         | Foam collar and ripple ring; no shadow                                                                                       |
| Shipwreck (3 sizes)                                                                                                                    | 89-121 px, sitting on the water; shadow | New art 119-142 px (`shipwreck-b#1-3`), sunk to its deck with foam; no shadow                                                |
| Flotsam, Sea Chest, Castaway, Message in a Bottle                                                                                      | Drop shadow, on top of the water        | Half sunk at a waterline with foam and ripples (the chest about half, the raft a few rows); no shadow                        |
| Jellyfish, Drowned Sailor, Hammerhead, Sea Serpent, Kraken, Bog Leech, Lagoon Lurker, Deep-Sea Diver; any other creature on a sea cell | Standing on the water with a shadow     | Half sunk (per-creature depth; others 30% of their height), foam and ripples, no shadow                                      |
| Siren, Giant Crab, Hermit Crab                                                                                                         | Standing on the water                   | On a flat reef rock in its foam collar                                                                                       |
| Corsair                                                                                                                                | A pirate standing on the water          | The pirate ship (10.1)                                                                                                       |
| A bank's or site's own crew (Shipwreck, Kraken's Deep, Pirate Cove watch)                                                              | Not drawn                               | Not drawn                                                                                                                    |
| Ships (sailing, moored, pirate)                                                                                                        | Hull cut at the waterline, no shadow    | Unchanged (the user: "fine as they are"); no wake is drawn yet                                                               |
| Currents                                                                                                                               | Streaks and chevrons on the water       | Unchanged: flat marks on the surface                                                                                         |
| Lily pads (Lily Road)                                                                                                                  | Flat on the water with a soft ring      | Unchanged                                                                                                                    |
| Reef rocks                                                                                                                             | Foam band and ripple ring               | Unchanged ("Reef looks fine")                                                                                                |
| Coastal sites (Fishing Village, Pirate Cove, Shipwright, Ferry Landing)                                                                | Stand on the shore                      | Unchanged: on land, they keep their ground shadow                                                                            |
| Sea scenery (new)                                                                                                                      | -                                       | Gulls sunk at a waterline; kelp under the surface; small reef rocks in foam (the planks and barrels went to the Flotsam, 28) |

Calls made:

| Call                                                                            | Why                                                                                      |
| ------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------- |
| Creatures are cut in the renderer, not redrawn                                  | "Done in the renderer so no new art is needed per creature"; battle sprites untouched    |
| The Siren and the crabs sit on a rock, the rest sink                            | A mermaid on a rock and a crab on a rock read; a jellyfish or a shark reads in the water |
| The Corsair is the pirate ship                                                  | The art exists for it (10.1); a pirate half under water reads as drowning                |
| The lighthouse gets the collar over its own foam line                           | The new art's one-pixel foam line is lost on the pale shallows                           |
| Sea scenery only on naval maps' open water, toned toward the water              | Lakes keep their look; nothing strewn may read as loot or crowd an object or a current   |
| Sizes over the footprint are allowed (the whirlpool is 95 px on its 80 px cell) | The user: drawing bigger than the footprint is fine if it reads right                    |

## 26. Bead bzc.206: the sea's texture

The open sea, the shallows and the lakes are painted in code instead of the
two imported tiles per depth: a soft depth drift and broken wave crests in
irregular rows, the glints running along the crests, lakes calmer
(`src/render/map/sea-texture.ts`; the look, the candidates and why B was
picked: [grounds.md "Water"](../art/classes/grounds.md#water-bead-bzc206)).
Render only: no map, rule or fingerprint changes. The naval battlefield's
sea hexes (3.8) are now painted with the same texture in the deep palette,
so a battle at sea is fought on the map's water; its glints are unchanged.
`?sea=old|a|b|c` on the map view shows the candidates for review.

## 27. Bead bzc.203: more on the open sea

The user (round 13): "On the sea there is not enough stuff. More flotsam and
jetsam, small islands, that kind of stuff. don't go overboard but
significantly more than now." After the sea fill of section 8.6 (unchanged:
1.5 visitable objects per 100 sea cells), three passes add to open water
(`scatterSea`, `src/core/map/gen/sea-scatter.ts`), each from its own stream
(`sea-clusters`, `sea-islets`, `sea-drift`), at rates per 100 sea cells of a
sea zone (`config.sea.scatter`; what rounding leaves of one zone carries to
the next):

| Pass            | Rate               | What                                                                                                                                                                                                                                                                                     |
| --------------- | ------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Guarded cluster | 0.15               | A sea rock (mostly a 2x2 block, else 1-2 cells of grey rock, drawn as reef rock in foam), a Sea Chest and one or two more sea pickups (Flotsam 3, Message in a Bottle 1, Castaway 1) beside it, all in the zone of control of one sea guard beside the rock, sized by their summed value |
| Islet           | 0.35               | Grey rock of 1, 2 or 2x2 cells (35%; drawn as reef rock) or sand of 2-4 cells (65%) with a palm or two and open sand; half the sand ones hold a land pickup (a wood, gold or ore pile, a chest or a campfire, all under 1500, unguarded) taken from a ship beside it (2.6)               |
| Drift           | 0.8 (2.0 since 28) | Loose Flotsam (4; 10 since 28) and Messages in a Bottle (1), two cells or more off any shore, off the map's edge row, four or more apart, with the fill's way-round rule                                                                                                                 |

**Where.** Every islet and cluster rock keeps three cells of water (chamfer)
to any land, reef or other islet, an empty 5x5 of its own sea zone round
each cell (no object, guard, channel, dock or the cells round them), two cells
off the map's edge, 0.75 day of sailing from every start and out of the
start zones. So none closes a strait, a dock or a way a ship needs (two cells
of water stay on every side), the first straits and the days to open sea are
as before, and nothing guarded or Grand lies near home. Currents are laid
after them and keep clear as they keep clear of objects. A cluster stands
only where its rock, guard and pickups fit; a sea too narrow for one gets
none. The islets' ground keeps its sand and rock when the ground settles
(they count as reefs there), their shore is no zone's landing, and the land
pickups on them are taken from a ship (a hero may also land on an open sand
cell and sail on).

**Shallows.** `markDeep` leaves only the eight cells round land shallow, so
a lone islet sat in a square of pale water (the orchestrator's review). Each
islet and cluster rock gets a rounded, lopsided blob of shallow water instead
(`roundShallows`, its own stream `sea-shallows`, after `markDeep`): a cell is
shallow within a radius of the islet's middle (nudged up to half a cell) of
its reach plus 1.5-2.1 cells, wavering with the angle by a one-lobed swell
(0.8-1.3, so the blob is lopsided), a two-lobed stretch at a slant (0.3-0.6)
and a three-lobed ripple (0.2-0.45), and by up to 0.35 from cell to cell. A
smaller, rounder radius still filled the 5x5 round a 2x2 rock and read as a
square. It only turns deep water shallow, so the eight cells round the land
stay shallow; deep slivers under `minDeep` turn shallow as in `markDeep`.
The map fingerprint does not hash depth, so the pins do not move with it.

**Guards and tiers.** A cluster's guard guards its two or three pickups
(`data.guards`) with their summed value, and rises with fortification to
their class and to its rich chest's artifact tier, as the land clusters'
(MAP_COMPOSITION 17); a rich Sea Chest (a Trinket, `pickSeaArtifact` at the
default `mostTier`) only in a sea zone of tier 2 or more, as the fill's.
Drift and islet loot are below 1500 and unguarded.

**Before and after** (objects with a sea entrance or on an islet, not guards
or boats, per 100 sea cells; seeds 1-4, L 1-2; `info.sea.isletCount`,
`clusters`, `drift`):

| Map       | Sea cells | Objects /100 before | After | Pickups /100 before | After | Islets / map | Clusters / map |
| --------- | --------- | ------------------- | ----- | ------------------- | ----- | ------------ | -------------- |
| S Coast   | 125       | 0.80                | 1.80  | 0.00                | 1.00  | 0.3          | 0              |
| M Coast   | 440       | 1.19                | 2.57  | 0.40                | 1.77  | 1.3          | 1.0            |
| M Inland  | 1510      | 1.13                | 2.44  | 0.38                | 1.68  | 5.3          | 2.0            |
| M Islands | 2440      | 1.40                | 2.68  | 0.46                | 1.73  | 6.3          | 3.8            |
| L Coast   | 1050      | 1.08                | 2.53  | 0.38                | 1.82  | 4.0          | 2.0            |
| L Inland  | 3670      | 1.29                | 2.47  | 0.47                | 1.63  | 13.0         | 5.5            |
| L Islands | 5660      | 1.42                | 2.59  | 0.57                | 1.73  | 17.0         | 7.0            |

About double the things on the water (1.8-2.3x; the pickups count the islets'
land pickups too), three to five times the pickups, and an islet or a
cluster rock every 200-250 sea cells: open water still reads as open sea
(screenshots in `.orchestration/review/bzc.203/`).

**The naval named maps** get the scatter too (`namedScatter` in
`src/core/map/named.ts`; `NamedMapGen.seaScatter: false` would keep a map's
sea bare): the random maps' rates, but nothing within three cells of a cell
any edit names (`avoid`: where an edit adds, guards, removes, sets, paints or
lays a current, so the hand-built sea and every edit's place stay as drawn),
nothing within two days of sailing from a start (`awayDays`: the starts'
first two days stay as balanced, MAP_COMPOSITION 17.3, so the fairness bounds
hold unchanged), and none of the sea types its `seaWeights` leave to the
edits (the Saltglass Isles place their two bottles by hand, each pointing at
a cache, so neither its drift nor its clusters hold one). Their bases and
built maps were re-pinned (`tests/core/map/named.test.ts`):

| Map                 | Sea things /100 before | After | Pickups /100 before | After | Islets | Clusters | Drift | Objects   |
| ------------------- | ---------------------- | ----- | ------------------- | ----- | ------ | -------- | ----- | --------- |
| The Tenfold Shore   | 1.28                   | 2.54  | 0.46                | 1.70  | 18     | 8        | 42    | 1200→1272 |
| The Saltglass Isles | 2.01                   | 2.67  | 0.87                | 1.53  | 1      | 2        | 10    | 490→508   |

The Saltglass Isles gain less: its narrow waters are hand-built round the
edits (reefs, the ring current, the graveyard), and most open water lies
within two days of a start.

Calls made:

| Call                                                                                                                | Why                                                                                                                                         |
| ------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------- |
| The fill stays as it was; the new things come after it from their own streams                                       | The fill's sites, guards and access objects keep their places; the passes can be tuned or turned off alone                                  |
| A cluster's pickups lie in its guard's zone of control, not behind a wall                                           | At sea there is no nook to close; reaching for a pickup in a zone of control is a fight (RULES_V2 5.6, 2.7), so one guard holds all of them |
| A cluster's rock is mostly a 2x2 block                                                                              | A lone stone reads as the sea scenery's rocks, not as a place                                                                               |
| Islets hold land pickups, not sea ones                                                                              | The sea pickups are drawn half sunk at a waterline (25); on sand they would sink into the beach                                             |
| Rock islets are grey rock (wasteland mountain or wood), sand islets sand with forest                                | The reef art draws grey rock in the sea as rocks in foam (`reefs.ts`); forest on sand is the desert grove (palms, cacti)                    |
| The naval named maps get the scatter, off their edits' places and their starts' first two days; re-pinned           | The user's complaint most likely came from the Tenfold Shore; the fill their edits name keeps its places, and their fairness is as authored |
| The loose things ashore may differ on a naval map (the litter weighs the loot a start reaches, sailing, which grew) | Random maps with water change on purpose (8.7); Water None and the dry named maps are byte for byte as before                               |

## 28. Bead bzc.242: what floats is mostly resources

The user (round 18): "Most of the stuff floating on the sea is just
decoration. it is supposed to be resources. flotsam and jetsam should
contain wood and maybe a bit of gold etc. some floaty stuff can be
decoration - like seaweed. but most should be resources. mostly basic
stuff, on occassion something valuable."

Before, the render-only sea scenery (section 25: planks, barrels, gulls,
kelp, small rocks) outnumbered the sea pickups three to five times, and a
third of it was planks and barrels that looked like loot. Now:

- **Flotsam holds resources and looks like what it holds**
  (`FLOTSAM` in `src/data/sea-objects.ts`, `flotsam()` in
  `gen/sea-contents.ts`; `data.prize`, `data.look`, `data.value`):

  | Look                     | Weight | Holds                  | Value    |
  | ------------------------ | ------ | ---------------------- | -------- |
  | logs                     | 45     | 5-10 wood              | 500-1000 |
  | wreckage (the old art)   | 20     | 4-6 wood, 300-500 gold | 700-1100 |
  | barrel                   | 15     | 400-700 gold           | 400-700  |
  | crate                    | 14     | 3-6 ore                | 450-900  |
  | crystals (the rare find) | 6      | 2 essence              | 1000     |

  All under the sea guards' 1500, so Flotsam floats loose. The other
  valuable finds are the fill's and the clusters' Sea Chests (gold or
  experience; a Trinket in the rich chest of tiers 2-3), unchanged. The
  hover card and the visit say what it holds ("Afloat: 5 wood"); the art
  is `big-pickups/sea-b` (docs/art/classes/map-objects.md).

- **More drift** (section 27): 2.0 Flotsam and bottles per 100 sea cells
  (was 0.8), weighted 10:1 (was 4:1, so the bottles stay about as many),
  three or more cells apart (was four). A naval named map's drift lies two
  days or more from every start, as its islets and clusters; the Tenfold
  Shore's three (`NamedMapGen.driftAwayDays`): its southern start reaches
  far more open sea within three days than the other two, and the fairness
  bounds count sites there.
- **Less scenery, none that looks like loot**
  (`src/render/map/sea-scenery.ts`): the planks and barrels are gone (the
  pickups' barrel is the Flotsam's), and a map's sea gets at most a third
  as many pieces as it has sea pickups on its water (`seaSceneryCap`):
  gulls, kelp and the small reef rocks, drawn from the candidates by a
  hash so they spread over the whole sea.

The fill's stream is not moved: a Flotsam's contents come from a fork of
the stream, and the stream steps on as the old roll stepped it, so every
naval map's fill (and the named maps' edits drawn on it) keeps its places.

**Before and after** (sea pickups, Flotsam, Sea Chest, Castaway and Message
in a Bottle on water, against the scenery pieces; `tests/core/map/sea-flotsam.test.ts`
and `tests/render/sea-look.test.ts` pin them):

| Map                 | Water cells | Pickups before | After | Scenery before | After | Pickups : scenery before | After |
| ------------------- | ----------- | -------------- | ----- | -------------- | ----- | ------------------------ | ----- |
| The Saltglass Isles | 2328        | 35             | 47    | 104            | 16    | 0.34                     | 2.94  |
| The Tenfold Shore   | 5404        | 83             | 89    | 396            | 30    | 0.21                     | 2.97  |
| Islands M, seed 1   | 2575        | 41             | 72    | 115            | 24    | 0.36                     | 3.00  |
| Islands L, seed 2   | 5415        | 91             | 156   | 283            | 52    | 0.32                     | 3.00  |
| Inland M, seed 1    | 1545        | 24             | 42    | 83             | 14    | 0.29                     | 3.00  |
| Inland L, seed 3    | 3544        | 54             | 95    | 211            | 32    | 0.26                     | 2.97  |
| Coast M, seed 1     | 470         | 6              | 11    | 41             | 4     | 0.15                     | 2.75  |

Over these seven maps the 386 Flotsam hold: wood only 43%, wood and gold
20%, gold 18%, ore 13%, essence 6%; with the 57 Sea Chests, 79 of the 512
sea pickups (about one in six) are a valuable find. The Tenfold Shore gains
least: its drift now keeps a day further from its starts.

Calls made:

| Call                                                                                     | Why                                                                                                               |
| ---------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------- |
| The ratio is held by capping the scenery at a third of the pickups, not by tuning shares | Pickup density differs by mode and map; a cap gives about 3:1 on every naval map                                  |
| The rare find is two essence in Flotsam, not a Trinket                                   | A Flotsam's prize is lost if the backpack is full; the Sea Chest already offers a Trinket and handles a full pack |
| The Tenfold Shore's drift keeps out of its starts' first three days                      | At two days the Tenfold Shore's southern start reached 17 more sites than the others and broke the fairness bound |
| The old wreckage art stays as the wood-and-gold look                                     | It is the accepted Flotsam take; the four new looks come from one US$0.08 call                                    |
