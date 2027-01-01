# Map composition

Bead border_marches-bzc.96. The user, on the generated maps:

> The latest map is still far too empty. In homm you get clusters of
> resources guarded by a guardian. and artifacts. sometimes more than one. or
> a clearing with many useful tthings in it like resources artefacts and
> shrines etc. guarded by a strong guardian. and if there is a big clearing
> between the mountains and forests, there can be a pond or some other
> decoration. I don't know what the ratio of passable to not passable terrain
> is in Heroes. You should probably google it and aim for a similar ratio

and, on the mountains, that they are "maybe too small and crowded instead of
smaller number of larger ranges".

This note records what Heroes III does (section 1), the targets we chose
(section 2), what the generator now does (section 3) and the measurements
before and after (section 4).

## 1. Research: how a Heroes III random map is composed

No source publishes the share of passable ground on a Heroes III map. The
random map generator (RMG) is documented through VCMI, the open-source
re-implementation, whose code and notes follow the original's behaviour:

- **Zones and templates.** A random map is drawn from a template: a graph of
  zones (player start, CPU start, treasure, junction, sealed) joined by
  guarded connections. Each zone lists its treasure as value tiers
  (`min`, `max`, `density`) and a monster strength. A junction zone is
  "narrow passages only, the rest of area is filled with obstacles"; a sealed
  zone is all obstacles. ([VCMI template format][tpl],
  [HotA template format][hota])
- **Free space comes last.** Each zone starts with a free tile in its middle;
  free paths are routed from every tile farther than a set distance from the
  paths so far (about 9 tiles apart in VCMI's `fractalize`, closer in
  treasure-rich zones), treasure is placed beside them, and every tile left
  over is blocked and covered with obstacles, the largest obstacles first.
  So open ground is the ways, the treasure and the cells to reach it;
  everything else is rock, wood or water. ([RMG description][rmg],
  [Zone.cpp][zone])
- **Treasure piles.** For each tier the generator makes
  `zone tiles × density / 400` piles. A pile draws a value in the tier's
  range and takes objects (resources, artifacts, chests, shrines) until
  their values reach it, stopping at random once past the minimum; the
  objects are placed together. A pile worth more than the guard threshold
  (6500, 4167, 3000, 1833 or 1333 by monster strength) gets one guard sized
  by the pile's value, standing at its way in. Piles keep
  `sqrt(min / 10 / density)` tiles apart. ([TreasurePlacer.cpp][tp])
