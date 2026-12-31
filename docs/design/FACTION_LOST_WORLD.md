# Faction: The Lost World

Status: design (bead `border_marches-bzc.210`, 2026-11-30); built by beads
0 to 6 of [section 14](#14-implementation-beads) and **playable** since the
integration bead (`border_marches-bzc.217`); the balance bead (7) is still
to run. It replaces the MVP design of bead `border_marches-xaj.1` (kept in
git history; the MVP numbers stay in
[ECONOMY.md section 8.6](ECONOMY.md#86-the-lost-world-mvp-reference) as
history). Written in the terms of
[RULES_V2.md](RULES_V2.md), which governs, and of
[CREATURES_V3.md](CREATURES_V3.md) for traits, abilities and tier value.
Damage and kills follow
[GAME_DESIGN.md section 9](GAME_DESIGN.md#9-battle-rules-deterministic).
Prices shared by every faction are in
[ECONOMY.md](ECONOMY.md#6-buildings-every-town-shares). The structure
follows [FACTION_DWARVES.md](FACTION_DWARVES.md).

The user's request: "Also add a faction with dinosaurs and tribal people.
mostly dinos and cavemen in leopard skins that kinda vibe."

## 1. Identity

**Genre:** prehistoric pulp: the hidden plateau of the Saturday serial,
where cavemen in leopard skins ride, herd and worship dinosaurs, and every
episode ends with something big coming out of the ferns.

**Tone:** loud, sunny and a bit ridiculous: a toy box of dinosaurs, never a
nature documentary. Cute first: big round heads, stubby arms, bright orange
crests on navy-blue hides, cavemen with huge grins and huge clubs. Nothing
is gory: bones are cartoon bones, skulls smile, the T-Rex roars with its
eyes shut. Everyone is in a hurry and nobody has a calendar.

**In the Marches:** the Lost World came in through the Bloom engine, which
keeps the rescued alive and fed, and it has been fed ever since: it is the
most overgrown landfall in the Marches and the only one that never noticed
it was rescued. It has no clocks at all. Groundskeepers keep trying to trim
it and it keeps growing back; Winders give it a wide berth.

| Property       | Value                                                                                                                                                                                                   |
| -------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Faction id     | `lost-world` (kept from the MVP)                                                                                                                                                                        |
| Native terrain | Jungle (100 per straight step instead of 150; section 11)                                                                                                                                               |
| Faction colour | `#fe7500` (crest orange, kept from the MVP)                                                                                                                                                             |
| Hero classes   | Chieftain (might; the MVP class, id kept), Beastcaller (magic)                                                                                                                                          |
| Remains, tags  | The tribe (Caveman, Shaman) leaves `corpse`; the dinosaurs (Spitter, Raptor, Triceratops, T-Rex) leave `bones`; every creature is living and bears every condition                                      |
| Play style     | Never stand still. Natives hit hardest at the end of a run; Cavemen open with spears, Spitters blind what the dinosaurs are about to hit, Raptors pounce twice, the Triceratops tosses, the T-Rex roars |

How it differs from the other five: the Realm wins by standing shoulder to
shoulder, the Restless by losing first and getting up, the Horde by piling
onto one target, the Candy Kingdom by holding the enemy where it is, and
the Deepforge by standing still and letting it build. The Lost World wins
by **running at them**: it keeps its distance, then charges from four hexes
out, so its first blow in each fight is its biggest; it denies the answers
to that blow (Blinding Spit, Gore) and makes room to charge again (Gore,
Fern Dash). It is the Deepforge's opposite: the Deepforge wants the enemy
to come; the Lost World wants room to run. What the player looks at is the
**run-up**: the hexes between a stack and its target.

## 2. Magic

| School | Bloom | Accord | Clock | Hush | Storm |
| ------ | ----: | -----: | ----: | ---: | ----: |
| Weight |     4 |      3 |     0 |    1 |     2 |

- **Magic Guild: five levels**, with the Lost World's own eight spells always
  in it (Hot Rock to The Big One, [MAGIC_V3.md](MAGIC_V3.md) section 3; the
  cap was level 4 until bead bzc.303). They ask for room as the army does:
  Blood Frenzy lengthens a run, Roar and Tar Pit keep the enemy at the far
  end of one, and The Big One wants the enemy hit before the lines meet. The weights above choose the guests; the heaviest school is
  Bloom.
- **Where it sits on the wheel.** `leaningAngle` puts these weights at
  **4.4 degrees**, length 4.75: next to Bloom at the top of the wheel,
  between the Horde (306) and the Realm (54), 49.6 degrees from the Realm and
  58.4 from the Horde. That was the widest empty arc left (108 degrees). Every
  faction's weights are 4, 3, 2, 1, 0 in some order (the Horde's 4, 2, 2, 2,
  0 aside); with Bloom 4 the two orders nearest the top are this one and its
  mirror (4, 2, 1, 0, 3 at 355.6 degrees). This one leaves **Clock at 0**:
  the land that time forgot. The Deepforge sits 4.4 degrees short of its
  arc's centre on the other side of the wheel.
- **Why these schools.** Bloom is the jungle, the eggs and the healing hot
  springs: growth and things that grow each round (War Paint's Ripening).
  Accord 3 is the tribe and the taming of beasts (the Beastcaller's Tame).
  Storm 2 is the volcano on the horizon and the roar. Hush 1 is the bones
  and the tar pits. Clock 0: nobody here owns a calendar.
- **What the wheel gives the Lost World.** Bloom is allied with Storm and
  Accord: a Storm or Accord page cast on a stack with War Paint may Echo its
  Ripening a round longer. Bloom is opposed to Clock and Hush: the Spitters'
  Jinxed (Hush) and the Bolas' Slowed (Clock) on an enemy stack are Fuel
  for a doubled Nettle on it, and an enemy's Slowed, Delayed or Shaken on a
  Lost World stack is Fuel for a doubled Regrow there. Jinxed is also
  Echoed by Storm pages (Hush is allied with Storm): a Jolt on a blinded
  stack keeps it from retaliating through the next round.
- **The price.** War Paint's Ripening and the Hot Springs' Mending are
  Bloom boons, Fuel for the two schools opposed to Bloom, and the Candy
  Kingdom (Clock 4) and the Restless (Hush 4) lean on exactly those: they
  burn the Lost World's war paint for doubled pages. Spending the Spitters'
  Jinxed as Fuel ends it, so the hero chooses between the doubled page and
  the unanswered charge.

## 3. Birthright: Running Start

> **Running Start.** A native stack's melee attack gets **+2 Attack for
> each hex between the hex where the stack began its turn and the hex it
> attacks from**, at most **+8** (four hexes).

Attachment: on a native's Strike (RULES_V2 3.8), a modifier that reads the
stack's own walk. The rule it bends: GAME_DESIGN 9.4, "A = unit Atk + hero
Atk + flat bonuses".

- **Counted as distance, not path.** The count is the hex distance from the
  turn's starting hex to the attack hex, so a detour round a rock or a loop
  adds nothing, and a stack that starts its turn next to its target has
  nothing to run with. The battle preview names it ("Running Start +6").
- **Only the stack's own walk, only its attack.** Retaliations, shots,
  pushes, pulls, swaps and Command Strikes (Stampede's included) have run 0.
  Both blows of one attack (Pounce) keep the same count. A stack that Waits
  runs in its later turn of the round, from where it stood.
- **Every native can make a full run.** The slowest Lost World creature has
  Speed 4, enough for a four-hex run and an attack. The Stamping Ground
  (section 9) raises the cap to +12 (six hexes).
- **Guests do not run.** A Knight in a Lost World army keeps its own Charge
  and gains no Running Start; a Raptor in a Realm army is an ordinary
  Raptor that still Pounces.
- **Counters are in the grammar.** Engage first: a native that is reached
  has no run left (Shield Wall blocks and Stoke's waiting retaliation are
  both good answers). Stuck stops the walk entirely (the Candy Kingdom is
  the hard counter), Slowed shortens it, a Frozen or Asleep stack does not
  walk, and fliers and shooters choose where the fight is.
- **Not Charge.** The Knights' Charge is one creature's damage multiplier
  per hex walked, up to x 175%. Running Start is the whole faction's Attack
  bonus, capped at four hexes, measured as distance: it reads in the
  preview the way Gang Up does.
- **Admission.** No new condition, ground or verb: Running Start is an
  Attack modifier on a native's Strike, as Gang Up is. The existing
  `hexesMoved` of the Strike context counts the path (Charge reads it);
  bead 1 adds the start-hex distance beside it.
- The concept's sketch of this faction (the Lost World: Bloom, birthright
  **The Pack**: every other native beside the target nips it too) is not
  used: it is Gang Up's shape (the target's neighbours), and its extra
  Strikes per action would be the Horde's again. Its name survives in the
  Chieftain's Command, Stampede, which is the concept's model Command.

## 4. Roster

| Tier | Unit        |  HP | Atk | Def | Dmg | Speed | Shots | Growth/week | Cost              |   FV | Remains  | Abilities        |
| ---: | ----------- | --: | --: | --: | --: | ----: | ----: | ----------: | ----------------- | ---: | -------- | ---------------- |
|    1 | Caveman     |   9 |   4 |   3 |   3 |     5 |     - |          14 | 44 gold           |   70 | `corpse` | Spear Toss       |
|    2 | Spitter     |  14 |   6 |   3 |   4 |     4 |     8 |           9 | 125 gold          |  136 | `bones`  | Blinding Spit    |
|    3 | Raptor      |  17 |   7 |   3 |   5 |     7 |     - |           7 | 250 gold          |  138 | `bones`  | Pounce           |
|    4 | Shaman      |  40 |   9 |   9 |  10 |     5 |     - |           4 | 470 gold          |  380 | `corpse` | War Paint (cast) |
|    5 | Triceratops |  95 |  12 |  13 |  16 |     5 |     - |           2 | 1450 gold         |  877 | `bones`  | Gore             |
|    6 | T-Rex       | 320 |  20 |  16 |  60 |     7 |     - |         0.5 | 6000 gold + 4 ess | 3880 | `bones`  | Roar             |

**Deeper tiers (bead `border_marches-bzc.253`, [BALANCE.md](BALANCE.md)
section 17).** Tiers 4-6 are stronger and dearer. The T-Rex is the
**heavyweight** of every faction: 320 health and 60 damage, the strongest
creature in the game, at 6000 gold and 4 essence, and the Tyrant's Lair
grows **one every two weeks** (one the day it is built). One week of all
six dwellings: 11,271 gold and 2 essence; fight value 8384 (10,515 gold before balance round 7 ([BALANCE.md](BALANCE.md) section 20), which raised the Caveman to 44 gold (40), the Spitter 125 (115), the Raptor 250 (220), the Shaman 470 (440) and the Triceratops 1450 (1310): the Lost World won 64% pooled, 81% in the middle game without heroes). Before bead
bzc.253 (the numbers sections 4.1 and 6 work with): 9035 gold and 1 essence (9435
gold-equivalent); fight value 7351 on paper. The fight value formula counts
the Spitter as a shooter (x 1.25) and sees none of Running Start, Spear
Toss, Pounce, Gore or Roar. The ids are the MVP's; every number is new
(the MVP's are in ECONOMY 8.6). The Shaman's Damage was 10 (fight value
360, week 7423) until the balance pass (bead 7, [BALANCE.md](BALANCE.md)
section 11).

**Fast and fragile.** Defense runs low across the roster (the Raptors' 3 is
the lowest of the tier 3s, the Spitters' 3 ties the Peppermint Archers'),
because Running Start adds up to +8 Attack to the blow that opens each
fight. The Raptors (Speed 7) are second only to the Wolf Riders among tier
3s, and the T-Rex (Speed 7) is the fastest tier 6 after the Rock Candy Dragon and
the Late King (Speed 8 since bead bzc.253). The Spitters' Speed 4 sets the army's day at 1500 (RULES_V2 3.9);
without them a Lost World army moves 1550.

**Changes from the MVP roster.** The Shaman is a melee caster (the MVP's
was a shooter with War Drums): CREATURES_V3 gives each faction one
activated creature, and a shooting tier 4 caster would be the only one.
Mob, Venom, Pack Hunter, War Drums, Charge and Terror leave the roster
(section 15); Charge stays the Knights', Terror (`terror`) the Late King's
Royal Dread.

### 4.1 Tier value

Measured the way [CREATURES_V3.md section 13](CREATURES_V3.md#13-as-built-plan-items-11-and-12-bead-bzc191)
measures every faction: fight value of a week and its price (wood and ore
150, essence 400), then one week against one week in stack duels (the duel
tool's `brawl` policy, both side orders, the winner's share of hit-point
value left; natives run with their trait).

The duels here come from a **hand model** of the duel tool, because the
tool reads `src/data` and the Lost World is not there yet. It plays a
single stack against a single stack on an open 15-column field with the
damage and kill rules of GAME_DESIGN 9.4 and 9.5, the brawl script
(`tools/balance/fight.ts`: shoot, else attack, else wait if the enemy is
still to act, else close in) and each Lost World rule of section 5. It
reproduces the tool's published section 13.4 numbers exactly for the eight
pairs whose creatures it models in full (Realm T2 to T4, Horde T2, T3 and
T6, Candy T2 and T3); the six it misses involve casts, Chewy, Life Drain or
flight, none of which this roster has. The Restless are left out (Rise
Again is not modelled) and the Deepforge's Stoke is not modelled. Bead 1
replaces the model with the tool itself (section 13).

Week of growth: fight value / price / fight value per 1000 gold, and the
dwelling-inclusive figure of CREATURES_V3 13.3 (the dwelling spread over
four weeks plus the week's creatures).

| Tier | Creature    | Week               | With dwelling |
| ---: | ----------- | ------------------ | ------------: |
|    1 | Caveman     | 980 / 560 / 1750   |             - |
|    2 | Spitter     | 1224 / 1035 / 1183 |             - |
|    3 | Raptor      | 966 / 1540 / 627   |             - |
|    4 | Shaman      | 1368 / 1600 / 855  |           493 |
|    5 | Triceratops | 1334 / 2000 / 667  |           389 |
|    6 | T-Rex       | 1479 / 2700 / 548  |           276 |
| week |             | 7351 / 9435 / 779  |               |

The other factions' weeks run from 7582 to 8083 fight value and 9220 to
9605 gold-equivalent; the Lost World is the lowest on paper because its
trait is worth most in exactly the duel a fight value cannot see.

**One week of tier N+1 against one week of tier N** (positive: the higher
tier wins):

| Pair    | Lost World | Higher tier wins, against Realm, Horde, Candy, Deepforge (both ways) |
| ------- | ---------: | -------------------------------------------------------------------: |
| T2 v T1 |        +35 |                                                                  7/8 |
| T3 v T2 |        +41 |                                                                  8/8 |
| T4 v T3 |        +28 |                                                                  6/8 |
| T5 v T4 |        +19 |                                                                  6/8 |
| T6 v T5 |        +43 |                                                                  8/8 |

Every step is won by the higher week, mean +33, from +19 to +43
(CREATURES_V3 13.4: mean +32, from +16 to +44). Across factions the higher
week wins 35 of 40 (CREATURES_V3 13.4: 18 to 25 of 25 per row). Four of the
five exceptions are a Lost World week beating the tier above it: Cavemen
over Rivet Gunners, Raptors over Mortars, Shamans over Gummy Bears and
Steam Tanks. The model plays none of Stoke, Hot Rivets or Chewy, which all
favour the other side there, so the real tool should shrink them. The fifth
is the Taffy Wranglers' Lasso beating the Shamans.

Same tier against the other four factions' week (mean signed share left):
T1 +18, T2 -1, T3 -10, T4 +7, T5 +35, T6 +7; mean +9 (CREATURES_V3 13.5:
Candy +8, Deepforge +9, tiers from -33 to +42). Behind a mean the spread is
wide, as for every faction: the Raptors lose to the Men-at-Arms and the
Wolf Riders (-61 each) and beat the Taffy Wranglers (+74). The
Triceratops at +35 is the one to watch (section 13).

Which rule carries which step, from the same model:

| Taken away    | T2 v T1 | T3 v T2 | T4 v T3 | T5 v T4 | T6 v T5 |
| ------------- | ------: | ------: | ------: | ------: | ------: |
| (nothing)     |     +35 |     +41 |     +28 |     +19 |     +43 |
| Running Start |     +54 |     +31 |     +60 |     +27 |     +14 |
| Spear Toss    |     +79 |     +41 |     +28 |     +19 |     +43 |
| Pounce        |     +35 |     +13 |     +56 |     +19 |     +43 |
| Gore          |     +35 |     +41 |     +28 |     -34 |     +57 |
| Roar          |     +35 |     +41 |     +28 |     +19 |     +22 |

Gore is what makes the Triceratops a step above the Shamans; the ladder
holds with the trait taken away. The model casts War Paint on the Shamans'
first turn, as the brawl script asks the AI first; that costs them their
first walk, and without the cast the T4 v T3 duel is +70. Either way the
ladder holds.

**Measured with the duel tool (bead 1).** `tools/balance/duels.ts`
(`--section values,tiers,peers`, three seeds, both side orders) on the
built rules. Week values as in the table above. Tier ladder: **+41, +40,
+26, +11, +38** (mean +31; the model's +35, +41, +28, +19, +43); every
faction's ladder 0 inversions in 30, mean +32. Same tier against the other
five factions: T1 -5, T2 +3, T3 +5, T4 +26, T5 +15, T6 +7, mean +8. With
every Drill (`--rules drilled --section tiers,peers`): **+52, +34, +26,
+11, +38**, no inversion; the drilled weeks against the other factions'
same tiers: T1 +11, T2 -19, T3 +5, T4 +17, T5 -7, T6 +7.

Fern Dash as first written (a return after every Pounce) measured +52,
+24, **-18**, +11, +38: the drilled Raptors beat the Shamans' week, against
CREATURES_V3 14's rule. In that duel the Raptors Pounce in round 2 and run
seven hexes back, out of the Speed 5 Shamans' reach, so the Shamans never
answer while their War Paint lasts; a return once a battle, or only after a
run of 5, 6 or 7, measured the same -18, and the second blow traded for the
return turned the T3 v T2 step to -56. So Fern Dash returns only from a
stack that has already acted this round (section 5.1), which keeps the
undrilled ladder and every fight value as they were.

**The balance pass (bead 7, [BALANCE.md](BALANCE.md) section 11).** The
T5 v T4 step (+11) was the thinnest of any faction and the Shamans' week
the strongest Lost World week against its peers (+26). Shaman Damage 9
(was 10) moves the ladder to **+41, +40, +26, +23, +38** (mean +34;
drilled +52, +34, +26, +23, +38) and the Shamans' peers to +6, with every
other Lost World number as it was. Week values above are after the change.

## 5. Abilities

"Adjacent" means sharing a hex edge. A "run" is the distance Running Start
counts (section 3), whether or not the stack is native.

| Unit        | Ability           | Exact rule                                                                                                                                                                                                              |
| ----------- | ----------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Caveman     | **Spear Toss**    | At the start of the battle each Caveman stack throws its spears: a shot Strike at x 50% on the enemy stack with the highest stack fight value (ties: the nearest, then the first in deployment order). Not retaliated.  |
| Spitter     | **Blinding Spit** | A stack hit by the Spitters' shot gains **Jinxed** of size 0 with clock 1: it cannot retaliate until the end of this round.                                                                                             |
| Raptor      | **Pounce**        | When the Raptors attack after a run of 3 hexes or more, they strike twice (CREATURES_V3 P1): the first blow, its retaliation, then the second blow.                                                                     |
| Shaman      | **War Paint**     | Activated, once per battle, as a creature caster's page (RULES_V2 2.6): one friendly stack gains **Ripening** of size 10 + 2 P, clock 3 (Strikes x (100 + size)%, and the size grows by 10 at each of its turn starts). |
| Triceratops | **Gore**          | The Triceratops' melee attack pushes the stack struck 1 hex directly away from them before it retaliates; a stack no longer adjacent does not retaliate.                                                                |
| T-Rex       | **Roar**          | Strikes by enemy stacks adjacent to the T-Rexes are x 75%, retaliations included, whoever they strike. Several Roars do not stack (`stackKey` roar).                                                                    |

- **Spear Toss** opens every battle with no risk: the hunters' volley at
  the biggest beast. It is the only battle-start Strike in the game, on the
  battle-start hook the Four O'Clock and Hot from the Oven use, run after
  the armies' start rules and before Morale and Luck. The Cavemen have no
  shots: they are not shooters, fight in melee at full strength and are
  not scaled down as a shooting guard. A shot Strike, so Bony and Diving
  Suit halve it. Fourteen Cavemen with a level 1 Chieftain throw 21 at a
  Defense 6 stack; four weeks of them, 84.
- **Blinding Spit** is the faction's answer to retaliation, the largest
  cause of attrition (CREATURES_V3 4.2): spit first, then charge. Its clock
  ends with the round, so the chargers must act after the Spitters (Speed
  4): the Raptors and the T-Rex Wait for them. Jinxed merges by the landing
  rule (larger size, longer clock), so a Bad Omen's Jinxed 25 is kept. It
  is a Hush condition: a Storm page Echoes it a round longer, a Bloom page
  burns it as Fuel.
- **Pounce** reads the same run as Running Start, so a Raptor that charges
  from three hexes out strikes twice at +6 Attack, and from four at +8. A
  Raptor that starts next to its target bites once. Both blows count as the
  one attack (a defender with one retaliation answers the first).
- **War Paint** is the faction's one activated creature (CREATURES_V3 3:
  one per faction). Its page is a faction page, Bloom tier 1, mana 4, not
  drawn by guilds (as Mend and Thunderclap). Four Shamans cast at P 3: size
  16, so the painted stack strikes at x 116%, growing by 10 at each of its
  turn starts while the clock of 3 lasts (Ripen's rule). It is meant for
  the T-Rex or the Triceratops before they charge.
- **Gore** is the Steam Tank's Ram without the Steam, on the attack only
  (not on a retaliation or a Command's Strike, so Stampede's Strikes do not
  scatter the target). The push follows RULES_V2 1.7: it stops before a
  blocking feature, a stack or the edge (a blocked target that is still
  adjacent retaliates), hazards on the way apply, and a pushed Goblin makes
  its Cannonball. The push also gives the Triceratops a one-hex run (+2) at
  their next attack, and gives the enemy a hex to walk back across.
- **Roar** makes the T-Rex the hardest thing to stand next to: every enemy
  beside it hits a quarter softer, whether it strikes the T-Rex, its
  retaliation or a friend fighting beside it. Shots from further away are
  not reduced. It reads adjacency when the Strike is made, as Spotter does.

### 5.1 Drills

A Drill is bought once per player and then applies to all of that player's
stacks of the creature (ECONOMY 6.3).

| Drill building | Unit    | Ability       | Exact rule                                                                                                                                                                                 |
| -------------- | ------- | ------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Bola Pit       | Caveman | **Bolas**     | The stack Spear Toss strikes also gains Slowed 1, clock 2.                                                                                                                                 |
| Acid Pool      | Spitter | **Acid Spit** | A stack hit by the Spitters' shot also gains Venomed 2, clock 2.                                                                                                                           |
| Fern Thicket   | Raptor  | **Fern Dash** | After an attack in which they Pounced on a stack that has already acted this round, the Raptors run back to the hex their turn's attack started from (strike and return, CREATURES_V3 P3). |

- **Bolas** slows the biggest enemy stack for the first two rounds, so the
  Lost World's chargers reach it before it reaches them.
- **Acid Spit** lowers the Defense of what the dinosaurs are about to
  charge; Venomed is a Bloom bane (the Nettle's).
- **Fern Dash** is the faction's tactic made into a Drill: the Raptors hit,
  vanish into the ferns and charge again next turn with a full run. It
  stays put if Stuck or if the hex is taken, as Run, Run does. It never
  takes the Raptors out of reach of a stack still to answer this round: the
  Raptors Wait (for the Spitters, section 6.1) and pounce on what has
  acted. A stack that died in the attack has acted.

Measured with the model of 4.1 against the rule of CREATURES_V3 14: with
every Drill built on both sides the ladder is +49, +24, +24, +19, +43 (no
inversion), and the tier above, undrilled, beats each drilled week (+35
against Bolas, +36 against Acid Spit, +24 against Fern Dash). Against the
other factions' same-tier weeks the Drills add +24 (Bolas), +8 (Acid Spit)
and +2 (Fern Dash, whose worth is in armies, not duels). Bolas is the
strongest, near Fire Pots (+44 worth); it is on the balance list.

### 5.2 New content outside the faction

None is needed. The Lost World makes only existing conditions (Jinxed,
Slowed, Venomed, Ripening, Mending, Turned), so the admission rule of
RULES_V2 1.3 asks for nothing. It adds a maker to each: Blinding Spit
(Jinxed), Bolas (Slowed), Acid Spit (Venomed), War Paint (Ripening), the
Hot Springs (Mending) and Tame (Turned), which the integration bead
records in CONTENT_SPELLS 2.

## 6. Combos

Hero: a Chieftain with Attack 2 and Defense 2. Enemies are MVP neutrals:
Orc Brutes (HP 28, Atk 9, Def 6, Dmg 6, Speed 4; Bully: x 150% against a
stack that has lost creatures).

### 6.1 Spit, wait, pounce (Blinding Spit, Running Start, Pounce)

Round 2, the Lost World attacking. 9 Spitters and 7 Raptors against 12 Orc
Brutes, who walked up in round 1 and stand nine hexes from the Raptors.
Order: the Raptors (Speed 7) Wait; the Spitters and the Brutes (Speed 4,
the attacker's side first); then the waiting Raptors.

| Step                                                  | Calculation                             | Result                                               |
| ----------------------------------------------------- | --------------------------------------- | ---------------------------------------------------- |
| The Spitters shoot the Brutes                         | A 8, D 6, M 1.10; 9 x 4 x 1.10 = 39.6   | 39: 1 kill. **Brutes 11, top 17**. Jinxed 0, clock 1 |
| The Brutes walk 4 hexes and reach no one              | -                                       | Five hexes from the Raptors: a four-hex run          |
| The Raptors run 4 hexes: Running Start +8, Pounce     | A 17, D 6, M 1.55; 7 x 5 x 1.55 = 54.25 | 54: 2 kills. **Brutes 9, top 19**                    |
| No retaliation (Jinxed), then the second blow         | as above                                | 54: 2 kills. **Brutes 7, top 21**                    |
| Without the combo: the Raptors charge 12 fresh Brutes | as above                                | 54: no kill, Brutes 11, top 2                        |
| ... the retaliation it meets                          | A 9, D 5, M 1.20; 11 x 6 x 1.20 = 79.2  | 79: **4 of the 7 Raptors die**                       |
| ... and the second blow, by 3 Raptors                 | 3 x 5 x 1.55 = 23.25                    | 23: Brutes 10, top 7                                 |

Five Brutes down and no Raptor lost, against two down and four Raptors
lost. Every piece is needed: without the Wait the Raptors charge before the
Spit; from a run under three hexes there is no second blow, and every hex
short of four costs 2 Attack.

### 6.2 The herd (Running Start, Gore, Roar)

Round 2. 2 Triceratops and 1 T-Rex against 8 Orc Brutes five hexes from the
Triceratops. Order: the T-Rex (Speed 7) Waits; the Triceratops (5); the
Brutes (4); the waiting T-Rex.

| Step                                                      | Calculation                                      | Result                                  |
| --------------------------------------------------------- | ------------------------------------------------ | --------------------------------------- |
| The Triceratops run 4 hexes: Running Start +8             | A 21, D 6, M 1.75; 2 x 14 x 1.75 = 49            | 49: 1 kill. **Brutes 7, top 7**         |
| Gore: pushed 1 hex, no longer adjacent                    | the retaliation it skips: 7 x 6 x 20/24 = 35     | **No retaliation**                      |
| The Brutes walk back and attack the Triceratops           | A 9, D 13, M 20/24; 7 x 6 x 20/24 = 35           | 35: no kill, the Triceratops' top 37/72 |
| The Triceratops retaliate (no run on a retaliation)       | A 13, D 6, M 1.35; 2 x 14 x 1.35 = 37.8          | 37: 2 kills. **Brutes 5, top 26**       |
| The T-Rex runs 4 hexes and attacks beside the Triceratops | A 24, D 6, M 1.90; 1 x 30 x 1.90 = 57            | 57: 2 kills. **Brutes 3, top 25**       |
| The Brutes retaliate, next to the T-Rex: Roar x 75%       | A 9, D 13, M 20/24; 3 x 6 x 20/24 x 0.75 = 11.25 | 11 (15 without Roar)                    |

Eight Brutes to three in one round, for 46 damage taken. From now on the
Brutes stand next to the T-Rex, so every blow they land on the Triceratops
beside it is x 75% too, Bully or not.

### 6.3 Spear, bolas and the stand-off (Spear Toss, Bolas, Running Start)

A late army with 42 Cavemen and the Bola Pit against 5 neutral Ogres (HP
74, Atk 11, Def 10, Dmg 19, Speed 5). Before round 1 the Cavemen's spears
hit the Ogres: A 6, D 10, M 20/24; 42 x 3 x 20/24 x 0.5 = 52.5, so 52, and
the Ogres are Slowed to Speed 4 for two rounds. The Lost World's stacks
stand off in round 1 at five hexes or more, out of the Ogres' reach; in
round 2 every native charges with a full run, the Spitters having blinded
the Ogres first. The counter is to come to them: a Candy Kingdom army that
sticks the Raptors in round 2 has taken all their runs away.

## 7. Hero classes

Skill names are the kinds of [CONTENT_TAXONOMY.md](CONTENT_TAXONOMY.md)
section 3.2, as in the other faction documents. Weights are 0 to 10
(RULES_V2 3.3).

| Property        | Chieftain (might)                                     | Beastcaller (magic)                                                             |
| --------------- | ----------------------------------------------------- | ------------------------------------------------------------------------------- |
| Id              | `chieftain` (the MVP class)                           | `beastcaller`                                                                   |
| Starting stats  | Attack 2, Defense 2, Power 1, Lore 1 (kept)           | Attack 1, Defense 1, Power 2, Lore 2                                            |
| Stat pattern    | A, D, A, P, D, A, L, D, A, P (kept)                   | P, L, P, A, P, L, D, P, L, A                                                    |
| Starting skills | Offence 1, Leadership 1 (round 6)                     | Bloom 1, Logistics 1; page: Nettle (the Bloom tier 1 Harm, 12 + 6 P, Venomed 2) |
| Starting army   | 16 Cavemen, 5 Spitters (FV 1800)                      | 12 Cavemen, 4 Spitters, 1 Shaman (FV 1764)                                      |
| Native terrain  | Jungle                                                | Jungle                                                                          |
| Command         | Stampede (`stampede`, kept)                           | Tame (`tame`)                                                                   |
| Mount (art)     | a deep-blue raptor with an orange crest (the MVP art) | a cheerful little stegosaurus with a leaf saddle                                |

**Stampede** (Chieftain; the existing Command, the concept's model). Pick an
enemy stack. Up to C + 1 of your stacks next to it each Strike it in melee,
in turn order; it retaliates only once. (Stampede's Strikes have run 0, so
Running Start does not add; it is the Chieftain's way to finish what the
charges began. The Nutcracker's Crack! is the same Command opened only by
Stuck.)

**Tame** (Beastcaller). Pick an enemy stack whose hit points left are at
most 60 + 60 x C. It becomes **Turned** and takes its next turn for
your side: clock 1 when that turn is still to come this round, clock 2 when
it has acted already (bead bzc.321.27; a Command used up for no turn at all
felt like a fault). It goes back at the end of that round (a Hold, gated by
those hit points; when it ends the stack is Wary). (Sign Here's condition
from a Command: 120 HP at C = 1, 240 at C = 3, enough for two Knights.)
The boons Drill Sergeant gives a Command's targets do not go to it: it goes
back to the enemy with whatever it was given.

The Chieftain's second skill was Pathfinding 1 (the MVP's); balance
round 6 ([BALANCE.md](BALANCE.md) section 12) made it Leadership 1
(Banner), a battle skill like the other might classes' second: the Lost
World with heroes won 41% in the middle game.

Nettle is the starting page: balance rounds 1 to 3 found that the battle AI
casts damage better than set-up ([BALANCE.md](BALANCE.md) section 7), and
its Venomed lowers the Defense of the next charge's target. Logistics is the
running faction on the map; Pathfinding is the jungle.

| Skill      | Chieftain | Beastcaller |     | Skill       | Chieftain | Beastcaller |
| ---------- | --------: | ----------: | --- | ----------- | --------: | ----------: |
| Bloom      |         3 |          10 |     | Fortune     |         5 |           5 |
| Accord     |         2 |           7 |     | Captaincy   |         5 |           4 |
| Clock      |         0 |           0 |     | Omens       |         4 |           5 |
| Hush       |         1 |           3 |     | Logistics   |         8 |           7 |
| Storm      |         2 |           5 |     | Pathfinding |         7 |           6 |
| Offence    |        10 |           3 |     | Scouting    |         5 |           6 |
| Armour     |         5 |           2 |     | Wellspring  |         1 |           7 |
| Archery    |         5 |           3 |     | Learning    |         3 |           5 |
| Riposte    |         3 |           2 |     | Estates     |         4 |           4 |
| Standards  |         5 |           4 |     | Mustering   |         5 |           4 |
| Tactics    |         8 |           4 |     | Parley      |         3 |           6 |
| Leadership |         8 |           5 |     | Scrollcraft |         2 |           5 |

Clock is 0 for both classes: the guild teaches none. Offence, Tactics and
Leadership lead the Chieftain's army skills: the Lost World attacks, picks
its moment and has morale everywhere (every creature bears Heartened).
Riposte is low: a native that is retaliating has already lost its run.
These weights replace the Chieftain's MVP defaults (CONTENT_HEROES' might
weights).

## 8. Named heroes

Specialty forms and numbers are those of RULES_V2 3.7. Eight, as for the
other factions (four per class). The ids are eight of the sixteen MVP
stand-in Chieftains (`src/data/players.ts`), kept so saves and tests that
name them still resolve; the other eight retire (bead 1).

Each hero's special has a name of its own, and each hero a short life
story: both are in `src/data/hero-lore.ts` (bead bzc.296). A **Knack** is a
rule only that hero has (RULES_V2 3.7).

| Hero             | Id      | Class       | Special           | Specialty                                                                                            |
| ---------------- | ------- | ----------- | ----------------- | ---------------------------------------------------------------------------------------------------- |
| Grok Thunderfoot | `grok`  | Chieftain   | One of the Herd   | Creature: Triceratops                                                                                |
| Mogra Swiftclaw  | `mogra` | Chieftain   | Clever Girls      | Creature: Raptors                                                                                    |
| Big Mama Ula     | `ula`   | Chieftain   | Everybody Run     | Command: Stampede counts C one higher                                                                |
| Old Tusk         | `tusk`  | Chieftain   | Sticks and Stones | Resource: 1 wood and 1 ore each day                                                                  |
| Ysra Fernwhisper | `ysra`  | Beastcaller | Ask Nicely        | Spell: Nettle, at +3 Power                                                                           |
| Granny Dura      | `dura`  | Beastcaller | Walk It Off       | Spell: Regrow                                                                                        |
| Orla Bonesinger  | `orla`  | Beastcaller | Sing Along        | Knack: +1 Morale; neutral stacks of at most 20% of her army's FV have no zone of control against her |
| Imra Eggwatcher  | `imra`  | Beastcaller | Mind the Eggs     | Creature: Spitters                                                                                   |

Regrow is the Bloom tier 2 heal (30 + 15 P, reviving): Granny Dura sends
the charges back in. Granny Dura does not start in Bloom 2; the page is her
specialty's (CONTENT_HEROES 4 lets a faction name any tier 1 or 2 page).
Retired MVP ids: `tharn`, `bresha`, `kael`, `rurik`, `hagg`, `brak`, `senn`,
`varga`.

## 9. Town: the Big Rock

Starts with the Village Hall, the Cave and a Tavern. One building per day.
Costs marked "common" are in
[ECONOMY.md](ECONOMY.md#6-buildings-every-town-shares). The dwelling ids
and names are the MVP's; the MVP's Palisade and Stockade retire (section
15).

| Building                        | Cost                                    | Requires                   | Effect                                                                                                                                             |
| ------------------------------- | --------------------------------------- | -------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------- |
| Village, Town, City Hall        | common                                  | common                     | Income 500, 1000, 2000 gold a day                                                                                                                  |
| Log Palisade                    | common (Fort 1)                         | -                          | Fort level 1; needed for the Raptor Pen                                                                                                            |
| Boulder Wall                    | common (Fort 2)                         | Log Palisade               | Fort level 2                                                                                                                                       |
| Thunder Rock                    | common (Fort 3)                         | Boulder Wall, City Hall    | Fort level 3 with its tower                                                                                                                        |
| Marketplace, Resource Silo      | common                                  | common                     | Trade; +1 wood and +1 ore a day                                                                                                                    |
| Magic Guild 1 to 5              | common                                  | common                     | All five levels                                                                                                                                    |
| Tavern                          | (start)                                 | -                          | Hire heroes                                                                                                                                        |
| Cave (T1)                       | (start)                                 | -                          | Cavemen                                                                                                                                            |
| Spitter Nest (T2)               | 800 gold, 8 wood                        | Cave                       | Spitters                                                                                                                                           |
| Raptor Pen (T3)                 | 1200 gold, 10 wood                      | Log Palisade               | Raptors                                                                                                                                            |
| Spirit Lodge (T4)               | 5000 gold, 15 wood, 5 essence           | Spitter Nest               | Shamans                                                                                                                                            |
| Horn Grounds (T5)               | 12000 gold, 25 wood, 5 ore, 4 essence   | Raptor Pen                 | Triceratops                                                                                                                                        |
| Tyrant's Lair (T6)              | 25000 gold, 25 wood, 10 ore, 18 essence | Horn Grounds, Spirit Lodge | T-Rexes                                                                                                                                            |
| Bola Pit (Drill)                | 800 gold, 5 wood                        | Cave                       | Cavemen gain Bolas                                                                                                                                 |
| Acid Pool (Drill)               | 1000 gold, 5 wood, 1 essence            | Spitter Nest               | Spitters gain Acid Spit                                                                                                                            |
| Fern Thicket (Drill)            | 1500 gold, 10 wood                      | Raptor Pen                 | Raptors gain Fern Dash                                                                                                                             |
| Amber Pit (special)             | 2000 gold, 5 wood, 5 ore                | Marketplace                | +1 essence on every even day                                                                                                                       |
| Stamping Ground (special)       | 3000 gold, 10 wood, 5 ore, 2 essence    | Horn Grounds               | In its owner's battles, the owner's natives' Running Start can reach +12 Attack (six hexes)                                                        |
| The Hot Springs (Keystone Hall) | the Keystone                            | City Hall                  | Common Keystone effects, and every native stack in its owner's armies starts each battle bearing Mending of size 10 x its creatures' tier, clock 3 |

Every building: 82,800 gold, 208 wood, 97 ore, 48 essence (26 buildings
with the three the town starts with and the Hot Springs). The tier 6 chain
(Spitter Nest, Log Palisade, Raptor Pen, Spirit Lodge, Horn Grounds,
Tyrant's Lair) costs 46,000 gold, 98 wood, 15 ore and 27 essence: the
hungriest for wood after the Horde's (101) and the lightest on ore of the
six. The tier 4-6 dwellings cost Heroes prices since bead bzc.243 (were
2000, 3000 and 6000 gold); the income arithmetic is
[BALANCE.md section 14](BALANCE.md).

- **The Amber Pit is the plain income special**, as the Tithe Barn, the
  Deep Shaft and the Restless's Essence Still (whose rule it shares): amber
  dug out of the rock, about 300 gold a day at the market's price. The Lost
  World's dwellings eat wood and its guild and T6 eat essence.
- **The Stamping Ground is the trait made bigger**, as the Realm's Chapel
  of Oaths raises Shield Wall: a Raptor (Speed 7) or a T-Rex charging from
  six hexes hits at +12.
- **The Hot Springs** heal every native at each of its first three turns:
  10 HP for a Caveman stack, 60 for the T-Rex. It is the Lost World's
  answer to attrition at the scale of the campaign: what limps out of one
  charge is whole for the next. As the Great Boiler and the Four O'Clock, it
  rides on the natives as an ability (`the-hot-springs`), run at battle
  start. Mending is a Bloom boon, so a Clock or Hush hero can burn it.
- Lean: **wood**, then essence. The Realm leans on gold and wood, the
  Restless on ore and essence, the Horde on wood, the Candy Kingdom on
  essence, the Deepforge on ore.

| Faction    | Leans on      | All buildings (gold / wood / ore / essence) | One week of creatures |
| ---------- | ------------- | ------------------------------------------- | --------------------- |
| Lost World | Wood, essence | 48,300 / 173 / 80 / 22                      | 9035 gold, 1 essence  |

Neutral garrison of a Lost World town: 20 Cavemen and 7 Spitters (FV 2352;
the Deepforge's is 2355). Starting militia (RULES_V2 5.5): 14 Cavemen (one
week's growth). Town names, in order of use: Stonejaw, Ashfern, Tuskridge,
Emberfen, Bonehollow (the MVP's list, with Bonehollow for Gorehollow).

## 10. Art

The direction is [ART_DIRECTION.md](../art/ART_DIRECTION.md) (Bold chibi,
black outlines, sun at the bottom left) and, for towns,
[classes/towns.md](../art/classes/towns.md). **Creature art faces right**
(ART_DIRECTION section 8, 2026-11-30): every creature sprite is a
three-quarter or side view turned to the right (east or south-east), never
at the viewer, and the battle mirrors it for a stack facing left. The
map never mirrors. Unlike the Deepforge and the Candy Kingdom, the Lost
World already has most of its art: four of its six creatures, its might
hero and its fort-stage town are in the game and in the accepted style.

**Leopard skins.** The user asked for "cavemen in leopard skins": **every
human of the faction wears leopard-print skins**, the Caveman, the Shaman,
the Chieftain, the Beastcaller and all eight named-hero busts. Leopard
print here means a light tan fur (`#d9a55b`) with bold dark-brown rosettes
and spots (`#5a3a1e`) big enough to read at native size (each spot at least
2 x 2 px on a 56 x 80 sprite, at least three spots visible on the torso);
a dark brown fur with faint mottling or stripes does not count. Every
prompt for a human of the faction names the leopard skin in its subject,
and a take whose skin does not read as leopard at native size is rejected.

### 10.1 Look and palette

| Material     | Colour (shadow)            | Where                                                                      |
| ------------ | -------------------------- | -------------------------------------------------------------------------- |
| Dino blue    | `#2f5595` (`#164271`)      | Every dinosaur's hide: the dominant colour (the accepted Chieftain recipe) |
| Crest orange | `#fe7500` (`#b85200`)      | Crests, stripes, war paint, feathers: the faction colour                   |
| Bone cream   | `#f1e3c0` (`#c9b48a`)      | Bellies, claws, horns, teeth, bones, skulls: the light value               |
| Leopard tan  | `#d9a55b`, spots `#5a3a1e` | The cavemen's leopard skins, hide tents and drums                          |
| Thatch brown | `#b4824a` (`#7a5530`)      | Hut roofs                                                                  |
| Stone grey   | `#8b8378` (`#5d574f`)      | Boulders, caves, walls                                                     |
| Fern green   | `#3f7f3a`                  | Foliage, only at the edges and in small props                              |

**No yellow roofs.** The user disliked the Horde's hazard-yellow roofs
(bead bzc.123), and straw thatch drifts yellow: roofs are a warm brown
thatch, and the bright colour of a Lost World town is the orange of crests
and banners. Fern green stays at the edges and never fills a roof, a banner
or a creature, to stay clear of the Horde's goblin green (`#5fa52a`) and
the green player colour (`#3fa34a`). Skulls are cartoon skulls with round
eye holes; nothing is bloody.

### 10.2 Creatures and heroes

| Id            | Sprite key             | Canvas (px)      | Status                                                         | Subject                                                                                                                                                                                                           |
| ------------- | ---------------------- | ---------------- | -------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `caveman`     | `dinosaur-caveman`     | 56 x 80          | **redraw** (the bzc.207 take's fur is dark brown, not leopard) | a stocky caveman turned right with tan skin, a wild black beard, a one-shoulder leopard-print skin (light tan with bold dark rosettes), a tooth necklace and a big bone club; the bzc.207 take's design otherwise |
| `spitter`     | `dinosaur-spitter`     | 56 x 80          | reuse (Pulp Wars import, faces right)                          | a small blue dilophosaur with a frilled orange crest, mouth open to spit                                                                                                                                          |
| `raptor`      | `dinosaur-raptor`      | 72 x 88          | reuse (Pulp Wars import, faces right)                          | a blue raptor with a tall orange feather crest and tiger stripes, mid-stride                                                                                                                                      |
| `shaman`      | `dinosaur-shaman`      | 56 x 80          | reuse (redrawn turned right in bzc.207)                        | a stone-age shaman in a dinosaur-skull helmet with an orange crest, orange war paint, a leopard-spotted fur robe, a bone rattle and a hide drum                                                                   |
| `triceratops` | `dinosaur-triceratops` | 72 x 88 (large)  | reuse (Pulp Wars import, faces right)                          | a blue triceratops with a big orange-spotted frill and three cream horns                                                                                                                                          |
| `t-rex`       | `dinosaur-t-rex-giant` | 88 x 104 (giant) | **new** (replaces the 72 x 88 import)                          | the same blue T-Rex with orange back spikes and a cream belly, grown to the giant canvas every tier 6 has, striding right with its jaws open and its tiny arms up                                                 |
| `chieftain`   | `dinosaur-chieftain`   | 72 x 88          | reuse (the MVP hero art, set `lost-world-hero`)                | a caveman chief with an orange feather crown and a leopard-spotted cape, a bone club raised, riding a deep-blue raptor                                                                                            |
| `beastcaller` | `hero-beastcaller`     | 72 x 88          | **new**                                                        | a cheerful cavewoman beast-caller with wild red hair in a bone clip, a leopard-skin cloak and a big curled horn to blow, riding a little blue stegosaurus with orange back plates and a leaf saddle               |

Every reused sprite was checked at native size and enlarged x 4 for this
design: all of them face right with the head, chest and feet turned east.
The three human sprites were checked again for the leopard rule. The
**Shaman** (`dinosaur-shaman`, bzc.207) wears a light tan robe with dark
spots that read as leopard at native size: reused. The **Chieftain**
(`dinosaur-chieftain`) wears a tawny cape with big dark spots: reused, with
its bust. The **Caveman** (`dinosaur-caveman`, bzc.207 take `caveman-c`)
wears a dark brown fur with small tan dashes that reads as plain or striped
fur at native size, not leopard: **redrawn**, keeping the take's pose,
facing, beard, necklace and club and changing only the skin (set
`battle-facing` or `faction-units`, prompt layer `camera-turned-right`).
**The T-Rex is redrawn** because the other five factions' tier 6 creatures
(the Dragonslayer, Late King, Orc Warboss, Rock Candy Dragon and Ironclad)
stand on the 88 x 104 giant canvas, and the Orc Warboss got the same giant
redraw (`goblin-orc-warboss-giant`, bead bzc.29); its take keeps the
import's design and palette, as the bzc.207 redraws did. The Pulp Wars
Stegosaurus (unused) is the model for the Beastcaller's mount; it, the
Ankylosaurus and the Brontosaurus stay out of the roster.

Creature portraits are the existing 48 x 48 head crops, with two re-crops
from masters (no calls): the T-Rex's from its new giant master, and the
Shaman's from the bzc.207 master, because the imported Shaman portrait
shows a plain tan collar with no spots. The Caveman's imported portrait
already shows a leopard-spotted skin; it is kept, or re-cropped from the
new master if the two no longer match. The Chieftain's bust is the
existing `portrait-dinosaur-chieftain` (leopard cape, reused). The
Beastcaller and each named hero get a 48 x 48 bust (V02_UNIT_ART), every
one in a leopard-print skin with spots that read at 48 px: the four
Chieftain heroes are cavemen and cavewomen with feather crowns and war
paint, the four Beastcallers carry horns, rattles, nests of eggs and fern
garlands.

**Battle effects** are drawn in code ([classes/effects.md](../art/classes/effects.md),
`src/render/fx/`), no rasters:

| Effect        | Look                                                                            |
| ------------- | ------------------------------------------------------------------------------- |
| Spear Toss    | a volley of three flint-tipped spears in a shallow arc, landing as a dust star  |
| Blinding Spit | the Spitter's existing green gob; the target gets a short "blinded" swirl       |
| Running Start | a dust trail behind the charging stack and the trait's name floated on the blow |
| Pounce        | the claw rake twice (the heavy claw)                                            |
| War Paint     | three orange streaks rising on the painted stack (the buff look)                |
| Gore          | the existing thrust, then the push walk                                         |
| Roar          | an orange ring of sound arcs from the T-Rex at its attack                       |

The Shaman loses its MVP drum-orb projectile (it no longer shoots). Jinxed,
Slowed, Venomed, Ripening, Mending and Turned already have their 32 and 16
px icons.

### 10.3 Map town, backdrop and buildings

- **Map town, camp stage (fort 0-1), 3x2, 240 x 184, new:** a big rounded
  boulder with a cave mouth glowing with firelight in the middle, three
  leopard-hide tents and a smoking fire pit packed round it, a nest of
  speckled eggs, behind a ring of sharpened log stakes, with the signature
  gate at the bottom centre over the entry cell: an arch of two great curved
  cream bones lashed together at the top. The camp stage must not have the
  fort's thatched dome huts or its T-Rex skull gate.
- **Map town, fort stage (fort 2-3), 3x2, 240 x 184, reuse:** the existing
  `dinosaur-town-3x2` (set `chunky-towns`, take `lost-world-fort-a`):
  thatched dome huts behind a log palisade, a bone totem pole and a T-Rex
  skull gate. It is already registered as the `dinosaur` family's fort
  stage, which is also the fallback town of the game.
- **Backdrop, 256 x 224 (generated 256 x 232, shown x 2), new:** a sunny
  jungle clearing on the native jungle ground: trampled earth with giant
  three-toed footprints, giant ferns and palms, a smoking volcano and a
  plateau edge on the horizon under a warm orange-and-turquoise sky; a nest
  of eggs and a few bones only at the edges.
- **Building sprites, 25 at 64 x 64, new**, one chunky toy building each,
  the Lost World fort town as style image. Ids are the section 9 names in
  kebab case; the three harbour buildings (NAVAL 5.7) are named per faction
  as the other towns' are.

| Building id       | Signature feature                                                            |
| ----------------- | ---------------------------------------------------------------------------- |
| `village-hall`    | a round thatched hut with a hide door and a bone over it                     |
| `town-hall`       | the same hut grown into a longhouse with a carved raptor-head ridge beam     |
| `city-hall`       | a great longhouse on stilts under a tall thatched cone with an orange banner |
| `log-palisade`    | a ring of sharpened log stakes with the bone-arch gate                       |
| `boulder-wall`    | a thick wall of stacked round boulders                                       |
| `thunder-rock`    | a round stone tower on a crag inside the wall, a big drum on its top         |
| `marketplace`     | a trading mat under a leaf awning with eggs, pelts and shiny rocks           |
| `resource-silo`   | a woven basket granary on stilts                                             |
| `magic-guild`     | a totem pole of stacked carved dinosaur heads with painted orange eyes       |
| `tavern`          | a log longhouse with a roasting spit out front and a gourd sign              |
| `cave`            | a cave mouth in a mossy boulder with a fire glow and painted handprints      |
| `spitter-nest`    | a ring of reeds round a nest of speckled eggs                                |
| `raptor-pen`      | a bamboo pen with claw-scratched posts                                       |
| `spirit-lodge`    | a hide tent painted with orange spirals, a smiling skull on a pole           |
| `horn-grounds`    | a trampled clearing with a mud wallow and a big horned frill skull           |
| `tyrants-lair`    | a huge arch of giant rib bones over a nest of boulders                       |
| `bola-pit`        | a practice post wrapped in bola cords, stone balls in a heap                 |
| `acid-pool`       | a small bubbling lime-green pool ringed with stones                          |
| `fern-thicket`    | a dense clump of giant ferns with a hidden path and claw marks               |
| `amber-pit`       | a dig in the rock with glowing honey-orange amber lumps                      |
| `stamping-ground` | a ring of flattened earth with giant three-toed footprints                   |
| `the-hot-springs` | a steaming rock pool with a little blue dinosaur head bathing in it          |
| `shipyard`        | the Dugout Yard: a dugout canoe on log rollers                               |
| `lighthouse`      | the Signal Fire: a bonfire on a stone cairn                                  |
| `admiralty`       | the Canoe Council: a carved war-canoe hall with crossed paddles              |

Two Lost World buildings must not share a silhouette: the halls are huts
and longhouses, the Cave a boulder, the Tyrant's Lair a rib-bone arch, the
Magic Guild a totem pole, Thunder Rock a tower on a crag.

### 10.4 Every asset

Call estimates are per sample-then-batch practice (PIPELINE.md): Pixen
takes about US$0.01 a call, `generate-image-v2` about US$0.08 (the recorded
costs of the `faction-units`, `class-heroes`, `chunky-towns` and
`chunky-buildings` sets in `art/costs.jsonl`).

| Asset                          | Count | Size (px)                       | New or reused                                                    | Studio set          | Endpoint            | Calls (est.) |
| ------------------------------ | ----: | ------------------------------- | ---------------------------------------------------------------- | ------------------- | ------------------- | -----------: |
| Creature sprites               |     6 | as 10.2                         | 4 reused; the Caveman (leopard skin) and the T-Rex giant redrawn | `faction-units`     | Pixen               |          4-6 |
| Creature portraits             |     6 | 48 x 48                         | reused; the T-Rex's and the Shaman's re-cropped                  | (from the masters)  | -                   |            0 |
| Hero class sprites (mounted)   |     2 | 72 x 88                         | the Chieftain reused, the Beastcaller new                        | `class-heroes`      | Pixen               |          2-3 |
| Hero class busts               |     2 | 48 x 48                         | the Chieftain reused, the Beastcaller new                        | `class-heroes`      | Pixen               |          1-2 |
| Named-hero busts               |     8 | 48 x 48                         | new                                                              | `named-heroes`      | Pixen               |         9-12 |
| Map town, camp and fort        |     2 | 240 x 184 (generated 232 x 176) | the fort reused, the camp new                                    | `chunky-towns`      | `generate-image-v2` |          2-3 |
| Town backdrop                  |     1 | 256 x 224 (generated 256 x 232) | new                                                              | `town-backdrops`    | `generate-image-v2` |          1-2 |
| Building sprites               |    25 | 64 x 64                         | new                                                              | `chunky-buildings`  | `generate-image-v2` |         8-10 |
| Faction outpost (2x2 site)     |     1 | 128 canvas, body about 105 x 90 | new                                                              | `map-objects`       | `generate-image-v2` |          1-2 |
| War Paint page icon            |     1 | 32 x 32                         | new (optional; Mend's has none either)                           | `icons-spells`      | `generate-image-v2` |            1 |
| Condition icons                |     0 | -                               | Jinxed, Slowed, Venomed, Ripening, Mending, Turned exist         | -                   | -                   |            0 |
| Sounds: recruit, victory, town |     3 | mp3 cues as SOUND.md            | new                                                              | `tools/art/sfx.mjs` | ElevenLabs          |            3 |

Total about 16-23 Pixen and 13-18 `generate-image-v2` calls, roughly
US$1.5, plus three sound calls. Sounds: recruit, a happy caveman "ooga!"
and a little roar; victory, tribal drums and a T-Rex roar that turns into
a laugh; town, jungle birds, a drum and a far volcano rumble. The corpse
and bones remains already have art.

## 11. Terrain

**Jungle** (the MVP's native terrain, kept; no new ground): ferns and
palms, already in the game at 150 a straight step. Lost World heroes pay
100 on it, as the Restless do on wasteland and the Deepforge on volcanic
ground. Jungle is the first of the start zones' main grounds and the
swamp zones' secondary ground (`gen/config.ts`), so unlike volcanic or
frosting it lies on most maps; start zones take their terrain from the
player's index, not the faction, so a Lost World player does not always
start on it.

- **Outposts.** Lost World faction outposts stand on jungle while a jungle
  site is free, in their own zone or a jungle zone, and on any ground of
  their zone otherwise: one more row in `NATIVE_GROUND`
  (`gen/native-ground.ts`; `lost-world`: zone `jungle`, ground jungle). As
  for the Deepforge, a map without a jungle zone keeps its Lost World
  outposts where they would stand.
- **Not chosen:** a new "plateau" or tar-pit ground (a whole art family for
  a discount that jungle already gives), and swamp (the slowest ground;
  its 175 would make the largest discount in the game).

## 12. Neutrals, map and AI

- **Neutrals.** No Lost World creature becomes a wandering guard: strays
  and caretakers keep that job. Lost World creatures appear on the map as
  neutral Lost World towns (garrison above), as Faction Outposts (tiers 1
  to 4: Cavemen, Spitters, Raptors, Shamans; four new outpost variants) and
  in the hero pool. A garrison with no hero takes its town's faction
  (RULES_V2 3.8), so a neutral Lost World town's garrison runs; an
  outpost's stock hired by another faction does not.
- **The one named-map guard.** The volcanic bank of one named map is
  guarded by four T-Rexes (`monster-cufflink`, `src/data/named-maps.ts`,
  "fight value 10016" at the MVP's 2504 each). At 1479 each, seven keep
  its value (10,353); bead 1 changes the count and the note with the stats.
- **The Lost World is the code's default.** It is the MVP faction, so it is
  also the default of `newGame` (every player that is not given a faction),
  the faction of a v1 save after migration (`core/game/migrate.ts`), the
  placeholder of a generated map's player towns (`gen/objects.ts`, replaced
  at game start), the fallback town art and hero sprite, and the army of
  many test fixtures (48 test files name a Lost World creature, class or
  the faction). Bead 0 moves those defaults to an explicit choice before
  any number changes, so this faction's rebuild moves only its own pins.
- **Map determinism.** The outpost pool (`rollContents`, every faction
  creature with growth) and `NEUTRAL_TOWN_FACTIONS` both draw from lists the
  faction lengthens, so every generated map's outposts and neutral town
  factions shift. The integration bead adds the Lost World to both
  deliberately, with `outpostsWithout: ["lost-world"]` on the named maps (as
  the Deepforge's integration did) and the named-map fingerprints updated
  in the same commit.
- **Battle AI** (the stack AI and its intents, AI.md):
  - **Running Start.** The rehearsal already sees the bonus on each attack
    (its walk is part of the action). The new piece is standing off: a
    native with no target in reach this turn ends its move where an enemy
    is reachable next turn with a run of four hexes, outside every enemy's
    reach where it can, rather than walking up to be charged. The
    threat map counts a native's next-turn charge at +8.
  - **Blinding Spit.** A Spitter's shot is worth the retaliations it
    denies: the expected retaliation of the target against friendly melee
    stacks still to act this round. Friendly melee stacks Wait for the
    Spitters when that makes their attack unanswered.
  - **Pounce.** The rehearsal plays it; the threat map counts two blows for
    Raptors that can reach with a run of three or more.
  - **War Paint.** Cast on the friendly stack with the most expected melee
    damage over its next two turns (usually the T-Rex or the
    Triceratops), before it charges.
  - **Gore.** The rehearsal sees the push and the lost retaliation; the
    attack generator prefers attack hexes from which the push is not
    blocked.
  - **Roar.** The threat map multiplies the Strikes of enemies adjacent to
    a T-Rex by 0.75, so enemies stop parking next to it.
  - **Spear Toss and the Hot Springs** are automatic: nothing to decide.
- **Hero AI.** Stampede as today (two or more friendly stacks beside an
  enemy); Tame on the strongest enemy stack within the gate, a shooter or
  caster first; Nettle and Bloom pages as
  ordinary pages; Fuel Bloom pages with enemy Clock and Hush conditions
  (the Bolas' Slowed first; the Spitters' Jinxed only once the friendly
  charges of the round have struck); Echo the Spitters' Jinxed with Storm
  pages and War Paint's Ripening with Storm and Accord pages.
- **Adventure AI.** First-week opening (`OPENINGS["lost-world"]`): Spitter
  Nest, Town Hall, Log Palisade, Raptor Pen. `WANDER_DAYS`: 2 (a Speed 4
  early army, as the Deepforge's). The Amber Pit ranks with the income
  buildings (the Deep Shaft's rank); the Stamping Ground once the Horn
  Grounds stand, before the Tyrant's Lair.

## 13. Balance plan

The numbers above are hand-set to the existing scales (ECONOMY 8.1,
CREATURES_V3 13) and checked with the hand model of section 4.1, not the
duel tool. Confirming them needs the duel tool and then the simulation runs
of BALANCE.md section 1, which under the standing rule need the **user's
go-ahead** before they run.

**What to measure first, in order:**

1. The tier ladder and week values with the real duel tool, once
   `tools/balance/units.ts` lists `lost-world`, against section 4.1 (every
   pair positive, mean near +33, peers within 25 either way per tier):

   ```text
   node tools/sim/run-ts.mjs tools/balance/duels.ts --section values,tiers,peers
   node tools/sim/run-ts.mjs tools/balance/duels.ts --rules drilled --section tiers
   ```

2. Running Start: +2 a hex, at most +8, measured as distance. Levers: +1 a
   hex; a cap of +6; path length instead of distance (more generous).
3. The Triceratops (peers +35): Gore's push before the retaliation is what
   makes its step. Levers: its stats first (Attack 10, Health 68); then Gore
   after the retaliation.
4. Bolas (+24 on peers at tier 1) and Spear Toss's x 50%.
5. Attrition against guards (CREATURES_V3 4.5 targets): Blinding Spit, Gore,
   Roar and the Hot Springs are the faction's levers, Spear Toss its free
   opening. Running Start rewards charging, which costs retaliations when
   played badly: auto-combat must stay within 5 points of good play.
6. Tame's gate (60 + 60 x C), War Paint's size and the guild cap.

**Method.** As for the Deepforge: the sim harness gains the Lost World
(`tests/sim/armies.ts`), then `npm run sim:battles -- --mode report --seeds
20 --matrix` over the thirty ordered pairings, `--mode tiers` and `--mode
duels`, and balance mode by leaning, with `--tweak` for each number above.
Targets as in rounds 1 to 4: every faction cell within 35-65% (40-60% where
it can be had), the five existing factions' cells unmoved beyond the noise,
the attacker at 45-55%. Results become a new section of BALANCE.md; changed
numbers go back into this document.

**Measured (bead 7, [BALANCE.md](BALANCE.md) section 11).** Two changes:
Shaman Damage 9 (was 10) for the T5 v T4 step and the Shamans' peers, and
the battle AI's `waitFor` 0.1 (was 0.05) for auto-combat against guards.
Running Start, Spear Toss, Bolas, the Triceratops and Gore, War Paint,
Tame's gate and the guild cap were measured and kept. The Lost World's
report cells run 41-58% (before 40-60%), its mean 50%.

## 14. Implementation beads

Numbered in build order. "After" names prerequisites that must be
published first. Art beads take their ids, names and descriptions from this
document, so they can run beside bead 1. The split mirrors the Deepforge's
(data and rules, creature art, hero art, town art, AI, integration,
balance), with a bead 0 that the Deepforge did not need: the Lost World is
already the code's default faction (section 12), and the outposts on
native ground fold into the integration bead, as the Deepforge's would
have.

| #   | Bead                                   | Profile                                         | Scope                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                | After         | Art calls (est.)  |
| --- | -------------------------------------- | ----------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------- | ----------------- |
| 0   | Untie the defaults from the Lost World | logic (unit tier: fixtures across the suite)    | `newGame`'s default faction, the generator's placeholder player-town faction, the fallback hero sprite and town art become explicit (a v0.2 faction or `neutral`); test fixtures that only need "some army" stop naming Lost World creatures, so bead 1 moves only Lost World pins. The v1 save migration keeps the Lost World. No rule or number changes                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            | -             | 0                 |
| 1   | Lost World data and rules              | logic (unit tier: the battle engine is touched) | Faction record (schools and cap of section 2, colour, trait `running-start`, classes); the six creatures move from `creatures.ts` (MVP) into `factionCreatures.ts` with section 4's stats and tags; Running Start (start-hex distance beside `hexesMoved`); Spear Toss (battle-start shot Strike), Blinding Spit, Pounce (strikes twice after a run of 3), the War Paint page and caster, Gore, Roar (`stackKey` roar); the three Drills (Fern Dash as a conditional strike and return); the Big Rock tree in `factionTowns.ts` replacing `buildings.ts`'s MVP tree; the Amber Pit, Stamping Ground and Hot Springs; the Chieftain's new weights and the Beastcaller with Tame; the eight named heroes in place of the sixteen stand-ins; save migration for MVP towns (Palisade to Fort 1, the Stockade's flag dropped) and retired hero ids; the named-map T-Rex guard (7); glossary keywords and card text; the Lost World in `tools/balance/units.ts`; `available: false` until bead 6. The MVP abilities stay registered for old saves. Focused tests on hand-built battle states for each ability, the distance rule (detour, push, Wait, Stuck), the Drills and the migration | 0             | 0                 |
| 2   | Lost World creature art                | asset-only                                      | The giant T-Rex (88 x 104, facing right) and its portrait crop; the Caveman redrawn in a leopard-print skin (56 x 80, facing right, the bzc.207 take's design otherwise); the Shaman's portrait re-cropped; the four reused sprites recorded as v0.2 unit art (V02_UNIT_ART, no calls); every human checked against the leopard rule of section 10; the Lost World faction outpost; the optional War Paint icon; registered in `src/assets/v02-units.ts`, `unit-art.ts`, `map-objects.ts` and `icons.ts`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             | -             | 4-6 Pixen, 2-3 v2 |
| 3   | Lost World hero art                    | asset-only                                      | Beastcaller mounted sprite and bust; eight named-hero busts, all in leopard-print skins (the Chieftain's sprite and bust are reused: their cape reads as leopard)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    | -             | 12-17 Pixen       |
| 4   | Lost World town art                    | asset-only                                      | The camp stage (the fort stage is reused), the backdrop, 25 building sprites; `town-art.ts` (`lost-world` gets town-screen art) and `town-buildings.ts` lists; a "Lost World town art" section and a row in classes/towns.md                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         | -             | 11-15 v2          |
| 5   | Lost World AI                          | logic                                           | Battle AI valuations and ability use (section 12: standing off for Running Start, Blinding Spit and the Wait for it, Pounce in the threat map, War Paint's target, Gore's hexes, Roar in the threat map), hero AI (Tame, Fuel and Echo choices), `OPENINGS`, `WANDER_DAYS`, build order; focused AI tests on hand-built states                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       | 1             | 0                 |
| 6   | Lost World integration                 | cross-cutting                                   | `available: true`; setup list and hint line (`src/ui/app.ts`), gallery, magic wheel (data-driven: check it draws the Lost World at 4.4 degrees, near the top of the wheel, and its card clears the Realm's and the Horde's and the stage's top edge; the "Without magic" box no longer holds it), the hero pool and tavern, neutral towns and outposts (`NEUTRAL_TOWN_FACTIONS`, the outpost pool, `NATIVE_GROUND` jungle, named-map fingerprints and `outpostsWithout`), the three faction sounds, the battle effects of 10.2 (with `tests/render/fx/battle-fx.test.ts`), sim armies, `ai/match.ts`; doc updates (ECONOMY 1, 3, 6.2, 8.1 and 8.6, GAME_DESIGN 7.1 and 8.2, RULES_V2 3.8, CREATURES_V3, CONTENT_SPELLS 2, CONTENT_HEROES 2 and 4, CONTENT_MAP_OBJECTS, AI.md). A muted browser screenshot of setup, the town screen and a battle with a charge                                                                                                                                                                                                                                                                                                                       | 1, 2, 3, 4, 5 | 3 ElevenLabs      |
| 7   | Lost World balance                     | cross-cutting                                   | Section 13's measurements and tuning; BALANCE.md section; numbers back into this document. The duel tool and simulations only with the user's go-ahead                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               | 6             | 0                 |

Beads 2, 3 and 4 may run in parallel with each other and with bead 0 and
bead 1. Bead 1 is the largest; if it runs long it splits cleanly into 1a
(engine and abilities: Running Start's distance, the battle-start Strike,
the conditional strikes twice and strike and return, Roar's aura) and 1b
(faction data, town, classes, heroes and migration on top).

## 15. Notable calls

| Call                                                                                                                                                                          | Why                                                                                                                                                                                                                                                              |
| ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| The faction keeps its MVP name, id `lost-world`, colour and six creature ids; the town is the Big Rock                                                                        | The brief asks to reuse ids; saves, sprites, tests and the MVP's art all key on them                                                                                                                                                                             |
| The birthright is Running Start (+2 Attack a hex run, at most +8), not the concept's The Pack                                                                                 | A tactic none of the five has: the run-up, the Deepforge's opposite. The Pack is Gang Up's shape with extra Strikes                                                                                                                                              |
| The run is the hex distance from the turn's starting hex, not the path                                                                                                        | No loops or detours to farm the bonus; a stack that starts adjacent has nothing to run with, which is the counter                                                                                                                                                |
| Bloom 4, Accord 3, Clock 0, Hush 1, Storm 2; guild cap 4 (5 since bead bzc.303)                                                                                               | The last wide arc of the wheel (4.4 degrees, between the Horde and the Realm); Bloom is the jungle and the concept's leaning; Clock 0 is "the land that time forgot"                                                                                             |
| Four dinosaurs and two tribesmen: Caveman, Spitter, Raptor, Shaman, Triceratops, T-Rex                                                                                        | The user's "mostly dinos and cavemen in leopard skins"; the MVP's six, whose art is already accepted                                                                                                                                                             |
| One activated creature, the Shaman (War Paint), and it no longer shoots                                                                                                       | CREATURES_V3's one caster per faction; every other faction's tier 4 caster fights in melee                                                                                                                                                                       |
| Spear Toss is a battle-start shot at x 50% on the strongest enemy stack, and the Cavemen have no shots                                                                        | A hunters' volley with no UI; no shots keeps them out of the shooter rules (no melee halving, no x 1.25 fight value, no shooting-guard scaling). At x 100% the T2 v T1 step inverts (-40 in the model)                                                           |
| Blinding Spit is Jinxed size 0 for the rest of the round                                                                                                                      | Retaliation is the largest cause of attrition; an existing condition, so no admission, and a Hush condition the wheel can Echo or burn                                                                                                                           |
| Pounce strikes twice only after a run of 3                                                                                                                                    | Ties the Raptor to the trait; Two Claws and Interest already strike twice always                                                                                                                                                                                 |
| Gore pushes before the retaliation, on the attack only                                                                                                                        | Ram's shape without Steam; it is what lifts the tier 5 above the Shamans (-34 without it in the model). Not on Stampede's Strikes, so the Command's later Strikes still reach                                                                                    |
| Roar is an aura on enemy Strikes (x 75%)                                                                                                                                      | A tier 6 that protects its neighbours, unlike Royal Dread or Stand Fast; MVP Terror (no retaliation) is the Late King's now                                                                                                                                      |
| Stats are fast and fragile: high Attack, low Defense                                                                                                                          | Running Start adds the Attack on the opening blow; Defense stays low so a Lost World army that is caught standing pays for it                                                                                                                                    |
| The tier ladder was checked with a hand model of the duel tool                                                                                                                | The tool reads `src/data`; the model matches its published numbers exactly on the eight fully modelled pairs. Bead 1 reruns the real tool (section 13)                                                                                                           |
| The T-Rex is redrawn on the giant canvas and the Caveman in a leopard-print skin; the other four creatures, the Chieftain and the fort town are reused                        | All reused art faces right (checked at native size and x 4), as the 2026-11-30 battle-facing rule asks; every other tier 6 is a giant; the bzc.207 Caveman's dark fur does not read as leopard at native size                                                    |
| Every human of the faction wears leopard-print skins (Caveman, Shaman, Chieftain, Beastcaller, the eight named busts)                                                         | The user's "cavemen in leopard skins"; the Shaman and Chieftain already read as leopard, so only the Caveman and the Shaman's portrait crop change                                                                                                               |
| The Beastcaller (magic) rides a stegosaurus; its Command is Tame (Turned, clock 1, gated 60 + 60 x C HP)                                                                      | A beast-tamer for the tribe's Accord; Turned and its gate already exist (Sign Here). The Chieftain keeps Stampede, the concept's model Command                                                                                                                   |
| Eight named heroes reuse eight of the sixteen MVP stand-in ids                                                                                                                | "Reuse existing ids"; the other faction pools have eight                                                                                                                                                                                                         |
| Native terrain stays Jungle                                                                                                                                                   | The MVP's; common on start zones, 150 to 100 as the Restless's wasteland                                                                                                                                                                                         |
| Drills: Bolas, Acid Spit, Fern Dash                                                                                                                                           | Each feeds the charge (slow the target, soften it, re-charge); the drilled ladder has no inversion in the model                                                                                                                                                  |
| Specials: the Amber Pit (income), the Stamping Ground (trait cap +12); Keystone: the Hot Springs (Mending)                                                                    | The Realm's shape (income, trait cap); a healing Keystone answers attrition, and no faction has one                                                                                                                                                              |
| Lean: wood, then essence                                                                                                                                                      | The only pair no faction has; the tier 6 chain takes 98 wood                                                                                                                                                                                                     |
| No yellow roofs: brown thatch; fern green only at the edges                                                                                                                   | The user's dislike of the Horde's yellow roofs (bzc.123); keeps the town off goblin and player green                                                                                                                                                             |
| The Palisade and Stockade retire; Gorehollow becomes Bonehollow                                                                                                               | v0.2 forts are shared ids and the Keystone gives +50% growth; "gore" is off the cheerful tone                                                                                                                                                                    |
| A bead 0 unties the code's defaults from the Lost World first                                                                                                                 | 48 test files and several defaults (new game, map placeholder, fallbacks) use the MVP faction; changing its numbers in bead 1 would otherwise move unrelated pins                                                                                                |
| The run's start is recorded on the stack (`turnStartHex`) at each of its turn starts, only for a stack with an ability that reads it (bead 1)                                 | Running Start, Pounce and Fern Dash set `readsRun`; every other battle's state stays as it was. The Strike context's `run` is set only on the blows of the stack's own melee attack                                                                              |
| An attack after a swap has run 0 (bead 1)                                                                                                                                     | Section 3: swaps have run 0; the swap is not the stack's walk                                                                                                                                                                                                    |
| Pounce and Fern Dash are the engine's strikes twice and strike and return with `minRun` 3 (bead 1)                                                                            | The two engine primitives of CREATURES_V3 P1 and P3, made conditional on the run instead of new mechanics                                                                                                                                                        |
| Fern Dash returns only from a stack that has already acted this round (`returnsAfterTargetActed`, bead 1)                                                                     | With a return after every Pounce the drilled Raptors beat the Shamans' week (-18, section 4.1); the rule keeps the re-charge and leaves the undrilled ladder and fight values as they were                                                                       |
| Gore pushes only on the blows of the Triceratops' own attack (bead 1)                                                                                                         | Stampede's Strikes are melee Strikes too; the attack's run is what tells them apart                                                                                                                                                                              |
| Spear Toss ties go to the nearest stack, then field order (bead 1)                                                                                                            | Field order is the deployment order of section 5; the Strike is a shot with a 50% multiplier labelled Spear Toss                                                                                                                                                 |
| Tame's gate is checked when the stack is chosen and set on Turned (bead 1)                                                                                                    | "Pick an enemy stack whose hit points left are at most ..." is a requirement of the choice; the Hold's gate keeps it from landing on a stack healed in between                                                                                                   |
| Old saves: the Palisade becomes Fort 1, the Stockade is dropped (bead 1)                                                                                                      | The Big Rock's growth building is the Keystone Hall; dwellings keep their half-creature remainders                                                                                                                                                               |
| A retired stand-in hero on the map becomes the first free Lost World named hero of its class, with that hero's name (bead 1)                                                  | Retired ids leave the pool and the offers; with none free the hero keeps its id and name without a specialty and never returns to the pool                                                                                                                       |
| The faction record's name is "The Lost World" (bead 1)                                                                                                                        | As the Realm, the Restless and the Deepforge                                                                                                                                                                                                                     |
| The Lost World's creatures keep their place first in the creature record (bead 1)                                                                                             | The outpost pool walks it in order; the map pins then move only with guard counts, strengths and draws (no ground or object moved)                                                                                                                               |
| The Shaman's MVP orb projectile stays mapped; War Paint uses the touch look (bead 1)                                                                                          | An old battle save's MVP Shamans still shoot; the integration bead draws the effects of 10.2                                                                                                                                                                     |
| The magic wheel draws the Lost World from bead 1, not playable (bead 1)                                                                                                       | The wheel reads the faction records; its card placement is the integration bead's check                                                                                                                                                                          |
| War Paint goes on the stack whose best Strike Ripening adds most to, over the turns its clock leaves (bead 5)                                                                 | Section 12's rule, read literally: with a week's growth the Raptors (Pounce's two blows) or a large Caveman stack can out-hit the T-Rex, so "usually the T-Rex or the Triceratops" is not forced; turns up to the clock's 3 count, so an Echo adds one           |
| Blinding Spit's worth reads no reach: the most its target would retaliate on a friendly melee stack still to act, and half of that a later round (bead 5)                     | Keeps the term independent of where the stacks stand (the fast estimate stays exact); the Wait rule below checks the reach that matters                                                                                                                          |
| Melee stacks Wait when one of their best attacks, later in the round, beats their best action now by 5% of their value (bead 5)                                               | Section 12's "when that makes their attack unanswered", and Fern Dash's Wait-then-pounce; only when the target cannot reach them in melee first, which would take the run. Weight `waitFor` for the balance runs                                                 |
| Turned is worth a tenth on a stack that has acted, twice as much on a shooter or caster (bead 5)                                                                              | Section 12's Tame order (not acted, a shooter or caster first, then the strongest) as a worth; Sign Here and Change of Heart read it too                                                                                                                         |
| The Amber Pit ranks 52 (the Deep Shaft's), the Stamping Ground 62 (bead 5)                                                                                                    | Section 12: with the income buildings; once the Horn Grounds stand (48), before the Tyrant's Lair (70)                                                                                                                                                           |
| The Lost World needs no `outpostsWithout` entry on the named maps; their Lost World outposts keep their places off the jungle (`nativeGroundWithout: ["lost-world"]`, bead 6) | Its creatures were in the outpost pool from the MVP, so the maps were authored with them (five Lost World outposts on three maps); leaving them out would re-roll those outposts, and seeking the jungle moved objects that the edits of five maps name by place |
| The named maps keep their neutral towns' authored factions: none becomes a Lost World town (bead 6)                                                                           | Every edit pins those factions; only the bases' seeded picks moved (with the old factions mapped back the old pins hold)                                                                                                                                         |
| On the wheel the Lost World's portrait comes down to 40 px from the stage's top and its card sits right of it, top-aligned (bead 6)                                           | At 4.4 degrees the portrait's centre is 12.8 px from the top, which cut its ring and card; the card still clears the Realm's and the Horde's                                                                                                                     |
| The setup screen shows the six faction cards two a row, each with its hero and its lowest and highest creatures (bead 6)                                                      | Six cards in one column ran 120 px past an 800 px screen; the middle creature of the showcase is left out for the width                                                                                                                                          |
| The Shaman's MVP drum orb stays mapped (bead 6)                                                                                                                               | Section 15's bead 1 call: an old battle save's MVP Shamans still shoot                                                                                                                                                                                           |
| The guards' recruit week (`recruitWeek`, guardClasses.ts) stays the mean of the five factions it was calibrated on (bead 6)                                                   | Adding the Lost World would move every guard's strength on every map; that is the balance bead's call                                                                                                                                                            |
| AI-against-AI matches take `--factions` (bead 6)                                                                                                                              | With six factions and at most four players, the playable factions in turn never reach the Deepforge or the Lost World                                                                                                                                            |
| Shaman Damage 9 (was 10), fight value 342 (bead 7)                                                                                                                            | The T5 v T4 step was +11 and the Shamans' peers +26 (duel tool); after, +23 and +6. The Triceratops' Attack, Health and Defense barely moved the step (BALANCE.md 11.3)                                                                                          |
| Battle AI `waitFor` 0.1, was 0.05 (bead 7)                                                                                                                                    | A Lost World army on auto-combat lost 7 points more than good play to an equal-value guard early (target at most 5); at 0.1, 5. Only Spitter and Fern Dash armies Wait                                                                                           |
| Running Start, Spear Toss x 50%, Bolas, Gore's timing, Tame's gate, War Paint's size and the guild cap stay (bead 7)                                                          | Measured in BALANCE.md 11: every Lost World report cell is inside 40-60% (41-58%), so no lever was needed                                                                                                                                                        |
| War Paint keeps the most-expected-damage target, often the Cavemen (bead 7)                                                                                                   | Forcing it onto the highest tier measured +1.5 points with heroes over 40 seeds and none without: within the noise, so not a bug                                                                                                                                 |
| The guards' recruit week stays on the five factions (bead 7)                                                                                                                  | With the Lost World it falls 1.4% (3468 to 3418), below any guard measurement's noise, yet re-rolls every map's guards and the named maps' fingerprints                                                                                                          |

**Engine asks** (no new noun or verb): **Running Start**, an Attack
modifier that reads the distance from the stack's turn-start hex (the
Strike context carries `hexesMoved`, the path; bead 1 adds the distance);
**a battle-start Strike** (Spear Toss) on the hook the Four O'Clock uses;
**strikes twice** and **strike and return** made conditional on that
distance (Pounce, Fern Dash); **an aura on enemy Strikes** (Roar), the
mirror of Shield Bearer's. Gore reuses Ram's push; Blinding Spit, Bolas and
Acid Spit put existing conditions on the stack struck; War Paint is a
faction page as Mend is; Tame is Sign Here's Turned from a Command; the
Hot Springs ride on natives as an ability, as the Great Boiler does.
