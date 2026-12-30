# Content: spells, conditions and ground

Status: content for v0.2 (bead `border_marches-bzc.6`, 2026-11-24).

The v0.2 spellbook: 50 battle spells (10 per school; tiers 3, 3, 2, 1, 1),
10 adventure spells, and every condition and ground kind the v0.2 content
uses. [RULES_V2.md](RULES_V2.md) governs; this document fills the fields it
leaves to content. Sister documents: [CONTENT_HEROES.md](CONTENT_HEROES.md), [CONTENT_ARTIFACTS.md](CONTENT_ARTIFACTS.md),
[CONTENT_MAP_OBJECTS.md](CONTENT_MAP_OBJECTS.md), [CONTENT_CREATURES.md](CONTENT_CREATURES.md). Faction creatures, towns and classes are
in the faction documents, not here.

## 1. How to read a spell

- **P** is the caster's effective Power (RULES_V2 2.4). Every scaling
  number is `base + per x P`. Clocks never scale.
- **Size** is the one number Fuel doubles. "The gate" means the spell has
  no size and Fuel doubles its gate. "None" means the spell cannot be
  Fuelled.
- "Friendly" and "enemy" are requirements, checked once when the spell is
  cast (law 3). A target rule with neither word accepts any stack.
- "A hex and the six around it" is radius 1 (7 hexes); "within 2" is 19
  hexes; "within 3" is 37.
- Flat stat conditions follow RULES_V2 2.4: 2, 3, 4, 5, 6 points by tier,
  Speed at half. Percentage conditions are 25, 30, 40, 50, 60 by tier.
- Mana follows RULES_V2 2.3 (4, 7, 10, 14, 20 by tier, within 2).
- A scroll of a spell is worth 300, 600, 1000, 1500 or 2500 gold by tier
  (for guards and trade).
