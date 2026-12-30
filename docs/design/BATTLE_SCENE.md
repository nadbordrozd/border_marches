# Battle scene

Status: adopted (bead `border_marches-bzc.224`, round 16). The grassland
is the sample; the other terrains, the hero battle sprites, town battles
and naval battles are follow-up beads (section 6). Art contract:
[classes/battle-scenes.md](../art/classes/battle-scenes.md).

The user's request (round 16): "You'll notice how the current battle
graphics in our game are lacking. I'm referring to the landscape and the
hero standing on the side leading from the back and some occasional
randomly placed obstacles etc. All of the above is also fitted to the type
of terrain the battle takes place on and also is different for castles and
naval battles. Make it happen."

The reference is the Heroes of Might and Magic II battle screen: a painted
horizon across the top, the field seen slightly from above, each side's
mounted hero outside the grid at its top corner, a few obstacles, and
bushes, rocks, flowers and worn dirt strewn on and around the field. We
make our own art in our own style ([ART_DIRECTION.md](../art/ART_DIRECTION.md)),
never copies of it.

## 1. Layout

| Part            | Where (stage pixels)                                                                                                                    | Drawn                                             |
| --------------- | --------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------- |
| Top band        | `STAGE_TOP` = 96 px above row 0 (was 52)                                                                                                | backdrop, heroes, the Command banner              |
| Hex field       | 15 x 11 hexes from `FIELD_Y` = 96                                                                                                       | unchanged                                         |
| Backdrop        | sky from the top of the view down to `HORIZON_Y` = `FIELD_Y + 10`; two rows of far horizon pieces standing on it; a ragged meadow foot  | once per battle, in the scenery canvas            |
| Heroes          | in the band at the top corners: feet on the meadow line (`FIELD_Y + 8`), the figure 12 px outside the field, the banner over the corner | every frame, y-sorted with the stacks             |
| Obstacles       | on their engine hexes                                                                                                                   | every frame, y-sorted                             |
| Decals, patches | on the field and a little beyond its sides                                                                                              | once, in the scenery canvas, under the grid lines |
| Side scenery    | left and right of the field, from the horizon down, and below it; never over a hex or a hero                                            | once, in the scenery canvas                       |

**Decision: the stage grows a top band; the grid does not move relative to
the stage's sides and the zoom is unchanged.** `fitZoom` fits only the
field plus the tallest head (`VIEW_CORE_*`), so a taller top band changes
no zoom step; `stageView` still keeps at least `VIEW_TOP_MIN` above row 0
and gives the rest of the top band whatever height the window has to spare
(the bottom margin goes first). Measured in the battle screen (chrome
136 px): 87 px of band show at 1024 x 768, 102 at 1180 x 820, 101 at
1280 x 800 and 86 at 1920 x 1080 (zoom 1.5); a tall window shows more sky.
A window whose zoom drops below 1 keeps only `VIEW_TOP_MIN` (50 px). The horizon's foot sits 10 px inside row 0's top edge, as in the
reference, so even the tightest window shows the hills behind row 0.

The scenery canvas reaches 640 px past the stage left and right, 260 px
above and 200 px below, and the screen draws the same canvas beyond the
stage (`drawSceneryView`), so a wide window sees one continuous landscape;
past the canvas, the sky's top colour fills above and the ground below.

Hit testing, hex geometry, deployment, the AI and the rules are untouched:
everything new is drawn, nothing is a hex.

## 2. Backdrop

- **Sky**: the row's colour bands from the top down to the horizon, hard
  steps with a two-row checker dither at each seam (no gradients), and a
  few clouds (sprites) high in the band.
- **Horizon**: far pieces (transparent, about 450-512 x 60-75, each
  standing on its bottom row) laid side by side with 50-140 px of overlap,
  never the same piece twice in a row, in two rows: a back row 14 px higher
  with 35% of the horizon sky colour laid over it (distance), and a front
  row on the horizon line. A flat far-ground band in a hazed tone of the
  field's ground fills under them, so a gap at two pieces' feet reads as a
  distant plain. Many pieces are crops of a wider picture whose last hill
  ends in a straight wall; `endDrops` (scenery.ts) sinks the columns near
  such an end in a smooth slope, so every piece runs down to the plain at
  both sides (bead bzc.321.6). The files stay as they are.
