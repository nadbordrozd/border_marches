# Magic v3: a spellbook for every faction

Bead bzc.303 (the frame and the Realm's book); the other five books are
bzc.304, the art bzc.305. This document adds to
[RULES_V2.md](RULES_V2.md) section 2 and replaces what it says about guild
offers, guild caps and learning (2.2, 2.7, 2.9). The shared spells stay in
[CONTENT_SPELLS.md](CONTENT_SPELLS.md).

The user's request: "I want 5 levels of magic for each faction. they need to
be varied and powerful and easy to understand (at least the first ones, it's
ok if they get more complicated later on."

## 1. What was wrong

- No faction had magic of its own: 50 spells in five shared schools, of which
  a guild drew 13. Guilds stopped at level 3 (the Horde), 4 (four factions) or
  5 (the Restless).
- Level 2 always held a condition tool (Feed, Share, Wind, Pass On, Set Off):
  bookkeeping on other effects, not a spell a new player understands.
- High levels were weak: The Sky Falls (level 5) dealt 117 at Power 3 while
  Jolt (level 1) dealt 50 (264 since bead bzc.306; the changes to the shared
  spells are in [CONTENT_SPELLS.md](CONTENT_SPELLS.md) section 9).
- A might hero with no school skill could learn nothing, so half the heroes
  never used the guild.

## 2. The rules

1. **Five levels for everyone.** Every faction's Magic Guild has five levels.
   Level 4 needs a City Hall; costs are in [ECONOMY.md](ECONOMY.md).
2. **Own spells.** Every faction has a spellbook of eight spells: 2, 2, 2, 1
   and 1 for levels 1 to 5. They are always in that faction's guild, in every
   game.
3. **Guests.** Each level also offers spells of the shared schools, drawn by
   the town's seed and the faction's school weights: 2, 1, 1, 1, 1. A guild
   shows 4, 3, 3, 2 and 2 spells. While a book is unfinished, a guest takes
   each empty own slot, and level 1 then still holds a spell of the faction's
   heaviest school.
4. **The five tools** that change another effect (Feed, Share, Wind, Pass On,
   Set Off; tier 3, 8 mana) are in no guild's offer. Shrines and scrolls still
   hand them out (bead bzc.306; before, they were guests).
5. **Learning.** A hero learns its own faction's spells by hero level alone,
   with no skill:

   | Spell level | From hero level |
   | ----------: | --------------: |
   |        1, 2 |               1 |
   |           3 |               4 |
   |           4 |               6 |
   |           5 |               9 |

   The school skill opens them too, whichever comes first, and still adds
   Power. Heroes of other factions, and all guests, need the school skill
   (RULES_V2 2.2). Vows bar as before. The guild says why a spell cannot be
   learnt: "Needs hero level 6", "Needs Storm rank 2".

6. **Schools stay.** An own spell has a school: its colour, its Power bonus,
   Echo and Fuel. Own spells are not in the shared pool: shrines, scrolls and
   scholars do not hand them out.
7. **Once a battle.** A page is cast once per battle and a hero casts once a
   round, so a level 5 spell may decide a battle.
8. **Text.** One short plain sentence with real numbers. Levels 1 and 2 use no
   condition name and none of "Harm", "Hold", "gate" or "bane"; the details go
   into the second line (`more`).
9. **Yardstick** (P is Power). An "enemy" area spares own stacks unless the
   text says otherwise.

   | Spell level | One enemy  | Every enemy, or a big area | A summon's HP |
   | ----------: | ---------- | -------------------------- | ------------- |
   |           1 | 25 + 12 P  | -                          | -             |
   |           2 | 40 + 18 P  | -                          | 40 + 20 P     |
   |           3 | 60 + 28 P  | 20 + 9 P                   | 60 + 30 P     |
   |           4 | 110 + 45 P | 45 + 20 P                  | -             |
   |           5 | -          | 80 + 34 P                  | -             |

   This was the first draft. Since bead bzc.317 the numbers come from
   simulated battles ([BALANCE.md](BALANCE.md) sections 22 and 23) and the table
   holds only roughly for one enemy. Damage to every enemy or a big area is
   far smaller (level 3: 5 + 5 P; level 5: 20 + 14 P), most summons larger
   (level 2: 60 + 40 P or 120 + 80 P; level 3: 80 + 50 P).

Fuel doubles the damage, the heal or the summon where there is one, else the
size where that is sane, else the spell cannot be Fuelled. Summoned creatures
leave after the battle. No spell brings an army back larger than it started
the battle.

Guild offers are worked out from the seed and never stored, so the towns of a
saved game show the new offers as soon as it is loaded.

## 3. The books

The mana is by level: 4, 7, 10, 14, 20.

### The Realm (faith, banners, knights): built

| Level | Spell           | School | What it does                                                                                                |
| ----: | --------------- | ------ | ----------------------------------------------------------------------------------------------------------- |
|     1 | Mend            | Bloom  | Heals one stack for 30 + 15 P HP and brings back dead creatures.                                            |
|     1 | Hold the Line   | Accord | All your stacks get +5 Defense for 3 rounds.                                                                |
|     2 | Charge!         | Accord | One of your stacks deals double damage with its next attack.                                                |
|     2 | Royal Volley    | Storm  | Arrows deal 40 + 18 P damage to one enemy stack.                                                            |
|     3 | Royal Pardon    | Bloom  | Heals all your stacks for 15 + 7 P HP, bringing back dead creatures, and ends every harmful effect on them. |
|     3 | Reinforcements  | Accord | Calls Squires worth 80 + 50 P HP to an empty hex to fight for you this battle.                              |
|     4 | Shining Armour  | Accord | All your stacks take 25% less damage from attacks for 3 rounds.                                             |
|     5 | Miracle at Dawn | Bloom  | All your stacks heal 60 + 25 P HP; dead creatures and even fallen stacks come back.                         |

Two calls made while building it. Royal Pardon revives (the design did not
say): a heal that does not can only fill the top creature of a stack, a few HP
of the 36 the text promises. A fallen stack that Miracle at Dawn brings back
stands where it fell, uses up its own remains, and is kept after a won battle,
as one that rose by Rise Again is.

### The Restless (cold, hunger, the dead rising): built

| Level | Spell          | School | What it does                                                                                                                  |
| ----: | -------------- | ------ | ----------------------------------------------------------------------------------------------------------------------------- |
|     1 | Last Breath    | Hush   | Built: deals 20 + 10 P damage to one stack.                                                                                   |
|     1 | Grave Chill    | Hush   | One enemy stack moves 2 hexes less and deals 25% less damage for 3 rounds.                                                    |
|     2 | Up Again       | Hush   | Skeletons worth 120 + 80 P HP rise for you from any fallen stack, friend or foe.                                              |
|     2 | Blood Thirst   | Hush   | For 4 rounds one of your stacks heals all the damage it deals, bringing back its dead.                                        |
|     3 | Terror         | Clock  | No enemy stack can strike back for 5 rounds.                                                                                  |
|     3 | Plague         | Hush   | One enemy stack loses 10 + 6 P HP at each of its turns for 3 rounds, and stacks of its side next to it catch it.              |
|     4 | Death's Door   | Hush   | Deals 80 + 35 P damage to one enemy stack; if it dies, it rises as Skeletons on your side.                                    |
|     5 | The Long Night | Hush   | For 3 rounds, every enemy stack loses 6 + 4 P HP at the end of each round and your most wounded stack heals half of all that. |

Calls made while building it (bzc.304):

- **The Long Night** strikes at the end of each round, this one included, not
  at the start of the next: the clock on each stack then says exactly how many
  nights are left. It is a condition on every enemy stack standing when it is
  cast, so everyone sees it, and what ends harmful effects ends it. Each loss
  heals the caster's most wounded stack for half, its dead too.
- **Plague** spreads as a sick stack's turn starts, with the rounds it has
  left, so it ends for all of them at once and cannot go round for ever.
- **Death's Door** raises Skeletons worth the HP the stack had left when the
  spell struck. A summoned stack leaves nothing to rise.
- Skeletons raised by a spell are there for this battle, do not rise again and
  never join the army.

### The Goblin Horde (noise, mobs, explosions): built

| Level | Spell             | School | What it does                                                                                                 |
| ----: | ----------------- | ------ | ------------------------------------------------------------------------------------------------------------ |
|     1 | War Paint         | Bloom  | Built: your stack deals 10 + 2 P% more damage for 3 rounds, growing by 10% each turn.                        |
|     1 | Big Rock          | Storm  | Deals 25 + 12 P damage to one enemy stack and knocks it back 1 hex.                                          |
|     2 | Hurry Up!         | Clock  | One of your stacks takes an extra turn this round.                                                           |
|     2 | Stink Bomb        | Hush   | Every stack on a hex and the 6 around it, friend or foe, takes 8 + 5 P damage and cannot shoot for 2 rounds. |
|     3 | Mob Rule          | Bloom  | All your stacks get +1 Attack for each stack you have on the field, for 3 rounds.                            |
|     3 | Boom Barrel       | Storm  | Deals 15 + 8 P damage to every stack on a hex and the 6 around it, friend or foe.                            |
|     4 | Big Loud Horn     | Storm  | All your stacks get +6 Attack and +2 Speed for 2 rounds and act first.                                       |
|     5 | Smash Everything! | Storm  | For 3 rounds all your stacks deal double damage, but have 4 less Defense.                                    |

Calls made while building it (bzc.304):

- **Big Rock** pushes away from the caster's side of the field. With another
  stack, a wall, a rock or the field's edge behind it, the stack stays where
  it is and takes the damage only.
- **Hurry Up!** gives the extra turn right after the turn now being taken. A
  stack still to act (or one that Waited) keeps its own turn as well; the
  extra one cannot Wait. One extra turn per stack and round holds, so it never
  chains (RULES_V2 1.6). The queue shows the extra turn as a "+" tile.
- **Mob Rule** counts the stacks when it is cast. **Smash Everything!** cannot
  be Fuelled.

### The Candy Kingdom (sugar, syrup, stopped clocks): built

| Level | Spell             | School | What it does                                                                                         |
| ----: | ----------------- | ------ | ---------------------------------------------------------------------------------------------------- |
|     1 | Sugar Rush        | Clock  | One of your stacks moves 3 hexes further, gets +4 Attack and acts first for 3 rounds.                |
|     1 | Sticky Toffee     | Clock  | One enemy stack cannot walk for 3 rounds.                                                            |
|     2 | Slice of Cake     | Accord | Heals one of your stacks for 50 + 25 P HP, brings back its dead and ends every harmful effect on it. |
|     2 | Gingerbread Guard | Accord | Bakes Gingerbread Men worth 60 + 30 P HP on an empty hex to fight for you this battle.               |
|     3 | Brain Freeze      | Clock  | Deals 15 + 9 P damage to one enemy stack, however big, and it misses its next turn.                  |
|     3 | Gumball Hail      | Clock  | Deals 5 + 5 P damage to every enemy stack.                                                           |
|     4 | Sugar Crash       | Clock  | For 3 rounds every enemy stack acts last, moves 2 hexes less and deals 40% less damage.              |
|     5 | Nap Time          | Clock  | Every enemy stack falls asleep and misses its next turn; nothing wakes them.                         |

Calls made while building it (bead bzc.309):

- **Slice of Cake revives**, as Royal Pardon does and for the same reason.
- **One missed turn, never two in a row.** Brain Freeze is Dazed, Nap Time is
  Napping. Both take this round's turn when it is still to come and the next
  round's when the stack has acted, and both are Holds: a stack that has just
  missed a turn is Wary, so neither spell nor any other Hold takes it before
  it has had a turn. A napping stack does not strike back; a dazed one does.
- **Nothing wakes a napping stack** (bead bzc.319): any damage did before, so
  attacking the sleepers undid the spell. Napping is a condition of the book's
  own, because damage still ends Asleep, which Lullaby, a creature and the
  Sleeping Cap use. A battle saved with the old sleep keeps it.

### The Deepforge (sparks, plate, big guns): built

| Level | Spell              | School | What it does                                                                                                          |
| ----: | ------------------ | ------ | --------------------------------------------------------------------------------------------------------------------- |
|     1 | Chain Spark        | Storm  | Deals 10 + 10 P damage to one enemy stack and half as much to one enemy stack next to it.                             |
|     1 | Plate Up           | Hush   | One of your stacks gets +4 Defense for 3 rounds.                                                                      |
|     2 | Clockwork Gunners  | Clock  | Calls Rivet Gunners worth 40 + 20 P HP to an empty hex to fight for you this battle.                                  |
|     2 | Overheat           | Storm  | One of your stacks deals 50% more damage for 3 rounds, but takes 6 + 3 P damage at each of its turns.                 |
|     3 | Cannon Shot        | Storm  | Deals 60 + 22 P damage to every stack in one row, friend or foe.                                                      |
|     3 | Iron Wall          | Hush   | Puts up a wall on 3 empty hexes in a line for 3 rounds; nobody can walk through it.                                   |
|     4 | Thunderhead        | Storm  | Lightning deals 15 + 8 P damage to each of the four strongest enemy stacks and soaks them for 3 rounds (Drenched 40). |
|     5 | The Big Red Button | Storm  | Deals 20 + 14 P damage to every enemy stack and a quarter of that to your own.                                        |

Calls made while building it (bead bzc.309):

- **Chain Spark leaps to the strongest** enemy stack beside its target, chosen
  before the first blow, so it leaps on from a stack it kills. Halves and
  quarters round down.
- **Its own cost is said first.** The forecast of Cannon Shot and The Big Red
  Button, on the field and in the spellbook, starts with "Your ..." for each
  own stack hurt, in red, and warns when the cast would lose the battle. By
  finger the Button's page shows this on the first tap and casts on the second. The
  Button strikes the enemy first. Overheat's burn is a number in its text, in
  its forecast and on the stack's card (Burning); Fuel doubles only its extra
  damage.
- **Iron Wall is a ground kind of its own** (`iron-wall`), not a `rock`: it is
  drawn as plates of the Deepforge's town wall, says on its card how long it
  stands, and takes only empty hexes without remains. The battle AI knows a
  wall that goes by itself: with every way shut it closes in on the wall
  instead of standing idle, and it values a wall by how much later the enemy
  arrives.

### The Lost World (beasts, tar, a falling star): built

| Level | Spell         | School | What it does                                                                                                         |
| ----: | ------------- | ------ | -------------------------------------------------------------------------------------------------------------------- |
|     1 | Hot Rock      | Storm  | Deals 18 + 8 P damage to one enemy stack, and 6 + 3 P more at each of its next 2 turns.                              |
|     1 | Thick Hide    | Bloom  | One of your stacks takes 30% less damage from attacks for 3 rounds.                                                  |
|     2 | Call the Pack | Bloom  | Calls Raptors worth 40 + 20 P HP to an empty hex to fight for you this battle.                                       |
|     2 | Roar          | Accord | One enemy stack is driven back 3 hexes and deals 50% less damage for 2 rounds.                                       |
|     3 | Blood Frenzy  | Bloom  | One of your stacks deals 30% more damage and moves 1 hex further for 3 rounds.                                       |
|     3 | Tar Pit       | Accord | Stacks on a hex and the 6 around it, friend or foe, cannot walk for 2 rounds.                                        |
|     4 | Trample       | Bloom  | A herd runs down a row and the rows beside it: 40 + 24 P damage to every enemy stack there.                          |
|     5 | The Big One   | Storm  | A meteor: 90 + 42 P damage to every stack within 2 hexes of a hex, friend or foe, and the ground burns for 2 rounds. |

Calls made while building it (bead bzc.310):

- **Hot Rock** burns at the stack's next two turns whether or not it has acted
  this round: a stack that has gets its Burning a round longer.
- **Roar** pushes straight away from the caster's side, as Gust does, and
  stops before a wall, a rock, a stack or the edge. A stack with no way back
  stays where it is and is Mollified all the same; the forecast says "not
  pushed: the way is blocked" (`pushes` on the spell).
- **The Big One**'s ground is Fire of 15 + 6 P for 2 rounds; it replaces
  remains, never a rock or a wall. Fuel doubles the blow, not the fire. The
  forecast lists the caster's own losses first, in red, as "Your Raptors",
  then the fire, then the enemy's (`hurtsOwn`, as for Cannon Shot).
- The battle AI never ends a battle with a hero act that costs its own army
  more than the enemy has left (`wastefulWin`, for every faction). It does not count the fire a stack is left
  standing in.

## 4. How to add a faction spell

One file per faction: `src/core/magic/factions/<faction>.ts`. Nothing else in
the engine needs a line for a spell that only uses what is below; the guild,
the spellbooks, the wheel, the gallery and the AI read the file.

1. **Add the spell to the book's `ownSpells` list**, in level order: `id` (the
   name in kebab case, no punctuation: `deaths-door`, `hurry-up`; the icon has
   the same key), `name`, `school`, `tier`, `mana` (4, 7, 10, 14, 20),
   `target`, `fuel` (what the
   spell does at m times its size, made with `harmed`, `healed`, `plus` and the
   other word helpers of `helpers.ts`, or null when it has no number to double), `scale` when there
   is a number, `text(p)`, `more(p)` and `resolve`. `factions/humans.ts` has
   an example of each shape.
2. **Pick the target rule** (`targets.ts`): `enemy`, `friendly`, `stack`,
   `freeHex`, `anyRemains` (friend or foe), `area1` to `area3`, `line3`,
   `row`, `row3` (a row and the rows beside it), or with no choice
   `allFriendly` and `allEnemies`. When a spell touches less than its rule
   does (an area that spares own stacks), give `touches` too, with the same
   list `resolve` uses, so that Echo and Fuel count the right stacks. A
   spell that calls or raises a roster creature names it in `summons`, so
   that the battle loads its picture.
3. **Write `resolve` with the helpers** (`helpers.ts`):

   | To do this                                | Use                                                                           |
   | ----------------------------------------- | ----------------------------------------------------------------------------- |
   | Damage                                    | `fx.harm(id, x, { fuelled: c.fuelled })`: Fuel is counted there, not by `dbl` |
   | A heal, a size, a budget                  | `dbl(n(base, per, c.power), c)`                                               |
   | Every enemy; the enemies on some hexes    | `foesOf(state, c.side)`; `foesOn(state, c.side, hexes)`                       |
   | End every harmful effect                  | `endBanes(fx, id)`                                                            |
   | A condition with a size                   | `addSized(fx, id, kind, size, clock)`                                         |
   | Miss the next turn; its clock             | `loseNextTurn(fx, id)`; `nextTurnClock(state, id)` (Napping for Nap Time)     |
   | A roster creature on a free hex           | `summonRoster(fx, creature, budget, hex, c.side)`, `rosterCount` in the text  |
   | A roster creature out of remains          | `raiseRoster(fx, creature, budget, hex, c.side)`                              |
   | A fallen stack back                       | `fallenOf(state, side)` and `bringBack(fx, id, health)`                       |
   | Push away, pull, an extra turn, act first | `fx.push`, `fx.pull`, `fx.extraTurn`, `fx.hasten`, `fx.delay`                 |
   | Burning ground, a wall for some rounds    | `fx.addGround` with `fire`, or `iron-wall` (its `clock` is 3)                 |

4. **Reuse a condition before making one.** "For N rounds" is clock N; clocks
   count down at the end of each round.

   | Effect                            | Kind                                           |
   | --------------------------------- | ---------------------------------------------- |
   | More or less Defense              | `shielded`, `venomed`                          |
   | More Attack                       | `fired-up`                                     |
   | Faster, slower                    | `quickened`, `slowed`                          |
   | Acts first, acts last             | `hastened`, `delayed`                          |
   | Its attacks deal N% more, N% less | `enraged`, `mollified`                         |
   | Attacks deal N% less to it        | `armoured`                                     |
   | Its next attack deals double      | `double-blow`                                  |
   | Heals N% of the damage it deals   | `bloodthirsty`                                 |
   | Cannot strike back, walk, shoot   | `terrified`, `stuck`, `hushed`                 |
   | Damage at each of its turns       | `burning`                                      |
   | Misses its next turn              | `dazed`; `napping`; `asleep` (damage wakes it) |

   A kind that only one spell needs (Plague's catching) goes in the same
   file's `conditions`, with an entry in `src/data/keywords.ts`, an icon or an
   alias in `CONDITION_ICON_ALIASES` (`src/assets/icons.ts`) and a worth in
   `conditionWorth` (`src/core/battle/ai.ts`; without one it counts as a mild
   effect). An effect at the start of a later round (The Long Night) goes in
   `effects` and is booked with `fx.schedule`.

5. **Give it a look**: a line in `SPELL_FX` (`src/render/fx/spell-fx.ts`).
   Without one it takes its school's.
6. **Test it** as `tests/core/magic/faction-humans.test.ts` does: what each
   spell does on a small field, and that the battle AI casts it when it is
   good. The AI scores a cast by trying it, so a spell needs no AI code; it
   overlooks only what the board does not show at once, such as an effect
   booked for a later round.

## 5. The shared conditions of the books

New with bead bzc.303. Each has an icon of its own since bead bzc.310
([icons.md](../art/classes/icons.md)).

| Condition    | What it says                                                        | Icon             |
| ------------ | ------------------------------------------------------------------- | ---------------- |
| Double Blow  | Its next attack or shot deals double damage; then this ends.        | Two swords       |
| Armoured     | Attacks deal N% less damage to it (at most 75%).                    | A breastplate    |
| Enraged      | Its attacks deal N% more damage.                                    | A red bull       |
| Bloodthirsty | It heals N% of the damage its attacks deal, bringing back its dead. | Fangs            |
| Terrified    | It cannot strike back.                                              | A screaming face |
| Dazed        | It misses its next turn, but still strikes back.                    | A blue spiral    |

The Restless' own two (bzc.304), in their file:

| Condition  | What it says                                                                                              | Icon        |
| ---------- | --------------------------------------------------------------------------------------------------------- | ----------- |
| Plague     | It loses its size in HP at the start of each of its turns; stacks of its side next to it catch it.        | the spell's |
| Long Night | It loses its size in HP at the end of each round; the other side's most wounded stack heals half of that. | the spell's |

The Kingdom's own (bzc.319), in its file:

| Condition | What it says                                                      | Icon     |
| --------- | ----------------------------------------------------------------- | -------- |
| Napping   | It misses its next turn and cannot strike back. Nothing wakes it. | Asleep's |

HP lost to a condition shows the condition's name above the number. Both
show their spell's 64 px painting as the badge until they have 16 px icons of
their own.

Dazed is a Hold with no gate: it takes a stack of any size, and Wary keeps it
from being held twice in a row.