- Summoned creatures (Seedling, Shade) are in
  [CONTENT_CREATURES.md](CONTENT_CREATURES.md#4-summoned-creatures).

## 2. Conditions and ground

### 2.1 Conditions

Eleven kinds are engine-standard (RULES_V2 1.3, marked "std"); fourteen came
with the shared spells, the Candy Kingdom adds Stuck
([FACTION_CANDY.md](FACTION_CANDY.md#3-birthright-sticky)), the Deepforge
Steam ([FACTION_DWARVES.md](FACTION_DWARVES.md#3-birthright-stoke)), and the
faction books of [MAGIC_V3.md](MAGIC_V3.md) eight more (marked "book"). Sworn
is kept for old saves only. Clocks shown are typical; each maker states its
own. "3 x" is the default maximum of RULES_V2 1.3. A condition does not record
the tier of its maker (the "charge" it fed went with bzc.71's Set Off, and the
field with bzc.40). Only Turned, Asleep, Frozen, Dazed and Napping are Holds; Scapegoat
and Leeched are links.

| Kind             | School | Polarity | Clock         | Size                          | Gate                 | Notes      | Rule                                                                                                                                |
| ---------------- | ------ | -------- | ------------- | ----------------------------- | -------------------- | ---------- | ----------------------------------------------------------------------------------------------------------------------------------- |
| **Venomed**      | Bloom  | bane     | 2-3           | Defense lost (max 3 x)        | -                    | std        | -size Defense, never below 0.                                                                                                       |
| **Lucky**        | Bloom  | boon     | none          | -                             | -                    | std        | The bearer's next melee attack or shot (not a retaliation) is x 150%, then Lucky ends.                                              |
| **Mending**      | Bloom  | boon     | 3             | HP healed per round (max 3 x) | -                    | -          | At the bearer's turn start it heals size HP, reviving.                                                                              |
| **Thorned**      | Bloom  | boon     | 3             | Harm returned (max 3 x)       | -                    | -          | When the bearer is struck in melee, the striker takes Harm equal to size.                                                           |
| **Ripening**     | Bloom  | boon     | 3             | percent (max 3 x)             | -                    | -          | Strikes by the bearer are x (100 + size)%, and at its turn start size grows by 10.                                                  |
| **Turned**       | Accord | bane     | 1-2           | -                             | HP, set by the maker | std; Hold  | The stack fights for the side opposite its owner.                                                                                   |
| **Heartened**    | Accord | boon     | none          | -                             | -                    | std        | After the bearer finishes a turn its side may end Heartened to give it an extra turn.                                               |
| **Scapegoat**    | Accord | boon     | 3             | -                             | -                    | link       | Redirect link (RULES_V2 1.4): damage to the bearer goes to the far end as Harm.                                                     |
| **Shielded**     | Accord | boon     | 3             | Defense gained (max 3 x)      | -                    | -          | +size Defense.                                                                                                                      |
| **Warded**       | Accord | boon     | 3             | percent (max 75)              | -                    | -          | Harm the bearer takes is x (100 - size)%.                                                                                           |
| **Mollified**    | Accord | bane     | 2-3           | percent (max 75)              | -                    | -          | Strikes by the bearer are x (100 - size)%.                                                                                          |
| **Delayed**      | Clock  | bane     | 2             | -                             | -                    | std        | Timeline class last; the bearer cannot Wait.                                                                                        |
| **Hastened**     | Clock  | boon     | 2             | -                             | -                    | std        | Timeline class first.                                                                                                               |
| **Quickened**    | Clock  | boon     | 2-3           | Speed gained (max 3 x)        | -                    | -          | +size Speed.                                                                                                                        |
| **Slowed**       | Clock  | bane     | 2-3           | Speed lost (max 3 x)          | -                    | -          | -size Speed, never below 1.                                                                                                         |
| **Stuck**        | Clock  | bane     | 2             | -                             | -                    | Candy      | The bearer cannot walk, nor use a rule that replaces its walk; pushes and pulls still move it.                                      |
| **Asleep**       | Hush   | bane     | 2             | -                             | HP, set by the maker | std; Hold  | Cannot act or retaliate; any damage it takes ends Asleep.                                                                           |
| **Shaken**       | Hush   | bane     | 2-3           | -                             | -                    | std        | Timeline class last; the bearer cannot Wait.                                                                                        |
| **Jinxed**       | Hush   | bane     | 3             | percent (max 3 x)             | -                    | std        | The bearer cannot retaliate, and Strikes against it are x (100 + size)%.                                                            |
| **Reckoning**    | Hush   | bane     | 2-3           | debt owed (max 3 x)           | -                    | -          | A debt: when its clock expires the bearer takes Harm equal to size.                                                                 |
| **Hushed**       | Hush   | bane     | 2             | -                             | -                    | -          | The bearer cannot shoot.                                                                                                            |
| **Leeched**      | Hush   | bane     | 2-3           | Harm per round (max 3 x)      | -                    | link       | At the bearer's turn start it takes Harm equal to size and the far end heals that much, reviving.                                   |
| **Burning**      | Storm  | bane     | 2-3           | Harm per round (max 3 x)      | -                    | std        | At the bearer's turn start it takes Harm equal to size.                                                                             |
| **Frozen**       | Storm  | bane     | 1-2           | -                             | HP, set by the maker | std; Hold  | Cannot act or retaliate; the first Strike against it is x 200% and ends Frozen.                                                     |
| **Drenched**     | Storm  | bane     | 2-3           | percent (max 100)             | -                    | -          | Harm the bearer takes is x (100 + size)%.                                                                                           |
| **Fired Up**     | Storm  | boon     | 2-3           | Attack gained (max 3 x)       | -                    | -          | +size Attack.                                                                                                                       |
| **Steam**        | Storm  | boon     | none          | 1 to 3 (max 3)                | -                    | Deepforge  | Every Strike of the bearer's next attack, shot or retaliation is x (100 + 50 x size)%; then it ends.                                |
| **Double Blow**  | Accord | boon     | none          | -                             | -                    | book       | The bearer's next melee attack or shot (not a retaliation) is x 200%, then it ends.                                                 |
| **Armoured**     | Accord | boon     | 2-3           | percent (max 75)              | -                    | book       | Strikes against the bearer are x (100 - size)%; Harm is not reduced.                                                                |
| **Enraged**      | Storm  | boon     | 2-3           | percent (max 3 x)             | -                    | book       | Strikes by the bearer are x (100 + size)%.                                                                                          |
| **Bloodthirsty** | Hush   | boon     | 3             | percent (max 100)             | -                    | book       | The bearer heals size% of the damage its Strikes deal, reviving.                                                                    |
| **Terrified**    | Hush   | bane     | 2             | -                             | -                    | book       | The bearer cannot retaliate.                                                                                                        |
| **Dazed**        | Clock  | bane     | its next turn | -                             | -                    | book; Hold | The bearer misses its next turn; it still retaliates.                                                                               |
| **Napping**      | Clock  | bane     | its next turn | -                             | -                    | book; Hold | The bearer misses its next turn and cannot retaliate; damage does not end it. Drawn with the icon of Asleep.                        |
| **Plague**       | Hush   | bane     | 3             | Harm per round (max 3 x)      | -                    | book       | At the bearer's turn start it takes Harm equal to size, and stacks of its side next to it catch it for the rounds left.             |
| **Long Night**   | Hush   | bane     | 3             | Harm per round (max 3 x)      | -                    | book       | At the end of each round the bearer takes Harm equal to size; the other side's most wounded stack heals half of the loss, reviving. |

### 2.2 Ground

Ice from the concept is not used in v0.2: it needs the sliding law of a
landfall. Sweets are the Candy Kingdom's remains: every Candy creature
leaves them, and the Larder uses them.

| Kind          | Class    | School | Size | Clock | Rule                                                                                                    |
| ------------- | -------- | ------ | ---- | ----- | ------------------------------------------------------------------------------------------------------- |
| **rock**      | blocking | -      | -    | none  | Nothing enters (the MVP obstacle).                                                                      |
| **corpse**    | remains  | -      | -    | none  | Left by a dead stack tagged `corpse`; a rule that uses remains consumes it.                             |
| **bones**     | remains  | -      | -    | none  | Left by a dead stack tagged `bones`; a rule that uses remains consumes it.                              |
| **wreck**     | remains  | -      | -    | none  | Left by a dead stack tagged `wreck`; a rule that uses remains consumes it.                              |
| **fire**      | hazard   | Storm  | Harm | 2-3   | A stack that enters it, or starts its turn in it, takes Harm equal to size.                             |
| **brambles**  | hazard   | Bloom  | Harm | 3     | A stack that enters it, or starts its turn in it, takes Harm equal to size and gains Slowed 1, clock 2. |
| **mist**      | surface  | Hush   | -    | 2-3   | A stack standing in it cannot shoot, and shots against it are x 50%.                                    |
| **sweets**    | remains  | -      | -    | none  | Left by a dead stack tagged `sweets`; a rule that uses remains consumes it.                             |
| **iron-wall** | blocking | -      | -    | 3     | Nobody walks through it; shots pass over it and fliers cross it.                                        |

### 2.3 Makers and users

A **maker** is a rule in play that puts the kind on the board. A **user** is a
rule other than the kind's own that names the kind and pays out because of it.
The five tools, Echo, Fuel, and rules that end or stretch every bane or boon
(Poultice, Royal Pardon, the two Bulbs) work on all kinds and are not listed.
Morale and Luck sources count as makers of Heartened and Lucky.

These lists were read from the code in bead bzc.306. The admission rule of
RULES_V2 1.3 (three makers and three users for a new kind) held when the kinds
were made; it no longer does, and that is accepted. Beads bzc.188 and bzc.190
([CREATURES_V3.md](CREATURES_V3.md) 3.6 and 6) took the condition rules off
most creatures, and bead bzc.307 gave the Wonders plain effects of their own:
the basic game comes before the condition web. The kinds of the faction books
exist for one plain spell each and have no users on purpose.

| Kind             |      | Makers                                                                                                                                                                                                                                                                                             | Users                                                                                     |
| ---------------- | ---- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------- |
| **Venomed**      | std  | Nettle, Smash Everything! (spells); Briar Patch (feat); Wolf Rider, Gumshoe (creatures); Grave Rot (Ghoul Drill), Acid Spit (Spitter Drill)                                                                                                                                                        | -                                                                                         |
| **Lucky**        | std  | Lucky Streak (skill); Four-Leaf Buttonhole, Lucky Penny, Mermaid's Comb (Trinkets); Jar of Fair Chances (consumable); Launch Ramp (Horde building)                                                                                                                                                 | Double or Nothing (feat)                                                                  |
| **Mending**      | new  | Orchard Day (spell); Witch-Hazel (consumable); Groundskeeper (creature); The Hot Springs (Keystone Hall)                                                                                                                                                                                           | Second Spring (spell); Green Thumb (feat)                                                 |
| **Thorned**      | new  | Thornskin (spell); Thornmail Vest (Wonder); Groundskeeper, Jellyfish (creatures)                                                                                                                                                                                                                   | Briar Patch, Burr (feats)                                                                 |
| **Ripening**     | new  | Ripen, War Paint (spells; the Shaman casts War Paint); Windfall (feat); Late-Harvest Cordial (consumable)                                                                                                                                                                                          | Harvest, Windfall (feats)                                                                 |
| **Turned**       | std  | Sign Here, Change of Heart (spells); Tame (Beastcaller Command)                                                                                                                                                                                                                                    | -                                                                                         |
| **Heartened**    | std  | Take Heart, Double Time (spells); Banner (skill); Regimental Sash, Brass Bugle (Trinkets); Bottled Cheer (consumable); Round Table (Keystone Hall); Orla Bonesinger (hero)                                                                                                                         | Up in Arms (feat); Vow of Flesh and Blood (vow)                                           |
| **Scapegoat**    | new  | Scapegoat (spell); Treaty Ink (Marvel); The Unsigned Treaty (Marvel piece)                                                                                                                                                                                                                         | Vow of the Still Air (vow); Treaty Ink (Marvel)                                           |
| **Shielded**     | new  | Close Ranks, The Long Table, Hold the Line, Plate Up (spells); Drill Sergeant, Ambush (skills); Ship's Anchor (Wonder)                                                                                                                                                                             | Return in Kind (feat)                                                                     |
| **Warded**       | new  | Sanctuary Oath (spell); Umbrella of State (Wonder)                                                                                                                                                                                                                                                 | Mirror Ward (feat)                                                                        |
| **Mollified**    | new  | Soft Words, Grave Chill, Roar, Sugar Crash (spells); Pressed Olive Branch (Wonder); Crooner, Siren (creatures)                                                                                                                                                                                     | Peace Dividend (feat)                                                                     |
| **Delayed**      | std  | Late Bell, Encore (spells); Ambush (skill); Ball and Chain (cursed Wonder)                                                                                                                                                                                                                         | First Bell (spell); Pile On (feat)                                                        |
| **Hastened**     | std  | First Bell, Forced March (spells); Ambush (skill); Metronome Spurs, Corsair's Cutlass (Wonders); The Hourglass with No Bottom (Marvel); Larder, The Four O'Clock (Candy buildings)                                                                                                                 | Late Bell (spell)                                                                         |
| **Quickened**    | new  | Quick March, Sugar Rush, Big Loud Horn, Blood Frenzy (spells)                                                                                                                                                                                                                                      | Quickstep (feat)                                                                          |
| **Slowed**       | new  | Bramble Row, Treacle, Whiteout, Grave Chill, Sugar Crash (spells); Winder, Drowned Sailor (creatures); Cool Mint (Peppermint Archer Drill), Bolas (Caveman Drill)                                                                                                                                  | Pile On (feat)                                                                            |
| **Stuck**        | new  | Sticky (Candy birthright); Sticky Toffee, Tar Pit (spells); Come In, Dear (Confectioner Command); Flypaper Ribbon, Ship's Anchor (Wonders); Sea Serpent (creature)                                                                                                                                 | Sitting Ducks (Peppermint Archer); Crack! (Nutcracker Command); Pile On (feat)            |
| **Asleep**       | std  | Lullaby (spell); Sleeping Cap of the Night Watch (cursed Wonder)                                                                                                                                                                                                                                   | -                                                                                         |
| **Shaken**       | std  | Last Rites (Mortician Command); The Thirteenth Chime (cursed Wonder)                                                                                                                                                                                                                               | Take Heart (spell); Pile On (feat)                                                        |
| **Jinxed**       | std  | Bad Omen (spell); Last Rites (Mortician Command); Double or Nothing (feat); The Albatross (cursed Wonder); Spitter (creature)                                                                                                                                                                      | -                                                                                         |
| **Reckoning**    | new  | Deadline, On Credit (spells); IOU Pad (cursed Wonder)                                                                                                                                                                                                                                              | Co-signer, Compound Interest (feats)                                                      |
| **Hushed**       | new  | Hush Now, Stink Bomb (spells); Felt Slippers of the Night Shift (Wonder); Doctor Ignatius Crane (hero)                                                                                                                                                                                             | Gag Rule (feat)                                                                           |
| **Leeched**      | new  | Leech Line (spell)                                                                                                                                                                                                                                                                                 | Bloodletting, Thicker than Water (feats); Vow of the Still Air (vow); Treaty Ink (Marvel) |
| **Burning**      | std  | Hot Rock, Overheat (spells); Blaze of Glory, Scalding (feats); Coat of Embers (cursed Wonder); Lamplighter, Rivet Gunner (creatures); Fire Pots (Bomb Chucker Drill)                                                                                                                               | Firewalkers (feat); Red-Hot Rivets (Rivet Gunner Drill)                                   |
| **Frozen**       | std  | Cold Snap (spell)                                                                                                                                                                                                                                                                                  | Cold Hands (feat)                                                                         |
| **Drenched**     | new  | Downpour (spell); The Drowned Man's Locket (cursed Wonder); a wet landing (NAVAL 3)                                                                                                                                                                                                                | Soaked Powder, Chain Lightning (feats)                                                    |
| **Fired Up**     | new  | Hothead, The Long Table, Sugar Rush, Mob Rule, Big Loud Horn (spells); Drill Sergeant (skill); Up in Arms, Thicker than Water (feats); Coat of Embers (cursed Wonder); Corsair's Cutlass (Wonder); The Odd Cufflink (Marvel piece); Fire-Eater's Draught (consumable); Snagga Three-Kettles (hero) | Firewalkers, Blaze of Glory (feats)                                                       |
| **Steam**        | new  | Stoke (Deepforge birthright); The Great Boiler (Keystone Hall); Auntie Valvina Steamwright (hero)                                                                                                                                                                                                  | Ram (Steam Tank); Blow Off Steam (Artificer Command); Scalding (feat)                     |
| **Double Blow**  | book | Charge! (spell)                                                                                                                                                                                                                                                                                    | -                                                                                         |
| **Armoured**     | book | Shining Armour, Thick Hide (spells)                                                                                                                                                                                                                                                                | -                                                                                         |
| **Enraged**      | book | Overheat, Smash Everything!, Blood Frenzy (spells)                                                                                                                                                                                                                                                 | -                                                                                         |
| **Bloodthirsty** | book | Blood Thirst (spell)                                                                                                                                                                                                                                                                               | -                                                                                         |
| **Terrified**    | book | Terror (spell)                                                                                                                                                                                                                                                                                     | -                                                                                         |
| **Dazed**        | book | Brain Freeze (spell)                                                                                                                                                                                                                                                                               | -                                                                                         |
| **Napping**      | book | Nap Time (spell)                                                                                                                                                                                                                                                                                   |
| **Plague**       | book | Plague (spell)                                                                                                                                                                                                                                                                                     | -                                                                                         |
| **Long Night**   | book | The Long Night (spell)                                                                                                                                                                                                                                                                             | -                                                                                         |

Ground, read the same way (remains are made by any death; their users are the
rules that use remains):

| Kind              | Makers                                                      | Users                                                                                                                                                                                              |
| ----------------- | ----------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **corpse, bones** | Any death of a stack with that tag                          | Second Shift, Curtain Call, Everybody Up, The Sky Falls, Up Again, The Big One (spells); Gleaner (feat); Vow of the Grave (vow); Last Rites (Mortician Command); One More Time (Mortician Command) |
| **wreck**         | Any death of a stack with that tag                          | As above                                                                                                                                                                                           |
| **sweets**        | Any death of a stack with that tag                          | As above; Larder (Candy building)                                                                                                                                                                  |
| **fire**          | Wildfire, The Sky Falls, The Big One (spells)               | Gust, Downpour (spells); Mirror Ward, Firewalkers (feats); Red-Hot Rivets (Rivet Gunner Drill)                                                                                                     |
| **brambles**      | Bramble Row (spell); Seed Bombs (feat); Seedling (creature) | Gust (spell); Mirror Ward (feat)                                                                                                                                                                   |
| **mist**          | Pea Soup (spell); Shade (creature)                          | -                                                                                                                                                                                                  |
| **iron-wall**     | Iron Wall (spell)                                           | -                                                                                                                                                                                                  |

## 3. Battle spells

### 3.1 Bloom

Healing, summoning, effects that grow. Allied: Storm, Accord. Opposed: Clock, Hush.

| Spell             | Tier | Mana | Target                                        | Effect                                                                                                | Fuel doubles       | Condition and ground kinds |
| ----------------- | ---- | ---- | --------------------------------------------- | ----------------------------------------------------------------------------------------------------- | ------------------ | -------------------------- |
| **Poultice**      | 1    | 4    | One stack                                     | End every bane on it, then heal 15 + 8 P, reviving.                                                   | The heal           | -                          |
| **Thornskin**     | 1    | 4    | One stack                                     | Add Thorned, size 6 + 3 P, clock 3.                                                                   | Thorned's size     | makes Thorned              |
| **Nettle**        | 1    | 4    | One stack                                     | Harm 20 + 9 P, and add Venomed 2, clock 3.                                                            | The Harm           | makes Venomed              |
| **Feed**          | 3    | 8    | One condition with size above 0               | Condition tool (RULES_V2 2.7): its size grows by half, rounded up, to at most its maximum; not Holds. | None (tool)        | -                          |
| **Regrow**        | 2    | 8    | One stack                                     | Heal 40 + 18 P, reviving.                                                                             | The heal           | -                          |
| **Sprout**        | 2    | 7    | One free hex                                  | Summon Seedlings worth 40 + 20 P HP (HP 6 each).                                                      | The summon budget  | -                          |
| **Bramble Row**   | 3    | 10   | Three hexes in a straight line, none blocking | Add brambles, size 20 + 9 P, clock 3.                                                                 | The brambles' size | makes brambles, Slowed     |
| **Ripen**         | 3    | 9    | One stack                                     | Add Ripening, size 40, clock 3.                                                                       | Ripening's size    | makes Ripening             |
| **Orchard Day**   | 4    | 14   | Every stack of the caster's side              | Add Mending, size 20 + 9 P, clock 3.                                                                  | Mending's size     | makes Mending              |
| **Second Spring** | 5    | 20   | Every stack of the caster's side              | Heal 90 + 36 P, reviving; a stack that bears Mending heals twice that.                                | The heal           | uses Mending               |

### 3.2 Accord

Links, Turned, guarding, swaps. Allied: Bloom, Clock. Opposed: Hush, Storm.

| Spell               | Tier | Mana | Target                           | Effect                                                                                                        | Fuel doubles     | Condition and ground kinds   |
| ------------------- | ---- | ---- | -------------------------------- | ------------------------------------------------------------------------------------------------------------- | ---------------- | ---------------------------- |
| **Close Ranks**     | 1    | 4    | One friendly stack               | It and every stack adjacent to it that is friendly to the caster gain Shielded 2, clock 3.                    | Shielded's size  | makes Shielded               |
| **Change Places**   | 1    | 5    | Two friendly stacks              | Swap their hexes.                                                                                             | None             | -                            |
| **Soft Words**      | 1    | 4    | One enemy stack                  | Add Mollified 25, clock 3.                                                                                    | Mollified's size | makes Mollified              |
| **Scapegoat**       | 2    | 7    | Two friendly stacks              | The first gains a Scapegoat link to the second, clock 3.                                                      | None             | makes Scapegoat              |
| **Share**           | 3    | 8    | One condition on a linked stack  | Condition tool: every stack linked to its bearer receives a copy (landing rules apply); not Holds, not links. | None (tool)      | -                            |
| **Sign Here**       | 2    | 8    | One enemy stack                  | Add Turned, clock 1, gate 75 + 25 P HP.                                                                       | The gate         | makes Turned                 |
| **Sanctuary Oath**  | 3    | 10   | Every stack of the caster's side | Add Warded 40, clock 3.                                                                                       | Warded's size    | makes Warded                 |
| **Take Heart**      | 3    | 11   | One friendly stack               | End Shaken on the target, then add Heartened, clock 3.                                                        | None             | makes Heartened; uses Shaken |
| **Change of Heart** | 4    | 14   | One enemy stack                  | Add Turned, clock 2, gate 200 + 80 P HP.                                                                      | The gate         | makes Turned                 |
| **The Long Table**  | 5    | 18   | Every stack of the caster's side | Add Fired Up 5 and Shielded 5, clock 3.                                                                       | Both sizes       | makes Fired Up, Shielded     |

### 3.3 Clock

Turn order, extra and delayed turns, clocks and scheduled events. Allied: Accord, Hush. Opposed: Storm, Bloom.

| Spell            | Tier | Mana | Target                           | Effect                                                                                                                                       | Fuel doubles     | Condition and ground kinds   |
| ---------------- | ---- | ---- | -------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------- | ---------------- | ---------------------------- |
| **First Bell**   | 1    | 4    | One stack                        | End Delayed on the target, then add Hastened, clock 2.                                                                                       | None             | makes Hastened; uses Delayed |
| **Late Bell**    | 1    | 4    | One stack                        | End Hastened on the target, then add Delayed, clock 2.                                                                                       | None             | makes Delayed; uses Hastened |
| **Appointment**  | 1    | 5    | One stack                        | Schedule, at the next round start: Harm 30 + 14 P to that stack.                                                                             | The Harm         | -                            |
| **Wind**         | 3    | 8    | One condition with a clock       | Condition tool: add 2 to its clock (to at most 9) or subtract 2; at 0 it expires now and its expiry rule fires; Holds can only be shortened. | None (tool)      | -                            |
| **Treacle**      | 2    | 7    | A hex and the six around it      | Each enemy stack there gains Slowed 2, clock 3.                                                                                              | Slowed's size    | makes Slowed                 |
| **Quick March**  | 2    | 8    | Every stack of the caster's side | Add Quickened 2, clock 2.                                                                                                                    | Quickened's size | makes Quickened              |
| **Encore**       | 3    | 9    | The friendly stack about to act  | It takes an extra turn after this one, and then gains Delayed, clock 2.                                                                      | None             | makes Delayed                |
| **Forced March** | 3    | 10   | Every stack of the caster's side | Add Hastened, clock 2.                                                                                                                       | None             | makes Hastened               |
| **Deadline**     | 4    | 14   | One stack                        | Add Reckoning, size 150 + 60 P, clock 2.                                                                                                     | Reckoning's size | makes Reckoning              |
| **Double Time**  | 5    | 20   | Every stack of the caster's side | Add Heartened, clock 1 (an extra turn this round or never).                                                                                  | None             | makes Heartened              |

### 3.4 Hush

Remains, drain, debts, switching off. Allied: Clock, Storm. Opposed: Bloom, Accord.

| Spell            | Tier | Mana | Target                                                        | Effect                                                                                                 | Fuel doubles             | Condition and ground kinds |
| ---------------- | ---- | ---- | ------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------ | ------------------------ | -------------------------- |
| **Hush Now**     | 1    | 4    | One stack                                                     | Add Hushed, clock 2.                                                                                   | None                     | makes Hushed               |
| **On Credit**    | 1    | 4    | One stack                                                     | Heal 30 + 14 P, reviving, and add Reckoning of size 30 + 14 P, clock 3.                                | The heal (not the debt)  | makes Reckoning            |
| **Bad Omen**     | 1    | 4    | One stack                                                     | Add Jinxed, size 25, clock 3.                                                                          | Jinxed's size            | makes Jinxed               |
| **Pass On**      | 3    | 8    | One bane and a stack adjacent to its bearer                   | Condition tool: the bane moves to that stack (landing rules apply; a refused bane stays where it was). | None (tool)              | -                          |
| **Lullaby**      | 2    | 8    | One stack                                                     | Add Asleep, clock 2, gate 100 + 40 P HP.                                                               | The gate                 | makes Asleep               |
| **Second Shift** | 2    | 7    | Remains of a stack the caster's side owned                    | Raise Shades worth 40 + 20 P HP on that hex (HP 8 each).                                               | The summon budget        | uses remains               |
| **Leech Line**   | 3    | 10   | One enemy stack and one friendly stack                        | The first gains a Leeched link to the second, size 25 + 11 P, clock 3.                                 | Leeched's size           | makes Leeched              |
| **Curtain Call** | 3    | 11   | Remains of a stack the caster's side owned                    | Raise the creature recorded in the remains, worth 80 + 40 P HP.                                        | The summon budget        | uses remains               |
| **Pea Soup**     | 4    | 13   | A hex and every hex within 2 of it                            | Add mist, clock 3.                                                                                     | None                     | makes mist                 |
| **Everybody Up** | 5    | 20   | Every remains on the field of a stack the caster's side owned | Each is raised as Shades worth 60 + 25 P HP, in field row order, until the ten-stack limit.            | The summon budget (each) | uses remains               |

### 3.5 Storm

Area Harm, fire, cold, pushing. Allied: Hush, Bloom. Opposed: Accord, Clock.

| Spell             | Tier | Mana | Target                                     | Effect                                                                                                                   | Fuel doubles    | Condition and ground kinds |
| ----------------- | ---- | ---- | ------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------ | --------------- | -------------------------- |
| **Jolt**          | 1    | 4    | One stack                                  | Harm 20 + 10 P.                                                                                                          | The Harm        | -                          |
| **Gust**          | 1    | 4    | One stack                                  | Harm 15 + 7 P, then push it 3 hexes straight toward the caster's enemy's edge of the field (hazards on the way apply).   | The Harm        | uses fire, brambles        |
| **Hothead**       | 1    | 4    | One friendly stack                         | Add Fired Up 3, clock 3.                                                                                                 | Fired Up's size | makes Fired Up             |
| **Set Off**       | 3    | 8    | One condition                              | Condition tool: it ends and its bearer takes Harm 8 + 4 P for each round it had left (clockless counts as 3; at most 3). | None (tool)     | -                          |
| **Broadside**     | 2    | 8    | A hex and the six around it                | Harm 25 + 11 P to each stack there, friend and foe.                                                                      | The Harm        | -                          |
| **Cold Snap**     | 2    | 8    | One stack                                  | Add Frozen, clock 2, gate 100 + 40 P HP.                                                                                 | The gate        | makes Frozen               |
| **Downpour**      | 3    | 9    | A hex and every hex within 2 of it         | Each enemy stack there gains Drenched 40, clock 3, and fire there ends.                                                  | Drenched's size | makes Drenched; uses fire  |
| **Wildfire**      | 3    | 10   | A hex and the six around it, none blocking | Add fire, size 18 + 8 P, clock 3.                                                                                        | The fire's size | makes fire                 |
| **Whiteout**      | 4    | 14   | A hex and every hex within 2 of it         | Harm 60 + 26 P to each stack there, friend and foe, and add Slowed 2, clock 2.                                           | The Harm        | makes Slowed               |
| **The Sky Falls** | 5    | 20   | A hex and every hex within 3 of it         | Harm 120 + 48 P to each stack there, friend and foe; remains there become fire of size 10, clock 3.                      | The Harm        | makes fire; uses remains   |

### 3.6 Notes on the list

- The five condition tools (Feed, Share, Wind, Pass On, Set Off) are the
  tools of RULES_V2 2.7, at tier 3 for 8 mana since bead bzc.303
  ([MAGIC_V3.md](MAGIC_V3.md) rule 4; tier 2 for 7 before), offered by no guild since bead bzc.306; Share and Set Off are the simpler forms of
  section 7.
- **Scapegoat** and **Broadside** are the concept's spells, both at tier 2
  (Scapegoat was tier 1 until bead bzc.235, section 8).
- Raising spells need "remains of a stack the caster's side owned". The
  Sexton's Spade (CONTENT_ARTIFACTS) lifts that requirement.
- A Hold's gate depends only on Power, doubled by Fuel. The softeners
  (Mollified, Hushed, Drenched) no longer double a gate (section 7).
- Double Time and Take Heart reuse Heartened rather than adding an
  extra-turn rule; the cap of one extra turn per stack per round holds.
- Regrow, Jolt, Broadside, Change Places and Appointment touch no
  condition kind: they are the plain tools every book needs. Everything
  else makes or uses a kind.

## 4. Adventure spells

Cast from the map on the player's own turn, once per day per hero, with
the school rank for the tier (RULES_V2 2.8). The first of each school is
RULES_V2's; the second is new. All ten are in the guild and shrine pool and
exist as scrolls. Parley and Opening Salvo reach a neutral stack within 2
cells (Chebyshev), so the hero casts from outside its zone of control
(RULES_V2 2.8).

| Spell              | School | Tier | Mana | Other cost                           | Rule                                                                                                                                                                                                  | Scales           |
| ------------------ | ------ | ---- | ---- | ------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------- |
| **Green Road**     | Bloom  | 2    | 7    | -                                    | RULES_V2 2.8: until the day ends this hero may enter forest cells at a move cost of 200; a hero in forest at day end is moved back to the last non-forest cell of its path.                           | -                |
| **Second Helping** | Bloom  | 3    | 10   | -                                    | The map dwelling, outpost or stray hut the hero stands on gains creatures of its kind worth fight value 100 + 40 P (at least one); each dwelling accepts this once per week.                          | 100 + 40 P       |
| **Parley**         | Accord | 3    | 10   | -                                    | RULES_V2 2.8: a neutral stack within 2 cells of the hero with stack FV at most 300 + 150 P has no zone of control against this player until the day ends.                                             | 300 + 150 P      |
| **Read the Seal**  | Accord | 1    | 4    | -                                    | Within 6 + P cells of the hero, show, in a window, what one unopened Sealed Box or Mystery Bag its player has seen holds, or the pages, scrolls, mana, worn artifacts and backpack of one enemy hero. | 6 + P            |
| **Borrowed Day**   | Clock  | 3    | 10   | -                                    | RULES_V2 2.8: the hero gains 300 + 50 P movement points now, at most 1000, and has that many fewer at the start of the next day.                                                                      | 300 + 50 P       |
| **Saved Hour**     | Clock  | 1    | 4    | The points saved                     | The hero gives up any number of its remaining movement points, at most 200 + 50 P, and gains them at the start of the next day (the daily cap of 3000 still applies).                                 | 200 + 50 P       |
| **Ask the Dead**   | Hush   | 1    | 4    | -                                    | RULES_V2 2.8: reveal the cells in a disc of radius 4 + floor(P / 2) around any explored cell within 15 cells of the hero.                                                                             | 4 + floor(P / 2) |
| **Dowse**          | Hush   | 2    | 7    | -                                    | Mark the exact cell of every buried cache, and of the buried Keystone, within 5 + P cells of the hero.                                                                                                | 5 + P            |
| **Tow Line**       | Storm  | 4    | 14   | All remaining movement, at least 300 | RULES_V2 2.8: the hero moves from a pylon it stands on to any pylon its player has visited.                                                                                                           | -                |
| **Opening Salvo**  | Storm  | 2    | 7    | 100 movement                         | A neutral stack within 2 cells of the hero takes Harm 30 + 15 P by the kill rule before any battle; it gives no XP, and a stack reduced to nothing is removed.                                        | 30 + 15 P        |

The naval layer adds four adventure spells (Call the Boat, Scuttle, Lily
Road, Fair Wind) and one battle spell (Tidal Wave, Storm 4), drawn only on
naval maps: [NAVAL.md](NAVAL.md) sections 7.1, 7.2, 7.5 and 20 (bead
bzc.154).

## 5. Cross-system combos

Each is a chain the rules allowed when it was written, not a scripted pair.
"Price" is what it consumes. Combos that open with a stray's old rule went with
bead bzc.190, and those that need an old Wonder's rule (Bailiff's Greatcoat,
Sexton's Spade, The Upper Bulb) with bead bzc.307; section 2.3 says what still
makes and uses each condition.

1. **The scapegoat who signed nothing.** Notaries Stamp an enemy stack
   (Turned, clock 1) → the hero casts Scapegoat from one of its own stacks
   to the stamped stack, legal because both are friendly now → the round
   ends and the stack turns back → the link has two rounds left and names
   the stack, so every Strike on the protected stack lands on the enemy as
   Harm. Price: the Stamp, one tier 2 page.
2. **Everybody's weather but mine.** Umbrella of State (every stack of
   mine starts Warded 30, clock 3) → The Sky Falls takes 30% less from my
   stacks (it skipped Warded stacks until bead bzc.306) → a 37-hex blast
   cast into my own melee that costs the enemy more. Price: a tier 5 page,
   and it must be cast by round 3.
3. **The Albatross changes necks.** The Albatross gives +4 Attack and
   +4 Defense and Jinxes my strongest stack → that stack walks up to the
   enemy's best → Bellhops beside both Carry the Jinxed across → the
   enemy cannot retaliate and takes x 130% for the whole battle, because
   the Jinx is clockless. Price: the Bellhops' one Carry; no spell.
4. **Burning the bill.** Loan Sharks Advance my stack (Fired Up 4 and a
   Reckoning) → it fights at +4 Attack for three rounds and takes losses
   → before the debt falls due the hero casts Regrow on it and burns the
   Reckoning as Fuel (Hush is opposed to Bloom) → the debt is gone and the
   heal is doubled. Other endings: Pass On hands the bill to an adjacent
   enemy; Co-signer sends half to the nearest enemy anyway. Price: one
   page and the battle's Fuel.
5. **Compound interest.** Deadline puts a Reckoning of 150 + 60 P on an
   enemy stack → a Winder adds 2 rounds to its clock → Feed grows it by
   half and Compound Interest by 10 more each round → when it finally
   falls due, Bailiff's Greatcoat heals my weakest stack by the same
   amount, reviving. Price: two pages, the Winders' one use and four
   rounds of waiting.
6. **The arsonist.** Coat of Embers starts my whole army Fired Up 4 and
   Burning 8 → Firewalkers makes Fired Up stacks ignore Burning → seven
   Storm conditions sit on my own army as Fuel for any Accord or Clock
   page (Change of Heart with its gate doubled by Fuel) → when Fired Up expires,
   Blaze of Glory sets every adjacent enemy Burning at 8. Price: a cursed
   item that cannot be taken off, and a feat.
7. **The undertaker's engine.** Vow of the Grave (Hush pages cast on
   remains are not spent) → Second Shift every round on my own dead →
   Gleaner returns 2 of its 7 mana each time → Sexton's Spade adds the
   enemy's dead → hired Sextons cast their own Second Shift → every Shade
   that falls leaves mist that blinds the enemy's shooters. Price: Bloom
   forever, creatures lost for good, one cast a round.
8. **Wet, then cold.** A Lagoon Lurker's Strike leaves the enemy's best
   stack Drenched (+40% Harm taken) → Cold Snap, its gate doubled by
   Fuel, Freezes it → Cold Hands makes the thawing Strike x 300%, and
   Lucky takes it to the x 4 cap; every Harm it takes meanwhile is x 140%.
   Price: a tier 2 page, the battle's Fuel and a round of setup.
9. **The long table.** Gone with bead bzc.306: The Long Table no longer
   copies boons (section 9).
10. **The debtor who never pays.** The Upper Bulb, a cursed third of the
    Hourglass, stops the clocks on my banes → On Credit becomes a free
    reviving heal every battle and the IOU Pad a free +3 Power, since no
    Reckoning on my stacks ever expires. Price: every Jinx, Burning and
    Slowed the enemy lands on me is permanent too.
11. **Borrowed loyalty, real estate.** Notaries Stamp an enemy shooter →
    the hero casts Change Places on it and my slowest stack, both
    friendly at that moment → the round ends with the shooter turned back
    in the middle of my army and my slow stack in their back line. Price:
    the Stamp and a tier 1 page.
12. **The thorn that cannot be hurt.** Groundskeepers Tend my best stack
    (Thorned and Mending) → Whipping Boys Take the Blame for it (a
    Scapegoat link, no cast) → each Strike against it is resolved in full,
    so Thorned harms the striker and my stack retaliates, but the damage
    lands on the Whipping Boys → Orchard Day revives them every round.
    Price: two once-per-battle abilities and a tier 4 page.
13. **Softening the gatekeeper (on the map).** Opening Salvo deals Harm
    to a neutral guard before any battle → the guard's fight value falls
    under Silver Tongue's threshold, or under a Letter of Safe Conduct's
    3000 → its zone of control is gone for the day and the hero walks
    past to the prize. Price: 7 mana and 100 movement a day, and no XP.

## 6. Decisions made here

| Decision                                                                    | Why                                                                                                                      |
| --------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------ |
| 14 new condition kinds, 3 new ground kinds, no more                         | Each new kind needs six rules to justify it; fewer kinds meet more often                                                 |
| Raising needs remains of a stack your side owned                            | Makes the Sexton's Spade and enemy dead a find, as in the concept                                                        |
| Extra turns from spells are Heartened with a clock                          | No second extra-turn rule; Echo, Wind and Share work on them                                                             |
| A Hold's gate is Power and Fuel only; no softener doubles it (bzc.71)       | One rule per spell; the three softeners keep their own effects (section 7)                                               |
| Warded and Mollified cap at 75, Drenched at 100                             | Keeps Harm and Strike multipliers inside the caps of RULES_V2 1.11                                                       |
| The Sky Falls harms Warded stacks too (bzc.306)                             | It skipped them until Sanctuary Oath began to ward a whole army: a safe blast                                            |
| Ice, sweets and blocking ground made by spells are left out                 | They need landfall laws or pathing work that v0.2 does not have                                                          |
| The Understudy's Mask is left out                                           | Copying any ability cannot be written in one sentence of the grammar yet                                                 |
| First Bell ends Delayed and Late Bell ends Hastened before adding their own | RULES_V2 does not say which timeline class wins when a stack bears both; proposed for the engine: Delayed and Shaken win |

## 7. In-game wording and the simplification pass

Bead `border_marches-bzc.46` (2026-11-25) rewrote the texts the game shows
for every spell (`text` in `src/core/magic/spells.ts`) in plain language.
The tables above stay the rules of record; the in-game texts say the same
thing in this shape:

- **What it targets, what it does, the numbers**, in one or two
  sentences: "Deal 30 Harm to a stack", "A stack gains Thorned 9 for 3
  rounds", "An enemy stack becomes Turned for 1 round: it fights for you.
  Gate 125 HP."
- **Clocks are written as rounds** ("for 3 rounds", not "clock 3"); area
  spells that hit both sides say "friend or foe".
- **Then the Fuel and Echo lines**, built from the school wheel: "Fuel:
  burn a Clock or Hush condition to double the heal." and "Echo: a Storm
  or Accord condition lasts 1 round longer."

Bead `border_marches-bzc.235` (section 8) replaced the first point with
one plain sentence ("Deals 30 damage to one stack.") and moved the
condition names and riders to a details line on the full card. Bead
`border_marches-bzc.313` (section 10) took the last point off the cards:
Fuel and Echo are explained on their own buttons in battle.

Every grammar word a player meets (Bane, Boon, Hold, gate, clock, link,
Harm, Strike, Fuel, Echo, the condition and ground kinds, the schools,
Command, C and so on) is a keyword in `src/data/keywords.ts`, with a one
or two sentence definition. The interface highlights keywords in all rules
text and shows their definitions in boxes beside a hover card, Slay the
Spire style, with the keywords those definitions use one level down
(`src/ui/keywords.ts`). `tests/ui/keywords.test.ts` checks that every
condition and ground kind has an entry and that every entry is used.

Bead `border_marches-bzc.70` (2026-11-25) put the other texts a player
reads in the same style, again with no change to any rule or number:
artifacts, skills, feats, vows, Commands, specialties, birthrights, town
buildings and map objects. Clocks are rounds ("starts Frozen for 1
round", "for the whole battle"), multipliers are plain percentages
("deal 10% more damage"), "adjacent" is "next to" (except where Long
Shadow names the word abilities use), battle-start rules open "In each
battle, ...", and every skill rank reads on its own (no "Also:"), since
an upgrade card shows one rank alone. "Page" stays where only known
spells count (scrolls excluded), and "gate" is said in words where it
helps ("however big it is"). The same test bans the old shorthand in
these texts.

### 7.1 The simplified spells (bzc.71)

bzc.46 listed the spells that did not fit one or two plain sentences
without leaning on a second rule. Bead `border_marches-bzc.71`
(2026-11-25) gave each one clear rule a player can predict from its text:
riders were dropped, none added, and the power a rider carried went back
into a plain number (Power scaling, mana or size). The tables of section 3
show the new rules; this is what changed and why.

| Spell               | Was                                                                                                                                                                                                     | Now                                                                                    | Why, and where the power went                                                                                                                                                                                                                                                                                                           |
| ------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Set Off**         | Ends a condition; Harm = its "charge" x rounds left (at most 3, clockless 3). Charge was the Harm per round of Burning or Leeched, a debt's whole size counted once, or else 10 x the tier of its maker | Ends a condition; Harm 8 + 4 P for each round it had left (at most 3, clockless 3)     | The charge was hidden and had three cases. Now the number is on the card and scales with Power like every other Storm page (48 at P 2 for a full 3 rounds; old typical 30-90). The `charge` field and the kinds' `chargeFromSize` and `debt` flags are gone from the engine. A debt set off now simply ends, like a debt moved or burnt |
| **Share**           | Two picks: a link, then another condition on either end; the opposite end gets a copy                                                                                                                   | One pick: a condition on a linked stack; every stack it is linked to gets a copy       | One choice instead of two, and the copy goes where the link line points. A Sworn pair, a Scapegoat or a Leech Line work as before. The AI's and the player's candidate lists shrank from link x condition pairs to conditions                                                                                                           |
| **The Long Table**  | Every non-Hold, non-link condition on any stack copied to every neighbour, friend or foe; mana 20                                                                                                       | Every boon on a friendly stack copied to each friendly neighbour; mana 18              | "Friend or foe" made the result hard to foresee and usually hurt the caster too. It keeps its identity (Ripening and Heartened shared down the table, combo 9) and loses the trick of spreading an enemy's banes; 2 mana cheaper for that                                                                                               |
| **Gust**            | Harm 8 + 4 P, then a push of 3 away from a second picked hex beside the target                                                                                                                          | Harm 10 + 5 P, then a push of 3 straight toward the caster's enemy's edge of the field | The second pick (which way the wind blows) is gone: an enemy is blown back toward its own edge, a friend forward. The lost choice of direction went into the Harm (+25%). The `stackHex` target rule had no other user and is gone                                                                                                      |
| **Sign Here**       | Turned 1 round, gate 60 + 20 P; doubled if Mollified                                                                                                                                                    | Turned 1 round, gate 75 + 25 P                                                         | The softener rider is gone from all four Holds; the gate is +25% instead, so the Hold lands on bigger stacks without setup. Fuel still doubles it                                                                                                                                                                                       |
| **Change of Heart** | Turned 2 rounds, gate 120 + 40 P; doubled if Mollified                                                                                                                                                  | Turned 2 rounds, gate 150 + 50 P                                                       | As Sign Here                                                                                                                                                                                                                                                                                                                            |
| **Lullaby**         | Asleep 2 rounds, gate 60 + 20 P; doubled if Hushed                                                                                                                                                      | Asleep 2 rounds, gate 75 + 25 P                                                        | As Sign Here                                                                                                                                                                                                                                                                                                                            |
| **Cold Snap**       | Frozen 2 rounds, gate 60 + 20 P; doubled if Drenched                                                                                                                                                    | Frozen 2 rounds, gate 75 + 25 P                                                        | As Sign Here                                                                                                                                                                                                                                                                                                                            |
| **Sanctuary Oath**  | Warded 40 on one stack; spread to friendly neighbours if the target was Shielded                                                                                                                        | Warded 30 on a stack and every friendly stack next to it                               | Always the shape of Close Ranks, which players already know. The spread is now free, so the size went from 40 to 30                                                                                                                                                                                                                     |
| **Encore**          | Extra turn, then Delayed 2 unless Quickened; mana 10                                                                                                                                                    | Extra turn, then Delayed 2; mana 9                                                     | The Quickened escape is gone; 1 mana back                                                                                                                                                                                                                                                                                               |
| **Late Bell**       | Ends Hastened, then Delayed 2, or 3 if Slowed                                                                                                                                                           | Ends Hastened, then Delayed 2                                                          | The rider rarely fired (a Slowed stack the AI chose to delay); no number changed. Ending Hastened stays, the decision of section 6                                                                                                                                                                                                      |
| **Curtain Call**    | Raise the remains' creature, 45 + 20 P HP worth, at most its starting count                                                                                                                             | Raise the remains' creature, 40 + 20 P HP worth                                        | The cap needed the dead stack's starting count, which the player rarely knows. The budget alone decides, as for Sprout, Second Shift and Everybody Up; 5 HP less for the cap's loss                                                                                                                                                     |

Side effects, recorded here:

- **Users of six kinds.** Mollified, Shielded, Quickened, Slowed, Hushed
  and Drenched lost their spell users (section 2.3). Each keeps its own
  effect; new users, if wanted, come from creatures, feats or artifacts.
- **Keywords.** "Charge" left the glossary (`src/data/keywords.ts`); Debt
  already said "ended any other way, it deals nothing", which is now true
  of Set Off too.
- **RULES_V2 2.7** gives the new Share and Set off rows. The faction
  combos keep their numbers: the Realm's 6.1 Friars still Share the
  Knights' Heartened with their Sworn partner (now one pick).
- **The battle AI** scores conditions by kind and rehearses every cast, so
  it needed no change; with Share's shorter candidate list the full mode
  rehearses less (the fast mode's "far fewer" test now asks for half, not
  a quarter).

### 7.2 Balance check

`npm run sim:battles -- --mode balance` (budget 12,000, hero level 6, both
sides battle AI v2), before (main at 4ee7eed) and after, 40 seeds per
pairing with mixed and with magic-only heroes. Attacker's win rate per
pairing, and each faction's rate over its cross-faction battles.

| Pairing (attacker v defender) | Mixed heroes before | Mixed heroes after | Magic heroes before | Magic heroes after |
| ----------------------------- | ------------------: | -----------------: | ------------------: | -----------------: |
| humans v humans               |                  55 |                 53 |                  48 |                 50 |
| humans v undead               |                  58 |                 55 |                  65 |                 65 |
| humans v goblins              |                  53 |                 53 |                  50 |                 45 |
| undead v humans               |                  53 |                 50 |                  58 |                 60 |
| undead v undead               |                  63 |                 63 |                  63 |                 63 |
| undead v goblins              |              **73** |             **73** |                  55 |                 55 |
| goblins v humans              |                  58 |                 53 |              **78** |             **75** |
| goblins v undead              |                  35 |                 43 |                  45 |                 55 |
| goblins v goblins             |                  55 |                 50 |                  60 |                 58 |
| **Realm (humans)**            |                  50 |                 51 |                  45 |                 44 |
| **Restless (undead)**         |                  58 |                 56 |                  51 |                 49 |
| **Horde (goblins)**           |                  42 |                 43 |                  54 |                 58 |

A pairing cell is 40 battles (about plus or minus 8 points), a faction
row 160 (about plus or minus 4). Every faction moved by 4 points or less,
inside the noise, and no cell left the 35-65% band: the two cells outside
it (bold) were outside before, by the same amount, and come from the
armies, not these spells (undead attacking goblins with mixed heroes,
goblins attacking humans with magic heroes). Mixed heroes: 7 of 9 cells
inside 40-60% after (6 before), 8 of 9 inside 35-65% (8). Magic heroes: 6
of 9 inside 40-60% (6), 8 of 9 inside 35-65% (8). No run had an illegal
action. The default 20-seed run read Realm / Restless / Horde 55 / 55 / 40
before and 59 / 53 / 39 after. The Horde's magic-only rate rose 4 points
(Set Off now scales with the Boomshamans' Power); it is the number to
watch if a later run confirms it.

## 8. Plain descriptions and easy level-1 pages (bzc.235)

Bead `border_marches-bzc.235` (2026-12-02), from the user's round-17
note that the spell descriptions, or the spells themselves, were too
complicated, and that level 1 above all should have spells that are easy
to understand. Two changes: every spell says what it does in one short
plain sentence with its numbers (details on demand), and every school's
level-1 pages are ones a new player reads at a glance.

### 8.1 Audit

Every spell before the bead: its in-game text at Power 1, what it does
(the rules of sections 3 and 4) and what made it hard to read. "Jargon"
names grammar words the old sentence leaned on; a condition name was
highlighted with its keyword box, but the sentence itself did not say
what the spell did.

| Spell               | School, tier    | Text before (Power 1)                                                                                                                                                          | What it does                                                         | Complexity                                                                                   |
| ------------------- | --------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------- | -------------------------------------------------------------------------------------------- |
| **Poultice**        | Bloom 1         | Heal a stack for 30 HP and cure its Venomed. Does not revive.                                                                                                                  | Heal 20 + 10 P, no revive; ends Venomed                              | Low: a heal. Jargon: Venomed, revive (two riders on one heal)                                |
| **Thornskin**       | Bloom 1         | A stack gains Thorned 9 for 3 rounds.                                                                                                                                          | Thorned 6 + 3 P, 3 rounds                                            | Medium: a condition name only; what Thorned does was off the card                            |
| **Nettle**          | Bloom 1         | Deal 18 Harm to a stack and give it Venomed 2 for 3 rounds.                                                                                                                    | Harm 12 + 6 P; Venomed 2, 3 rounds                                   | Medium: two parts; Harm, Venomed                                                             |
| **Feed**            | Bloom 2         | Condition tool. Pick a condition with a size: the size grows by half, rounded up, to its maximum. Not Holds.                                                                   | Condition tool: a size grows by half                                 | High: picks a condition; size, maximum, Hold                                                 |
| **Regrow**          | Bloom 2         | Heal a stack for 45 HP, reviving.                                                                                                                                              | Heal 30 + 15 P, reviving                                             | Low: a heal                                                                                  |
| **Sprout**          | Bloom 2         | Summon 7 Seedlings (45 HP worth) on an empty hex.                                                                                                                              | Summon Seedlings, 30 + 15 P HP worth                                 | Low: a summon                                                                                |
| **Bramble Row**     | Bloom 3         | Cover three hexes in a line with brambles of size 13 for 3 rounds.                                                                                                             | Brambles 9 + 4 P on a line of 3, 3 rounds                            | Medium: ground; size; brambles also slow                                                     |
| **Ripen**           | Bloom 3         | A stack gains Ripening 20 for 3 rounds: its Strikes do +20% damage, growing by 10% each turn.                                                                                  | Ripening 20 (+20% Strikes, +10 a turn)                               | Medium: growing number; Strikes                                                              |
| **Orchard Day**     | Bloom 4         | Every stack on your side gains Mending 14 for 3 rounds.                                                                                                                        | Mending 10 + 4 P on every friendly stack                             | Medium: Mending was named, not explained                                                     |
| **Second Spring**   | Bloom 5         | Every stack on your side heals 75 HP, reviving; a stack with Mending heals twice that.                                                                                         | Heal 54 + 21 P each, reviving; Mending doubles it                    | Medium: a rider reads Mending                                                                |
| **Scapegoat**       | Accord 1        | Pick two friendly stacks: for 3 rounds, damage to the first is taken by the second as Harm (a Scapegoat link).                                                                 | Scapegoat link between two friendly stacks, 3 rounds                 | High: two picks, a link, redirected Harm                                                     |
| **Close Ranks**     | Accord 1        | A stack and every friendly stack next to it gain Shielded 2 for 3 rounds.                                                                                                      | Shielded 2 on a stack and its friendly neighbours                    | Medium: Shielded named, not explained; any stack                                             |
| **Change Places**   | Accord 1        | Two friendly stacks swap places.                                                                                                                                               | Two friendly stacks swap hexes                                       | Low: two picks, plain effect                                                                 |
| **Share**           | Accord 2        | Condition tool. Pick a condition on a linked stack: every stack it is linked to gets a copy. Not Holds or links.                                                               | Condition tool: copy along a link                                    | High: links, conditions                                                                      |
| **Sign Here**       | Accord 2        | An enemy stack becomes Turned for 1 round: it fights for you. Gate 100 HP.                                                                                                     | Turned 1 round, gate 75 + 25 P                                       | High: Hold, gate                                                                             |
| **Soft Words**      | Accord 2        | A stack gains Mollified 30 for 3 rounds: its Strikes do -30% damage.                                                                                                           | Mollified 30 (-30% Strikes)                                          | Low: a plain -damage once worded                                                             |
| **Sanctuary Oath**  | Accord 3        | A stack and every friendly stack next to it gain Warded 30 for 3 rounds: -30% Harm taken.                                                                                      | Warded 30 on a stack and its friendly neighbours                     | Medium: Warded cuts Harm only                                                                |
| **Take Heart**      | Accord 3        | A friendly stack loses Shaken and becomes Heartened for 3 rounds.                                                                                                              | Ends Shaken; Heartened 3 rounds                                      | High: Heartened (an extra turn on demand), Shaken                                            |
| **Change of Heart** | Accord 4        | An enemy stack becomes Turned for 2 rounds: it fights for you. Gate 200 HP.                                                                                                    | Turned 2 rounds, gate 150 + 50 P                                     | High: Hold, gate                                                                             |
| **The Long Table**  | Accord 5        | Pick a friendly stack: every friendly stack next to it gets a copy of each of its boons.                                                                                       | Copy a friendly stack's boons to its friendly neighbours             | High: boons, Holds, links                                                                    |
| **First Bell**      | Clock 1         | A stack loses Delayed and becomes Hastened for 2 rounds.                                                                                                                       | Ends Delayed; Hastened 2 rounds                                      | Medium: two condition names; turn order                                                      |
| **Late Bell**       | Clock 1         | A stack loses Hastened and becomes Delayed for 2 rounds.                                                                                                                       | Ends Hastened; Delayed 2 rounds                                      | Medium: two condition names; turn order                                                      |
| **Appointment**     | Clock 1         | At the start of next round a stack takes 36 Harm.                                                                                                                              | Harm 24 + 12 P at the next round start                               | Low: delayed damage                                                                          |
| **Wind**            | Clock 2         | Condition tool. Pick a condition with a clock: add 2 rounds (to at most 9) or take 2 away; at 0 it expires at once. Holds can only be shortened.                               | Condition tool: clock +2 or -2                                       | High: a choice, clocks, expiry, Holds                                                        |
| **Treacle**         | Clock 2         | Every stack on a hex and the 6 around it gains Slowed 1 for 3 rounds, friend or foe.                                                                                           | Slowed 1 on an area, friend or foe                                   | Medium: Slowed named, not explained                                                          |
| **Quick March**     | Clock 2         | Every stack on your side gains Quickened 1 for 2 rounds.                                                                                                                       | Quickened 1 on every friendly stack                                  | Medium: Quickened named, not explained                                                       |
| **Encore**          | Clock 3         | The friendly stack about to act takes an extra turn after this one, then becomes Delayed for 2 rounds.                                                                         | Extra turn, then Delayed 2                                           | Medium: two parts                                                                            |
| **Forced March**    | Clock 3         | Every stack on your side becomes Hastened for 2 rounds.                                                                                                                        | Hastened on every friendly stack                                     | Medium: Hastened named, not explained                                                        |
| **Deadline**        | Clock 4         | A stack gains Reckoning 105 for 2 rounds: a debt of 105 Harm when it runs out.                                                                                                 | Reckoning 75 + 30 P, 2 rounds                                        | High: a debt                                                                                 |
| **Double Time**     | Clock 5         | Every stack on your side becomes Heartened for 1 round: each may take an extra turn this round.                                                                                | Heartened 1 round on every friendly stack                            | Medium: Heartened                                                                            |
| **Hush Now**        | Hush 1          | A stack becomes Hushed for 2 rounds: it cannot shoot.                                                                                                                          | Hushed 2 rounds (cannot shoot)                                       | Low: one plain effect                                                                        |
| **On Credit**       | Hush 1          | Heal a stack for 37 HP, reviving, but it gains Reckoning 37 for 3 rounds: a debt paid back as Harm.                                                                            | Heal 25 + 12 P, reviving; Reckoning of the same, 3 rounds            | High: heal and debt together; Fuel doubles only the heal                                     |
| **Bad Omen**        | Hush 1          | A stack becomes Jinxed 25 for 3 rounds: it cannot retaliate and Strikes against it do +25% damage.                                                                             | Jinxed 25 (no retaliation, +25% Strikes taken)                       | Medium: two effects, both plain once worded                                                  |
| **Pass On**         | Hush 2          | Condition tool. Pick a bane and a stack next to its bearer: the bane moves to that stack (if refused, it stays).                                                               | Condition tool: move a bane to a neighbour                           | High: two picks, landing                                                                     |
| **Lullaby**         | Hush 2          | A stack falls Asleep for 2 rounds. Gate 100 HP.                                                                                                                                | Asleep 2 rounds, gate 75 + 25 P                                      | High: Hold, gate                                                                             |
| **Second Shift**    | Hush 2          | Raise 5 Shades (45 HP worth) on remains of your side.                                                                                                                          | Raise Shades, 30 + 15 P HP worth, on own remains                     | Medium: remains                                                                              |
| **Leech Line**      | Hush 3          | Pick an enemy and a friendly stack: for 3 rounds the enemy takes 22 Harm each turn and the friendly stack heals that much (a Leeched link).                                    | Leeched link 15 + 7 P, 3 rounds                                      | High: two picks, a link                                                                      |
| **Curtain Call**    | Hush 3          | Raise the creature that left remains of your side: 60 HP worth of it.                                                                                                          | Raise the remains' creature, 40 + 20 P HP worth                      | Medium: remains                                                                              |
| **Pea Soup**        | Hush 4          | Fill a hex and every hex within 2 of it with mist for 3 rounds: no shooting from it, and shots into it do half damage.                                                         | Mist on radius 2, 3 rounds                                           | Medium: ground with two rules                                                                |
| **Everybody Up**    | Hush 5          | All remains of your side rise as Shades, 55 HP worth each, until your side has ten stacks.                                                                                     | Every own remains rises as Shades, 40 + 15 P each                    | Medium: remains, stack limit                                                                 |
| **Jolt**            | Storm 1         | Deal 30 Harm to a stack.                                                                                                                                                       | Harm 20 + 10 P                                                       | Low: damage                                                                                  |
| **Gust**            | Storm 1         | Deal 15 Harm to a stack, then push it 3 hexes straight toward the enemy's edge of the field.                                                                                   | Harm 10 + 5 P, push 3 toward the enemy's edge                        | Medium: two parts, plain                                                                     |
| **Hothead**         | Storm 1         | A stack gains Burning 9 and Fired Up 2, both for 3 rounds.                                                                                                                     | Burning 6 + 3 P and Fired Up 2 on any stack                          | High: a bane and a boon at once on one target, so neither friend nor foe is the obvious pick |
| **Set Off**         | Storm 2         | Condition tool. End a condition: its bearer takes 12 Harm for each round it had left, at most 3.                                                                               | Condition tool: end it, Harm 8 + 4 P a round left                    | High: conditions, clocks                                                                     |
| **Broadside**       | Storm 2         | Deal 27 Harm to every stack on a hex and the 6 around it, friend or foe.                                                                                                       | Harm 18 + 9 P on radius 1, friend or foe                             | Low: area damage                                                                             |
| **Cold Snap**       | Storm 2         | A stack is Frozen for 2 rounds. Gate 100 HP.                                                                                                                                   | Frozen 2 rounds, gate 75 + 25 P                                      | High: Hold, gate                                                                             |
| **Downpour**        | Storm 3         | Every stack within 2 hexes of a hex gains Drenched 40 for 3 rounds (+40% Harm taken); fire there goes out.                                                                     | Drenched 40 on radius 2; fire ends                                   | Medium: Drenched raises Harm only                                                            |
| **Wildfire**        | Storm 3         | Set a hex and the 6 around it on fire for 3 rounds, size 13.                                                                                                                   | Fire 9 + 4 P on radius 1, 3 rounds                                   | Medium: ground, size                                                                         |
| **Whiteout**        | Storm 4         | Deal 51 Harm to every stack within 2 hexes of a hex, friend or foe, and give each Slowed 2 for 2 rounds.                                                                       | Harm 36 + 15 P on radius 2, friend or foe; Slowed 2                  | Medium: two parts                                                                            |
| **The Sky Falls**   | Storm 5         | Deal 75 Harm to every stack within 3 hexes of a hex that is not Warded, friend or foe; remains there become fire of size 10 for 3 rounds.                                      | Harm 54 + 21 P on radius 3 except Warded; remains to fire            | Medium: two riders                                                                           |
| **Tidal Wave**      | Storm 4         | Every stack in one row of hexes, friend or foe, takes 51 Harm and is pushed 2 hexes along the row away from your edge of the field.                                            | Harm 36 + 15 P on a row; push 2                                      | Medium: two parts, plain                                                                     |
| **Mend**            | Bloom 1         | Heal a stack for 30 HP, reviving.                                                                                                                                              | Heal 20 + 10 P, reviving (faction page)                              | Low: a heal                                                                                  |
| **Thunderclap**     | Storm 1         | Deal 18 Harm to every stack on a hex and the 6 around it, friend or foe.                                                                                                       | Harm 12 + 6 P on radius 1 (faction page)                             | Low: area damage                                                                             |
| **War Paint**       | Bloom 1         | A friendly stack gains Ripening 12 for 3 rounds: its Strikes do +12% damage, growing by 10% each turn.                                                                         | Ripening 10 + 2 P on a friendly stack (faction page)                 | Medium: growing number                                                                       |
| **Last Breath**     | Hush 1          | Deal 30 Harm to a stack.                                                                                                                                                       | Harm 20 + 10 P (faction page)                                        | Low: damage                                                                                  |
| **Green Road**      | Bloom 2 (adv.)  | Until the day ends this hero may enter forest at a move cost of 200; in forest at day end it goes back to its last clear cell.                                                 | Forest at move cost 200 for the day                                  | Medium: two rules in one sentence                                                            |
| **Second Helping**  | Bloom 3 (adv.)  | The map dwelling the hero stands on (flying your flag) gains creatures worth 140 fight value (once a week per dwelling).                                                       | A flagged dwelling gains 100 + 40 P fight value of creatures, weekly | Medium: three conditions                                                                     |
| **Parley**          | Accord 3 (adv.) | A neutral stack within 2 cells of fight value at most 450 has no zone of control against you today.                                                                            | A neutral stack under 300 + 150 P FV loses its zone of control today | Medium: fight value, zone of control                                                         |
| **Read the Seal**   | Accord 1 (adv.) | Within 7 cells: show an enemy hero's pages, scrolls, mana and backpack, or a sealed site's contents.                                                                           | Show a sealed site or an enemy hero's book within 6 + P              | Low                                                                                          |
| **Borrowed Day**    | Clock 3 (adv.)  | Gain 350 movement now; start tomorrow with that much less.                                                                                                                     | 300 + 50 P movement now, as much less tomorrow                       | Low                                                                                          |
| **Saved Hour**      | Clock 1 (adv.)  | Give up to 250 of today's movement to have it tomorrow (cap 3000).                                                                                                             | Up to 200 + 50 P movement moved to tomorrow                          | Low                                                                                          |
| **Ask the Dead**    | Hush 1 (adv.)   | Reveal a disc of radius 4 around an explored cell within 15 cells.                                                                                                             | Reveal radius 4 + P/2 around an explored cell                        | Low                                                                                          |
| **Dowse**           | Hush 2 (adv.)   | Mark every buried cache and the buried Keystone within 6 cells.                                                                                                                | Mark buried caches and the Keystone within 5 + P                     | Low                                                                                          |
| **Tow Line**        | Storm 4 (adv.)  | From a pylon, move to any pylon you have visited (all movement, at least 300).                                                                                                 | Pylon to visited pylon, all movement                                 | Low                                                                                          |
| **Opening Salvo**   | Storm 2 (adv.)  | A neutral stack within 2 cells takes Harm 45 before any battle (no XP).                                                                                                        | Harm 30 + 15 P to a nearby neutral stack, no XP                      | Low                                                                                          |
| **Call the Boat**   | Accord 2 (adv.) | The hero, ashore beside the sea, calls your nearest empty ship within 15 cells to the water next to it; with none in reach a new one is built there for 1000 gold and 10 wood. | Call the nearest own ship within 10 + 5 P, or build one              | Medium: long; a fallback                                                                     |
| **Scuttle**         | Hush 2 (adv.)   | An empty ship (anyone's) within 7 cells of the hero sinks.                                                                                                                     | Sink an empty ship within 6 + P                                      | Low                                                                                          |
| **Lily Road**       | Bloom 3 (adv.)  | Until the day ends this hero may cross shallow water on lily pads at a move cost of 200, but never stop on water, nor cross it next to a sea guard.                            | Shallow water at move cost 200 for the day                           | Medium: three limits                                                                         |
| **Fair Wind**       | Storm 1 (adv.)  | The hero, afloat, gains 250 sea movement now.                                                                                                                                  | 200 + 50 P sea movement now, afloat                                  | Low                                                                                          |

What the audit found: the hard cards were hard for three reasons. A
**condition name** carried the whole effect ("gains Thorned 9", "becomes
Hastened", "gains Shielded 2"), so the card needed its keyword box to be
read at all. **Riders** sat beside the main effect ("and cure its
Venomed. Does not revive."). And a few spells were **complicated in
themselves**: two picks and a link (Scapegoat, Leech Line), a bane and a
boon at once (Hothead), a heal and a debt (On Credit), Holds with gates,
and the five condition tools. The first two are wording; the third needs
rule changes, which only the level-1 pages got (8.3).

### 8.2 The description rule

- **`text(p)`**, what every list, card and the battle book show: one short
  sentence, its numbers at the caster's Power, in plain words. "Damage",
  not "Harm"; "+2 Defense", not "Shielded 2"; "acts first each round", not
  "Hastened"; "an enemy stack of up to 100 HP", not "gate 100 HP"; "one
  stack" for any stack, "your stack" for a friendly-only rule, "an enemy
  stack" for an enemy-only rule. Clocks stay "for 3 rounds".
- **`more(p)`**, the details line, shown only on the full card (the spell's
  hover card, `spellTip` in `src/ui/spell-card.ts`, and the spellbook's
  detail pane, `src/ui/spellbook.ts`): the condition's name, which is a
  keyword with its box on hover, then any rider, revive, gate or link
  ("It is Turned, a Hold; a bigger stack is not affected (gate 100 HP).").
  A spell whose sentence says everything has no details line. (The
  Fuel and Echo lines below it left the card with bead bzc.313.)
- The adventure spells follow the same rule (`src/core/magic/catalog.ts`).
- Creature casters cast these same pages (Friar's Mend, Boomshaman's
  Thunderclap, Shaman's War Paint, the Candy caster's Late Bell), so their
  texts changed with the spells. Creature abilities are another system,
  already plain since bead bzc.74, and are not touched.
- Tests: `tests/core/magic/spells.test.ts` checks every battle sentence is
  one sentence of at most 130 characters with no "Harm", "gate", "size" or
  condition name; `tests/ui/keywords.test.ts` now also reads the details
  lines, so every keyword they use has an entry.

The texts as they are since bead bzc.306 (section 9), at Power 1:

| Spell               | School, tier | Sentence (Power 1)                                                                                                | Details line                                                                                                     |
| ------------------- | ------------ | ----------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------- |
| **Poultice**        | Bloom 1      | Heals one stack for 23 HP, brings back its dead and ends every harmful effect on it.                              | -                                                                                                                |
| **Thornskin**       | Bloom 1      | For 3 rounds, anything that hits one stack in melee takes 9 damage back.                                          | The stack is Thorned 9.                                                                                          |
| **Nettle**          | Bloom 1      | Deals 29 damage to one stack and lowers its Defense by 2 for 3 rounds.                                            | The Defense loss is Venomed 2.                                                                                   |
| **Feed**            | Bloom 3      | One effect on a stack grows by half: +4 Defense becomes +6.                                                       | Rounded up, up to the effect's limit. It must have a number.                                                     |
| **Regrow**          | Bloom 2      | Heals one stack for 58 HP and brings back dead creatures.                                                         | It revives: fallen creatures of the stack come back.                                                             |
| **Sprout**          | Bloom 2      | Summons 10 Seedlings on an empty hex to fight for you.                                                            | Seedlings worth 60 HP, 6 HP each.                                                                                |
| **Bramble Row**     | Bloom 3      | Grows brambles on 3 hexes in a line for 3 rounds: 29 damage to any stack that steps in.                           | A stack in the brambles also loses 1 Speed (Slowed 1), and is hurt again if it starts its turn there.            |
| **Ripen**           | Bloom 3      | One stack deals 40% more damage for 3 rounds, growing by 10% each turn.                                           | The stack is Ripening 40.                                                                                        |
| **Orchard Day**     | Bloom 4      | All your stacks heal 29 HP at each of their turns for 3 rounds, bringing back their dead.                         | Each stack has Mending 29.                                                                                       |
| **Second Spring**   | Bloom 5      | All your stacks heal 126 HP and bring back dead creatures.                                                        | A stack with Mending heals twice as much.                                                                        |
| **Close Ranks**     | Accord 1     | Your stack and your stacks next to it get +2 Defense for 3 rounds.                                                | They are Shielded 2.                                                                                             |
| **Change Places**   | Accord 1     | Two of your stacks swap places.                                                                                   | -                                                                                                                |
| **Soft Words**      | Accord 1     | An enemy stack deals 25% less damage with its attacks for 3 rounds.                                               | It is Mollified 25.                                                                                              |
| **Scapegoat**       | Accord 2     | For 3 rounds, damage to one of your stacks hits another of your stacks instead.                                   | Pick the stack to protect, then the one that takes its blows (a Scapegoat link); the blows arrive as Harm.       |
| **Share**           | Accord 3     | Copies one effect from a stack to every stack linked to it: +4 Defense on one becomes +4 on all.                  | Scapegoat and Leech Line link stacks. Not for the links themselves, sleep or frost.                              |
| **Sign Here**       | Accord 2     | An enemy stack of up to 100 HP fights for you for 1 round.                                                        | It is Turned, a Hold; a bigger stack is not affected (gate 100 HP).                                              |
| **Sanctuary Oath**  | Accord 3     | All your stacks take 40% less damage from spells and fire for 3 rounds.                                           | Each stack is Warded 40. Attacks are not reduced.                                                                |
| **Take Heart**      | Accord 3     | Your stack may take one extra turn in the next 3 rounds.                                                          | It is Heartened, and stops being Shaken.                                                                         |
| **Change of Heart** | Accord 4     | An enemy stack of up to 280 HP fights for you for 2 rounds.                                                       | It is Turned, a Hold; a bigger stack is not affected (gate 280 HP).                                              |
| **The Long Table**  | Accord 5     | All your stacks get +5 Attack and +5 Defense for 3 rounds.                                                        | Each stack is Fired Up 5 and Shielded 5.                                                                         |
| **First Bell**      | Clock 1      | One stack acts first each round for 2 rounds.                                                                     | It is Hastened, and stops being Delayed.                                                                         |
| **Late Bell**       | Clock 1      | One stack acts last each round for 2 rounds and cannot wait.                                                      | It is Delayed, and stops being Hastened.                                                                         |
| **Appointment**     | Clock 1      | At the start of next round, one stack takes 44 damage.                                                            | -                                                                                                                |
| **Wind**            | Clock 3      | One effect on a stack lasts 2 rounds longer or 2 rounds shorter: 3 rounds become 5 or 1.                          | Up to 9 rounds; at 0 it ends at once. Sleep, frost and a stack turned to the other side can only be shortened.   |
| **Treacle**         | Clock 2      | Every enemy stack on a hex and the 6 around it moves 2 hexes less for 3 rounds.                                   | They are Slowed 2. Your own stacks are spared.                                                                   |
| **Quick March**     | Clock 2      | All your stacks get +2 Speed for 2 rounds.                                                                        | They are Quickened 2.                                                                                            |
| **Encore**          | Clock 3      | Your stack about to act takes an extra turn right after this one, then acts last for 2 rounds.                    | Afterwards it is Delayed.                                                                                        |
| **Forced March**    | Clock 3      | All your stacks act first each round for 2 rounds.                                                                | They are Hastened.                                                                                               |
| **Deadline**        | Clock 4      | In 2 rounds, one stack takes 210 damage.                                                                          | A Reckoning debt of 210: it falls due when the 2 rounds run out; ended early, it deals nothing.                  |
| **Double Time**     | Clock 5      | Each of your stacks may take an extra turn this round.                                                            | They are Heartened for 1 round.                                                                                  |
| **Hush Now**        | Hush 1       | One stack cannot shoot for 2 rounds.                                                                              | It is Hushed.                                                                                                    |
| **On Credit**       | Hush 1       | Heals one stack for 44 HP now, bringing back its dead, but it takes 44 damage in 3 rounds.                        | The payback is a Reckoning debt: ended early, it deals nothing.                                                  |
| **Bad Omen**        | Hush 1       | One stack takes 25% more damage from attacks and cannot strike back, for 3 rounds.                                | It is Jinxed 25.                                                                                                 |
| **Pass On**         | Hush 3       | Moves one harmful effect from a stack to a stack next to it: its -4 Defense becomes the other's.                  | If the other stack cannot take it, it stays where it was.                                                        |
| **Lullaby**         | Hush 2       | Puts a stack of up to 140 HP to sleep for 2 rounds.                                                               | It is Asleep, a Hold: it cannot act or strike back, and any damage wakes it.                                     |
| **Second Shift**    | Hush 2       | Raises 7 Shades from the remains of one of your fallen stacks.                                                    | Shades worth 60 HP, 8 HP each.                                                                                   |
| **Leech Line**      | Hush 3       | For 3 rounds, an enemy stack loses 36 HP each turn and one of your stacks heals that much.                        | Pick the enemy first, then your stack (a Leeched link). The healing brings back its dead.                        |
| **Curtain Call**    | Hush 3       | Raises 120 HP worth of one of your fallen creatures from its remains.                                             | The remains must be of your side, on an empty hex.                                                               |
| **Pea Soup**        | Hush 4       | Mist covers a hex and every hex within 2 of it for 3 rounds: no shooting from it, half damage from shots into it. | -                                                                                                                |
| **Everybody Up**    | Hush 5       | The remains of all your fallen stacks rise as Shades, 85 HP worth each.                                           | Until your side has ten stacks.                                                                                  |
| **Jolt**            | Storm 1      | Deals 30 damage to one stack.                                                                                     | -                                                                                                                |
| **Gust**            | Storm 1      | Deals 22 damage to one stack and pushes it 3 hexes toward the enemy's side.                                       | Fire and brambles it is pushed into hurt it.                                                                     |
| **Hothead**         | Storm 1      | Your stack gets +3 Attack for 3 rounds.                                                                           | It is Fired Up 3.                                                                                                |
| **Set Off**         | Storm 3      | Ends one effect on a stack: the stack takes 12 damage for each round the effect had left, up to 36.               | An effect that lasts the whole battle counts as 3 rounds.                                                        |
| **Broadside**       | Storm 2      | Deals 36 damage to every stack on a hex and the 6 around it, friend or foe.                                       | -                                                                                                                |
| **Cold Snap**       | Storm 2      | Freezes a stack of up to 140 HP for 2 rounds.                                                                     | It is Frozen, a Hold: it cannot act or strike back; the first attack on it deals double damage and thaws it.     |
| **Downpour**        | Storm 3      | Every enemy stack within 2 hexes of a hex takes 40% more damage from spells and fire for 3 rounds.                | They are Drenched 40; your own stacks are spared. Fire there goes out.                                           |
| **Wildfire**        | Storm 3      | Sets a hex and the 6 around it on fire for 3 rounds: 26 damage to any stack that enters or starts its turn there. | -                                                                                                                |
| **Whiteout**        | Storm 4      | Deals 86 damage to every stack within 2 hexes of a hex, friend or foe, and slows each by 2 Speed for 2 rounds.    | They are Slowed 2.                                                                                               |
| **The Sky Falls**   | Storm 5      | Deals 168 damage to every stack within 3 hexes of a hex, friend or foe.                                           | Remains there turn into fire for 3 rounds: 10 damage to any stack that enters it or starts its turn in it.       |
| **Tidal Wave**      | Storm 4      | Deals 86 damage to every stack in one row, friend or foe, and pushes each 2 hexes away from your side.            | -                                                                                                                |
| **Mend**            | Bloom 1      | Heals one stack for 30 HP and brings back dead creatures.                                                         | It revives: fallen creatures of the stack come back.                                                             |
| **Thunderclap**     | Storm 1      | Deals 22 damage to every stack on a hex and the 6 around it, friend or foe.                                       | -                                                                                                                |
| **War Paint**       | Bloom 1      | Your stack deals 12% more damage for 3 rounds, growing by 10% each turn.                                          | The stack is Ripening 12.                                                                                        |
| **Last Breath**     | Hush 1       | Deals 30 damage to one stack.                                                                                     | -                                                                                                                |
| **Green Road**      | Bloom 2      | This hero can walk through forest today.                                                                          | Forest costs 200 movement a cell; a hero still in forest when the day ends goes back to its last clear cell.     |
| **Second Helping**  | Bloom 3      | The dwelling this hero stands on gains creatures worth 140 fight value.                                           | The dwelling must fly your flag; each dwelling accepts it once a week.                                           |
| **Parley**          | Accord 3     | A neutral stack within 2 cells, of fight value up to 450, lets you pass today.                                    | It has no zone of control against you until the day ends.                                                        |
| **Read the Seal**   | Accord 1     | Shows what an enemy hero carries, or what is inside a Sealed Box or Mystery Bag, within 7 cells.                  | For a hero: its spells, scrolls, mana and artifacts.                                                             |
| **Borrowed Day**    | Clock 3      | Gain 350 movement now and start tomorrow with that much less.                                                     | -                                                                                                                |
| **Saved Hour**      | Clock 1      | Save up to 250 of today's movement for tomorrow.                                                                  | Tomorrow's movement is still capped at 3000.                                                                     |
| **Ask the Dead**    | Hush 1       | Reveals the map 4 cells around an explored cell up to 15 cells away.                                              | -                                                                                                                |
| **Dowse**           | Hush 2       | Marks every buried cache and the buried Keystone within 6 cells.                                                  | -                                                                                                                |
| **Tow Line**        | Storm 4      | Travel from a pylon to any pylon you have visited.                                                                | It uses all remaining movement, at least 300.                                                                    |
| **Opening Salvo**   | Storm 2      | Deals 45 damage to a neutral stack within 2 cells before you fight it.                                            | It costs 100 movement, and the damage gives no experience.                                                       |
| **Call the Boat**   | Accord 2     | Calls your nearest empty ship within 15 cells to the shore beside this hero.                                      | The hero must stand ashore by the sea. With no ship in reach a new one is built there for 1000 gold and 10 wood. |
| **Scuttle**         | Hush 2       | Sinks an empty ship within 7 cells of this hero.                                                                  | Anyone's ship.                                                                                                   |
| **Lily Road**       | Bloom 3      | This hero can cross shallow water today.                                                                          | Lily pads cost 200 movement a cell; the hero cannot stop on water or cross it next to a sea guard.               |
| **Fair Wind**       | Storm 1      | This hero's ship gains 250 movement now.                                                                          | Only while the hero is afloat.                                                                                   |

### 8.3 Simplification (bzc.235)

Only level-1 pages changed rules. Each school needed at least two level-1
pages of the kinds a new player knows from other games: direct damage, a
heal, +Attack or +Defense, a weakening, act first or last, no shooting.

| Spell           | Was                                                                                     | Now                                                              | Why, and where the power went                                                                                                                                                                                                                                                                                                                                      |
| --------------- | --------------------------------------------------------------------------------------- | ---------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **Hothead**     | Storm 1, any stack: Burning 6 + 3 P and Fired Up 2, both 3 rounds; Fuel doubles Burning | Storm 1, a friendly stack: Fired Up 3, 3 rounds; Fuel doubles it | A bane and a boon on one target left no obvious target and two conditions to read. It is now Storm's plain +Attack page, "Your stack gets +3 Attack for 3 rounds". The Burning's power went into the Attack: one point above the tier-1 flat budget of 2 (RULES_V2 2.4), as bead bzc.71 moved riders into numbers. Burning keeps two makers; it is a standard kind |
| **Soft Words**  | Accord 2, mana 6, any stack: Mollified 30, 3 rounds                                     | Accord 1, mana 4, an enemy stack: Mollified 25, 3 rounds         | Accord's level-1 weakening page, "An enemy stack deals 25% less damage with its attacks for 3 rounds". 25 is the tier-1 percentage of RULES_V2 2.4; on a friendly stack it never helped                                                                                                                                                                            |
| **Scapegoat**   | Accord 1, mana 4                                                                        | Accord 2, mana 7 (rule unchanged)                                | Two picks and a redirect link are the concept's clever trick, not a first page. It keeps its rule and its combos (section 5, now "one tier 2 page"). This departs from MAGIC_AND_FACTIONS_CONCEPT's "first-tier spell"; recorded here. A Spell specialty may still name it (CONTENT_HEROES 4 allows tiers 1 and 2)                                                 |
| **Close Ranks** | Accord 1, any stack, then its friendly neighbours                                       | Accord 1, a friendly stack, then its friendly neighbours         | Aimed at an enemy it shielded the enemy too; now it reads "Your stack and your stacks next to it get +2 Defense for 3 rounds". Nothing else changed                                                                                                                                                                                                                |

The level-1 pages of each school after the bead (guilds and shrines draw
these; the four faction pages are not drawn):

| School  | Level-1 pages                                                                                               | Plain at a glance           |
| ------- | ----------------------------------------------------------------------------------------------------------- | --------------------------- |
| Bloom   | Poultice (heal), Thornskin (melee attackers take damage back), Nettle (damage, -2 Defense)                  | Poultice, Nettle; Thornskin |
| Accord  | Close Ranks (+2 Defense), Change Places (swap two stacks), Soft Words (-25% damage)                         | all three                   |
| Clock   | First Bell (acts first), Late Bell (acts last), Appointment (damage at next round's start)                  | all three                   |
| Hush    | Hush Now (cannot shoot), Bad Omen (+25% damage taken, no striking back), On Credit (heal now, damage later) | Hush Now, Bad Omen          |
| Storm   | Jolt (damage), Gust (damage and push), Hothead (+3 Attack)                                                  | all three                   |
| Faction | Mend (heal, reviving), Thunderclap (area damage), War Paint (+damage, growing), Last Breath (damage)        | all four                    |

Calls made, and the ones rejected:

- **On Credit stays at tier 1.** It is Silas Ledgerby's specialty and the
  Hush heal; "Heals one stack for 37 HP now, but it takes 37 damage in 3
  rounds" is plain, and Hush already has Hush Now and Bad Omen. The debt's
  rules (Reckoning) are on its details line.
- **First Bell and Late Bell keep their riders** (ending Delayed or
  Hastened, decision 6): "acts first" and "acts last" are the easy part,
  and the riders moved to the details line. Clock's +Speed and -Speed
  pages (Quick March, Treacle) stay at tier 2: moving one down would need
  another tier-2 page to come up, and Clock's level 1 already reads plainly.
- **Thornskin stays** with its rule: "anything that hits one stack in
  melee takes 9 damage back" says it without the word Thorned.
- **Target rules were narrowed only where the sentence needed it**
  (Hothead and Close Ranks to friendly stacks, Soft Words to enemy
  stacks). Other banes and boons keep "any stack" (Fuel and Echo can use
  either side's conditions) and say "one stack".
- **No spell id was added, removed or renamed**, so saves need no
  migration (`src/core/game/migrate.ts` is unchanged), every hero's
  starting pages still resolve (class pages Nettle, Mend, Last Breath,
  Jolt, Appointment; Spell specialties Mend, Share, Pass On, Second Shift,
  Thunderclap, Set Off, Late Bell, Treacle, Jolt, On Credit, Nettle,
  Regrow), and every spell keeps its icon (bead bzc.233 redraws them).

Side effects, recorded here:

- **Maps.** The map generator draws spells by tier from
  `src/data/map-spells.ts`; moving two pages re-rolled the spells of
  shrines, loose scrolls, tollhouse pools, seer-hut rewards, scholar gifts
  and sealed-registry prizes on every pinned map. Nothing placed, no
  ground and no guard moved (checked by diffing all six named maps, base
  and built, and the seven pinned generated maps with the spells masked).
  The pins in `tests/core/map/named.test.ts` and
  `tests/core/map/naval-gen.test.ts` were updated with that reason.
- **Guilds.** A level-1 guild's Accord draw is now Close Ranks, Change
  Places or Soft Words; Scapegoat comes from a level-2 guild.
- **Makers.** Burning lost Hothead (section 2.3; a standard kind, exempt
  from the admission rule); Fired Up and Mollified keep their makers.
- **Battle AI.** It scores conditions by kind and rehearses every cast, so
  it needed no change; the narrowed target rules give it only friendly
  candidates for Hothead and Close Ranks and only enemies for Soft Words
  (`tests/core/battle/ai-simple-spells.test.ts`).
- **Look and sound.** Hothead's effect settles on its friendly target
  ("touch", in fire colours) instead of flying as a bolt; with no Storm
  touch sound it falls back to the Storm sound (`docs/art/SOUND.md`).

### 8.4 Balance checks wanted later

No simulation was run (the standing rule: none unless the user asks).
Worth running when the user authorises one:

- `npm run sim:battles -- --mode balance`, mixed and magic-only heroes,
  against the 7.2 table: Hothead lost its Burning damage and gained a
  point of Attack, which moves Storm casters (the Horde's Weatherwitches,
  the Deepforge's Artificers) one way or the other; Soft Words at 4 mana
  and 25% and Scapegoat at 7 mana move Accord casters (the Realm's
  Enchanters).
- A guild-draw count over many seeds: how often a level-1 guild now
  offers each school's plain pages, and how often a rank-1 Accord hero
  still meets Scapegoat.

## 9. Stronger high levels, plain words (bzc.306)

The shared spells are now guests beside every faction's own book
([MAGIC_V3.md](MAGIC_V3.md)). The high levels were weaker than their price
(The Sky Falls dealt 117 at Power 3, Jolt 50), so most numbers of levels 2 to
5 went up, and the weakest of level 1; sections 3 and 8.2 hold the new ones.

What changed besides numbers:

| Spell                             | Was                                             | Now                                                                | Why                                                                                                                                     |
| --------------------------------- | ----------------------------------------------- | ------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------- |
| **Poultice**                      | A heal that revived nobody; ended Venomed       | Brings back the dead; ends every bane                              | A heal that does not revive only fills the top creature                                                                                 |
| **Treacle**, **Downpour**         | Friend and foe                                  | Enemy stacks only                                                  | A weakening that also hits one's own is a trap                                                                                          |
| **Sanctuary Oath**                | Warded 30 on a stack and its neighbours         | Warded 40 on the whole army                                        | One rule, no aiming                                                                                                                     |
| **The Long Table**                | Copied the boons of one stack to its neighbours | +5 Attack and +5 Defense for the whole army                        | A level 5 spell that did nothing without preparation. Combo 9 of section 5 is gone with it                                              |
| **The Sky Falls**                 | Spared Warded stacks                            | Harms them too, less by their Warded                               | With Sanctuary Oath on the whole army it would have been a safe blast of 120 + 48 P; its sentence says "friend or foe" and now means it |
| **Second Shift**, **Thunderclap** | One set of numbers                              | Heroes 40 + 20 P HP and 15 + 7 P; creatures 30 + 15 P and 12 + 6 P | The Gravecaller, the Sexton and the Boomshaman keep the numbers their price was set with; their cards say their own                     |

- **The five tools** (Feed, Share, Wind, Pass On, Set Off) are in no guild's
  offer any more. Shrines and scrolls still hand them out. Their sentences say
  "effect". "Condition tool" left the glossary, as no text uses it.
- **"Your stacks too"** stands in the target line of every spell that harms
  friend and foe (Thunderclap, Broadside, Whiteout, Tidal Wave, The Sky Falls).
- **Forecasts.** Appointment showed "No visible change"; it now says "−58 HP at
  the start of round 2", in red on one's own stack, and the battle AI values
  that damage as it does Deadline's (it gave it no value before). Bramble
  Row is one line with its damage instead of three hex numbers.
- **Read the Seal** opens a window: an enemy hero's mana, spells, scrolls and
  artifacts by name, each with its card. It also reads an unopened Sealed Box
  or Mystery Bag (its prize, and the guard that jumps out). Before, its result
  was saved and never shown, and no site on any map could be read.
- **The condition tables** of sections 2.1 to 2.3 were read again from the
  code: the kinds of the faction books are in, and makers and users that are
  gone are out.

## 10. One card, no jargon (bzc.313)

A new player reads a spell in one glance. Every screen that shows a spell
(guild, map and battle spellbooks, scrolls, shrines, tomes, Read the Seal,
level-up, gallery) builds its card in `src/ui/spell-card.ts`:

- name; "Level 2 · Clock · 7 mana"; the sentence (`text`) and the details
  line (`more`), with the numbers of the hero looking: the hero in the town
  for a guild, the owner for a spellbook or a scroll, else the selected
  hero. "Shown at Power 1; numbers grow with the hero's Power." stands only
  where no hero looks (the gallery, a guild nobody visits). A creature's page
  keeps the creature's numbers.
- beside it at most two boxes, for the effects those lines name, each one
  plain sentence with its number ("Slowed: Moves 2 hexes less, but always at
  least 1."): `PLAIN_EFFECTS` in `src/data/keywords.ts`. The glossary keeps
  its full entries for the player who opens it.

Fuel and Echo rules are as before. Their buttons explain them, in the battle
spellbook and in the cast strip (`src/ui/battle/switches.ts`):

- "Fuel, once a battle: uses up one effect on the target to double the
  spell." and "Echo: also makes one effect on the target last 1 round
  longer.", with the numbers of the Bonfire, second-Fuel and Long Echo feats.
- A button that can do nothing for any spell of the open book, or for the
  chosen spell on any target it can reach, is greyed; its card, or a press,
  gives the reason.
- Lit, it says what it does: "Fuel: 40 damage becomes 80, ends Slowed" on
  the target pointed at. Each spell with a number says what doubles in its
  `fuel` function, and a test holds it to the number on the card.
- A player reads "effect" here, not "condition", also in the prompts of the
  five tools.
