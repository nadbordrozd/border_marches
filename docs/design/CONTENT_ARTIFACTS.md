# Content: artifacts and consumables

Status: content for v0.2 (bead `border_marches-bzc.6`, 2026-11-24).

94 artifact kinds: 30 Trinkets, 34 Wonders (six of them for the adventure
map and six tomes, bead bzc.307), 6 cursed Wonders, 12 Marvel pieces that assemble into 4 Marvels, and 12
consumables. The naval layer adds eight sea artifacts, drawn only on naval
maps ([NAVAL.md](NAVAL.md) 7.4 and 7.5, bead bzc.154).
[RULES_V2.md](RULES_V2.md) section 4 governs. Condition kinds are defined
in [CONTENT_SPELLS.md](CONTENT_SPELLS.md).

## 1. Conventions

- **Value** is in gold. It sizes the guard (see
  [CONTENT_MAP_OBJECTS.md](CONTENT_MAP_OBJECTS.md#2-values-and-guards)) and
  the price: sites sell at value and buy at half. Values sit around the
  grade values of RULES_V2 4.2 (Trinket 2000, Wonder 5000, piece 6000,
  Marvel 20000).
- **Form** is one of the five forms of RULES_V2 4.6. A
  piece of text never names a form or a condition (section 11). "Battle start" rules
  resolve as visible steps before round 1 and use selectors (strongest,
  weakest, fastest; slowest is the lowest Speed, ties to the lowest field
  order). "Item act" is once per battle, before a friendly stack acts.
  "Reaction" fires once per action in the heroes' place in the order.
  Bead bzc.307 added two forms: rules that act at the start of every battle
  round, and rules that act after a battle won (`src/core/game/aftermath.ts`).
- "Your" means the side the hero commands when the rule acts. Conditions
  made by artifacts have the school of their kind and count as tier 1 for
  Trinkets, 3 for Wonders and pieces, 5 for Marvels (charge, RULES_V2 2.7).

## 2. Trinkets (30)

Stat modifiers only.

| Trinket                        | Slot   | Value | Rule                                             |
| ------------------------------ | ------ | ----- | ------------------------------------------------ |
| **Tin Sabre**                  | Weapon | 1000  | +1 Attack.                                       |
| **Parade Sword**               | Weapon | 2000  | +2 Attack.                                       |
| **Ringmaster's Whip**          | Weapon | 3000  | +3 Attack.                                       |
| **Pot Lid**                    | Shield | 1000  | +1 Defense.                                      |
| **Tollgate Door**              | Shield | 2000  | +2 Defense.                                      |
| **Manhole Cover**              | Shield | 3000  | +3 Defense.                                      |
| **Reading Glasses**            | Head   | 2000  | +2 Lore.                                         |
| **Thinking Cap**               | Head   | 2000  | +2 Power.                                        |
| **Second-Best Breastplate**    | Torso  | 3000  | +1 Attack and +2 Defense.                        |
| **Star-Chart Robe**            | Torso  | 3000  | +2 Power and +1 Lore.                            |
| **Sprig Pendant**              | Neck   | 2000  | +2 Power for Bloom pages.                        |
| **Sealing-Wax Locket**         | Neck   | 2000  | +2 Power for Accord pages.                       |
| **Fob Chain**                  | Neck   | 2000  | +2 Power for Clock pages.                        |
| **Mourning Brooch**            | Neck   | 2000  | +2 Power for Hush pages.                         |
| **Lightning-Glass Bead**       | Neck   | 2000  | +2 Power for Storm pages.                        |
| **Four-Leaf Buttonhole**       | Neck   | 2000  | +1 Luck.                                         |
| **Regimental Sash**            | Cloak  | 2000  | +1 Morale.                                       |
| **Clerk's Cape**               | Cloak  | 2000  | Your pages cost 10% less mana.                   |
| **Oilskin of Deep Pockets**    | Cloak  | 2000  | +15% maximum mana.                               |
| **Knuckle-Dusters**            | Ring   | 2000  | +1 Attack and +1 Defense.                        |
| **Signet of the Minor Office** | Ring   | 2000  | +1 Power and +1 Lore.                            |
| **Moneylender's Ring**         | Ring   | 2000  | +125 gold each day while its hero is on the map. |
| **Seven-Furlong Boots**        | Feet   | 2500  | +10% movement points.                            |
| **Sensible Shoes**             | Feet   | 2000  | +200 movement points.                            |
| **Galoshes**                   | Feet   | 1500  | Wasteland costs this hero 100 per straight step. |
| **Lucky Penny**                | Pocket | 2000  | +1 Luck.                                         |
| **Brass Bugle**                | Pocket | 2000  | +1 Morale.                                       |
| **Spyglass**                   | Pocket | 1500  | +1 sight radius.                                 |
| **Thermos of Strong Tea**      | Pocket | 1500  | +2 daily mana return.                            |
| **Scholar's Bookmark**         | Pocket | 1500  | +10% to every XP gain.                           |

## 3. Wonders (34)

Rewritten in bead bzc.307 (section 11): each does something strong found
alone, and says it in one plain sentence with its numbers. The Flypaper
Ribbon came with the Candy Kingdom
([FACTION_CANDY.md](FACTION_CANDY.md#52-new-content-outside-the-faction)),
the Pocket Boiler with the Deepforge
([FACTION_DWARVES.md](FACTION_DWARVES.md#52-new-content-outside-the-faction)).

"Your strongest stack" for an effect that lasts all battle is the stack
worth the most when the battle began, however many it has lost since; when
it dies, the next one takes its place. "Once a battle" is an item the hero
uses before one of its stacks acts; it does not use the round's spell.

| Wonder                               | Slot   | Value | Rule, as the game says it                                                                                                  |
| ------------------------------------ | ------ | ----- | -------------------------------------------------------------------------------------------------------------------------- |
| **Winter's Pocket Watch**            | Pocket | 6000  | The fastest enemy stack misses its turn in the first round of every battle.                                                |
| **Sexton's Spade**                   | Weapon | 5000  | After a battle you win, Skeletons worth a tenth of the health of everything that died on both sides join your army.        |
| **The Bellhop's Cap**                | Head   | 6000  | Once a battle, move one of your stacks to any free hex.                                                                    |
| **Tinderbox**                        | Pocket | 5000  | Once a battle, your hero may cast a second spell in the same round.                                                        |
| **Watering Can**                     | Pocket | 4000  | At the start of every battle round your most wounded stack heals 25 HP, and 5 more per hero level, bringing back its dead. |
| **Gardener's Apron**                 | Torso  | 4000  | After a battle you win, a quarter of the creatures you lost come back.                                                     |
| **Thornmail Vest**                   | Torso  | 5000  | An enemy that hits any of your stacks in melee takes 10 damage, and 5 more per hero level.                                 |
| **Hedge-Clipper Shears**             | Weapon | 4000  | Every enemy stack moves 1 hex less in battle.                                                                              |
| **Cider Flask**                      | Pocket | 4000  | Once a battle, one of your stacks heals 150 HP, bringing back its dead.                                                    |
| **Notary's Seal**                    | Ring   | 5000  | Your strongest stack takes half damage from attacks in the first 2 rounds of every battle.                                 |
| **Umbrella of State**                | Shield | 5000  | All your stacks take 30% less damage from spells, all battle.                                                              |
| **Lightning Rod**                    | Weapon | 5000  | At the start of every battle round lightning deals 20 damage, and 5 more per hero level, to the strongest enemy stack.     |
| **Pressed Olive Branch**             | Neck   | 4000  | The strongest enemy stack deals 30% less damage, all battle.                                                               |
| **Drum Major's Baton**               | Weapon | 4000  | All your stacks move 1 hex further in battle.                                                                              |
| **Metronome Spurs**                  | Feet   | 4000  | All your stacks act before the enemy in the first round of every battle.                                                   |
| **Bailiff's Greatcoat**              | Cloak  | 5000  | After every battle you win you collect 500 gold, and 100 more per hero level.                                              |
| **Felt Slippers of the Night Shift** | Feet   | 4000  | The strongest enemy shooter cannot shoot in the first 2 rounds of every battle.                                            |
| **Bloodstone Ring**                  | Ring   | 5000  | Your strongest stack heals a quarter of the damage it deals, bringing back its dead.                                       |
| **Leaky Bucket**                     | Head   | 4000  | Your damage spells deal 30% more damage.                                                                                   |
| **Whetstone Pendant**                | Neck   | 6000  | Your strongest stack deals 25% more damage.                                                                                |
| **Flypaper Ribbon**                  | Pocket | 4000  | An enemy that attacks one of your stacks, from near or far, cannot walk until the end of the next round.                   |
| **Pocket Boiler**                    | Pocket | 4000  | Your stacks that Defend take half damage from attacks until their next turn.                                               |

### 3.1 Wonders of the map (6)

They work on the adventure map. The named maps' generated loot leaves them
out (their other objects would move); bags, sites and later loot hold them.

| Wonder                          | Slot   | Value | Rule, as the game says it                                                                                 |
| ------------------------------- | ------ | ----- | --------------------------------------------------------------------------------------------------------- |
| **The Town Bell**               | Pocket | 5000  | Once a day, ring it to bring this hero to your nearest town; it takes all the movement the hero has left. |
| **Money Tree in a Pot**         | Pocket | 8000  | +500 gold each day while the hero is on the map.                                                          |
| **Quartermaster's Wagon Wheel** | Shield | 5000  | +1 wood and +1 ore each day, and +1 essence every second day, while the hero is on the map.               |
| **Bottomless Teapot**           | Pocket | 5000  | This hero starts every day with full mana.                                                                |
| **Recruiting Poster**           | Cloak  | 5000  | Each new week, every dwelling in your towns grows 10% more creatures, at least 1 more.                    |
| **Opera Glasses**               | Head   | 5000  | This hero sees 5 cells farther, and sees the stats, mana and artifacts of every enemy hero in its sight.  |

| Rule                    | How it is counted                                                                                                                                                                                                                                        |
| ----------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| The Town Bell           | From the hero sheet: pick the bell, then **Ring it** (the button names the town). The nearest town counts cells as a king moves; a town whose gate another hero holds is passed over. Not at sea, not with no movement left, not from one of your towns. |
| Money Tree, Wagon Wheel | Paid with the day's income, in the income's own list.                                                                                                                                                                                                    |
| Bottomless Teapot       | At the day's start; mana above the maximum is kept.                                                                                                                                                                                                      |
| Recruiting Poster       | On day 1 of a week, for every built dwelling that grows that week: a tenth, rounded down, at least 1. Two posters do not add up. The recruit window shows it.                                                                                            |
| Opera Glasses           | The card of an enemy hero within the wearer's sight.                                                                                                                                                                                                     |

### 3.2 Tomes (6)

One for each faction. While a hero wears it, that faction's own spells of
levels 1 to 3 ([MAGIC_V3.md](MAGIC_V3.md)) are in its spellbook, marked
"from a tome", at the usual mana and Power; taken off, they are gone. A guild
still teaches the same spells for good. All six are in the loot of generated
maps, in Mystery Bags and in the gallery (bead bzc.312); the named maps keep
the loot they were authored with (`lootWithout`), unless an edit places one.

| Tome                                 | Slot   | Value | Rule, as the game says it                                                                     |
| ------------------------------------ | ------ | ----- | --------------------------------------------------------------------------------------------- |
| **The Royal Hymnal**                 | Pocket | 5000  | This hero can cast the Realm's own spells of levels 1 to 3, whatever its own faction.         |
| **The Book of the Dead Tired**       | Pocket | 5000  | This hero can cast the Restless' own spells of levels 1 to 3, whatever its own faction.       |
| **Loud Noises, Volume One**          | Pocket | 5000  | This hero can cast the Goblin Horde's own spells of levels 1 to 3, whatever its own faction.  |
| **Grandmother's Cookbook**           | Pocket | 5000  | This hero can cast the Candy Kingdom's own spells of levels 1 to 3, whatever its own faction. |
| **The Owner's Manual**               | Pocket | 5000  | This hero can cast the Deepforge's own spells of levels 1 to 3, whatever its own faction.     |
| **Cave Paintings, Portable Edition** | Pocket | 5000  | This hero can cast the Lost World's own spells of levels 1 to 3, whatever its own faction.    |

## 4. Cursed Wonders (6)

Labelled cursed everywhere, worn by choice, then stuck until lifted
(RULES_V2 4.3).

| Cursed Wonder                       | Slot   | Value | Rule, as the game says it                                                                                                                           |
| ----------------------------------- | ------ | ----- | --------------------------------------------------------------------------------------------------------------------------------------------------- |
| **The Albatross**                   | Neck   | 4000  | +4 Attack and +4 Defense. Drawback: your strongest stack takes 30% more damage from attacks and cannot strike back.                                 |
| **Coat of Embers**                  | Cloak  | 4000  | All your stacks have +4 Attack in the first 3 rounds of every battle. Drawback: each of them takes 8 damage a round in those rounds.                |
| **IOU Pad**                         | Pocket | 4000  | +3 Power. Drawback: your strongest stack takes 80 damage at the end of round 3 of every battle.                                                     |
| **Sleeping Cap of the Night Watch** | Head   | 4000  | +4 Lore and 2 more mana back each day. Drawback: your fastest stack sleeps through the first 2 rounds of every battle, unless something damages it. |
| **Ball and Chain**                  | Feet   | 4000  | +5 Defense. Drawback: all your stacks act after the enemy and cannot wait in the first 2 rounds of every battle.                                    |
| **The Thirteenth Chime**            | Ring   | 4000  | +3 Power and +3 Lore. Drawback: your 2 strongest stacks act last and cannot wait in the first 3 rounds of every battle.                             |

## 5. Marvels and their pieces (4 Marvels, 12 pieces)

A hero wears at most one Marvel. Each piece is a Wonder by grade, worth
6000; an assembled Marvel is worth 20000 and takes the slot shown. A
Marvel assembled from a cursed piece is cursed (RULES_V2 4.5).

Since bead bzc.245 every Marvel is a great artifact, clearly above any
Wonder: its rule switch plus a large bonus (up to +10 primary stats, or
an army-wide effect that lasts the whole battle). The user: "the game
should have great super powerful artifacts", guarded by tier 6
creatures. Its text in the game is one plain sentence with its numbers,
given below as **Rule**; section 10 lists the change.

### The Second Left Glove

Slot: Ring. Value 20000. **Rule:** +4 Power and +4 Lore, and your hero may cast two spells every round if they are of different schools.

| Piece                  | Slot  | Value | Rule, as the game says it                                                           |
| ---------------------- | ----- | ----- | ----------------------------------------------------------------------------------- |
| **The Glove's Thumb**  | Ring  | 6000  | In round 1 of every battle your hero may cast two spells.                           |
| **The Glove's Lining** | Cloak | 6000  | Your spells cost 25% less mana.                                                     |
| **The Odd Cufflink**   | Ring  | 6000  | Whenever your hero casts a spell, your strongest stack gets +3 Attack for 2 rounds. |

### The Hourglass with No Bottom

Slot: Pocket. Value 20000. Cursed. **Rule:** All your stacks move 2 hexes further and act before the enemy all battle, and no effect on your stacks, good or bad, wears off, except those that stop a stack from acting.

| Piece               | Slot   | Value | Rule, as the game says it                              |
| ------------------- | ------ | ----- | ------------------------------------------------------ |
| **The Upper Bulb**  | Pocket | 6000  | Harmful effects on your stacks end 1 round sooner.     |
| **The Lower Bulb**  | Neck   | 6000  | Helpful effects on your stacks last 1 round longer.    |
| **A Pinch of Sand** | Pocket | 6000  | Once a battle, one of your stacks takes an extra turn. |

### Treaty Ink

Slot: Pocket. Value 20000. **Rule:** +3 Power and +3 Lore, and all battle the damage done to your strongest stack hits the strongest enemy stack instead; when either dies, the nearest stack takes its place.

| Piece                   | Slot   | Value | Rule, as the game says it                                                                                  |
| ----------------------- | ------ | ----- | ---------------------------------------------------------------------------------------------------------- |
| **The Quill**           | Weapon | 6000  | +2 Power and +2 Lore.                                                                                      |
| **The Blotter**         | Shield | 6000  | Your strongest stack takes 25% less damage from attacks, all battle.                                       |
| **The Unsigned Treaty** | Torso  | 6000  | In the first round of every battle, damage to your strongest stack hits the strongest enemy stack instead. |

### The Unspent Page

Slot: Neck. Value 20000. **Rule:** +5 Power and +5 Lore, and one spell you pick when you put this on can be cast again and again in a battle.

| Piece                   | Slot   | Value | Rule, as the game says it                                              |
| ----------------------- | ------ | ----- | ---------------------------------------------------------------------- |
| **The Torn Corner**     | Pocket | 6000  | Each of your level 1 spells can be cast twice a battle.                |
| **Bookbinder's Thread** | Ring   | 6000  | The first scroll you cast each battle is not used up.                  |
| **The Missing Page**    | Head   | 6000  | +4 Power, but your hero cannot cast its highest-level spell in battle. |

## 6. Consumables (12)

Carried in the backpack and used on the adventure map.

| Consumable                 | Kind   | Value | Rule when used                                                                                                                 |
| -------------------------- | ------ | ----- | ------------------------------------------------------------------------------------------------------------------------------ |
| **Bottled Cheer**          | Potion | 400   | +1 Morale until the hero's next battle ends.                                                                                   |
| **Jar of Fair Chances**    | Potion | 400   | +1 Luck until the hero's next battle ends.                                                                                     |
| **Blue Tonic**             | Potion | 500   | The hero gains 20 mana, which may take it above its maximum once.                                                              |
| **Road Cordial**           | Potion | 500   | +400 movement points today.                                                                                                    |
| **Fire-Eater's Draught**   | Potion | 600   | In the hero's next battle its strongest stack starts Fired Up 4, clock 3.                                                      |
| **Witch-Hazel**            | Potion | 600   | In the hero's next battle its weakest stack starts with Mending 10, clock 4.                                                   |
| **Late-Harvest Cordial**   | Potion | 600   | In the hero's next battle its strongest stack starts with Ripening 20, clock 4.                                                |
| **Elixir of Hindsight**    | Potion | 1000  | The hero's next skill offer or feat draft is redrawn once, with the seed advanced by one.                                      |
| **Dog-Eared Map**          | Paper  | 800   | Marks the exact cell of the nearest buried cache not marked yet, with a red cross on the map.                                  |
| **Letter of Safe Conduct** | Paper  | 1200  | A neutral stack adjacent to the hero with stack FV at most 3000 has no zone of control against this player until the day ends. |
| **Signal Lantern**         | Tool   | 500   | Reveals the cells in a disc of radius 8 around the hero.                                                                       |
| **Collapsible Shovel**     | Tool   | 500   | The hero digs now for 300 movement points, whatever it has already spent today.                                                |

### 6.1 Using a consumable (the rule RULES_V2 lacks)

Proposed as RULES_V2 4.7, for the engine bead to adopt:

- A consumable is an artifact with no slot. It is never worn. Each takes
  one backpack slot; up to three of the same kind share a slot.
- **Use** is an adventure-map action of the hero carrying it, legal only
  on its player's turn and never during a battle. It costs no movement
  points unless the item says so. The item is destroyed and its effect
  applies at once.
- An effect "until the hero's next battle ends" or "in the hero's next
  battle" is recorded on the hero and shown on the hero screen. It is a
  one-battle Morale or Luck bonus (RULES_V2 6) or a battle-start rule
  (RULES_V2 4.6, form 2, resolved with the hero's artifacts). It ends when
  that battle ends, however it ends.
- A hero has at most one pending effect of each consumable kind; a second
  use of the same kind is refused and the item is kept.
- Consumables are handed over, traded, won and lost exactly as artifacts.
  The AI may use them.

## 7. Rule switches this content needs

RULES_V2 4.6 form 5 keeps a fixed table of engine switches. These are the
ones this catalogue uses, artifacts, feats and vows together.

| Switch                                                         | Used by                                                                                                         | Bound by                           |
| -------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------- | ---------------------------------- |
| Second cast in a round, of a school other than the first's     | The Second Left Glove (bead bzc.245; it was opposed only)                                                       | Casts 2 per round (RULES_V2 1.11)  |
| Any second spell, once a battle                                | Tinderbox (bead bzc.307)                                                                                        | Casts 2 per round                  |
| Second cast in round 1, any school                             | Vow of the Opening, The Glove's Thumb                                                                           | Casts 2 per round                  |
| The first scroll each battle does not use the cast             | Packrat rank 3                                                                                                  | Casts 2 per round                  |
| Clocks on conditions on own stacks do not tick, Holds excepted | The Hourglass with No Bottom                                                                                    | Never Holds                        |
| Banes on own stacks land 1 round shorter; boons 1 round longer | The Upper Bulb; The Lower Bulb                                                                                  | At least 1 round; at most 9        |
| Every cast gives the strongest stack +3 Attack for 2 rounds    | The Odd Cufflink                                                                                                | Casts 2 per round                  |
| The hero's damage spells deal 30% more                         | Leaky Bucket                                                                                                    | Harm caps                          |
| A dying link passes its end to the nearest living stack        | Treaty Ink                                                                                                      | One link of each kind per stack    |
| Links made by this side are clockless                          | Vow of the Still Air                                                                                            | A link still ends when an end dies |
| One chosen page is not spent                                   | The Unspent Page                                                                                                | Mana, one cast a round             |
| Tier 1 pages have two uses                                     | The Torn Corner                                                                                                 | Two, not more                      |
| Hush pages cast on own stacks or remains are not spent         | Vow of the Grave                                                                                                | Mana, remains                      |
| Scrolls are not destroyed                                      | Bookbinder's Thread (the first each battle); Vow of the Borrowed Book (all, at mana cost, once per battle each) | One cast a round                   |
| Fuel uses +1                                                   | Vow of Empty Pockets                                                                                            | Fuel 3 per battle                  |
| Fuel triples                                                   | Bonfire                                                                                                         | Harm and Strike caps               |
| A side's spell effects last 1 round longer                     | Long Echo                                                                                                       | Clock 9; no Hold, no Reckoning     |
| Own Storm pages do not harm own stacks                         | Vow of the Pyre                                                                                                 | -                                  |
| Gates read own stacks at twice their HP                        | Vow of Bare Hands                                                                                               | -                                  |

## 8. Decisions made here

| Decision                                                                 | Why                                                                                |
| ------------------------------------------------------------------------ | ---------------------------------------------------------------------------------- |
| Values vary inside a grade (Trinkets 1000 to 3000, Wonders 4000 to 6000) | A +1 and a +3 item should not draw the same guard                                  |
| Sexton's Spade and Tinderbox stay Wonders, as in the concept             | Bead bzc.307 gave both a rule that works alone                                     |
| The Albatross's drawback lasts all battle                                | It must still be worth lifting in round 3                                          |
| The Sleeping Cap always puts the stack to sleep                          | A curse that misses a big stack would be none; the Hold rules cap it at two rounds |
| Four Marvels: Glove, Hourglass, Treaty Ink, Unspent Page                 | The four concept Marvels that are one engine switch each                           |
| Consumables stack three to a backpack slot                               | Twelve slots are otherwise spent on potions                                        |
| No Trinket sets                                                          | Not one of the five forms (taxonomy 5.3)                                           |

## 9. Tiers (bead bzc.202)

The user: "You should have a tier ranking of artifacts and should have the
most powerful ones guarded by the strongest guardian."

Every artifact has one of four tiers (`ARTIFACT_TIER` and `artifactTier` in
`src/data/artifacts.ts`), ranked by **power** in points, one point being +1
Attack (`artifactPower`):

- A stat-only artifact (form 1) counts its stat total: +1 to a primary stat
  1 point, +1 Luck or Morale 2, +2 Power for one school 2, 10% cheaper pages
  2, 15% more mana 2, 2 more mana a day 1.5, 125 gold a day 2, 10% more
  movement 2.5, 200 more movement 2, one ground at grass cost 1.5, +1 sight
  1.5, 10% more experience 1.5, 15% more sea movement 2, +2 sight afloat 2
  (`STAT_POINTS`). Each such artifact's value is exactly its points times
  1000, so the values are these stat totals.
- Any other artifact (a rule in or after battle, a rule switch, an item,
  another resource than gold, and any Marvel piece; with any drawback) is rated at its value in thousands: no formula
  rates a rule, and the values were set by power (section 1, section 8: "a
  +1 and a +3 item should not draw the same guard"). A consumable counts its
  one use the same way.

| Tier        | Power       | What                                                                                                                                       | Count | Where it lies (MAP_COMPOSITION 17)                                                                         |
| ----------- | ----------- | ------------------------------------------------------------------------------------------------------------------------------------------ | ----- | ---------------------------------------------------------------------------------------------------------- |
| 1 Minor     | 1.5 or less | Tin Sabre, Pot Lid, Galoshes, Spyglass, Thermos of Strong Tea, Scholar's Bookmark; the 12 consumables                                      | 18    | Anywhere, unguarded too                                                                                    |
| 2 Major     | 2-3         | The other 24 Trinkets and the 3 sea Trinkets                                                                                               | 27    | Behind a guard                                                                                             |
| 3 Grand     | 4-5         | 30 Wonders, the 6 cursed Wonders and the 5 sea Wonders                                                                                     | 41    | Behind a guard of the valuable class (8 recruit weeks) or stronger; in a start area only the strange thing |
| 4 Legendary | 6 and up    | Winter's Pocket Watch, the Bellhop's Cap, the Whetstone Pendant, the Money Tree in a Pot; the 12 Marvel pieces and 4 Marvels; the Keystone | 21    | Behind a legendary guard (10.5 recruit weeks), two days or more from every start                           |

Every artifact of a tier is stronger than every artifact of the tiers below
(`tests/data/artifact-tiers.test.ts` checks it, that every artifact has a
tier, and that each stat-only artifact's value is its stat total). The tiers
sit beside the grades (Trinket, Wonder, Marvel), which stay as they were:
grades say what kind of rule an artifact has, tiers how strong it is.

| Decision                                             | Why                                                                                                              |
| ---------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------- |
| Four tiers named Minor, Major, Grand, Legendary      | "Relic" is the Keystone's kind already; four bands fit the four guard steps (free, a guard, valuable, legendary) |
| The three 6000 Wonders are Legendary with the pieces | They are rated as high as a piece; a piece's set is worth more. The Money Tree (8000: 500 gold a day) joins them |
| Cursed Wonders are Grand                             | Their bonuses (up to +8 stats) are Legendary-sized; their drawbacks bring them down to a Wonder's value          |
| Consumables are Minor                                | One use; the dearest (Letter of Safe Conduct, 1200) is still worth less than a +2 Trinket                        |

## 10. Marvels made great (bead bzc.245)

The user: "guardians guarding great artifacts (the game should have great
super powerful artifacts) should be tier 6 creatures that will give you
trouble well into month 2." A Marvel takes three pieces, each behind
such a guard, so each Marvel now changes the game. Each keeps its rule
switch (its pieces still make sense) and adds a bonus no Wonder comes
near: the strongest Wonders are +4 Attack and +4 Defense with a curse
(the Albatross) or Warded 30 on every stack for 3 rounds (the Umbrella
of State).

| Marvel                       | Before                                                      | After                                                                                                     |
| ---------------------------- | ----------------------------------------------------------- | --------------------------------------------------------------------------------------------------------- |
| The Second Left Glove        | A second page each round, of a school opposed to the first  | **+4 Power, +4 Lore**, and a second page every round of any other school                                  |
| The Hourglass with No Bottom | Clocks on your stacks' conditions do not tick (cursed)      | **Every stack +2 Speed and Hastened all battle**; the clocks still do not tick (cursed)                   |
| Treaty Ink                   | A dying stack's link end passes to the nearest living stack | **Your strongest stack's damage goes to the strongest enemy stack all battle** (Scapegoat); links pass on |
| The Unspent Page             | One chosen page is never spent                              | **+5 Power, +5 Lore**, and one chosen page is never spent                                                 |

| Decision                                                                    | Why                                                                                                                                                 |
| --------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------- |
| Keep each switch and add to it, rather than new Marvels                     | The pieces are parts of the switch (RULES_V2 4.5); the named maps place them by name                                                                |
| Two caster Marvels, two army Marvels                                        | A might hero wants the Hourglass or Treaty Ink, a magic hero the Glove or the Page; each is the best thing its hero can wear                        |
| The Glove's second page: any other school, every round                      | Opposed-only (two schools of four) made it a puzzle few books could use; "a different school" is still the stated restriction RULES_V2 4.6 asks for |
| The Hourglass's boons are clockless                                         | Under its own switch a clocked boon would never end anyway; clockless says so plainly                                                               |
| Treaty Ink's link is clockless                                              | The Unsigned Treaty (a piece) is the 1-round version; the Marvel holds for the battle, which is what makes it worth three guards                    |
| Values stay 20000 and the tier stays Legendary                              | Value sizes guards and trade; a Marvel never lies on a map whole (only its pieces do), and Legendary is already the top tier                        |
| Only existing effect kinds, and one new switch (`second-cast-other-school`) | Stat, stack-stats and battle-start rules already work for artifacts; the Glove's new switch is three lines in `secondCastError`                     |

Where they lie: a Marvel is never placed whole; its pieces are Legendary
(tier 4, section 9), so a loose piece lies only in the deepest zones,
two days or more from every start, under a guard raised to the
**legendary** prize class (`TIER_GUARD_CLASS[4]` in
`src/data/guardClasses.ts`, the strongest class);
`tests/core/game/marvels.test.ts` holds every Marvel and piece to that
class. Pieces inside banks (the Keeper's Vault, the large Landfall Wreck,
the Kraken's Deep) are guarded by the bank's own class by value instead
(section 9 counts what a hero picks up, not a bank's hoard), and a seer
hut may pay one as a quest reward.

## 11. Artifacts that work alone (bead bzc.307)

The user: "look into magic and artifacts... they need to be varied and
powerful and easy to understand". Until then about half the Wonders only
changed another effect (Gardener's Apron, the Lightning Rod, the Bailiff's
Greatcoat, the Metronome Spurs, the Whetstone Pendant), spoke in condition
names, or did nothing found alone; hardly any did anything on the map.

The rule for every Wonder and Marvel piece: it does something strong found
**alone**, and its text is **one plain sentence with its numbers** and no
condition name. Slots, values, ids, pictures and names stayed, so old saves
keep working.

| Decision                                                                                                                                                                                               | Why                                                                                                  |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------- |
| "Strongest stack" all battle: the one worth most at the start, then the next                                                                                                                           | A bonus that jumped from stack to stack as counts fall would be hard to follow                       |
| What an artifact makes a stack do shows on the stack's card, the forecast and the log, by the artifact's name                                                                                          | The player should see where a number comes from                                                      |
| Conditions stay behind the plain words where one fits exactly (Umbrella: Warded 30; Vest: Thorned 10; Olive Branch: Mollified 30; Spurs: Hastened 1; Slippers: Hushed 2; Unsigned Treaty: Scapegoat 1) | They already show, stack and are undone by the same spells                                           |
| Winter's Pocket Watch no longer freezes                                                                                                                                                                | A frozen stack also breaks free when struck; "misses its turn" is one rule and it still strikes back |
| A Pinch of Sand never costs the stack its own turn                                                                                                                                                     | An extra turn given to a stack yet to act used to replace its turn                                   |
| Gardener's Apron rounds to the nearest, and works when the enemy retreats                                                                                                                              | A quarter of two dead Knights rounded down is nothing                                                |
| Skeletons join a stack of Skeletons or a free slot, else none come                                                                                                                                     | An army never drops a stack by itself                                                                |
| The Spade is the only artifact that makes an army larger than it was                                                                                                                                   | The Apron, the Watering Can, the Cider Flask and the Bloodstone Ring stop at what the stack had      |
| The Upper Bulb is no longer cursed; the Hourglass still is                                                                                                                                             | A piece that helps alone needs no curse; two Speed and first move for all is worth one               |
| Treaty Ink also gives +3 Power and +3 Lore                                                                                                                                                             | Its pieces now stand alone (+2 and +2, 25% less damage, round 1), so the set needed more             |
| Money Tree in a Pot: 8000, Legendary                                                                                                                                                                   | 500 gold a day is a second town hall                                                                 |
| Quartermaster's Wagon Wheel: essence every second day                                                                                                                                                  | One essence a day, the dearest resource, would outweigh the wood and ore                             |
| Opera Glasses read the enemy hero, not the army                                                                                                                                                        | Exact army numbers are already shown to everyone                                                     |
| Named maps leave the new Wonders out of their generated loot                                                                                                                                           | A new Wonder in the pool re-rolled the loot and moved the objects their edits name                   |

The condition tables of CONTENT_SPELLS list what made
and used each condition before this bead.