- **Meadow foot**: the field's own ground pattern redrawn over the bottom
  0-6 rows of the horizon in a random walk, so the hills rise out of the
  meadow instead of standing on a ruled line.

The backdrop is built from pieces rather than one painting because the
view is wider than any single take (PixelLab Pixen is limited to 768 px a
side and 65,536 px with a transparent background) and the pieces repeat
seamlessly across any width.

## 3. Heroes leading from the back

A side with a hero shows it; neutral guards and garrisons show none
(`battleHeroLooks`, `src/ui/battle/hero-looks.ts`). The figure is the
hero class's mounted map sprite at 1:1 (72 x 88; it reads well beside the
56 x 80 stacks), the defender's mirrored to face left (battle facing,
ART_DIRECTION.md section 8).

**Where (review of bzc.224, for tablets):** each hero stands at its top
corner up in the backdrop band, its feet on the meadow line at
`FIELD_Y + 8` (the horizon's foot), placed by its sprite's opaque columns
(`HERO_OPAQUE_X`) so the figure ends `HERO_GAP` = 12 px outside the field's
outer edge: it needs at most 81 px beside the field and 86 px of band.
Every landscape window has both: its zoom is set by its height, which
leaves at least 82 px beside the field (1024 x 768), and every zoom step of
1 or more leaves at least 86 px of band (the four sizes above). So the
figures are whole at 1024 x 768, 1180 x 820, 1280 x 800 and 1920 x 1080
without any change to `fitZoom`, the stage's sides or hit testing; a test
checks every hero class at those sizes (dpr 1 and 2).

The banner is the map's owner flag recoloured to the player's colour (the
game passes the players' own colours; a debug battle falls back to the
owner's default colour), on a pole between the figure and the field, its
cloth flying over the field's corner (the defender's flag mirrored) with
its lowest row at `FIELD_Y - 51`, above the tallest head that can stand
in row 0 (`MAX_SPRITE_RISE` = 50).

**Clear of row 0:** the figures stand outside the field's columns and
behind row 0 (drawn first), and floating texts and intent badges are kept
over the field's columns (`overField`), clear of the banner cloths too when
they rise that high. A pixel test puts every creature in its side's corner
hex against every hero: only four long-bodied sprites reach a hero (the
brontosaurus's and the wolf rider's tails, the kraken's tentacles, the
beanstalk giant's vine) and they are drawn in front of it.

**A short view:** a window whose zoom had to drop below 1 (a browser with
tall toolbars, say) keeps only 50 px of band; there the heroes and banners
step down beside the field just far enough to stay whole (`heroSpot`, from
the view's top row the screen passes to the renderer), still outside the
field's columns.

Idle motion: a one-pixel bob every 0.7 s (the two sides out of step) and
the flag's four-frame wave; both still under reduced motion. Spells cast by
a hero start before its chest (`heroCastPoint`, used by the animator's
`heroPoint`). A cast pose is left to follow-up (b).

The figures stand on every layout; on a sea layout they stand on their
own deck's corner in front of the bulwark, or on a pier's land, with the
naval scene of (d) instead of a terrain's.

## 4. Obstacles, decals, side scenery

- **Obstacles**: the engine's rules stand (`generateObstacles`: 0-6 single
  hexes from the battle seed, never in the deployment columns). A terrain
  with a scene row picks each hex's art from its own set by hash
  (`obstacleArt`, kind `prop`), its bottom row 20 px below the hex centre;
  a terrain without one keeps the older picks (forest seams and small
  peaks). Obstacles are the only upright pieces on the field, outlined and
  as tall as a stack.
- **Decals**: 11-15 clusters of one to three small flat details of one
  kind (flowers, pebbles, gravel, a crack, loose soil), at most 32 px, never
  on an obstacle's hex, on the field and a little beyond.
- **Trodden patches**: two to four dirt patches (54-70 px), at least
  150 px apart, drawn at 65% so the ground's grain shows through.
- **Side scenery**: up to 40 upright pieces (bushes, rock heaps, the map's
  trees and small passable details of that ground) beside and below the
  field, denser near it, never over a hex or a hero, no look more than
  twice. Upright things on the field are always obstacles, upright things
  off it never are, so the two cannot be confused.

All placement is a hash of the battle seed: the same battle always looks
the same; the layout functions are pure (`src/render/battle/scenery.ts`,
tests in `tests/render/battle/scenery.test.ts`).

## 5. The table

`BATTLE_SCENERY` in `src/assets/battle-scenery.ts`, one row per ground
terrain: `sky` (bands), `far` (far-ground tone), `horizon`, `clouds`,
`obstacles`, `decals`, `patches`, `edges`. A follow-up bead adds a row and
its art; no code changes. A terrain without a row keeps today's look; the
heroes show on every land battle. Since bead bzc.225 all ten ground
terrains have a row (a test checks it); the older look stays only as the
fallback for a terrain added later (tested through a stubbed lookup), and
the per-terrain fallback obstacles of the badlands, volcanic field and
chocolate are gone with their rows.

## 6. Variants and follow-up work

Endpoints: horizon pieces and clouds with `create-image-pixen`
(transparent, side view, no style layer, at most 512 x 128); obstacles,
decals and patches with `generate-image-v2` (many candidates per call;
obstacles styled from an accepted map prop). Costs below are at the
recorded list rates (Pixen about US$0.01, v2 about US$0.085 a call); the
account's subscription generations may cover them, as they did for this
bead (US$0 of credit; 62 generations).

### (a) The other nine ground terrains

Per terrain: 3 horizon pieces, 1-2 clouds (or none: ash, smoke or snow
flurries for the dark grounds), 5-9 obstacles, 6-12 decals, 3-4 patches,
2 edge looks; sky bands and the far tone chosen from the ground.

| Terrain                | Horizon                                   | Obstacles (one hex)                                        | Decals and patches              |
| ---------------------- | ----------------------------------------- | ---------------------------------------------------------- | ------------------------------- |
| Jungle                 | layered jungle canopy, a misty karst peak | palm, broadleaf, fern clump, mossy boulder, giant mushroom | orchids, fallen leaves, mud     |
| Steppe                 | low straw-coloured downs, a lone oak      | olive oak, birch, dry bush, cairn                          | seed heads, pebbles, bare earth |
| Badlands               | red mesas and buttes                      | juniper, snag, banded rock, termite mound                  | red pebbles, cracks, dust       |
| Wasteland              | burnt ridge, smoke plumes                 | charred stump, dead tree, scorched boulder                 | ash drift, cinders, cracks      |
| Volcanic               | volcano cones with glowing vents          | basalt crag, ash-pale tree, obsidian shard                 | lava cracks (unlit), cinders    |
| Snow                   | white alpine peaks                        | snowy spruce, ice boulder, snowdrift                       | footprints, ice crust, pebbles  |
| Sand                   | dunes, a far pyramid silhouette           | palm, cactus, sandstone block                              | ripples, bones, pebbles         |
| Chocolate (`frosting`) | iced chocolate hills                      | lollipop, gumdrop bush, candy cane                         | sprinkles, crumbs, cracks       |
| Swamp                  | cypress line over still water             | cypress stump, reed clump, mossy log                       | lily pads, puddles, peat        |

Estimate per terrain: 5 Pixen calls (3 horizon kept of about 5, a cloud)
US$0.05, 2-3 v2 calls for obstacles US$0.25, 2 v2 calls for decals and
patches US$0.17: about **US$0.50 a terrain, US$4.50 for nine** (about 60
generations each).

**Jungle, swamp and steppe (bead `border_marches-bzc.225`, done).** Sets
`battle-jungle`, `battle-swamp`, `battle-steppe`; rows in
`BATTLE_SCENERY`, files in `public/assets/battle/<terrain>/`.

| Terrain | Sky, far tone                                                      | Horizon                                                                                                                   | Obstacles (one hex)                                                                                                    | Decals, patches, edges                                                                                                                                                                                     |
| ------- | ------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Jungle  | humid blue to a pale haze; far `#7fae88`; one billowing cloud      | a distant volcano cone over the canopy, a sparse belt of palms and emergent trees, a low jungle mound, a low canopy strip | palm, cycad, tree fern, vine-wrapped jungle tree, giant fern, mossy boulders, red mushrooms, vine stump, elephant ears | orchids, red flowers, fallen leaves, fern fronds, mud, puddle, mossy pebbles, a root, dinosaur footprints and tracks; 4 mud patches; gnarled tree, cycad, fern, crag, elephant ears beside the field       |
| Swamp   | overcast grey-green; far `#7a7e62`; a grey cloud                   | mossy bald cypresses, peat hummocks with willows and a cypress, low cypresses and hummocks                                | bald cypress, willow, dead snag, mangrove, reeds and cattails, peat hummocks, cypress stump, mossy log, mossy rock     | puddles, lily pads, duckweed, bog cotton, reed blades, peat clods, mossy pebbles, a root, a mud crack, moss; 4 wet mud patches; cypress, reeds, hummock, log and rock beside the field                     |
| Steppe  | wide pale blue to a warm haze; far `#c4b886`; two long thin clouds | soft straw downs, a low hill with a lone oak, straw downs with weathered rocks                                            | spreading oak, twin birches, windswept tree, wild pear, thornbush, cairn, sandstone boulder, standing stone            | seed heads, thistles, yellow and white flowers, feather grass, dry blades, pebbles, a crack, a flat stone, soil, gravel; 4 bare-earth patches; oak, shrub, thornbush, rock, feather grass beside the field |

The swamp no longer borrows the jungle's palms and the snow's grey rocks
(the swamp part of bead bzc.204). The jungle is the Lost World's home: the
volcano, the cycads and tree ferns and the dinosaur tracks say so.

**Volcanic, snow and frosting (bead `border_marches-bzc.227`, done).**
Each row has 3 horizon pieces, a cloud, 9 obstacles, 10-11 decals, 3-4
patches and 3-4 edge looks of its own, plus the map's trees and passable
details of that ground beside the field. Calls recorded by the decisions:

- **Volcanic**: a red-dark sky (`#2a1216` at the top to `#963622` at the
  horizon, the Heroes II volcanic mood), so the back row hazes red; black
  cones and ridges with lava streams on the horizon; an ash cloud; charred,
  smouldering, ash-pale and snapped dead trees, obsidian shards, a basalt
  crag, a lava-cracked boulder, a cinder heap and a glowing vent as
  obstacles; lava cracks, cinders, obsidian chips, ash drifts and pebbles as
  decals; ash, cooled crust and a small lava pool as patches. Small round
  lava-pool decals read as glowing balls on the field and were dropped: the
  pool is a patch.
- **Snow**: a clear wintry blue sky; dark-rock alpine peaks, a snowy range
  and low rolling hills with firs; a winter cloud; spruce, fir, frosty birch
  and golden larch, an ice boulder, a snowdrift, snow-capped granite, ice
  crystals and a snowy stump as obstacles; footprints, ice crust, pebbles,
  straw tufts and ice crystals as decals; two frozen ponds and trampled snow
  as patches. Brown earth decals and patches read as holes and dirt on the
  white and were dropped.
- **Frosting** (the Candy Kingdom's chocolate ground): a pastel lilac-to-pink
  sky; iced chocolate hills, chocolate peaks under white icing like the
  map's ranges, and a low row of pink-iced hills with cotton candy trees; a
  cotton candy cloud; a swirl lollipop, a candy cane, a cotton candy tree, a
  frosted tree on a gingerbread trunk, gumdrops, an iced chocolate rock, rock
  candy, marshmallows and a standing peppermint as obstacles; rainbow
  sprinkles, candy dots, biscuit crumbs, chocolate chips and sugar lumps as
  decals; melted chocolate, cream icing, biscuit crumbs and pink icing as
  patches. Thin chocolate cracks read as spiders and were dropped.

#### Sand, badlands and wasteland (bead bzc.226)

Done: rows `sand`, `badlands` and `wasteland`, sets `battle-sand`,
`battle-badlands` and `battle-wasteland` (contract and takes in
[classes/battle-scenes.md](../art/classes/battle-scenes.md#sand-badlands-and-wasteland-bead-bzc226)).

| Terrain   | Horizon (3)                                                                    | Sky                                                    | Obstacles                                                                                                     | Decals and patches                                                                           |
| --------- | ------------------------------------------------------------------------------ | ------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------- |
| Sand      | golden dunes                                                                   | hot pale blue, one thin cloud                          | two date palms, saguaro, prickly pear, column cacti, bleached rocks, sandstone blocks, spires and boulders    | wind ripples, bleached bones and a skull, pebbles, dry grass; trampled sand                  |
| Badlands  | red buttes and mesas, every top seen a little from above like the map's buttes | bleached blue, warm dust haze, the desert's thin cloud | two dead junipers, snag, termite mound, dead bush, banded block, red rocks, hoodoo, red boulder               | cracks and polygon cracks on the cracked clay, red pebbles, dust, a twig; dust patches       |
| Wasteland | burnt ash hills with dead trunks, far basalt crags like the map's              | overcast smoky grey, drifting smoke                    | charred tree, dead grey oak, burnt snag, charred stump, scorched boulder, ash rocks, charred logs, sooty rock | ash drifts, cinders with dull embers, cracks, charred twigs, a bone, pebbles; scorched earth |

The badlands keep their cracked-clay ground, calmed as before, for the
death-valley look; the user saw mixed views on the map's buttes (bead
bzc.209), so the horizon's buttes were made with a style image of the
map's `great-1` and a layer that asks for every flat top as a visible lit
oval. The wasteland's obstacles replace the forest seams and snowy grey
peaks it borrowed (bead bzc.204's wasteland half). The desert's far
pyramid of the table above was left out: both pyramid takes came back
drawn at 2-3x and enlarged.

### (b) Hero battle sprites

Every class has a mounted 72 x 88 map sprite (twelve classes:
`HERO_CLASS_ART`). At battle scale they read well beside the stacks, so the
sample uses them 1:1. Follow-up: judge in the game whether a larger figure
(about 96 x 112, the Heroes II proportion of a hero to a stack) reads
better, and add a cast pose (one `edit-image-pixen` per class from the
accepted figure: arm raised, weapon up). Estimate: cast poses only, 12 x
US$0.01 to 0.03 = **about US$0.30**; new battle-size figures, 12 x 1-2 v2
calls styled from the map sprite = **US$1.00-2.00**.

### (c) Town battles (visual only, no siege rules)

When the defender fights in its own town (`PendingBattle.kind` "town", or
"hero" with `townId`), the defender's side shows the town: a stretch of
wall with two towers standing outside the grid along the right edge (beyond
column 14, from the horizon to the bottom), and the keep or landmark in the
backdrop band behind the defender's corner, in the faction's chunky town
style. Nothing stands on a hex. Needs a `town` field (faction, fort stage)
on the game's `BattleSetup`. Per faction family (Realm, Restless, Horde,
Candy, Deepforge, Lost World, the neutral village): wall segment (64 x 96),
tower (64 x 112), gate (96 x 112), keep backdrop (256 x 128), each a v2 call
styled from the accepted map town: 4 x US$0.085 = US$0.34, with re-rolls
about US$0.50 a family, **about US$3.50 for seven**. Camp stages (fort 0-1)
may use a palisade variant of the same calls.

**Done (bead `border_marches-bzc.228`).** As built:

- **Data.** The game's `BattleSetup` carries `town` (`BattleTown`:
  faction, fort level, `isHold`) when the battle is at a town: a garrison
  (`kind` "town") or a hero standing in its town (`kind` "hero" with
  `townId`); absent in the field. It is derived from the state each time
  (`battleSetup`), so saves need nothing new. No rule reads it.
- **Family and stage are the map's** (`townArt`): the camp stage at fort
  level 0-1, the fort at 2-3; the Warlord's Hold and any faction without
  art take the Horde's fort, as the map draws the Hold. So the seven looks
  asked for are six families (Realm, Restless, Horde, Candy, Deepforge,
  Lost World) at two stages; the "neutral" look is the Hold's.
- **The wall** (superseded by bead `border_marches-bzc.256`: a siege's
  wall now stands on the field's column 11 and a fort-0 town has none;
  see SIEGE.md 13; as first built:) one column of pieces
  centred `TOWN_WALL_X` = 44 px right of the field, never further left
  than 4 px past it (so no piece touches a hex), feet every 46 px from
  `FIELD_Y + 34` to 46 px below the field: a tower at both ends and every
  fourth piece, the gate at the middle piece (level with the field's
  middle row), wall sections between (never the same look twice in a
  row). Each lower piece is drawn in front of the one above, so the column
  reads as a wall running down the field's edge toward the viewer, as the
  Heroes II siege wall does. The camp stage uses its watchtower, fence
  section and fence gate the same way. It stands in the strip every
  landscape window shows beside the field (BATTLE_SCENE.md 3), the strip
  the defender's hero stands in: the hero and banner are drawn over the
  wall's top end, so they stay whole (the bzc.224 hero rules and tests are
  unchanged).
- **The landmark** (the keep, or the camp's own) stands on the horizon
  with its centre 64 px inside the field's right edge, behind the
  defender's corner, 15% hazed toward the sky; the meadow's ragged foot
  grows over its bottom rows.
- **The town behind the wall**: right of the wall the faction's
  town-screen buildings (its tree up to the harbour, without its fort
  buildings) stand in loose staggered rows, sparser at the camp stage;
  side scenery keeps out of that side (`townClearBox`). A 1024 x 768
  window shows only the wall; wider ones show the town.
- **Where**: everything is painted once into the scenery canvas, so a
  town shows on a terrain with a scene row (section 5); a terrain without
  one keeps its older look until its row lands. Naval layouts show none.
  Checked in the game on grass, volcanic, snow, sand and frosting: the
  landmark's haze toward each row's lowest sky band matches that row's
  hazed back horizon, and the wall reads on light and dark grounds alike.
- **Art**: set `art/sets/battle-towns`, files
  `public/assets/battle/towns/<family>/`, table `BATTLE_TOWNS` in
  `src/assets/battle-towns.ts`. Preview: `?view=battle&town=<realm|
restless|horde|candy|deepforge|lost-world|hold>&fort=<0-3>`.

### (d) Naval battles

Done (bead `border_marches-bzc.229`). The sea layouts (deck to deck, open
water, both piers; NAVAL.md 3.2) paint a naval scene in place of a
terrain's (`src/render/battle/naval-scene.ts`, art `NAVAL_SCENE` in
`src/assets/battle-pieces.ts`, set `art/sets/battle-naval`, files
`public/assets/battle/naval/`). A beach landing is a land field and keeps
its terrain's scene.

| Part           | Where (stage pixels)                                                                                                    | Drawn                                                                                                     |
| -------------- | ----------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------- |
| Sky            | from the top down to the sea horizon `SEA_HORIZON_Y` = `FIELD_Y - 56`                                                   | the grass row's sky bands, dithered seams; the grass cloud high up                                        |
| Far sea        | from the horizon down to `FAR_SEA_FOOT` = `FIELD_Y - 14`, then the field's own water                                    | five bands in code, paler at the horizon, short still glints; a checker seam into the water texture       |
| Horizon pieces | standing on the sea horizon, 80-400 px of open sea between them                                                         | a far island and a far rocky coast (hazed 30% toward the sky); one distant sail kept clear of them        |
| Bulwark        | along the top of each deck, its foot at `BULWARK_FOOT` = `FIELD_Y + 4`, from the deck's sea end out past the stage      | the accepted balustraded bay (100 x 44) tiled from the sea end outward, posts overlapping (13 px)         |
| Rigging        | at each deck's outer corner: a mast 170 px outside the field, six shrouds from deadeyes on the cap rail up to its top   | code (tarred rope, ratlines every 9 px); behind the hero and the banner                                   |
| Decks, water   | the field's zones continue past the field along the same hex zigzag (`latticeHex`), with their rails and a pier's foam  | the same pixel painters as the field (`paintNavalPixels`, `drawSceneEdges`)                               |
| Deck decals    | 14-19 single pieces on deck (field and beyond), 44 px apart, never on a mast's or crates' hex or near a rail            | rope coils and ends, puddles, tar, straw, a ring bolt, a belaying pin (at most 28 px)                     |
| Hatches        | one per deck, on a field hex away from its edges and the deployment columns, not next to a mast or crates               | two flat gratings (41-42 x 40)                                                                            |
| Deck clutter   | up to 30 upright pieces beside and below the field, on deck only, never over a hex, a hero or the bulwark, a look twice | barrels, a rope heap, a bucket, a net heap, a sea chest, cannonballs, a sail roll                         |
| Pier land      | the land half (and the land beyond it) shows its terrain's own scene                                                    | its row's ground, patches, decals, side scenery and horizon; the hills slope down to the sea at the shore |

The heroes stand at the top corners exactly as on land (section 3: feet
`FIELD_Y + 8`, `HERO_GAP` outside the field), now on their deck in front
of the bulwark, or on a pier's land. Every layout a hero can lead from
fits them: deck to deck has both decks, open water and a pier against
swimmers have no defending hero (NAVAL.md 3.2: swimmers only), and a pier
against a ship puts the attacker on land and the defender on its deck. The
deck guns stand at the bulwark's foot, in front of it. A pier's rocks take
its land terrain's obstacle art.

Debug view: `?view=battle&naval=deck|open-water|pier-deck|pier-water`,
with `&armies=humans,undead` for heroes (the defender's hero on deck to
deck and pier against a ship) and `&terrain=<ground>` for a pier's land.

Art (12 calls, US$0 of credit: subscription generations): 2 of 5 horizon
takes kept (sun, platformer and baked-sea takes rejected; the light layer
made Pixen draw a sun, so the horizon recipes dropped it), 1 of 8 bulwark
bays, 8 of 16 clutter pieces, 13 of 64 decals, 2 of 16 hatches. The
rigging is drawn in code: thin straight ropes read better at 1 px than a
generated framing piece would.

## 7. Files

- `src/assets/battle-scenery.ts`: the table and its asset list.
- `src/render/battle/scenery.ts`: layout functions and the painter.
- `src/render/battle/heroes.ts`: hero placement, banner and drawing.
- `src/render/battle/assets.ts`: loads the row, the heroes and their
  banners; `obstacleArt` picks a row's obstacles.
- `src/render/battle/renderer.ts`, `src/ui/battle/screen.ts`: draw them.
- `src/ui/battle/hero-looks.ts`: who stands at each corner, in which colour.
- Art: set `art/sets/battle-grass`, files `public/assets/battle/grass/`.
- Art (bead bzc.226): sets `art/sets/battle-sand`, `battle-badlands`,
  `battle-wasteland`, files `public/assets/battle/<terrain>/`.
- Art (bead bzc.227): sets `art/sets/battle-volcanic`, `battle-snow` and
  `battle-frosting`, files `public/assets/battle/<terrain>/`.
- Naval (d): `src/render/battle/naval-scene.ts` (layout functions and the
  painter), `NAVAL_SCENE` in `src/assets/battle-pieces.ts`, set
  `art/sets/battle-naval`, files `public/assets/battle/naval/`.