- **Zone roles.** Start zones hold the town, its mines and small piles;
  treasure zones hold richer piles behind stronger guards; the richest
  piles sit in small treasure zones or behind a strong guard in a dead end
  (the template sets each zone's tiers). ([VCMI template format][tpl])
- **Obstacle amount.** An alternative generator for the game exposes it as
  a per-zone "Obstacle%" setting, so it varies by template
  ([VCMI forum][alt]); in the original it falls out of the free-path spacing
  above.

**Estimate.** From the free-path spacing (ways about 9 tiles apart with
treasure and access along them) and the look of RMG maps, about half of a
land zone stays open: we take **45-55 % of the land** as the Heroes III band,
treasure zones nearer the top, junctions far below. Heroes II had no random
generator in the original game; its hand-made maps are more open still.

## 2. Targets and calls (bead bzc.96)

- **Open land: 45-55 % of the land on every size.** Measured on seeds 1-10
  before this bead, our maps were already inside it (S 53 %, M 52 %, L 51 %
  of the land open; section 4). So the ratio was not why the maps looked
  empty: the open ground was there, but things stood on it evenly, one by
  one, every two or three cells. The call: keep the ratio in the band
  (tests/core/map/composition.test.ts checks 45-57 % per map) and change the
  composition instead.
- **Guarded treasure clusters, several per wild zone where nooks allow.** Two
  to five pickups (two to four resource piles, an artifact on 45 % of them and
  a second on a quarter of those) round one guard, sized by their sum. A
  cluster's pickups stand in for as many of its zone's loose pickups, so the
  zone holds as many things as before, more of them in guarded groups.
  Not in start zones (every start must stay alike) and not on the sand (the
  desert's own sites are its treasure and need the room).
- **Treasure clearings.** A guarded dead-end room of 12 or more open cells
  holds a set mix: one or two artifacts, one or two shrines or learning
  sites, two or three resource piles, behind the one guard at its gap
  (sized by everything inside, so a strong one).
- **Ponds.** The widest open ground of a zone outside the starts gets a small
  pond (9-13 cells) on 60 % of maps where it is at least 2.2 cells from
  anything busy. After the larger ranges few such clearings are left, so
  ponds are occasional (about one per M map, two per L map).
- **Fewer, larger obstacle masses.** Clusters are larger (8-24 cells), rarely
  small (5 %, was 30 %) and mostly lean on an existing range or wood (60 %,
  was 22 %). Start zones keep a gentler mix (4-16 cells, 15 % small, 40 %
  leaning) and the old density so the start kit keeps its room. This is the
  generator half of xaj.32; the sprite forms of the ranges stay with xaj.32.
- **Room for rare big sites (bzc.95's leftovers).** Each wild zone keeps an
  open plaza (radius 3, one per 180 cells) clear of the ranges and rooms;
  the rule sites, the desert's and winter's sites, banks and other rows a
  zone holds once are placed before the common footprints and alone may use
  the plazas until then; one with no room in its zone tries the other wild
  zones; the keymaster's tents are set down before the single-cell fill and
  taken up again where no border gate wants them. The original desert seeds
  (S8, M12) hold every desert site again, and the Thunderstruck Pylon Yard is
  back on S maps. Border gates on S maps still need a gate site, which an S
  map rarely has (a follow-up).
- **Named maps were unchanged** by this bead: their configuration turned every
  part of it off (legacy clusters, no clusters of treasure, no clearings,
  ponds or plazas, no reordering). Bead bzc.102 gave the Ninefold Landfall
  the composition (section 6).

## 3. What the generator does

| Stage             | File                                         | What                                                                                                                                                                                                          |
| ----------------- | -------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Plazas            | `src/core/map/gen/fields.ts` `reservePlazas` | Before the borders: one open disc per wild zone (more in big zones), kept open.                                                                                                                               |
| Clusters          | `src/core/map/gen/clusters.ts`               | Larger, mostly attached masses; `startDensity`/`startShape` for start zones.                                                                                                                                  |
| Ponds             | `src/core/map/gen/fields.ts` `fillFields`    | After the clean-up: the widest clearing of a zone gets a pond, every way kept.                                                                                                                                |
| Treasure clusters | `src/core/map/gen/hoards.ts`                 | Before the costs: nooks cut into woods and ranges (2x2 rock and straight-edge rules kept) or walled with new wood; the guard's zone of control covers every cell a pickup can be taken from; nothing cut off. |
| Loot and guards   | `src/core/map/gen/objects.ts`                | Loot rolled, guards sized by the sum; clearings; rare sites first; tents reserved.                                                                                                                            |

Every number is in `DEFAULT_GEN_CONFIG` (`hoards`, `clearings`, `fields`,
`clusters`, `objects.reserveRare`); `LEGACY_CLUSTERS` keeps the old
clusters for the named maps.

## 4. Measurements

`node tests/map-metrics.ts` (seeds 1-10, default players; means). Passable,
obstacle and water are shares of all cells; "land passable" leaves the water
out. Masses are 8-connected groups of mountain and forest; small masses have
at most 8 cells. "Largest empty r" is the radius of the largest disc of open
ground with no object, obstacle or prop in it.

| Size |        | Passable % | Land passable % | Obstacle % | Water % | Visitable /100 | Masses | Small masses | Cells/mass | Largest empty r | Clusters | Clearings | Ponds |
| ---- | ------ | ---------- | --------------- | ---------- | ------- | -------------- | ------ | ------------ | ---------- | --------------- | -------- | --------- | ----- |
| S    | before | 52.0       | 53.3            | 45.6       | 2.4     | 21.2           | 16.7   | 8.4          | 35.0       | 2.5             | 0        | 0         | 0     |
| S    | after  | 51.3       | 52.6            | 46.2       | 2.6     | 21.1           | 13.3   | 4.6          | 48.9       | 2.3             | 1.7      | 0.3       | 0.2   |
| M    | before | 50.6       | 52.3            | 46.2       | 3.1     | 20.9           | 23.1   | 10.0         | 48.3       | 2.5             | 0        | 0         | 0     |
| M    | after  | 50.4       | 52.2            | 46.2       | 3.4     | 21.5           | 20.6   | 6.3          | 52.0       | 2.6             | 2.9      | 0.9       | 0.7   |
| L    | before | 49.9       | 50.8            | 48.3       | 1.8     | 22.7           | 43.3   | 15.3         | 57.8       | 2.5             | 0        | 0         | 0     |
| L    | after  | 50.9       | 52.0            | 46.9       | 2.1     | 23.4           | 39.1   | 13.1         | 61.9       | 2.8             | 9.5      | 1.9       | 1.8   |

Notes: the largest empty disc was already small (radius 2-3 cells) before:
by area no field was empty, the emptiness was in how things were spread.
The plazas keep a little more ground open on L maps. Generating a map takes
about 30 % longer (the cluster search floods the map per candidate).

## 5. Follow-ups

- Gate sites on S maps, so border gates and keymaster's tents appear there.
- The decorations' sand bias is weak on a crowded desert (M12's sand gets
  fewer decorations per cell than other ground); the test uses M19.
- Done in bead bzc.102: treasure clusters in start zones, placed alike for
  every start; more nooks for clusters.

## 6. Bead bzc.102: more clusters, the starts' own, the Ninefold Landfall

The user, again on the latest map (the Ninefold Landfall, which bzc.96 had
left on the old composition): "The latest map is still far too empty. In
homm you get clusters of resources guarded by a guardian. and artifacts.
sometimes more than one."

**More nooks** (`gen/hoards.ts`). Clusters were few (1.7, 2.9 and 9.5 a
map) because nooks ran out: about one wild zone in two found one. A guard
may now stand in a notch with walls at its sides as well as open floor (only
its front needs a way in), or be dug into the edge of a wood or range
itself; where the walls left standing would be untidy (a lone rock, a
corner-only join) the sides of its zone of control, then all of it, are
cut out of the edge, a small room with the guard at its mouth. Every loot
cell must be taken by a legal step from the guard or an open cell of its
zone of control, and a cut never opens a new way beside a pocket or a
corridor. The quick reach test looks at the open cells round a change (a
box of six cells; the whole map only when they do not join), so the search
can try many more sites in about the same time. Guards keep four cells
apart (was five), and the rates rose to 3.4, 2.6 and 3.8 clusters per 100
open cells (middle, neutral-town and Hold zones; were 2.2, 2 and 2.4).

**Richer treasure zones.** The middle zones and the Hold draw 3-4 resource
piles a cluster (2-4 elsewhere) and an artifact on 60 % (Hold 75 %) of them,
a second on 30 % (40 %), against 45 % and 25 % in the neutral towns' zones.

**The starts' own.** Every start gets one cluster of three resource piles
(two where one start has no nook for three; none where one has no nook at
all) between 0.8 and 1.4 days from its town (a wider ring if needed), with
no more than a few new walls, the same piles and the same guard for every
start. A cluster's things now stand in only for the zone's loose piles and
artifacts (the fill's chests, campfires and the rest stay).

**Named maps.** The Ninefold Landfall is generated with the composition
(`gen.composition`): its treasure clusters, clearings and ponds, on the
obstacle masses and passes of its authored base (the larger masses and the
plazas moved its passes and closed four of the ways between its starts),
with clusters but the starts' own two days or more (before roads) from
every start, so what a start reaches first stays as it was balanced. Its
edits were re-authored on that base: the Glove's pieces where they were,
the Pyramid and the Barrow, a gap beside a new pond and one quest gate gone
to keep the way from the west to the north, gold for the west and the
north, eight guarded sites gone round the northern start and seven Wonders
behind guards for the other two, eleven banks and four mines added. The
Keepers' Toll and the Hourglass Marches stay on the composition they were
drawn on: their key-and-gate valleys and Marvel clefts are drawn on exact
ground (a follow-up can re-author them the same way).

| Size |        | Land passable % | Visitable /100 | Clusters | Clearings | Ponds | ms (best of 3, seeds 1-10) |
| ---- | ------ | --------------- | -------------- | -------- | --------- | ----- | -------------------------- |
| S    | before | 52.6            | 21.1           | 1.7      | 0.3       | 0.2   | 26                         |
| S    | after  | 53.7            | 21.5           | 6.5      | 0.3       | 0.2   | 30                         |
| M    | before | 52.2            | 21.5           | 2.9      | 0.9       | 0.7   | 58                         |
| M    | after  | 52.9            | 22.0           | 9.8      | 0.9       | 0.7   | 57                         |
| L    | before | 52.0            | 23.4           | 9.5      | 1.9       | 1.8   | 168                        |
| L    | after  | 52.8            | 23.9           | 23.8     | 1.9       | 1.8   | 189                        |

Per zone (seeds 1-10, after): S 1.3 a neutral town's zone, 1.1 a middle
zone, 2.3 the Hold; M 1.9, 1.1 and 1.7; L 2.3, 2.1 and 3.2; and a start's
own on 9 S, 8 M and 10 L maps of 10.

The Ninefold Landfall: 25 clusters (3 the starts' own), 3 clearings and 2
ponds (none before); its fairness (`startFairness`, the named-map test's
bounds in brackets): nearest neutral town spread 0.44 days (< 0.75), mine
spreads wood 0.37, ore 0.28, gold 0.33, essence 0.56 (< 0.75), free loot
ratio 0.87 (> 0.85), free mines 1/1/1, sites ratio 0.76 (> 0.75), fights
ratio 0.87 (> 0.85), start-to-start 1.18 (< 1.2); before: 0.50, 0.22,
0.22, 0.14, 0.27, 0.96, 1/1/1, 0.79, 0.89, 1.17. Building it takes about
120 ms (was about 105).

## 7. Bead bzc.110: a way round every building; Mystery Bags

The user: "these buildings should be placed such that there is always a
path around them. they shouldn't obstruct passages (even if it would be
possible to pass by stepping on the shrine first). Stuff that you pick up
such as resources are exempt from this. they are allowed to be in the way",
and "there can be some special pickupable item that has a surprise artifact
in it but the usual artifact on adventure map should be fully visible."

**The rule** (`src/core/map/passages.ts`). A building is what the
pathfinder walks round (bead bzc.107): the entrance of a mine, dwelling,
site, bank or waystone that is not a pickup. Towns are destinations;
pickups, guards and gates may stand in a way. For every two open cells a
hero walks between with the entrances open, a walk exists that steps on no
building (pathfinder steps: eight ways, a diagonal barred only between two
walls; pickups count as taken). `findObstructions` also flags a building
reached only over another one. `tests/core/map/passages.test.ts` checks the
rule with the pathfinder's own `moveContext`, `isImpassableCell` and
`cutsCorner` on S 1-8, M 1-6, L 1-3 and every named map.

**Random maps** check it as each building is placed (`objects.waysRound`):
with its cells and every other entrance shut, the open cells that stepped
into its cells stay joined, in a window of two cells first and else over
the map (a search from every side at once that stops when the small side
runs out). An empty nook of up to three cells that only the building would
cut off, walled in and leaning on a wood or range, grows wood instead
(never a guard's cell, road, corridor or plaza). A single-cell building of
the fill with no such place tries a resource pile in its stead.

**Named maps** keep their bases (the edits name objects by place) and are
repaired after the edits (`keepWaysRound`), least change first: empty dead
ends behind a building grow wood; buildings move a few cells aside (same
ground, zone and stretch between guards and gates, held by their guard,
never a new footprint on a way between starts or within three days of a
start, as near each start as before where it can); a building trades
places with a pickup next to it where the pickup seals no way; a run of up
to three wood or rock cells opens a way round (never past a guard outside
its zone, a gate or a range); last, a move farther, leaving its guard
behind if it must (never a mine). The Keepers' Toll's oasis by the western
ore pit had no room in the home valley and is removed by an edit. The
known cases are gone: the Ninefold's corridor wells and banks, and its
quest gate (gates may close a way by design; the start-to-start ratio
stays 1.18, inside 1.2).

**Mystery Bags** (`objects.mystery`): a quarter of the loose Trinkets and
Wonders, half of those in treasure clusters and pockets, lie in a bag of the
same grade (`mysteryItem`, same cell and value, its guard holds the bag);
the rest, and every Marvel piece, consumable and strange thing, lie in full
view. Quests never name a bag or its artifact. The named maps have none.

| Size |        | Buildings in a way / map | Visitable /100 | Land passable % | Clusters | Bags | Loose artifacts | ms  |
| ---- | ------ | ------------------------ | -------------- | --------------- | -------- | ---- | --------------- | --- |
| S    | before | 36.9                     | 21.4           | 53.5            | 6.5      | 0    | 8.6             | 28  |
| S    | after  | 0                        | 20.5           | 53.3            | 6.5      | 1.6  | 6.6             | 30  |
| M    | before | 62.1                     | 21.9           | 53.0            | 10.6     | 0    | 11.7            | 52  |
| M    | after  | 0                        | 21.2           | 52.8            | 10.6     | 2.7  | 8.6             | 53  |
| L    | before | 163.8                    | 23.7           | 52.5            | 22.6     | 0    | 27.2            | 168 |
| L    | after  | 0                        | 23.0           | 52.3            | 22.6     | 5.4  | 21.9            | 175 |

Seeds 1-10, default players, means; ms best of five on a loaded machine.
The rule costs about 3 % of the visitable objects (narrow valleys hold
fewer sites). Named maps, buildings in a way before and after: the Keepers'
Toll 59 and 0, the Hourglass Marches 108 and 0, the Ninefold Landfall 131
and 0; building them takes about 55, 140 and 180 ms (were 36, 89 and 120:
the repair runs about 20, 47 and 60 ms). Their fairness stays inside the
named-map test's bounds (the Ninefold: sites ratio 0.76, fights 0.86,
start-to-start 1.18).

## 8. Bead bzc.129: the Cartographer's Folly, a terrain showcase

The user: "add another map to showcase all the terrain types". The
Cartographer's Folly (`cartographers-folly`, 72x72: Large then, Medium since
bead bzc.147; two players: the Realm in the north-eastern jungle, the Goblin
Horde in the south-western meadows) shows every ground: grass, steppe, jungle, badlands, wasteland,
snow, volcanic, sand, frosting, swamp and water (a sea on the northern
shore, the desert's twin oasis lakes and ponds), each landscape one region
of 200 cells or more with its own decorations and sites.

**Today's generator** (`gen.current`). The older named maps keep the
configuration they were authored on (`NAMED_CONFIG`: legacy clusters, no
plazas, no Mystery Bags, no lava, candy or swamp sites). This map is drawn on
the generator's defaults: larger masses, plazas, rare sites first, a way
round every building, Mystery Bags and every landscape's sites, with one zone
of each landscape forced (`landscapes`) and only these on top:

- `middleZones: 13`: five landscapes never border each other (sand beside
  snow reads as a mistake), so they need many wild zones; on the default 8-9
  of a two-player 72x72 map no seed of 1500 placed all five.
- `townsBesideStarts` (the generator's new `zones.townsBesideStarts`, off on
  random maps, which draw as before; on since bead bzc.147 for the random
  Large and Extra Large maps): each start first gets a neutral town in
  the largest middle zone connected to it. The generator puts towns in the
  deepest zones, four or more days from either start on a two-player 72x72
  map, where the named-map fairness test wants one within two days.
- `secondaryShare: [0.14, 0.2]` (was 0.22-0.34): each landscape keeps more of
  its own ground (snow 211 to 236 cells, sand 219 to 255, lava 212 to 259).

Seed 2853 was picked from about 1200 that place all five landscapes, for its
spread (a ring of landscapes round the badlands and the Hold, the sea in the
north) and fairness. Its edits name the neutral towns (Treacle Hollow of the
Candy Kingdom by the sugar meadow, Margin's End of the Restless beside the
Realm, Compass Rose of the Realm beside the Horde), put a guarded Mystery Bag
in the sugar meadow's bare middle, an event beside each start's road and a
guarded one at the Hold, seven signs (each start's road and each wild land's
way in), and a guarded Umbrella of State for the Horde's start (it reached
71200 fight value within two days against 58800 for the Realm's).

Fairness (`startFairness`; the named-map test's bounds in brackets): nearest
neutral town 1.05 and 1.27 days (< 2, spread 0.21 < 0.75); mine spreads wood
0.38, ore 0.11, gold 0.43, essence 0.01 (< 0.75); free loot ratio 0.95
(> 0.85); free mines 2 and 2; sites ratio 0.97 (> 0.75); fights ratio 0.89
(> 0.85); start to start 6.4 days. 19 treasure clusters (each start's own
alike), 7 clearings, 2 ponds, 9 Mystery Bags, 34 artifacts, 38 banks, 188
guards, 74 object types.

## 9. Bead bzc.147: the Heroes map sizes

The user: "let's go with homm map sizes. 72x72 is medium. 108x108 is large."

| Size | Side | Setup                         | Players (setup) | Middle zones (2 / 3 / 4 players) | Neutral towns | Loops | Lakes | Landscape chance (most zones) |
| ---- | ---- | ----------------------------- | --------------- | -------------------------------- | ------------- | ----- | ----- | ----------------------------- |
| S    | 36   | Small 36x36                   | 2-3             | 2 / 1-2 / 1                      | 1             | 1     | 0-1   | 0.3-0.45 (1)                  |
| SM   | 48   | not offered (Small+ 48x48)    | -               | 4 / 4 / 3-4                      | 1-2           | 1-2   | 1-2   | 0.4-0.55 (1)                  |
| M    | 72   | Medium 72x72 (the default)    | 2-4             | 8-9 / 8 / 7-8                    | 2-3           | 3-4   | 1-3   | 0.5-0.65 (1-2)                |
| L    | 108  | Large 108x108                 | 2-4             | 20-22 / 19-21 / 18-20            | 4-6           | 7-9   | 3-5   | 0.65-0.8 (2-3)                |
| XL   | 144  | not offered yet (Extra Large) | -               | 36-39 / 35-38 / 34-37            | 7-10          | 12-15 | 5-8   | 0.75-0.9 (2-4)                |

**Sizes and names.** SM and M are the medium (48) and large (72) maps of
before, number for number: a seed makes at M the map it made at L before,
and The Keepers' Toll (48x48, "Small+ 48x48" in the map list) and the three
72x72 named maps (now Medium) are byte for byte as they were. The game has
at most four players, so no size takes more; Small takes two or three (four
starts on 36x36 leave one middle zone between them). The setup screen opens
on Medium; a size button clamps the players to its range.

**Tuning.** L and XL keep Medium's zone size (about 400-450 cells a zone,
a start zone a little larger) and add zones, so a bigger map is more of the
same land, not the same land stretched: the density floors, treasure-cluster
rates (per 100 open cells), room sizes, guard values and contents by tier
(a zone's tier is capped at 3, so the deeper zones of L and XL hold the
richest tier's prizes and guards, as the far zones of M do) and the start
kit are per zone or per cell and need no change. What counts per map grows
with it: neutral towns, loops between middle zones, lakes, the landscapes
(volcanic, winter, desert, candy and swamp: higher chance and more zones),
one-way waystones (M 3, L 4, XL 6), Drill Yards (L 2-3, XL 3-4) and the
rule-placed objects (`objects.rules`: obelisks 8 / 10 / 12 on M / L / XL,
buried caches 6 / 9 / 12, pylons 5 / 8 / 11, two-way waystone pairs 3 / 4 / 4,
border gates 2 / 3 / 4, the Keepers' Vault on every map from SM up), and the
desert's second Sunken Tomb (`terrain.desert.secondTomb`, M and up; the
sizes that were hard-coded in the generator are configuration now). On L
and XL each start first gets a neutral town in a middle zone beside it
(`zones.townsBesideStarts`, by size): with twenty or more wild zones the
deepest are seven days or more from a start, and the nearest neutral town
was 4.5-7.3 days on two-player Large maps without it (1.1-3.9 with it).
Fairness, reachability, passes and the road rules are the generator's own
and hold unchanged: the maze tests run Large maps (two and four players)
through every check, and a test checks L and XL for validity, zone and town
counts, starts that reach each other and a neutral town in reach.

Composition holds across the sizes (`node tests/map-metrics.ts`, default
players, means of seeds 1-5, XL 1-3):

| Size | Land passable % | Water % | Visitable /100 | Masses | Cells/mass | Largest empty r | Clusters | Clearings | Ponds |
| ---- | --------------- | ------- | -------------- | ------ | ---------- | --------------- | -------- | --------- | ----- |
| S    | 53.1            | 3.1     | 21.0           | 13.6   | 50.7       | 2.2             | 7.2      | 0.4       | 0.4   |
| M    | 51.4            | 2.2     | 22.8           | 34.8   | 70.6       | 2.6             | 21.2     | 2.6       | 1.4   |
| L    | 52.1            | 2.2     | 22.7           | 64.0   | 83.9       | 2.7             | 61.8     | 9.8       | 5.2   |
| XL   | 51.3            | 2.4     | 23.2           | 93.0   | 105.3      | 2.8             | 123.3    | 21.3      | 9.7   |

**Measured** (single-threaded Node, a busy machine: load 14-28 on 10 cores,
so wall times are inflated; CPU medians of `npm run perf`):

| Size | Generate (CPU) | Terrain plan (CPU) | Objects   | Neutral stacks | Towns | Start to start, 2 players (days) | Save at day 1 (chars) |
| ---- | -------------- | ------------------ | --------- | -------------- | ----- | -------------------------------- | --------------------- |
| M    | 0.75 s         | 0.9 s              | 770       | 166            | 8     | 5-7.5                            | 0.60 M                |
| L    | 2.1 s          | 2.1 s              | 1720-1880 | 420-505        | 8-11  | 10-13.5                          | 1.38 M                |
| XL   | 5.4 s          | 4.7 s              | 3180-3300 | 780-890        | 12-15 | 12-27                            | 2.41 M                |

In the browser (muted headless Chrome, 1440x900, the same busy machine): a
new four-player game from the setup screen to its first frame took 4.3 s on
Medium, 4.8-6.0 s on Large and 8.1-8.5 s on Extra Large; the map renderer
builds an 8x8-cell chunk in about 60-70 ms whatever the size (chunks are
built as the view meets them and cached), a one-cell pan step draws in under
1 ms over built chunks, the minimap fits any size into its frame (Extra
Large at about 1.75 px a cell) and the JavaScript heap was about 120 MB on
Medium, 180-220 MB on Large and 260-540 MB on Extra Large. The adventure
AI's first turn (player 0, day 1, four players) took 1.7 s on Medium (cold),
0.6 s on Large and 1.3 s on Extra Large, at most 0.2-0.3 s for one decision:
its searches are bounded by days of movement, not by the map.

**Extra Large is generated, not offered** (`?size=XL` in the address still
starts one). Its save starts at about 2.4 million characters, near the
localStorage quota of some browsers (Safari keeps about 2.5 million), and
saving fails silently past it; a new game takes about twice Large's time;
and its two-player starts can be 27 days apart and a start's nearest neutral
town 7 days off (seed 3, four players). A follow-up can compact the save
(the explored flags and cells) and tune XL's start spacing, then offer it.

## 10. Bead bzc.161: the Saltglass Isles, the naval showcase

The fifth named map (`saltglass-isles`, Medium, two players: the Realm
north-west, the Candy Kingdom south-east) is drawn on today's generator with
Water Islands (seed 3174) and edited as [NAVAL.md](NAVAL.md) section 9 asks;
section 23 there lists what is on it, the calls and its fairness numbers. A
`current` named map may now ask for water (`gen.water`), and its edits may
repaint the sea (`terrain`) and place sea objects and sea guards. The other
named maps set none of this and build byte for byte as before.

## 11. Bead bzc.181: stronger guards, bottlenecks, more stuff

The user: "after 3 weeks I was able to beat any guardian despite the fact
that i only had the first 3 tiers", "increase the amount of stuff on the map.
e.g. loose resource piles", "the maps are way, too empty. There are big areas
with little in them" (with a Heroes II map as the reference), "there should be
more of them [guardians] and they should be placed at most bottlenecks", and
"a group of resources, artifacts, other pickupables grouped in a tight cluster
and guarded by a single strong guardian".

### 11.1 Guard classes

Guards below every class are as before (GAME_DESIGN 8.3: 0.75 of the prize,
by ring). Exempt from the classes: start zones, the start kit, the starts' own
clusters, each start's first strait, and on a named map everything within two
days of a start (its balance as authored).

A guard of a class is raised to the class's strength and to its creature
tiers, never weakened (`src/data/guardClasses.ts`, `gen/fortify.ts`).
Strength is in **recruit weeks**: the mean fight value a playable town's
tiers 1-3 recruit in one week, read from the creature data (about 3470 today),
so the classes keep their meaning through a creature rebalance. Each class is
a requirement of strength and tiers; one function (`raiseStack`) turns it into
a creature and count, which is where bead bzc.184 can choose the creature.

| Guard class | What it holds (prize value)                                               | Before (fight value) | Now (ring 2)                   | Tiers | Who takes it                                        |
| ----------- | ------------------------------------------------------------------------- | -------------------- | ------------------------------ | ----- | --------------------------------------------------- |
| own, basic  | Start areas; under 3500: wood and ore mines, piles, chests, Trinkets      | 500-4500             | unchanged                      | any   | Week 1, tiers 1-3                                   |
| bottleneck  | A way through with nothing behind it (new), by ring                       | -                    | about 550 / 1200 / 2500 / 4200 | any   | Week 1 at home, week 2-3 farther                    |
| rich        | 3500-4999: Essence Springs away from home, rich clusters, tier 4 outposts | 2600-4700            | 3 weeks, about 9,700           | 3-4   | Week 2 tiers 1-3 with losses; week 3 easily         |
| valuable    | 5000-6999: gold mines away from home, a lone Wonder or Marvel piece       | 3800-7000            | 4.5 weeks, about 14,500        | 4-5   | Week 3 tiers 1-3 with small losses; week 2 hardly   |
| strong      | 7000-9999: a Wonder with resources, smaller clearings                     | 5300-9800            | 8 weeks, about 25,800          | 4-6   | Developed army from week 4; tiers 1-3 at week 3 no  |
| great       | 10,000-14,999: two artifacts together, most clearings                     | 7500-15,600          | 9.5 weeks, about 30,600        | 5-6   | Developed army in weeks 4-5                         |
| legendary   | 15,000 and more: Marvels, the richest clearings                           | 11,000 and more      | 10.5 weeks, about 34,000       | 5-6   | Developed army from week 5 (week 4 with heavy loss) |

Since then: the Legendary class is 23 recruit weeks of tier 6 (beads
bzc.244 and bzc.252, BALANCE.md 16 and 18), and bead bzc.250 measured the
middle classes against week 2-5 armies and raised rich to 3.8 weeks (about
13,200 at ring 2), valuable to 5.8 (about 20,100) and great to 12 (about
41,600); strong stays at 8 (BALANCE.md 19). Each is meant for a week: rich
week 2, valuable week 3, strong week 4, great week 5. Bead bzc.261 raised
them a week further (BALANCE.md 21): rich 5.6 weeks (about 19,400 at ring
2), valuable 8 (27,700), strong 11 (38,100), great 16 (55,500), legendary
32 (111,000); the army of a class's week is mauled by it and the next
week's takes it losing 20-35%. Passes and banks rose by 30%.

The ring factor on a class is 0.9, 0.95, 1, 1.1 (rings 0-3), and a guard
keeps its own jitter. A prize guard whose zone of control also shuts the way
to six or more other objects is raised no further than rich, so it never walls
a land off. A site's own watch (a Haunted Mine's Sextons) and a named map's
hand-drawn guards keep their creatures and only grow (hand-drawn ones to 2.5
times at most).

| Passes and straits (value of what they open) | Before      | Now                        |
| -------------------------------------------- | ----------- | -------------------------- |
| Out of a start (1800)                        | about 1100  | unchanged                  |
| Second ring (4000)                           | 2600-4700   | 2 weeks, about 6,400 T3-4  |
| Deep zones (7000)                            | 5500-8500   | 4 weeks, about 13,000 T4-5 |
| The Hold's zone (14,000)                     | 9300-15,600 | 8 weeks, about 25,800 T5-6 |

| Banks (the guard inside) | Before | Now                     |
| ------------------------ | ------ | ----------------------- |
| Small (2500)             | 1500   | unchanged               |
| Medium (6500)            | 3900   | 3 weeks, about 9,700    |
| Large, the Pyramid       | 9000   | 8 weeks, about 25,800   |
| Keepers' Vault, the Deep | 9600   | 9.5 weeks, about 30,600 |

A raised bank is led by a champion of a higher tier in its theme (a Prize
Pumpkin in the Greenhouse, a Late King in the Pyramid). Neutral towns'
garrisons are 1.4 times as large (open starts and the Hold unchanged).

**Neutrals do not grow over time.** The classes already set the timing; weekly
growth would compound them, change the rules and saves, and make the computer
heroes' expansion harder. A follow-up can add it if late guards prove easy.

**Fights checked** (focused battle resolutions, not games: a hero with the
starting army and the given recruits against one guard deployed as the game
does, both sides played by the battle AI, 10 battles a cell over the five
factions). "Tiers 1-3" is three weeks of tiers 1-3 and a level 9 hero; "1.2x"
a fifth more troops and a Wonder; "developed" recruits every tier. Share won
(share of fight value lost in the wins):

| Guard (fight value)       | Tiers 1-3, week 2 | Tiers 1-3, week 3 | Week 3, 1.2x | Developed, week 4 | Week 5    |
| ------------------------- | ----------------- | ----------------- | ------------ | ----------------- | --------- |
| 21 Lagoon Lurkers (9,800) | 100% (12%)        | 100% (2%)         | -            | -                 | -         |
| 16 Tin Titans (14,400)    | 70% (47%)         | 100% (14%)        | -            | -                 | -         |
| 30 Rime Walruses (26,000) | -                 | 20% (56%)         | 50% (39%)    | 100% (20%)        | -         |
| 64 Sextons (25,700)       | -                 | 40% (63%)         | -            | -                 | -         |
| 34 Tin Titans (30,500)    | -                 | 10% (62%)         | 20% (30%)    | 90% (31%)         | -         |
| 20 Beanstalk (34,100)     | -                 | 10% (84%)         | -            | 80% (48%)         | 90% (15%) |

Armies (fight value, means): week 2 8,200; week 3 11,400 (1.2x 13,300);
week 4 21,500; week 5 31,000. A player may play better than the battle AI.

### 11.2 Furnishing (`gen/litter.ts`)

A last pass over the finished map (named maps: after their edits), from its
own random streams; it moves and renames nothing (the first fights alone may
clear a few cells of a wood or range, plant a few trees, and shift a random
map's loose pile a few cells).

1. **Bottlenecks** (`src/core/map/chokepoints.ts`: a cell with walls within
   two cells on both sides whose guard's zone of control splits the open
   ground round it). Most are given a guard. A dead end behind one, more than
   two days from every start, is filled with a tight cluster (3-6 things:
   piles, a chest, often an artifact) behind that one guard, raised to its
   class. A way through gets a guard by ring (`choke: true`, no class). Left
   open: those in a town's yard, and those whose guard would take a mine or
   loose pickup from a start's first two days.
2. **First fights** (beads bzc.321.5 and bzc.325.4, section 20): three small
   guards in sight of every start, over gold, a chest and a trinket.
3. **Loose things:** five piles for every start within two days (the same
   list), then by the mines (1-2), beside the roads and in nooks (1.2 per 100
   open cells each), chests and campfires (0.4). Each is worth less than its
   zone's free value, so it lies unguarded.
4. **Empty patches:** an 8x8 square with 40 open cells has three things, a
   10x10 with 60 has five, where a pickup can stand.

Also: half the wild treasure clusters hold a chest or a campfire, and passable
decorations are doubled (0.14 of the open land, groups two cells apart).

**Terrain composition is unchanged.** Smaller rooms and masses were tried and
dropped: they cost sites their room (a volcanic zone lost its forge, a start
its kit item) and cut the clusters per zone.

### 11.3 Measurements

**Against the reference.** By count our maps were already denser than the
Heroes II map. Six 20x20 crops of it, counted by eye, hold about 17-25
non-monster things and 3-8 guards each, about 6-9 things and 2-3 guards per
100 passable tiles. What makes it look full is large sprites, decoration and
broken-up terrain, and no patch without something.

| Per 100 passable land cells | Things        | Guards            | Decorations | 10x10 windows with 5 things or fewer |
| --------------------------- | ------------- | ----------------- | ----------- | ------------------------------------ |
| Reference (by eye)          | 6-9           | 2-3               | many        | -                                    |
| S before / now              | 20.0 / 21.8   | 5.2 / 5.7         | 6.3 / 10.0  | 9.1 % / 2.1 %                        |
| M before / now              | 22.6 / 24.1   | 6.0 / 6.7         | 5.7 / 9.2   | 4.0 % / 0.7 %                        |
| L before / now              | 22.8 / 24.3   | 7.2 / 8.0         | 5.6 / 8.9   | 1.7 % / 0.4 %                        |
| M Coast before / now        | 21.4 / 22.8   | 6.2 / 6.7         | 5.9 / 9.4   | 5.5 % / 1.1 %                        |
| M Islands before / now      | 15.7 / 17.6   | 3.7 / 4.1         | 6.8 / 11.3  | 23.7 % / 11.5 %                      |
| Named maps before / now     | 20-25 / 22-26 | 4.6-7.2 / 5.1-7.8 | 5-7 / 9-10  | 0.2-8.6 % / 0-0.9 %                  |

| Means of seeds 1-8                             | S before / now | M before / now | L before / now |
| ---------------------------------------------- | -------------- | -------------- | -------------- |
| Resource piles                                 | 39.5 / 48.8    | 124.5 / 151.0  | 268.0 / 317.8  |
| Chests                                         | 2.4 / 3.8      | 12.3 / 18.9    | 29.3 / 52.4    |
| Campfires and scrolls                          | 5.5 / 7.1      | 33.3 / 38.8    | 83.5 / 103.1   |
| Loose artifacts and bags                       | 8.5 / 8.5      | 27.1 / 27.9    | 71.5 / 74.0    |
| Unguarded piles, chests, campfires (seeds 1-6) | 25.8 / 38.3    | 82.5 / 120.8   | 140.0 / 227.5  |
| Neutral stacks                                 | 34.5 / 37.9    | 164.9 / 183.5  | 433.1 / 476.3  |
| Bottlenecks guarded (seeds 1-6)                | 63 % / 81 %    | 67 % / 89 %    | 72 % / 94 %    |

Bottlenecks away from towns: 90, 94 and 96 % now (72-74 % before); named maps
76-93 %. A new four-player game state is about 0.60 M characters on Medium
and 1.38 M on Large (0.59 M and 1.34 M before, +3 %).

**Follow-ups:** Islands stay the sparsest (their shores take no pickup, so
landings stay open); more and larger decoration art; terrain ribbons; neutral
growth.

**Looking full (bead bzc.194, render only).** The pickups were redrawn about
twice as wide (0.6-0.75 of a cell, [map-objects](../art/classes/map-objects.md))
and the renderer strews larger non-blocking scenery over the open ground
([decorations, "Scenery"](../art/classes/decorations.md)). Map data,
generation and rules are unchanged.

## 12. Bead bzc.184: guards drawn from every creature

The user: "the guardians should be more diverse. any type of creature in the
game is eligible. And on predefined, not random maps, the map should specify
the tier and count of a creature guardian and which exact creature it is
should be randomly chosen at map creation. Some guardians can be defined
precisely if that makes sense thematically but most should be random in this
way."

### 12.1 The draw

Generation places and sizes guards as before (the stray roster); a last step
(`src/core/map/guard-roll.ts`, pool in `src/data/guardPool.ts`) decides the
creature. It moves nothing and has its own random streams, so layouts and the
named maps' bases are unchanged. The pool is read from the creature data.

- **Eligible:** every creature of the guard's tier (the five factions, the
  Lost World, strays, monsters and sea creatures). On the sea: swimmers that
  do not shoot, and the Corsairs. On land: every creature but those that live
  only at sea, the swimming sea guardians (Jellyfish, Drowned Sailors, Giant
  Crabs, Sirens, Hammerheads, Sea Serpents, Krakens; bead
  `border_marches-bzc.251`: no Kraken guards a mine in the hills); the
  Corsairs and the swimming strays (Bog Leech, Deep-Sea Diver, Lagoon Lurker)
  guard land too. A tier's reference fight value is still its median over
  every creature. Summons are not creatures of the map.
- **Spread:** each faction's creatures weigh 1 together and the neutrals 2,
  whatever their number; a stray on its home ground counts double among the
  neutrals. (Bead bzc.261 replaced the spread and the tolerances below with
  an even draw by tier and strength: 12.3.)
- **Start areas** (the starts' own guards, and all within one day of a
  start, a near neutral town's garrison included): only "tame" creatures. They
  do not fly or deny retaliation, have Speed 7 or less and at most 4 shots,
  and cast only from tier 4 on. Bead `border_marches-bzc.264` loosened this
  (section 20.4; before, bead `border_marches-bzc.190`: Speed 6, no shots, no
  casters, no first strike). Equal starts meet equal guards (12.3).
- **Shooting stacks** are three quarters of the count their strength asks
  for (CREATURES_V3 3.6, bead `border_marches-bzc.190`), in every drawn
  guard: monsters, Landfall Wrecks and sealed boxes, and neutral garrisons.
  The draw itself is unchanged. Fixed stacks (12.2) keep their counts. The
  class strengths of 11.1 and the fairness measure count a shooting stack at
  its strength before the thinning (`guardStrength`).
- Neutral guards have no faction trait (Shield Wall, Sticky and so on are for
  natives); their own abilities apply.

**Random maps:** a guard keeps its tier and its fight value; the count is
scaled to the creature drawn (within 15 %). The draw is part of the map, from
its seed.

**Named maps:** every guard is stated as a tier and a count, and a new game
rolls the creature from the new game's seed (the setup's seed; the preview
poster shows the roll of the map's own). A count is in creatures of the
tier's median fight value (tier 3: about 200). The stated count is kept when
the creature drawn is within 20 % of that (10 % in a start area); beyond it
the count is adjusted to the near edge, because creatures of one tier differ
by up to 2 times. A guard that was sized by its prize stays between 0.45 and
1.3 times the prize. Hand edits write `tier` and `count`; generated guards
are stated from what the generator and the classes placed. The map's
fingerprint pins the statement, not the roll; a save holds the rolled map.

### 12.2 Fixed guards

| Guard                                                                 | Stays                           |
| --------------------------------------------------------------------- | ------------------------------- |
| A site's own watch (Haunted Mine, Pirate Cove, Walrus Rookery)        | its keepers                     |
| The strait into the Hold's waters                                     | Krakens                         |
| Banks other than a Landfall Wreck or sealed box, and bank champions   | as the site has them            |
| The Warlord's Hold                                                    | its garrison                    |
| Banks, events and boxes a named map's edits drew                      | as drawn (Keeper sentries etc.) |
| Keepers' Toll: the Hold's two passes and the Marvel cleft             | Tin Titans                      |
| Hourglass Marches: over the Pinch of Sand                             | Beanstalk Giants                |
| Ninefold Landfall: over the Odd Cufflink                              | T-Rexes (the tyrant lizards)    |
| Cartographer's Folly: on the candy Mystery Bag                        | Gummy Bears                     |
| Saltglass Isles: the Hold's strait, Pirate Cove and Fishing Village   | Krakens; Corsairs               |
| Saltglass Isles: Siren Grotto, Walrus Rookery, the three wreck guards | Sirens, Walruses, sailors       |

Neutral towns' garrisons are drawn like other guards. Huts, lodges, castaways
and joiners are not guards and keep their creatures.

CREATURES_V3 3.6 wished that no neutral guard denies retaliation. Since any
creature may guard, some outside start areas do (Late King, Taffy Wrangler,
T-Rex) and some strike first (Notary, Lagoon Lurker).

### 12.3 Bead bzc.261: a random creature of a tier and strength

The user: "the types of guardians are also not diverse enough. there is
suspicious amount of repetiition in guardians. as if you were choosing
them by hand. if you set the guardian to be a random creature and only
specify the tier and strength then it would come out more diverse."

A guard is now its tier and its strength, nothing more
(`src/core/map/guard-roll.ts` `fitGuard`, `src/data/guardPool.ts`
`guardWeights`). It replaces 12.1's spread and tolerances:

- **The draw is even** over every creature of the tier that can stand
  there (land or sea as in 12.1; a start area only tame ones). No faction
  weighting; a stray at home on the guard's ground weighs 1.5 (2 before).
- **No closeness pool.** The draw no longer keeps to the creatures whose
  stack lands within 15% of the strength (20% for a named map's stated
  count, 10% in a start area), and a creature is no longer passed over for
  needing more than 60 of itself. The count is the strength over the
  creature's fight value (a shooter's three quarters of it, as before).
  Only a creature whose stack cannot come within 30% of the strength is
  left out (`COUNT_SLACK`): that is only ever a guard of one or two of it,
  so no lone T-Rex (3880) stands where one Orc Warboss (2092) was meant.
  The 60-creature cap stays where it was: a toughened guard past 60 of its
  tier's reference creature moves up a tier before the draw (BALANCE.md
  16.2).
- **Map-wide variety.** A creature drawn for a guard weighs less for every
  later guard of the map: its weight over one plus the guards it already
  holds on the map. So a map shows a tier's roster before it repeats one.
  The draw stays deterministic from the map's (or the new game's) seed.
- **Fair starts, without one creature everywhere.** Equal start-area
  guards drew the same creature by key (tier, strength); with every guard
  on a floor (BALANCE.md 16) most of a start's guards are equal, so one
  creature stood at every start's every loot pile. Now the k-th start-area
  guard of a tier and strength by one start draws what the k-th such guard
  by every other start draws: equal starts meet equal guards, and one
  start's equal guards differ. A named map's stated start-area guard names
  its start (`home` in its statement).
- **No creature twice side by side** (bead bzc.321.5, section 20.3): the draw
  now also keeps a creature off the guards within 12 cells of one it holds.
- **Named maps** state tier and count as before (a count in creatures of
  the tier's median), and the roll draws the same way: `siteGuards`' nine
  tier 2 creatures, every edit's stated guard and every generated one.

Measured on every named map (the preview's roll) and five random maps a
size (seeds 1-5, Water Coast), counting every monster on the map (a
site's own watch and the starts' own included):

```text
node tests/sim/run.mjs ./tests/sim/guard-variety.ts --tiers
```

"Before" is main; "draw" is this bead's draw at main's strengths; "now"
adds BALANCE.md 21's stronger guards, which move many guards up a tier
(more than 60 of their tier). Distinct creatures and the most common
creature's share of the guards (mean, and the worst map):

| Maps (guards a map)     | Distinct: before, draw, now | Top share: before | Draw              | Now                |
| ----------------------- | --------------------------- | ----------------- | ----------------- | ------------------ |
| S (36)                  | 21.2, 21.8, 22.2            | 17% (20%)         | 14% (20%)         | 10% (13%)          |
| SM (65)                 | 26.8, 31.2, 31.8            | 14% (17%)         | 14% (16%)         | 10% (11%)          |
| M (165)                 | 42.0, 44.4, 41.6            | 13% (16%)         | 10% (12%)         | 7% (9%)            |
| L (420)                 | 51.8, 54.2, 47.8            | 6% (8%)           | 5% (7%)           | 6% (6%)            |
| XL (826)                | 56.8, 57.6, 51.4            | 5% (6%)           | 4% (4%)           | 6% (7%)            |
| The Keepers' Toll (86)  | 34, 36, 34                  | 8% Deep-Sea Diver | 7% Bog Leech      | 9% Fire-Eater      |
| Hourglass Marches (201) | 43, 44, 44                  | 13% Loan Shark    | 9% Ghoul          | 6% Fire-Eater      |
| Ninefold Landfall (219) | 38, 42, 40                  | 16% Loan Shark    | 10% Ghoul         | 6% Deep-Sea Diver  |
| Cartographer's Folly    | 44, 49, 46                  | 9% Ghoul          | 5% Loan Shark     | 7% Sexton          |
| Saltglass Isles (107)   | 36, 40, 37                  | 8% Ghoul          | 8% Deep-Sea Diver | 10% Deep-Sea Diver |
| Tenfold Shore (299)     | 49, 54, 46                  | 11% Loan Shark    | 7% Bog Leech      | 6% Groundskeeper   |
| Quartered Crown (233)   | 46, 46, 45                  | 12% Ghoul         | 9% Ghoul          | 6% Deep-Sea Diver  |

Per tier, the creatures that may guard it (land or sea, outside start
areas) and how many of them stand on a map, mean of five:

| Tier (may guard) | S before, now | M before, now | L before, now | XL before, now |
| ---------------- | ------------- | ------------- | ------------- | -------------- |
| 1 (12)           | 2.2, 0.8      | 3.8, 2.2      | 4.0, 2.4      | 5.6, 2.6       |
| 2 (12)           | 6.0, 3.6      | 10.8, 7.0     | 11.6, 7.6     | 11.6, 8.0      |
| 3 (14)           | 7.6, 8.6      | 12.2, 14.0    | 13.8, 14.0    | 13.8, 14.0     |
| 4 (11)           | 2.2, 6.0      | 8.2, 10.4     | 10.4, 11.0    | 10.6, 11.0     |
| 5 (10)           | 2.6, 2.6      | 5.6, 6.8      | 9.0, 9.0      | 9.0, 9.0       |
| 6 (8)            | 0.6, 0.6      | 1.4, 1.2      | 3.0, 3.8      | 6.2, 6.8       |

Every tier a large map uses much shows all or nearly all of its roster
now (tiers 3-5 on every L and XL map: 14 of 14, 11 of 11, 9 of 10); tiers
1 and 2 hold few guards since the guards grew (an L map's tier 1 has 1-8
guards, its tier 2 23-36, most of them in start areas or at sea), and
tier 6 few on L maps (4-6). The repetition was the
starts' areas: their guards are mostly equal (on their floors), drew the
same creature, and draw only from the tame roster. The draw alone brought
the top share from 13-17% to 10-14% on S to M maps and from 8-16% to
5-10% on the named maps; with the stronger guards it is 6-10% (13% on
one S map).

What is still over the 8% asked, and why:

- **The tame rosters are short.** A start area draws only tame creatures
  (12.1, bead bzc.190; kept for fairness): tier 2 has three (Ghoul, Bog
  Leech, Loan Shark), tier 4 two (Troll, Fire-Eater), tier 3 at sea one
  (the Deep-Sea Diver). On S and SM maps the starts' areas are most of
  the map, so a tame creature holds 10-13%; the Keepers' Toll's Fire-Eater
  (9%) and the Saltglass Isles' Deep-Sea Diver (10%) are the same. A
  longer tame roster (or a looser tame rule) would take them under 8%;
  that is a follow-up, not this bead's call.
- **A site's own watch** keeps its creature (12.2): the Haunted Mines'
  Sextons are the most common creature of every L and XL map but one
  (5-7%).

## 13. Bead bzc.186: broad biomes

The user: "the biome patches on all the maps are a bit too small and jagged.
Make them a bit bigger. or at least avoid these small patches of one terrain
in another".

**Why they were small and jagged.** Every zone has a secondary ground over
22-34 % of it in patches from 7-cell noise, and a patch only had to be 6 cells.
Zone borders carry a fine warp (3 cells) and the wobble pass adds 2-cell
tongues to any straight ground edge; the renderer's brush cut them by up to
15 px more.

**The settling (`gen/settle.ts`, `terrain.settle`).** The last step on the
ground, before furnishing and decorations (named maps: after their edits,
before the guards rise). It changes only which ground a land cell has: no
water, obstacle, road or object moves, so layouts and named bases are as they
were.

1. Every cell takes the ground with the most weight round it (Gaussian,
   `sigma` 1.6 cells), the vote read up to `bend` (2) cells aside by a slow
   noise so long borders curve.
2. A 4-connected region of one ground under `minPatch` (50) cells that
   touches another ground joins the neighbour it shares most edges with. Only
   an islet of one ground may be smaller.

A biome's sites keep their biome and the Candy and Deepforge buildings their
native ground (a small region round them grows to 50 cells); ground a named
map's edits painted stays; sea reefs are left out. The brush amplitude went
from 11 to 7 ([grounds.md](../art/classes/grounds.md)).

| Means of 12 seeds (4 for XL)   | S          | M           | L           | XL           |
| ------------------------------ | ---------- | ----------- | ----------- | ------------ |
| Regions per map, before / now  | 14.1 / 6.8 | 39.4 / 18.3 | 82.3 / 39.0 | 134.0 / 63.3 |
| Median region (cells)          | 48 / 178   | 48 / 241    | 52 / 276    | 55 / 277     |
| Regions under 30 cells per map | 5.8 / 0    | 14.8 / 0    | 29.1 / 0    | 45.8 / 0     |

Ground boundaries between cells fell by 30-40 % (0.24 to 0.15-0.17 per land
cell). Generator ground runs longer than 3 cells are now ordinary (the
renderer bends them); only runs over 8 stay rare.

**Rules that read the ground.** Travel costs follow the settled ground (the
named maps' start-to-start days moved by at most 0.05). Guards are drawn after
the settling (bead bzc.184, `guard-roll.ts`), so a land's own creatures follow
the ground they stand on.

## 14. Bead bzc.182: inland lakes and streams

The user: "add (passable) water streams as well as inland lakes." Code:
`src/core/map/gen/waters.ts` (both), `src/render/map/stream.ts` and
`ground.ts` (drawing), `src/core/map/lakes.ts` (which water is a lake).

**When.** Both are poured on a finished map (a named map's after its edits),
so no generated or authored object moves and every map base keeps its
fingerprint. Lakes go in before the ground settles (section 13), streams
after it; the loose things (section 11.2) are laid afterwards and keep off
both.

**Lakes** (maps without a sea; a naval map has its seas):

- One per 850 map cells: S 2, SM 3, M 6, L 14, XL 24, on top of the earlier
  coast, lakes and clearing ponds.
- Three size classes, 9-13, 14-24 and 25-46 cells (35/40/25 %), each an
  irregular blob, stretched and turned.
- They lie mostly where woods stood (water blocks as the trees did, so
  nothing changes underfoot) and take open ground only away from objects,
  roads, corridors and town yards, and only if the open cells round each one
  stay joined and no way gets narrower than two cells. Mountains are never
  touched. Trees left alone, or a copse of up to 8 cells cut off from its
  wood, go under too. No water on volcanic ground; rarely in the desert.

**Streams** (every map, naval ones included):

- One per 750 map cells: S 1-2, SM 2-3, M 6-7, L 16, XL 28; 8-48 cells,
  one cell wide, orthogonally connected.
- From a spring at a mountain or a lake's outflow to a lake, the sea, the
  map's edge or another stream, over open ground (a little under woods),
  winding by a noise field. They pass under guards but no other object.
- A road is crossed straight, by a plank bridge, at most twice a stream.
- They keep 12 cells from every start town (7 on S): wading close to home
  would tell on the first days.
- Crossing cost: GAME_DESIGN 7.1 (+50 a step onto the water, none on a
  bridge).

**Drawing.** All in code, no new art. A stream is a narrow ribbon of light
shallow water with stones in its bed, low banks of the ground beside it and
light running downstream (still with animated terrain off). A lake has a calm
shore of its ground's own earth (no surf); on snow it has broken shore ice and
floes over dark water, and reads as uncrossable. Water as big as a sea keeps
its sandy beach. The minimap shows streams in a lighter blue than any lake;
hovering names a stream, a bridge, a lake or a frozen lake and what it costs.

**Old saves** have no `map.streams` and load as they were.

**For lava (bead bzc.183).** Lakes and streams take a `Liquid` (where it may
lie and how gladly a lake starts there); lava is section 15.

## 15. Bead bzc.183: lava lakes and lava streams

The user: "lakes of lava of arbitrary shapes (sort of like water is made, I
don't mean just a sprite lake of fire although we can have that too) and
smaller (passable) streams of lava." Code: `src/core/map/gen/waters.ts`
(`addLava`), `src/render/map/lava.ts` (drawing).

**Data.** A lake cell is volcanic ground with `obstacle: "lava"`: it blocks
as a mountain does, for heroes and ships alike, and no rule needs to know it
apart. A lava stream is a `GameMap.streams` entry with `liquid: "lava"`; its
cells carry `stream` and `molten`. Old saves have neither and load as they
were.

**When.** On a finished map, after the water and the ground settling, on
random maps (naval ones included) and on named maps with volcanic areas
(Ninefold Landfall, The Cartographer's Folly), from a random stream of its
own. No object moves; water lakes and streams are as before; a map without
volcanic ground is exactly as before.

**Lakes.** Shared out over each 4-connected volcanic area of 60 cells or
more: one per 120 cells (one at least), of 6-10, 11-18 or 19-30 cells
(40/40/20 %), an irregular blob like a water lake. Its shore stays on
volcanic ground, two cells from any water. Open ground is taken under the
water lakes' rules (never cut off, no way narrowed under two cells). Volcanic
areas are crowded, so a lake may also eat into a wood or a range
(they blocked, and lava does): every mountain left keeps its 2x2 block, and
rock taken that way is at most half as much as the lake grew. In practice
most lake cells were mountain (77 %) or wood (23 %): about one volcanic
mountain cell in six is now a lake. `waters.lava.cellsPerLake` is the knob.

**Streams.** One per 170 volcanic cells, 5-26 cells, from a mountain or a
lava lake to a lava lake, the map's edge or another lava stream, on volcanic
ground only, two cells from water, at most a quarter under trees. Roads are
crossed straight by a stone bridge. The town gaps are the water streams'.

**Crossing cost** +100 a step (GAME_DESIGN 7.1), twice wading water; no
damage, no morale or other effect.

| Means over seeds (maps with volcanic ground) | S          | M          | L          | XL         |
| -------------------------------------------- | ---------- | ---------- | ---------- | ---------- |
| Seeds                                        | 14 of 40   | 13 of 30   | 6 of 10    | 3 of 3     |
| Volcanic cells                               | 180        | 358        | 513        | 875        |
| Lava lakes (mean cells)                      | 1.1 (11.3) | 2.4 (13.0) | 4.2 (11.7) | 7.0 (11.7) |
| Lava streams (mean cells)                    | 0.6 (8.6)  | 1.5 (8.4)  | 2.5 (8.4)  | 5.0 (7.2)  |

**Lake of Fire.** Also a two-cell impassable prop
([decorations.md](../art/classes/decorations.md)), placed like the other
volcanic two-cell props, so it is seldom seen.

**Drawing** ([grounds.md](../art/classes/grounds.md#lava-lakes-and-streams-bead-bzc183)).
The minimap shows lakes bright red-orange and streams amber; hovering names a
lava lake, a lava stream with its cost, or a stone bridge.

## 16. Bead bzc.196: the Tenfold Shore, every land with the sea round it

The user: "make another map to showcase all the biomes. Have there be a
bunch of water at the bottom and on the sides plus an island or two."

The Tenfold Shore (`tenfold-shore`, Large 108x108, three players: the
Realm in the western meadows, the Candy Kingdom on the eastern steppe, the
Goblin Horde in the southern jungle). Tests:
`tests/core/map/tenfold.test.ts` and the named-map tests.

### 16.1 A drawn layout (`gen/chart.ts`)

No water mode makes a sea round three sides, and five landscapes never
border each other by chance (section 8), so the generator takes a **chart**
(`GenConfig.chart`, `NamedMapGen.chart`; named maps only):

| Chart field | Meaning                                                                                             |
| ----------- | --------------------------------------------------------------------------------------------------- |
| `land`      | The mainland's outline, a polygon in fractions of the side; the coast wanders `wobble` cells off it |
| `zones`     | Each mainland zone's seed, role, ground (all one ground), pull (`weight`) and town site (`town`)    |
| `links`     | Which zones the guarded passes join (each pair must share a land border, or the build throws)       |
| `isles`     | Islands: ragged ellipses, each a wild zone of tier 3 reached by ship (or with `town`, section 18)   |
| `lakes`     | Inland lakes: ragged ellipses, two cells or more from the sea and smaller than a sea                |
| `warp`      | Optional: how far the zones' borders wander (as `zones.warp`); absent, a drawn layout's 0.24        |

Everything after the zone stage is the generator as it is (towns, borders,
rooms, objects, the sea stage of Water: Inland Sea) and the named builder
(settling, streams, lava, guards, furnishing). With it `NamedMapGen.seaZones`
sets the sea zones of each sea. A map without a chart runs none of this:
random maps (every water mode) and the other named maps build byte for byte
as before.

### 16.2 What is on it

| Where      | Ground    | Notes                                             |
| ---------- | --------- | ------------------------------------------------- |
| North-west | Snow      | A neutral town of the Restless, a tarn            |
| North      | Wasteland | The Warlord's Hold                                |
| North-east | Volcanic  | A Deepforge town, lava lakes and streams          |
| West       | Grass     | The Realm's start                                 |
| Centre     | Sand      | The crossroads of the three starts, an oasis lake |
| East       | Steppe    | The Candy Kingdom's start                         |
| South-west | Swamp     | Pools and streams                                 |
| South-east | Badlands  | Between the steppe and the frosting               |
| South      | Jungle    | The Goblin Horde's start                          |
| South-east | Frosting  | A neutral Candy town                              |
| SW isle    | Jungle    | Parrot Cay: a guarded Wonder                      |
| SE isle    | Volcanic  | Cinder Isle: a guarded Wonder                     |

The five landscapes (snow, volcanic, sand, frosting, swamp) never border
each other (sand beside snow reads as a mistake, section 8): plain grounds
lie between them. The sea runs along the bottom and both sides (about 45%
of the map), with bays and headlands; three sea zones, the two side seas
each parted from the southern sea by a reef with a guarded strait. Each
start town has its Shipyard built and a moored boat within reach.

### 16.3 Fairness

Seed 5007 was picked from about 180 searched on the final chart, for its
fairness and for every land being broad (each ground's largest piece 375
cells or more). Its edits: built Shipyards at the starts; the three neutral
towns named and given the factions the starts are not (Hoarfrost of the
Restless on the snow, Anvil Reach of the Deepforge on the lava, Marzipan
Quay of the Candy Kingdom on the frosting); a guarded sea Wonder on each
isle; signs at each harbour, the crossroads and both isles; an event by each
start and a guarded one at the Hold; a strip of meadow (82 cells, their woods
and rocks kept) between the swamp and the desert, which touched; and for
fairness the blue gate on the desert road removed (the Horde's only way to
the others by land was through it), the Candy Kingdom's pearls (essence half
a day out) removed, an open sawmill by the Horde, a guarded gold mine and a
guarded Wonder in the Realm's meadow (the Bellhop's Cap, since bead bzc.202
the Leaky Bucket: section 17), two guards raised by the Realm
and four lowered by the Horde, a chest by the Candy Kingdom and the Horde,
and two swamp guards that drew a creature past their class stated lower.

`startFairness` (sailing; the named-map bounds in brackets), Realm / Candy /
Horde: nearest neutral town 1.80 / 1.59 / 1.72 days (< 2); mines wood 0.54 /
0.35 / 0.39, ore 0.64 / 0.60 / 0.53, gold 1.91 / 2.15 / 1.69, essence 0.96 /
0.95 / 1.29 days (spreads at most 0.46, < 0.75); free loot 8350 / 8250 /
7800 (ratio 0.93, > 0.85); free mines 2 each; sites ratio 0.77 (> 0.75);
fights 47100 / 46500 / 52600 (ratio 0.88, > 0.85); start to start 6.1, 6.1
and 6.9 days (ratio 1.12, < 1.2); open sea 0.36 / 0.29 / 0.33 days; first
strait 1664 each. 47% water, 1201 objects, 274 neutral stacks, 58 banks, 51
cells of lava lakes, 17 streams with 3 bridges.

A note for a later bead: about 1 seed in 40 of this chart fails the map's
validation because a water stream runs onto a sea guard's cell
(`gen/waters.ts` frees every guard's cell for streams, sea guards too). The
same can happen on random sea maps, which are not validated; fixing it
changes those maps, so it is left to its own bead. (Fixed in bead bzc.202,
which changes the random maps anyway: no stream begins on a sea guard's
cell.)

### 16.4 Calls

| Call                                                                     | Why                                                                                                                                                                                                                                                     |
| ------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Three players, not four                                                  | The named maps want every pair of starts within 20% of each other. Four points cannot do better than 1.41 (a square's diagonal to its side), with 8-way movement too, and on a naval map the measure sails, so the coasts make each side a straight way |
| Starts on grass, steppe and jungle                                       | Plain grounds that walk at the same price and carry no landscape sites, so no start gets extra ones                                                                                                                                                     |
| Realm, Candy Kingdom, Horde as recommended seats                         | The other two factions hold neutral towns, so all five are on the map                                                                                                                                                                                   |
| All ten grounds on the mainland; the isles repeat jungle and volcanic    | Every land is found on foot; nothing needed lies over the sea                                                                                                                                                                                           |
| The Hold in the northern wasteland, the desert as the crossroads         | Three equal ways meet in the middle                                                                                                                                                                                                                     |
| Water: Inland Sea's rules for the drawn sea                              | Harbour access by the starts, ferries, whirlpools, currents and the Kraken's Deep as on a random sea map                                                                                                                                                |
| Built Shipyards at the starts                                            | As on the Saltglass Isles: the sea is half the map                                                                                                                                                                                                      |
| Outposts and loot of the four older factions, as on the other named maps | One rule for every named map (bead bzc.135); the Deepforge is here as a neutral town                                                                                                                                                                    |

## 17. Bead bzc.202: artifacts by tier, guarded clusters

The user: "You should have a tier ranking of artifacts and should have the
most powerful ones guarded by the strongest guardian. there should be
clusters of resources and artifacts, sometimes more than one artifact,
guarded by a strong guardian."

### 17.1 The rule

Every artifact has a tier, Minor, Major, Grand or Legendary, by its power
([CONTENT_ARTIFACTS.md](CONTENT_ARTIFACTS.md) section 9). Where it may lie
(`TIER_GUARD_CLASS` and `LEGENDARY_MIN_DAYS` in `src/data/guardClasses.ts`):

| Tier      | Guard it lies under                              | Strength (ring 2)      | Where                                             |
| --------- | ------------------------------------------------ | ---------------------- | ------------------------------------------------- |
| Minor     | None needed (the only tier found loose and free) | -                      | Anywhere                                          |
| Major     | Any guard (its value already asks for one)       | by value (8.3, 11.1)   | Anywhere                                          |
| Grand     | The valuable class or stronger                   | 8 recruit weeks, 27.7k | Outside the start areas but for the strange thing |
| Legendary | The legendary class, the strongest               | 32 recruit weeks, 111k | Two days or more from every start                 |

A guard follows **the whole prize** it holds: it rises to the class of the
value of everything behind it (section 11.1) or to the class its strongest
artifact asks for, whichever is higher (`gen/fortify.ts`, every prize
guard; `src/core/map/artifact-tiers.ts` reads what each object holds: a
Loose Artifact, a Mystery Bag's hidden one, a chest's, a Fallen
Adventurer's, a sealed box's prize). So a cluster with a Legendary artifact
has a legendary guard, and one with two Wonders a great one by value. A
bank's or site's hoard stays behind its own guard by the bank classes, a
buried cache is dug, not seen, and quest rewards and shops are not on the
ground; none of these count.

**Placement** (random maps, config `objects.artifactTiers`):

- Draws: no Legendary artifact outside the deepest zones (tier 3 and the
  Hold), the large banks, the Keepers' Vault, the Pyramid and the Kraken's
  Deep; elsewhere a Wonder draw is a Grand one (`pickArtifact`'s `most`).
- Near home: the start areas keep their guards' balance (section 11.1:
  start zones, the start kit, the starts' own clusters and first straits
  rise for neither value nor tier), so what lies there is Major at most,
  but for the strange thing near home (concept section 3): a cursed Wonder,
  never a Marvel piece, the same for every start under its start-area
  guard. A cursed Wonder is a gamble (stuck until lifted), and a guard of
  15,000 a day from home would break the start balance the guard-curve
  check holds. A Legendary artifact a deep zone put within two days of a
  start (as if roads ran everywhere) trades for a Grand Wonder before the
  guards are sized.
- A Mystery Bag hides an artifact of the tier of the one it stands for, so
  its guard fits.
- A guard that stands in a way may grow no further than rich (section
  11.1); its artifacts above Major trade for Major Trinkets instead, and
  the guard shrinks with its prize, so it never walls a land off and never
  holds more than it can guard.
- A dead-end cluster of the furnishing (section 11.2) that ends up holding
  fewer than two things takes back what it laid: an artifact was left loose
  and unguarded there before.

A dead-end cluster of the furnishing lies more than two days from every
start; one in a start's (large) zone rises for its Wonder like any other.

### 17.2 Guarded clusters

Treasure clusters (section 6) and dead-end clusters (section 11.2) were
already a guard at the only way into a nook with piles, sometimes a chest or
campfire and artifacts. Two artifacts in one were rarer than the user's
"sometimes": the second artifact's chance rose from 0.25 / 0.3 / 0.4 to 0.35
/ 0.4 / 0.5 (town zones / middle zones / the Hold; the first's from 0.45 /
0.6 / 0.75 to 0.5 / 0.65 / 0.8). With the tiers, a cluster's guard shows
what it holds: a Wonder brings a 4.5-week guard, a Legendary thing a
10.5-week one. The number of clusters, the guard balance near the starts
and the bottleneck guards are unchanged.

Guarded clusters (one guard over two or more pickups) per map, before and
after, default players, means (S seeds 1-12, SM 1-6, M 1-8, the water modes
M 1-5, L 1-3); "tier faults" counts artifacts of Major or higher with no
guard, or Grand and Legendary ones under a guard weaker than their class
(within its slack), and Legendary ones within two days of a start:

| Map       | Clusters    | With an artifact | With two or more | Legendary on the map | Tier faults |
| --------- | ----------- | ---------------- | ---------------- | -------------------- | ----------- |
| S         | 7.1 / 7.1   | 3.8 / 3.9        | 1.7 / 1.7        | 2.4 / 1.0            | 1.3 / 0     |
| SM        | 12.7 / 12.3 | 6.2 / 7.2        | 2.2 / 3.0        | 3.3 / 0.8            | 2.8 / 0     |
| M         | 26.1 / 25.8 | 14.1 / 14.9      | 4.6 / 6.1        | 3.9 / 2.1            | 5.1 / 0     |
| M Coast   | 22.6 / 22.6 | 11.4 / 12.8      | 2.8 / 5.0        | 4.4 / 1.4            | 5.2 / 0     |
| M Inland  | 12.4 / 12.2 | 6.0 / 6.4        | 1.6 / 2.0        | 2.2 / 0              | 3.2 / 0     |
| M Islands | 8.0 / 8.0   | 2.6 / 2.4        | 0.2 / 0.6        | 1.6 / 0              | 3.2 / 0     |
| L         | 69.7 / 69.7 | 42.0 / 45.0      | 16.3 / 22.3      | 9.3 / 4.3            | 18.7 / 0    |

M counts its four starts' own clusters (piles only). Legendary artifacts
are fewer (Wonder draws in the second ring are Grand now); the nearest lies
2.1 days or more from a start on every map measured (4 days on L). The sea
(Inland Sea, Islands) holds its own loot, which bead bzc.203 adds to.

**Fights.** The start areas are as before, so the guard-curve check
(`tests/core/ai/guard-curve.test.ts`: a week-1 army judges most guards
within a day winnable and the strongest not) holds. Farther out a lone
Wonder's guard is now 4.5 recruit weeks (3 or 4.5 before, by its value) and
a Legendary artifact's 10.5 (4.5 to 9.5): the battle table of section 11.1
reads them (16 Tin Titans of 14,400 fall to three weeks of tiers 1-3; 20
Beanstalk Giants of 34,100 to a developed army in weeks 4-5).

### 17.3 Named maps

Their bases are generated as authored (`artifactTiers` off, the older
cluster chances kept; every base fingerprint unchanged). After the edits
every guard rises to its artifacts' tiers like a random map's, a hand-drawn
one too, past its usual 2.5-times limit. A start's first two days (by land,
and on a naval map by sea too, as its fairness is measured) keep the
balance as authored: guards there rise for neither value nor tier, a Grand
artifact there keeps the guard it was given, and no Legendary artifact lies
there. Edits swapped the ten that did, each with a
note:

| Map                  | Was (days from a start)                                               | Now                                           |
| -------------------- | --------------------------------------------------------------------- | --------------------------------------------- |
| Keepers' Toll        | The Bellhop's Cap, Whetstone Pendant, Winter's Pocket Watch (1.0-1.2) | Leaky Bucket, Pressed Olive Branch, Tinderbox |
| Keepers' Toll        | The Upper Bulb, each start's strange thing (1.5, 0.9)                 | IOU Pad                                       |
| Hourglass Marches    | The Bellhop's Cap (1.0), Whetstone Pendant (1.5)                      | Leaky Bucket, Pressed Olive Branch            |
| Cartographer's Folly | The Torn Corner, each start's strange thing (1.1, 0.6)                | IOU Pad                                       |
| Tenfold Shore        | The Bellhop's Cap in the Realm's meadow (1.6)                         | Leaky Bucket                                  |

Each is a Grand artifact of the same slot (a cursed one for a strange
thing), as a random map draws. The Marvel pieces behind the maps' strong
guards (the Pinch of Sand, the Odd Cufflink) were already far out; their
fixed guards now rise to the legendary class. Fairness stays inside the
named-map test's bounds.

### 17.4 Checks

`tests/data/artifact-tiers.test.ts` (every artifact has a tier, ranked by
power) and `tests/core/map/artifact-tiers.test.ts` (S, M, L and the three
water modes, and every named map: each tier under its guard, Legendary two
days out, clusters with one and two artifacts).

## 18. Bead bzc.246: the Quartered Crown, one continent and eight isles

The user: "Make another map. have all the biomes on it and a bunch of
water. Maybe 1 big landmass and some small islands. There should be 6-12
towns on the map".

The Quartered Crown (`quartered-crown`, Large 108x108, four players: the
Realm in the north, the Goblin Horde in the east, the Lost World in the south
and the Restless in the west). Tests: `tests/core/map/quartered.test.ts` and
the named-map tests.

### 18.1 Four starts on a chart

Section 16.4 kept the Tenfold Shore to three players because four points
on an open plane cannot keep every pair of starts within 20% of the others
(a square's diagonal is 1.41 of its side). Here the chart (section 16.1)
does it: no start borders another, every land way between two starts runs
start, middle land, the Hold, middle land, start, and four long headlands
reach out between the quarters, so the sea way round a headland to the next
start is about as long as the land way across. Start to start: 4.11 to 4.79
days, ratio 1.16.

Thirteen zones turned a quarter turn four times: four starts, four
headlands (each linked to one start only), four middle lands (each linked to
one start and the Hold) and the Hold in the middle. Eight isles, two off
each start's coast. Two generator changes, both opt-in so that the Tenfold
Shore, every other named map and every random map build as before (their
pins unmoved): a chart isle may name a `town` (`ChartIsle.town`), which
makes it a town zone with its neutral town there; and a chart may name its
own zone `warp` (`MapChart.warp`), in place of a drawn layout's gentle 0.24.

### 18.2 Its look: a ragged coast and wandering borders

The first draft was a rounded square with straight sides (insets of 3 to 5
cells along each side) and the 0.24 warp, which left the lands as
straight-edged blocks: it read as a grid, not a continent. Now:

- **Coast.** The outline is a profile of seventeen points turned four times:
  each start's shore bulges a little, a long cape runs out to each
  headland's town, and a deep bay bites in between each headland and the
  next start round. The bays sit between zones that share no road (a bay
  between a start and its own headland cut their border and the build
  threw), and the wobble is 5 cells (was 3). The coast is 1.43 times a
  square's of the same land (was 1.19), and along each side the shore
  wanders in and out by 10 to 15 cells (was 3 to 5).
- **Borders.** The chart's warp is 0.36 (random maps 0.42): the borders
  between the lands bend as on a random map. A draft at 0.5 lost a linked
  border (the build threw) and passed 50% water.

Seed 37 was picked from 400 searched on this chart. No seed passed every
check bare (each failed three or more); 37 failed only the four that edits
can set right (the Restless's ore and the Realm's essence too far, the free
loot and the free mines uneven), with a pair ratio of 1.16 and all eight
isles apart.

### 18.3 What is on it

| Where           | Ground    | Town                                              |
| --------------- | --------- | ------------------------------------------------- |
| North           | Grass     | The Realm's start                                 |
| East            | Badlands  | The Goblin Horde's start                          |
| South           | Jungle    | The Lost World's start                            |
| West            | Wasteland | The Restless's start                              |
| North-east cape | Volcanic  | Emberholm (Deepforge), lava lakes                 |
| South-east cape | Frosting  | Brittle Harbour (Candy Kingdom)                   |
| South-west cape | Swamp     | Fernmouth (Lost World)                            |
| North-west cape | Snow      | Rimewatch (Realm)                                 |
| Middle lands    | Steppe    | North and south of the Hold                       |
|                 | Grass     | East of the Hold                                  |
|                 | Jungle    | West of the Hold                                  |
| Centre          | Sand      | The Warlord's Hold                                |
| Isles, north    | Wasteland | Gallowmere (Restless); a jungle isle east of it   |
| Isles, east     | Sand      | A sand isle and a snow isle                       |
| Isles, south    | Badlands  | Scrapjaw (Goblin Horde); a meadow isle west of it |
| Isles, west     | Frosting  | A frosting isle and a steppe isle                 |

Eleven towns: four starts, the Hold and six neutral towns, one of each
faction (four on the headlands, two on isles). Each of the five landscapes
(snow, volcanic, sand, frosting, swamp) is one region of the continent, and
no two touch (section 8): the starts and middle lands between them are plain
grounds. Shares of land: grass 13.2%, badlands 11.6%, wasteland 11.6%,
swamp 11.4%, jungle 10.8%, steppe 10.2%, frosting 9.2%, snow 8.0%, volcanic
7.7%, sand 6.4%; each ground's largest piece on the continent is 259 cells
or more. Water is 48% of the map; the continent holds 91% of the land, and
the isles are 42 to 101 cells. Every isle has something to sail for: a
town, a mine or fishing village, a bank or a dwelling, and the meadow and
jungle isles (which had only small sites) a guarded Corsair's Cutlass and a
guarded Ship in a Bottle. Each start has its Shipyard built and a moored
boat within reach.

### 18.4 Fairness

Its edits: built Shipyards at the starts; the six neutral towns named and
given the faction of their ground (the Realm on the snow cape, beside its
meadows, and the Lost World in the swamp, beside its jungle, where no
faction has the ground); a guarded ore pit by the Restless and a guarded
essence spring in the Realm's western meadow; an open ore pit by the Lost
World; three chests by the Realm and one by the Horde, a chest taken from
the Restless; the Restless's Odd Cufflink (a Legendary piece on the steppe
isle, 1.4 days out by sea) now the IOU Pad under a guard of its class; the
Horde's stables, which walled in its shipwright's door, moved west of its
town; the guarded Wonders on the meadow and jungle isles; signs at each
start, the Hold and both town isles; an event by each start and a guarded
one at the Hold.

`startFairness` (sailing; the named-map bounds in brackets), Realm / Horde /
Lost World / Restless: nearest neutral town 1.32 / 1.93 / 1.30 / 1.40 days
(< 2, spread 0.63 < 0.75); mines wood 0.78 / 0.40 / 0.46 / 0.49, ore 0.44 /
0.37 / 0.32 / 0.44, gold 1.35 / 1.35 / 1.66 / 1.14, essence 1.02 / 1.47 /
0.76 / 0.92 days (spreads at most 0.71, < 0.75); free loot 9650 / 9750 /
9650 / 10200 (ratio 0.95, > 0.85); free mines 3 each; sites 243 / 243 /
250 / 239 (ratio 0.96, > 0.75); fights 166800 / 166200 / 188700 / 138600
(ratio 0.73, > 0.68); start to start 4.11 to 4.79 days (ratio 1.16, < 1.2);
open sea 0.44 / 0.42 / 0.39 / 0.34 days; first strait 4012 each. 1151
objects, 222 neutral stacks, 41 banks, 47 mines.

### 18.5 Calls

| Call                                                             | Why                                                                                                             |
| ---------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------- |
| Four players                                                     | The most the game seats; the hub and the headlands keep every pair of starts within 16% of the others           |
| Starts on grass, badlands, jungle and wasteland                  | Each recommended faction's own ground, all plain grounds with no landscape sites                                |
| Landscapes on the headlands, plain middle lands, a desert Hold   | The only way four landscapes and the desert fit on one continent without two of them touching                   |
| Eleven towns                                                     | Inside the user's 6-12, with every faction holding a neutral town and two of them over the sea                  |
| Eight isles, two with towns                                      | "Some small islands": each 42 to 101 cells, off the starts' coasts where every start can sail to two            |
| 48% water                                                        | "A bunch of water", near the top of the 35-50% asked for: the ring of sea and the bays give every start a coast |
| Bays between unlinked zones, a 0.36 warp                         | A continent's ragged coast and a random map's wandering borders, without cutting a chart link or the fairness   |
| The Realm in the snow and the Lost World in the swamp as neutral | No faction has snow or swamp as home; each sits by its own start's ground                                       |

## 19. Bead bzc.289: the Grand Tour, a demo map

The Grand Tour (`grand-tour`, Small+ 48x48, last in the setup list and marked
"Demo") is for looking through every town and its screens, not for a match.
`?map=grand-tour&autostart=1` opens it at once. It is a drawn layout (section 18) of one island: six home lands, each on a faction's own ground, and the
Warlord's Hold in the north.

- The player is alone and owns six towns, one of each faction whatever faction
  is picked, each with a hero of its faction standing in it (`data.home` on a
  town, set by the map's edits; `src/core/game/newGame.ts`). The towns are at
  most about two days apart by road; all but Grabbit are on the coast.
- The map carries its rules (`GameMap.demo`, from the definition's `demo`), so
  a save keeps them: the whole map is seen, the treasury pays for every
  building and recruit, each hero carries a Keystone, a town may build any
  number of times a day, "Finish this town" on the town screen raises the rest
  for nothing (`src/core/game/demo.ts`), and the game has no goal and no end.
  Needs and costs of buildings hold as ever.
- The only neutral stacks are six weak bands, one near each town
  (`gen.guardsByHand`); banks keep their guards.
- Tests and simulations that compare or balance maps loop over `MATCH_MAPS`
  (every named map without `demo`); those that check a map is sound loop over
  `NAMED_MAPS`. `players: 2` on the definition only feeds the generator.

## 20. Beads bzc.321.5, bzc.264 and bzc.325.4: three fair fights by each start, no repeats

A walk round two starts found 43 guards within 16 cells: 36 Deadly, 7 Risky,
and the same guards and huts side by side. The user on guards (2026-12-05):
"It should normally be that your hero with starting troops can barely beat the
weakest guardians while taking losses. to beat any of the guardians guarding
mines you have to buy some units from you town and you'll probably still take
losses. attrition is the key mechanic in the game." So many Deadly guards by a
start are meant, and none was weakened.

### 20.1 Measured first (bead bzc.321.5)

```text
node tests/sim/run.mjs ./tests/start-fights.ts     # no battles: the map card's rating
```

219 starts (eight seeds each of S, SM, M, L, XL, M Coast and M Islands, and the
seven named maps), the guards within a day's ride (1500 movement), rated for
the starting army of each of the 12 hero classes ("alone") and for that army
with the militia and the town's day 1 dwelling stock hired ("recruits"). Means
a start:

| Per start                                                 | Before          | Now             |
| --------------------------------------------------------- | --------------- | --------------- |
| Guards within a day                                       | 8.7             | 10.7            |
| Alone: even / risky / deadly                              | 0 / 2.2 / 6.5   | 0.7 / 3.6 / 6.4 |
| Recruits: likely / even / risky / deadly                  | 0.1/3.0/1.2/4.5 | 2.2/2.8/1.8/3.8 |
| Starts with 0 / 1 / 2+ guards at least even with recruits | 14 / 36 / 169   | 0 / 3 / 216     |
| ... reached past no other guard                           | 34 / 56 / 129   | 0 / 4 / 215     |
| Guards by a start with their like within 12 cells         | 47%             | under 1%        |

So the walk's finding held for the starting army on every start: nothing
rated even or better on day 1. With the first recruits most starts already
had two even fights, but often behind another guard, and islands had few. Two
hard fights a starting army may win (Risky or better alone, even or better
with recruits, for every class) stood by half of the starts (99 of 199, XL
with three seeds), and only 53 could reach both without another fight; those
guards sat low in Risky (own strength 0.59 of the guard's, median).

### 20.2 The first fights (`gen/first-fights.ts`)

Bead bzc.321.5 set two a start, of 0.65 and 0.7 recruit weeks over gold and
wood. A player's review (seed 77001, the Realm) then found no fight worth
having in sight, so bead bzc.325.4 made them three and moved them to where the
player looks: from the gate there is always a next thing to fight for.

| Fight  | Recruit weeks | Fight value | Tiers  | Holds                       | Meant for               |
| ------ | ------------: | ----------: | ------ | --------------------------- | ----------------------- |
| First  |           0.6 |        2080 | 1      | gold                        | the starting army alone |
| Second |           0.9 |        3120 | 2 or 3 | a treasure chest            | the first recruits      |
| Third  |           1.1 |        3810 | 1 or 3 | a trinket (another a start) | the first recruits      |

- **The same for every start:** the prize, and the creature where it can be.
  The table's strength is the one a map is made with; a game sizes the guards
  to the faction at each start (20.8). No other guard changed its strength.
  The chest gives the first level; the trinket is something to wear.
- **Creatures:** "gentle" ones, tame creatures that walk up and trade blows
  (no shots, spells or first strike, Speed 6 or less), drawn with the map's
  other guards.
- **Where:** in the first sight of the start's hero (6 cells) where they fit,
  else as near to it as they do, within 1.2 days and reached past no other
  guard. The three spots are chosen together, since the nearest one for each
  in turn left the last out of sight.
- **A nook for each:** the prize lies where the guard's zone of control covers
  every side of it. The ground by a start has almost none, so one is made: a
  clearing of a few cells cut into a wood or a range, or on open ground a few
  trees planted at the prize's back.
- **What it never does:** shut a cell in, or put one behind a harder guard;
  take a free mine or pile from a start within two days; open a landing, a
  harder guard's prize, or a way that saves more than 0.6 of a day; stand on
  a road or a corridor. A random map's loose pile in the guard's reach moves a
  few cells aside; a named map's piles stay as drawn.
- **Seeds:** a seed gives another map near its starts than before. The Grand
  Tour, whose guards are drawn by hand, has none and did not change.

### 20.3 No creature twice within 12 cells

- **Guards:** the draw (`guard-roll.ts` `assignCreatures`) skips a creature
  that already stands within 12 cells, then goes over what is left and lets
  neighbours swap. The k-th equal guard is still the same creature by every
  start.
- **Outposts, huts and lodges** (`gen/dwellings.ts`): one that repeats a
  neighbour offers another creature of its tier; its place and value stay. An
  outpost whose faction seeks a ground of its own turns up only there.

| Maps              | Guards with their like within 12: before, now | Outposts, huts and lodges: now |
| ----------------- | --------------------------------------------- | ------------------------------ |
| S, SM             | 25%, 31%; 0%                                  | 6 of 126                       |
| M, Coast, Islands | 46%, 45%, 30%; 1%, 1%, 3%                     | 24 of 576                      |
| L, XL             | 54%, 59%; 3%, 12%                             | 144 of 1845                    |
| Named maps        | 33-54%; 0-2%, Saltglass 7%, Tenfold 8%        | 10 of 209                      |

What is left cannot be spread: on big maps more guards of a tier stand within
12 cells than the tier has creatures, a site's own watch keeps its creature,
and tier 3 has a single hut stray.

### 20.4 The tame roster (bead bzc.264)

Tier 2 had three tame creatures on land and tier 4 two, so a start's guards
had to repeat. Now tier 2 has five (Notary and Crooner join) and tier 4 nine
(casters and the Lagoon Lurker join); the other tiers have 11, 8, 7 and 4.
Still kept out: flyers, long shooters, creatures that deny retaliation, and
casters below tier 4.

### 20.5 What they cost, by battle (bead bzc.325.4)

```text
node tests/sim/run.mjs ./tests/sim/first-fights.ts --by class      # or --by creature, --chain 1
```

At the strengths a map is made with; what a player meets is in 20.8. Single
battles by the engine and the battle AI of Quick combat: each of the 12
hero classes against every creature a first fight may be, in its stacks, on two
battlefields (2448 battles). Each cell: battles won, share of the army's fight
value lost in a win (mean), and the worst class's mean loss.

| Guard, recruit weeks | Starting army alone | With the first recruits |
| -------------------- | ------------------- | ----------------------- |
| 0.6                  | 99%, 19%, 40%       | 100%, 4%, 12%           |
| 0.9                  | 45%, 46%, 76%       | 100%, 9%, 19%           |
| 1.1                  | 13%, 50%, 85%       | 100%, 13%, 27%          |

- The first is what the user asked of the weakest guards, won alone and with
  losses; the other two ask for the town's recruits.
- All three in a row with the recruits of day 1 and nothing bought since (six
  runs a class): no run of 72 lost a fight, and 39% (Mortician) to 98%
  (Weatherwitch) of the army is left, most 60-90%. At 1.15 weeks two runs lost
  the third fight, at 1.25 four.
- The Weatherwitch's and the Enchanter's spells spare their armies most of the
  losses; the undead classes pay most.

### 20.6 First sight, before and after

```text
node tests/sim/run.mjs ./tests/start-fights.ts --sight 1 --only M --players 2,3,4 --seeds 6
```

A fair fight here is one that every class with its first recruits rates "An
even fight" or better, reached past no harder guard. S and SM with eight
seeds, M six, L three, XL two, for 2, 3 and 4 players (L and XL 2 and 4):

| Maps         | Starts | Fair fights in first sight, 0 / 1 / 2 / 3+: before | now                | Mean before, now | Three within 8 cells before, now |
| ------------ | -----: | -------------------------------------------------- | ------------------ | ---------------- | -------------------------------- |
| S, SM        |    144 | 19 / 71 / 45 / 9                                   | 2 / 15 / 20 / 107  | 1.3, 2.7         | 54%, 90%                         |
| M dry        |     54 | 8 / 30 / 16 / 0                                    | 1 / 1 / 10 / 42    | 1.2, 2.9         | 61%, 98%                         |
| M Coast      |     54 | 17 / 23 / 11 / 3                                   | 1 / 6 / 8 / 39     | 1.0, 2.7         | 63%, 93%                         |
| M Inland Sea |     54 | 9 / 31 / 12 / 2                                    | 4 / 12 / 5 / 33    | 1.1, 2.3         | 39%, 80%                         |
| M Islands    |     54 | 8 / 33 / 11 / 2                                    | 1 / 12 / 15 / 26   | 1.1, 2.2         | 26%, 81%                         |
| L            |     18 | 2 / 12 / 4 / 0                                     | 0 / 2 / 1 / 15     | 1.1, 2.9         | 61%, 100%                        |
| XL           |     12 | 4 / 5 / 2 / 1                                      | 2 / 1 / 2 / 7      | 1.0, 2.3         | 59%, 92%                         |
| Named maps   |     19 | 2 / 11 / 6 / 0                                     | 0 / 1 / 5 / 13     | 1.2, 2.7         | 42%, 90%                         |
| All          |    409 | 69 / 216 / 107 / 17                                | 11 / 50 / 66 / 282 | 1.2, 2.6         | 50%, 89%                         |

- The median ride to the first, second and third is 0.35, 0.45 and 0.55 days
  (0.42, 0.56 and 0.7 before). From the Realm's gate on seed 77001 the player
  saw only 72 Raptors; now also a chest and a gold pile, each behind a fair
  guard, and a cell out of sight a trinket.
- They hold gold (36%), a chest (31%), a trinket (25%), the way on (5%) and
  piles; before, gold (59%), wood (25%) and the way (11%).
- The starts left with none are hemmed in by harder guards or by water: a few
  open cells and no room for a nook. Another ground for them needs the zones'
  own guards or roads to move, which this pass never does.

### 20.7 Cost

Bead bzc.321.5 added about a quarter to the generator's processor time; bead
bzc.325.4 adds nothing that shows beside the noise of a busy machine, and bead
bzc.325.5 works only when a game starts.
Experience: ECONOMY.md 9.6.

### 20.8 Sized to who plays there (bead bzc.325.5)

In a played game the Candy Kingdom lost nobody to 35 Goblins on day 1 and to 19
Men-at-Arms on day 4. Equal guards were not equal fights: the same three cost
the undead 15% of an army on average and the Goblins 3%. Now each start's three are
sized for the faction that plays there, so that its full day 1 army (the
hero's own, the militia, one dwelling built, all it can hire; about 5200 fight
value) loses about a tenth: least to the first, most to the third.

- **The counts** are a table, `src/data/firstFights.ts`: faction, creature,
  fight. It was worked out beforehand with the quick battle (6912 battles: nine
  strengths, both classes, four heroes each): the count whose mean loss is 8, 11
  and 14%, or fewer where the dearest quarter of the battles would pass 20%.
- **Who plays there:** a map is made without knowing, at the strengths of 20.2,
  and each first guard carries its start's town (`data.firstOf`). A new game
  knows every seat, one set by hand and one drawn for "Random" alike, and sizes
  them then (`sizeFirstFights`, called by `newGame`). A start nobody plays
  keeps the map's strengths.
- **Every other guard** stays as it was.

```text
node tests/sim/run.mjs ./tests/sim/first-fight-counts.ts               # one field, about a minute
node tests/sim/run.mjs ./tests/sim/first-fight-counts.ts --mode fit    # the counts anew, about ten
```

Six battles for each faction, fight and creature, on six fields, both classes
(`--fields 6`, 1044 battles before and 1044 now). Mean share of the army's fight
value lost, and the least and most; no fight was lost:

| Faction    | First: before, now | Second: before, now | Third: before, now |
| ---------- | ------------------ | ------------------- | ------------------ |
| Lost World | 1%, 8% (0-30)      | 3%, 10% (0-29)      | 4%, 10% (0-33)     |
| Realm      | 1%, 7% (0-20)      | 4%, 10% (0-25)      | 4%, 12% (0-49)     |
| Undead     | 6%, 9% (4-16)      | 15%, 11% (4-16)     | 21%, 14% (2-26)    |
| Goblins    | 1%, 8% (0-21)      | 2%, 11% (0-25)      | 5%, 12% (0-26)     |
| Candy      | 1%, 9% (0-22)      | 3%, 11% (0-35)      | 4%, 12% (0-28)     |
| Deepforge  | 1%, 8% (0-22)      | 4%, 12% (3-32)      | 9%, 13% (0-28)     |
| All        | 2%, 8%             | 5%, 11%             | 8%, 12%            |

- Of the 1044 fights 746 now cost 5 to 20%, 312 before. The rest is the field:
  the same two armies lose a few more or fewer on another one.
- The starts with three fair fights in first sight, each fight rated by the
  quick battle for who plays there, stay as many as in 20.6: 278 of 409, and 11
  with none.
- **What a hero has for nothing** (its own army and the militia) wins 39 of 48
  first fights and loses half of itself on average (6% before): the user's
  "barely beat the weakest guardians while taking losses".
- All three in a row with nothing bought between: 5 of 72 runs lose one, and the
  others keep about 60% of the army.
- Counts are higher than before (97 Goblins rather than 35 for the Candy
  Kingdom's first fight) but for the undead, whose third is lighter.

[rmg]: https://vcmi.eu/developers/RMG_Description/
[tpl]: https://vcmi.eu/modders/Random_Map_Template
[tp]: https://sources.debian.org/src/vcmi/1.6.5%2Bdfsg-2/lib/rmg/modificators/TreasurePlacer.cpp
[zone]: https://sources.debian.org/src/vcmi/1.6.5%2Bdfsg-2/lib/rmg/Zone.cpp
[hota]: https://h3hota.com/en/template-format
[alt]: https://forum.vcmi.eu/t/h3-random-map-generator-alternative/1124
