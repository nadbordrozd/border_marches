# Decorations asset contract

Status: draft (2026-11-25, bead `border_marches-bzc.48`; orchestrator call
under the user's "make all the decisions"). Specialises
[`../ART_DIRECTION.md`](../ART_DIRECTION.md) for the purely decorative map
pieces the user asked for: "passable decorations on the grass e.g. a tiny
butterfly, as well as impassable stuff like a big log".

## Inventory

Studio set `art/sets/decorations`; derived files in
`public/assets/terrain/decorations/<id>[-<n>].png`, listed in
`src/assets/decorations.ts` (`DECORATIONS`, `DECORATION_ASSETS`): per
decoration its id, name, one-line text, the grounds it suits, passable or
not, its footprint and its looks.

- **Passable decorations** (`passable: true`): small details a hero walks
  over, generated at 32 x 32 and cropped to about 15-30 px.
- **Impassable props** (`passable: false`): one cell (generated on 64 x 64,
  cropped to about 45-62 px) or two cells side by side (generated on
  128 x 64, cropped to about 100-125 px wide).

The catalogue (bzc.48): 24 passable decorations and 19 props (14 of one
cell, 5 of two cells; the fallen log and the toppled statue have two looks),
45 sprites from 16 PixelLab calls (US$1.31). Contact sheet:
[`../sheets/decorations.png`](../sheets/decorations.png); in context:
`npm run map:poster -- --map decorations --out <file.png>`.

| Kind | Id (name) | Grounds | Looks (px) |
| --- | --- | --- | --- |
| Passable | `butterflies` (Butterflies) | grass, jungle, steppe | 29x26 |
| Passable | `snail` (Snail) | grass, jungle | 25x18 |
| Passable | `songbird` (Songbird) | grass, steppe | 25x21 |
| Passable | `molehill` (Molehill) | grass, steppe | 28x17 |
| Passable | `mushroom-ring` (Mushroom Ring) | grass, jungle | 28x23 |
| Passable | `hedgehog` (Hedgehog) | grass | 27x21 |
| Passable | `autumn-leaves` (Autumn Leaves) | grass, steppe | 29x20 |
| Passable | `clover` (Clover) | grass, jungle | 25x23 |
| Passable | `dragonfly` (Dragonfly) | jungle, grass | 22x19 |
| Passable | `tree-frog` (Tree Frog) | jungle | 24x19 |
| Passable | `swamp-reeds` (Swamp Reeds) | jungle, grass | 23x29 |
| Passable | `jungle-flower` (Jungle Flower) | jungle | 26x20 |
| Passable | `thistles` (Thistles) | steppe, grass | 26x30 |
| Passable | `crow` (Crow) | steppe, grass, wasteland | 28x23 |
| Passable | `cart-wheel` (Cart Wheel) | steppe, grass | 26x24 |
| Passable | `cairn` (Cairn) | steppe, badlands | 24x25 |
| Passable | `lizard` (Lizard) | badlands, steppe | 26x21 |
| Passable | `agave` (Agave) | badlands, steppe | 24x20 |
| Passable | `pot-shards` (Broken Pot) | badlands | 28x24 |
| Passable | `scorpion` (Scorpion) | badlands, wasteland | 22x23 |
| Passable | `grave-marker` (Grave Marker) | wasteland | 20x26 |
| Passable | `dead-weeds` (Dead Weeds) | wasteland | 28x23 |
| Passable | `toadstools` (Toadstools) | wasteland, jungle | 24x23 |
| Passable | `broken-spear` (Broken Spear) | wasteland | 24x27 |
| Prop 1x1 | `big-boulder` (Big Boulder) | grass, steppe, jungle | 58x52 |
| Prop 1x1 | `stump-cluster` (Stumps) | grass, steppe | 56x44 |
| Prop 1x1 | `broken-cart` (Broken Cart) | grass, steppe | 54x53 |
| Prop 1x1 | `standing-stones` (Standing Stones) | grass, steppe, badlands | 50x61 |
| Prop 1x1 | `giant-mushroom` (Giant Mushroom) | jungle, grass | 56x61 |
| Prop 1x1 | `thornbush` (Thornbush) | steppe, badlands, wasteland | 61x54 |
| Prop 1x1 | `dead-tree` (Dead Tree) | wasteland, badlands | 54x61 |
| Prop 1x1 | `termite-mound` (Termite Mound) | steppe, badlands | 54x62 |
| Prop 1x1 | `ruined-pillars` (Ruined Pillars) | grass, steppe, badlands | 53x62 |
| Prop 1x1 | `stone-head` (Stone Head) | jungle | 62x61 |
| Prop 1x1 | `beast-skull` (Beast Skull) | wasteland, steppe, badlands | 64x52 |
| Prop 1x1 | `basalt-spikes` (Basalt Spikes) | wasteland, badlands | 51x61 |
| Prop 1x1 | `saguaro` (Saguaro) | badlands | 42x62 |
| Prop 1x1 | `hollow-stump` (Hollow Stump) | jungle, wasteland | 62x61 |
| Prop 2x1 | `fallen-log` (Fallen Log) | grass, jungle, wasteland | 123x63, 112x60 |
| Prop 2x1 | `toppled-statue` (Toppled Statue) | grass, jungle | 110x46, 107x59 |
| Prop 2x1 | `beast-skeleton` (Beast Skeleton) | badlands, steppe, wasteland | 113x61 |
| Prop 2x1 | `ruined-wall` (Ruined Wall) | jungle, grass | 128x60 |
| Prop 2x1 | `broken-catapult` (Broken Catapult) | wasteland, grass | 90x63 |
| Passable | `arctic-hare` (Arctic Hare) | snow | 22x28 (2 looks) |
| Passable | `snowy-owl` (Snowy Owl) | snow | 25x25 (2) |
| Passable | `fox` (Fox) | snow | 29x21 (2) |
| Passable | `snowman` (Snowman) | snow | 28x25, 18x30 |
| Passable | `frozen-shrub` (Frozen Shrub) | snow | 23x20, 23x22 |
| Passable | `snow-tufts` (Snow Tufts) | snow | 23x20, 24x22 |
| Passable | `paw-prints` (Paw Prints) | snow | 22x22, 23x22 |
| Passable | `ice-crystals` (Ice Crystals) | snow | 22x21, 22x22 |
| Prop 1x1 | `ice-boulder` (Ice Boulder) | snow | 61x55, 62x53 |
| Prop 1x1 | `ice-spire` (Ice Spire) | snow | 48x61, 46x61 |
| Prop 1x1 | `abandoned-sled` (Abandoned Sled) | snow | 62x42, 61x41 |
| Prop 1x1 | `snowdrift` (Snowdrift) | snow | 62x57, 62x60 |
| Prop 2x1 | `mammoth-skeleton` (Mammoth Skeleton) | snow | 127x55, 128x49 |
| Prop 2x1 | `frozen-log` (Frozen Log) | snow | 124x63, 121x64 |

Winter (bead bzc.87, set `winter-decorations`, 5 calls): 8 passable kinds
and 6 props, two looks each, snow only, so every other ground decorates as
before. The hare and the fox move a little, the owl hops
(`LIVING_MOTION`). Snow gets a second sprinkle of its own passable
decorations (`DECORATE.snowExtraShare`, its own random stream). The frozen
shrubs and straw tufts keep a thin snow-coloured base: on the snow ground
it reads as a little drift, so they were accepted.

### The desert (bead bzc.88)

Studio set `art/sets/desert-decorations` (same recipes and crops as above),
sand only, two looks each: passable `desert-tumbleweed` (Tumbleweed),
`scarab`, `dry-grass`, `desert-flower`, `barrel-cactus`, `ox-skull`,
`sand-snake`, `pear-pads` (Prickly Pear), `bone-heap` (Old Bones),
`dry-shrub` and `fennec`; props `sandstone-boulder`, `broken-column` and
`buried-head` (1x1), `fallen-pillar` and `temple-ruin` (2x1). The lizard,
scorpion, saguaro, beast skull and beast skeleton also stand on sand. The
tumbleweed and the skull share a subject with steppe doodads, so the sand
draws no imported doodads (its art family has none): the two never meet. Living ones
move (`LIVING_MOTION`): the tumbleweed rolls a few pixels to and fro, the
scarab creeps, the fennec breathes, the snake flicks. The sand gets a
second, sand-only pass of single passable pieces (`DECORATE.sandBias`).
Three recipes (`small-a`, `props-2x1-a`, `props-2x1-b`) were refused by the
provider's policy check (no candidates); they are recorded as `FAILED`.

They are new subjects, not repeats of the older doodads (bushes, flower
patches, stones, mushroom pairs, ferns, palms, small logs, tumbleweed, the
cattle skull, cacti, rocks, the small crater, stumps, bones, ash, twigs):
`tests/assets/decorations.test.ts` checks no id equals a doodad kind.

`?view=map&map=decorations` shows every look on each ground beside a hero.

### The frosting (bead bzc.115)

Studio set `art/sets/candy-decorations` (same recipes and crops as above;
4 calls), frosting only, so every other ground decorates as before.
Passable, two looks each: `gumdrops`, `cane-sprig` (Candy Cane),
`melting-cone` (Melting Ice Cream: a dropped cone melting into a puddle),
`gummy-worm`, `sugar-mouse`, `sprinkles`, `marshmallows`,
`licorice-knot`, `chocolate-drops` and `gingerbread-rabbit`. Props:
`giant-cupcake`, `gumdrop-boulder` and `rock-candy` (1x1, two looks),
`fallen-cane` (Fallen Candy Cane), `chocolate-bar` and
`gingerbread-fence` (2x1). Living ones move (`LIVING_MOTION`): the gummy
worm creeps, the sugar mouse twitches, the gingerbread rabbit breathes.
The frosting gets a second sprinkle of its own passable decorations
(`DECORATE.frostingExtraShare`, its own random stream, rounded up so a
crowded candy zone still gets one).

Rejected on sight in this set: loose round candies, wrapped sweets and
stars (coins and pickups), a heap of jelly beans (a gem pile), licorice
shapes that read as letters, a small lollipop and a giant melting cone
(repeats of the lollipop trees and of the passable cone), purple and
primary colourways off the Kingdom's palette (FACTION_CANDY 10.1).

More frosting (bead bzc.124, set `art/sets/candy-decorations-b`, the same
recipe, 3 calls): passable, two looks each, `gummy-cub` (Gummy Bear Cub,
yellow and red), `marzipan-snail` (creeps), `sugar-butterfly` (flaps) and
`sugar-grass` (Spun-Sugar Grass); props `macaron-stack` and
`gingerbread-ruin` (1x1, one look each). The same rejections held: the
takes of a lollipop, wrapped bonbons, a jelly-bean heap and loose cherries
were turned down or withdrawn after review (lollipop trees, pickups, a gem
pile).
### The volcanic plains (bead bzc.125)

Studio set `art/sets/volcanic-decorations` (same recipes and crops as
above; 4 calls), volcanic only, so every other ground decorates as before.
Passable, two looks each: `lava-vent`, `obsidian-shards`,
`brimstone-pool` (a sulphur pool), `charred-bones`, `fumarole` (a rock
chimney puffing embers), `fire-salamander`, `cinder-heap`, `fire-lily`,
`ember-beetle` and `smouldering-stump`. Props: `basalt-columns`,
`demon-horn-rock`, `obsidian-spire` and `magma-boulder` (1x1, two looks),
`charred-log`, `scorched-skeleton`, `basalt-wall` and `obsidian-ridge`
(2x1). Living ones move (`LIVING_MOTION`): the vent, the pool, the
fumarole, the cinder heap and the stump glow (motion `glow`: their hot
pixels, `isHot`, brightened and drawn over the sprite at a slow pulse,
`glowAlpha`), the salamander twitches, the beetle creeps. The lava gets a
second sprinkle of its own kinds (`DECORATE.volcanicExtraShare`, its own
random stream).

Rejected on sight in this set: bright sulphur crystals and round sulphur
heaps (gold and gem pickups), flat lava scribbles with no rock body,
plain pumice pebbles (the rock doodads), single thin shards.

**Lake of Fire** (bead bzc.183, recipe `fire-pool-a`, 1 call, US$0.08):
`lake-of-fire`, a two-cell prop with two looks (95 x 59 and 94 x 44), a
rocky ring holding molten lava with flames. It is one of the volcanic
two-cell props and is placed like them, so it is rare: volcanic areas are
crowded and seldom have room for a two-cell prop (about one volcanic map in
ten). Rejected: a brick rim (a man-made basin) and a crescent rim open at
the back (a bowl).

### The swamp (bead bzc.126)

Studio set `art/sets/swamp-decorations` (same recipes and crops as above;
6 calls), swamp only, so every other ground decorates as before; the
older dragonfly, swamp reeds, toadstools, hollow stump and fallen log also
stand on the swamp. Passable, two looks each: `lily-pads` (Water Lilies),
`cattails`, `glow-mushrooms`, `will-o-wisp` (Will-o'-the-Wisp: a ghost
light with a trailing tail), `frog-stone` (Frog on a Stone),
`bog-bubbles` (Bubbling Bog), `heron`, `bog-cotton`, `swamp-turtle` and
`reed-skull` (Skull in the Reeds). Props, two looks each:
`fungus-stump` (Rotten Stump), `mangrove-roots` and `mossy-crag` (1x1),
`sunken-rowboat` and `rotten-boardwalk` (2x1). Living ones move
(`LIVING_MOTION`): the wisp hovers, the frog and the heron breathe, the
turtle creeps. The swamp gets a second sprinkle of its own passable
decorations (`DECORATE.swampExtraShare`, its own random stream).

Rejected on sight in this set: plain round glowing orbs (a magic pickup),
round brown mud balls (pebbles or cannonballs), a plain mud mound (a
molehill), a narrow carved bog idol (36 px: a one-cell prop must fill over
half its cell), a plain hollow stump and round boulders (repeats), thin
root lines and spiky planks (noise at 1x).

## Scenery (bead bzc.194)

The user: the maps are "way, too empty" next to a Heroes II map. Bead
bzc.181 found our object count per tile already higher; the fullness of the
reference comes from large sprites, decoration and broken ground. Scenery is
a second, renderer-only layer of larger non-blocking pieces (studio set
`art/sets/map-scenery`, derived to
`public/assets/terrain/scenery/<ground>/<name>.png`, listed in
`src/assets/scenery.ts`). No map data, rules, saves, hit testing or hover
know it.

- **Clumps** (`layer: "clump"`, generated on 64 x 64, about 45-62 px wide):
  low standing pieces, drawn with the trees and doodads, sorted by their
  foot: bushes, ferns, tall grass and reeds, low rocks, stumps, fallen
  branches and logs, cacti.
- **Patches** (`layer: "patch"`, generated on 128 x 64, about 80-125 px
  wide): wide flat pieces painted with the ground, under every shadow and
  sprite: flower drifts, grass tufts, pebbles, twigs, bones, puddles and
  pools (purely visual), snow drifts, sand ripples, ash, cinders.
- Grounds: grass, jungle, steppe, badlands, wasteland, volcanic, snow,
  sand, swamp, and since bead bzc.193 the candy `frosting` (chocolate): mint
  bushes, iced truffle rocks, pink candy grass, a wafer roll; sugar flowers,
  mint and pink tufts, caramel and cream puddles, biscuit crumbs and
  marshmallow bits (`frosting-*` recipes, 3 calls, US$0.24). Round golden
  wafer stepping stones were rejected: they read as coins.
- **Calmer than pickups.** The renderer draws a toned copy
  (`src/render/map/scenery-paint.ts`): the black outline becomes a dark tone
  of the ground and colours move part of the way to the ground's mean. No
  shadow, so a clump never looks like a prop in the way.
- **Placement** (`src/render/map/scenery.ts`): one hashed candidate per grid
  square with a noise field for thickets and bare stretches; only on open,
  bare cells of the piece's own ground, never on water, a road, an obstacle,
  an object or a map decoration; clumps stay a cell away from loose loot,
  off the middle column of a cell (where pickups stand), apart from each
  other and from the lone doodad trees; one look is not repeated near
  itself. Small doodads under a clump are not drawn. On the swamp, a patch
  or clump in the way of a bog pool, and a small doodad on one, give way to
  the pool (bead bzc.205, [grounds.md](grounds.md#calmer-grounds-and-bog-pools-bead-bzc205)).

Recipe: `generate-image-v2`, no background, layers `style`,
`light-south-west`, `class-doodad`, subject; one call per ground for clumps
(four subjects on 64 x 64, 16 candidates) and one for patches ("one wide,
very flat, sparse ... decoration", four subjects on 128 x 64, one candidate
each). "Spread across the image with gaps between its parts" gives open
drifts that do not read as ground plates. Review sheet:
[`../sheets/map-scenery.png`](../sheets/map-scenery.png).

## Sea scenery (bead bzc.201)

The user: "On the sea there is not enough stuff. More flotsam and jetsam,
small islands, that kind of stuff. don't go overboard". A render-only layer
on the open water of naval maps (`src/render/map/sea-scenery.ts`, art in
`src/assets/sea-scenery.ts`, files `public/assets/terrain/scenery/sea/`):

- Pieces: two plank looks, a mossy barrel, a barrel half sunk, two gulls
  sitting on the water, two kelp clumps just under the surface (studio set
  `sea-objects`, recipe `sea-bits-a`, 64 x 64, one call, 16 candidates,
  US$0.08), and the six small reef stubs in a foam collar.
- Drawn in the water like the sea sites (sea-paint.ts): floating pieces
  sunk a few rows at a waterline with foam, kelp faint and tinted under the
  surface; every piece 22% of the way to the water's colour, so none reads
  as a thing to take.
- Placement: one hashed candidate per 140 x 120 px square, kept with a
  share of 0.5 times a slow noise field; only on open water away from the
  shore's foam, never on a reef, a current, an object or the cells round
  it, and one look not twice within 400 px. A pure function of the map
  (the objects as made), naval maps only: lakes and dry maps are unchanged.
  The Saltglass Isles get 122 pieces on 2333 water cells, The Tenfold
  Shore 455 on 5461 (about one per 12-19 water cells).
- Rejected takes: square boards and a bundle of sticks (read as a raft or
  the Flotsam pickup), the bright clean barrels (loot), a sleeping gull (a
  lump), a crested gull, a single frond and an upright weed (land plants).
- **Since bead bzc.242** (the user: "Most of the stuff floating on the sea
  is just decoration. it is supposed to be resources"): the planks and
  barrels are no longer strewn (they looked like loot; their files and
  outputs are gone, the masters stay), and a map's sea gets at most a
  third as many pieces as it has sea pickups on its water
  (`seaSceneryCap`), drawn from the candidates by a hash so they spread
  over the whole sea. What is left: the gulls, the kelp and the reef
  stubs. The Saltglass Isles now get 16 pieces, The Tenfold Shore 30.

## Placement (bead bzc.72)

The art-free kinds (id, name, line, grounds, passable, footprint, number of
looks) live in `src/data/decorations.ts`, so the map code can place them;
`src/assets/decorations.ts` adds the sprites. `src/core/map/decorate.ts`
places them last on every map (generated maps after their objects, named
maps after their edits), seeded from the map: `GameMap.decorations` lists
them and each prop cell carries `MapCell.prop`, which `isPassable` reads, so
pathfinding, the AI and every reach check treat a prop as a wall (also on
the Green Road). They are saved with the map. `MapView.setMap` draws the
map's own decorations; a passable one stands on a point of its cell picked
by a hash of the cell. Their cells count as featured, so doodads and spill
trees keep off them. Props get a soft contact and cast shadow.

Rules (orchestrator calls under "decide yourself"; tunables in
`DECORATE`):

- Passable: about 7 per 100 open cells, in clusters of one to three (one
  kind or a little mix of the ground's), never on a road, an object, a pass
  or gap corridor, beside a pickup or artifact (no loot look-alikes) or in a
  town's yard.
- Props: about 2.6 per 100 open cells, three cells apart. Half in place of
  an edge tree with open ground to its south (a wall stays a wall, so
  movement is unchanged; the wood keeps its outline: no lone or
  corner-joined trees). The rest on open ground, mostly against forest and
  rock: two cells from every entrance (off approaches and zones of
  control), three from a town's entrance, off roads and corridors, never
  leaving a way less than two cells across, the open cells round it joined
  close by, and a way round it at most one step dearer. Two-cell props are
  tried first along the woods.
- Hovering a prop names it with its line and "Blocks the way."

## Geometry

| Kind | Generated on | Derived file | Seat |
| --- | --- | --- | --- |
| Passable | 32 x 32 | opaque box + 1 px (at most 32 px a side) | foot on a ground point in its cell, default the cell centre |
| Prop, 1 cell | 64 x 64 | opaque box + 1 px | foot on the cell's bottom centre, `SEAT_PX.site` (4 px) above its bottom |
| Prop, 2 cells | 128 x 64 | opaque box + 1 px | foot on the footprint's bottom centre, 4 px above its bottom |

- Generated at native display size; never scaled, never mirrored.
- Crop: the opaque box plus 1 px left, right and top; the last row is the
  foot (bottom centre of the image). Stray rows a tiled neighbour leaves at
  the canvas edge are cropped away.
- Props never rise above their own row (at most 76 px tall), so they draw
  in the body pass with the trees and peaks, sorted by their foot; heroes
  and objects draw over passable decorations.

## Readability

- Hierarchy: units > towns > map objects > props and trees > decorations >
  ground. Props use the prop class layer (dark outer outline, soft inner
  lines, calmer than buildings); decorations the doodad class layer.
- A passable decoration is smaller than a 40 px pickup and never a thing a
  player would try to pick up: helmets, whole jars and anything shiny are
  rejected as loot look-alikes.
- Rejected on sight: ground patches or earth smears under the piece, plan
  views from straight above, rings that read as a well, near duplicates of
  a doodad or another decoration, thin lines that turn to noise at 1x.

## Recipe

`generate-image-v2`, no background, no style image (like the doodads,
trees and peaks of the same layer). Layers: `style`, `light-south-west`,
`class-doodad` (passable) or `class-prop` (props), subject. One call per
ground for passable decorations with a mixed subject ("each image a
different one of these: ..."): 64 candidates at 32 x 32, about 16 of each
subject. Props: four subjects per 64 x 64 call (16 candidates); one subject
per 128 x 64 call (4 candidates).

Worked: colours as hex; "small and low, about half of the image wide, much
smaller than a person" for passable details; "fills one map cell, about
three quarters of the image wide" for props; "across the image from left
to right, nearly the full image wide" for two-cell props.

Did not work: "two dragonflies" gives one; a crater seen from the front
comes back as a plan view or a stone ring; "half sunk in the earth" draws
an earth patch (a ground plate); a raven duplicates the crow; a rusty
helmet, a whole jar and a golden haystack read as loot or a resource pile;
a spear without its head reads as a twig.

## Acceptance

- Reviewed per recipe on a contact sheet (native and enlarged, light and
  dark), then in context with `?view=map&map=decorations`.
- `tests/assets/decorations.test.ts`: every look is a manifest asset with
  its foot on the last row, passable looks at most 32 px, props inside
  their footprint and row.
