# Mountains asset contract

Status: approved by the user (bead `border_marches-xaj.30`, 2026-11-22; the
orchestrator's call after the user rejected the code-drawn relief for its
dithered style and its from-above view). Since bead `border_marches-xaj.29`
the peaks are the only mountain renderer (see
[Retired renderers](#retired-renderers)). Specialises [`../ART_DIRECTION.md`](../ART_DIRECTION.md) for
the front-view peaks that make up every mountain range on the adventure map.

## Direction

A range is built the way the approved forest is built: a dense, y-sorted crowd
of small hand-style sprites whose bodies overlap into one mass. Every peak is
drawn from the same viewpoint as the trees, units and buildings (the front,
camera slightly above, base at the bottom, summit against the background),
with their dark outline and chunky flat shading, lit from the bottom left.

Mountains do not blend between terrains. The ground under a peak's foot picks
its family, and a hard change between two families is allowed.

**Fewer, larger forms (bead `border_marches-xaj.32`, 2026-11-27).** The user
asked for ranges "less like a pile of individual rocks" that "blend with their
native terrain the way they do in Homam2". A range is now laid from
**massifs** first: big forms of two or three joined summits, about two cells
wide, whose lower slopes are painted in the colours of their own ground
(meadow grass, straw, red scree, snowfield, drifted sand, ash, jungle moss)
and whose foot has no outline, so the range rises out of its plain the way
the Heroes II green mountains do. The smaller tiers fill only what the
massifs leave, mostly along the edges and in narrow runs. The grass family's
older tiers are toned toward the meadow's green so they sit with the massifs,
and the underlay between sprites is the ground itself in shade.

**Every family (bead `border_marches-bzc.140`, 2026-11-27).** The candy,
swamp and volcanic ranges got massifs of their own the same way: gumdrop
summits whose icing skirt is the frosting's own pale pink, mossy peat
summits on mud-coloured slopes, and basalt summits on the volcanic plain's
dark cinder (the wasteland massifs they borrowed stood on a pale ash rim).
The jungle's and the desert's older tiers are toned toward their ground as
the grass family's are.

**Chunkier: great massifs (bead `border_marches-bzc.145`, 2026-11-27).** The
user found the decluttered ranges "much better" and asked for "one more step
of that": fewer, bigger forms. A range is now laid from **great massifs**
first: one mountain of three or four summits on one body, about three cells
wide (256 px), slopes in the ground's own colours and an open foot like the
massifs. Then the massifs, then the smaller tiers. Behind the tapered
foothill edge even a thin range (three Mountain cells in four are edge
cells) prefers peaks and summits to foothills, the interior hardly ever
takes a foothill, every foothill stands a little further apart, and a hole is
closed by the biggest form that fits (great massif, massif, summit, peak,
foothill). The switch: `CHUNKY_MOUNTAINS_DEFAULT` in
`src/render/map/scene.ts` (on), overridden per page by `?mountains=classic`
(the ranges of bead xaj.32, placed exactly as before) or `?mountains=chunky`;
`npm run map:poster -- ... --mountains classic` renders the comparison. A
family with no great massifs keeps the xaj.32 rules.

## Inventory

Studio set `art/sets/peaks`, derived files in
`public/assets/terrain/peaks/<terrain>/<tier>-<n>.png`, listed in
`src/assets/peaks.ts` (`PEAK_ASSETS`).

| Ground | Family | Shape |
| --- | --- | --- |
| Grass | green mountains | rounded grassy bodies with grey rock crests |
| Jungle | karst | steep limestone towers under moss and vines |
| Steppe | dry crags | jagged tan and brown rock peaks |
| Badlands | buttes | red-orange flat-topped strata, mesas and hoodoos; since bzc.198 every small tier stands on a talus skirt (set `badlands-peaks`, see [Badlands on the ground](#badlands-on-the-ground-bead-bzc198)); since bzc.209 every top is seen from above like the other families (set `badlands-high`, see [One view for the badlands](#one-view-for-the-badlands-bead-bzc209)) |
| Wasteland | basalt | dark jagged spires with thin ember cracks |
| Volcanic (bzc.177) | warm dark basalt | every tier of its own (set `volcanic-peaks`), some summits with glowing craters and lava; see [Volcanic mountains](#volcanic-mountains-bead-bzc177) |
| Snow (bzc.87) | alpine | blue-grey rock under snow caps and snowfields; set `winter-peaks` (10 foothills, 12 peaks, 7 summits; 6 calls) |
| Frosting (bzc.193) | chocolate | ridged milk-chocolate mountains and rounded hills under cream and strawberry icing; set `candy-looks`, all five tiers ([Chocolate](#chocolate-bead-bzc193)) |
| Swamp (bzc.126) | mossy peat | dark peat rock under thick olive moss, mossy hummocks and crags with roots; set `swamp-peaks` (see its verdicts) |

Each family has three tiers: `foothill` (from 56 x 44 requests), `peak` (from
80 x 64) and `summit` (from 120 x 88): 170 accepted sprites of 284 takes, 31
PixelLab calls. Every take has a verdict in `art/sets/peaks/verdicts.json`.

The fourth tier, `massif` (bead xaj.32), is the studio set
`art/sets/range-massifs` (layer `class-massif`), files
`public/assets/terrain/peaks/<terrain>/massif-<n>.png`: 49 accepted of 72
takes in 18 calls (US$2.08; bead bzc.140 added 15 of 20 takes in 5 calls,
US$0.58), generated at 160 x 112 or 168 x 104 (four candidates a call) and
cropped to about 131-161 x 45-89.

| Family | Massifs | Shape |
| --- | ---: | --- |
| Grass | 7 | rounded and twin green summits on long ridges, some with grey rocky crowns, slopes in the meadow's own green |
| Steppe | 4 | jagged tan rock summits over a straw-grass foot (massif 1 retired by bzc.167: a clipped subject) |
| Badlands | 7 | flat-topped buttes and mesas on one strata ridge over a red scree skirt (4-7 redrawn by bzc.209, set `badlands-high`) |
| Snow | 5 | snow-capped twin and triple summits over a snowfield foot |
| Sand | 7 | sandstone mesas, spires and wind-carved knobs over drifted sand |
| Wasteland | 4 | jagged basalt ridges with ember cracks over an ash foot |
| Jungle | 3 | limestone towers under moss on a jungle-green foot |
| Frosting (bzc.193) | 6 | chocolate massifs under cream or strawberry icing, sharp and rounded, on cocoa feet |
| Swamp (bzc.140) | 6 | rounded and craggy peat summits under olive moss over long mud-coloured slopes |
| Volcanic (bzc.177) | 9 | set `volcanic-peaks` (replaced the bzc.140 four): two glowing volcanoes, three ember-veined ridges, four cold ridges |

The fifth tier, `great` (bead bzc.145), is the studio set
`art/sets/great-massifs` (layer `class-great-massif`), files
`public/assets/terrain/peaks/<family>/great-<n>.png`: 26 accepted of 34
takes in 34 calls (US$2.74; bead bzc.179 added 3 calls, US$0.24, and
replaced two takes). `generate-image-v2` returns one candidate a call
at 256 x 160, so each recipe names a single form. Every take fills its
canvas, so the outputs are cropped to the full 256 px width, and two kinds of
recorded hand edits (`edits` steps) follow: the skirt that runs off each side
is tapered to a point with transparent pixels (otherwise a 15-37 px vertical
cut shows against the plain), and a summit cut flat by the top edge
(six takes: wasteland-a and -c, jungle-c, frosting-b, swamp-c,
volcanic-a) is closed
by a few rows of `pad` plus the summit's own colours and outline.

| Family | Great massifs | Shape |
| --- | ---: | --- |
| Grass | 4 | three or four green summits, some with grey crowns, meadow-green slopes |
| Steppe | 2 | one high craggy tan summit among lower ones, straw foot |
| Badlands | 3 | buttes on a strata ridge, a broad mesa, a stepped ridge with spires (2 and 3 redrawn by bzc.209, set `badlands-high`) |
| Snow | 3 | three or four snow-capped peaks over a snowfield foot |
| Sand | 3 | a tall mesa with a spire, rounded and pointed sandstone summits |
| Wasteland | 2 | jagged basalt summits with ember cracks over ash |
| Jungle | 2 | moss-capped limestone towers on a jungle-green foot |
| Frosting (bzc.193) | 6 | chocolate ranges of three or four iced summits: snow-family, meadow and steppe silhouettes |
| Swamp | 3 | mossy peat summits over mud slopes |
| Volcanic | 3 | bzc.177, set `volcanic-peaks`: a glowing cone, a broken horned caldera, a cold ridge |

Rejected on sight for great massifs, besides the lists here: a round snow
dome (reads as a moon), stacked round table rocks or banded domes (a cake),
loose gumdrops on a plate, a foot of flat horizontal strips, and art drawn in
doubled pixels.

Rejected on sight for massifs, besides the list below: a flat cut bottom or a
rectangular snow or sand plate under the form (with a white line under it),
a heap of separate lumps or blocks (also stacked square boulders and loose
gumdrops beside the form), a cake on a plate, a lone dome on a stump base
(reads as a mushroom), pyramids, and bare rock lower slopes that
sit on the ground as a block.

## Pixel size (bead bzc.179)

Every sprite is drawn 1:1, so the map has one pixel grid only if every take
was drawn on its own canvas's grid. PixelLab does not always do that: a call
can come back drawn at a lower resolution and enlarged inside the requested
canvas. The user saw this as pixelated Candy Kingdom mountains: all four
summits of `candy-peaks/big-b` were enlarged 7/3 (about 51 x 38 drawn into
120 x 88), and the great massifs `snow-d` and `jungle-a` were doubled. The
renderer was not at fault (`CHUNKY_MOUNTAINS_DEFAULT` only picks the great
tier; nothing scales a peak). They were replaced by `big-d` (asked for at
136 x 96, so the native forms keep the old summits' size), `snow-f` and
`jungle-c`.

A fractional enlargement is easy to miss by eye in a contact sheet and has no
exact pixel blocks, so check every take before accepting it:

```sh
node art/review/pixel-size.mjs <raw take or directory>...
```

It prints the rasters whose colour edges fall on a coarser lattice (with no
argument it checks all of `public/assets`).
`tests/assets/pixel-size.test.ts` holds every sprite folder to it, with no
exceptions (bead bzc.178 removed the imported badlands forest clumps, two of
them enlarged).

## Chocolate (bead bzc.193)

The candy gumdrop domes (bzc.115, bzc.140, bzc.145) read as a pile of
identical blobs, pink on pink. The chocolate ranges that replace them are
**restyles of accepted mountains of other families**, so they keep the ridged
range shapes the user likes: `edit-image-pixen` on a great or massif master,
or on a 256 x 256 sheet composed of small sprites (inputs in
`art/review/candy-looks/`, one call restyles a whole tier mix). About
US$0.007 a call. Set `art/sets/candy-looks`; sources are the snow, grass and
steppe families. The prompt (500 characters at most):

"Turn the mountains into chocolate mountains: milk chocolate brown rock
#8a5236, lit #b0714a, dark chocolate shadows #4f2a1d. Thick warm cream icing
#fff3e4 (or strawberry pink #f48ab4) drips in rounded drops from every
summit; lower slopes cocoa brown #7a4a34. Keep the same shapes, positions,
pixel style, transparent background."

Inventory: 6 great, 6 massif, 11 summit, 10 peak and 10 foothill sprites,
mixed cream and strawberry so a range never reads as snow. Greats reuse their
source's crop and taper steps; the other tiers are crops of the opaque box.
Rejected: blue-white icing (reads as snow), grey rock left beside the icing,
faces, lettering, a flat cut base, and half-white boulders (slabs of paper).
`edit-image-pixen` keeps the silhouette, so a range can echo the snow or
grass range it came from where the two meet.

## Geometry

- Generated at native display size and cropped to the opaque box plus 1 px on
  the top and sides; the last row of the image is the foot. Never scaled,
  never mirrored (the sun is at the bottom left).
- Anchor: the bottom centre of the cropped image.
- Placement (`src/render/map/peaks.ts`): blue-noise feet at world coordinates
  inside a wobbled outline, summits deep inside a range and foothills along
  its edge.
- A peak rises at most 40 px above the top edge of the range's northernmost
  cell in its column, and at most 14 px into a cell holding an object. What
  rises over an open cell is drawn in the foreground crown bands, so it covers
  only the feet of a unit standing behind.
- Feet never stand on a road, an object, an entrance or water.
- Massifs (bead xaj.32) are tried before every other tier at each foot at
  least 0.1 field units inside the range, and kept only where their whole
  foot (every 12 px between the 14% insets) stands on Mountain cells inside
  the outline: their broad slopes never spread over a passable cell beside
  the range. Smaller tiers keep further off a massif's face (exclusion
  half-axis down the map 0.5 of the mean height instead of 0.32), and a hole
  is closed by the biggest form that fits (massif, peak, then foothill), with
  no copy of a massif within 150 px.
- Great massifs (bead bzc.145) are tried before the massifs at each foot at
  least 0.15 field units inside the range, under the same whole-foot rule;
  no copy of one stands within 150 px of another. In a family that has
  them: an edge cell behind the outline band wants a foothill 30% of the
  time (62% classic), a peak 48% and a summit 22%; a cell two deep 6%
  foothill, 44% peak, 50% summit; deeper 3% / 27% / 70%; a foothill keeps
  1.3 times the spacing (1.8 inside the range); holes take the great
  massif, massif, summit, peak, then foothill. Placement time is unchanged
  (about 0.3 s for a size M map, 0.8-1.4 s for the 72 x 72 named maps).
- The underlay, inset from the outline, closes pinholes between the sprites:
  the ground's own texture pulled 60% toward the family's slope shadow.

## Readability

- Peaks are calmer than units and pickups: the map draws a toned copy
  (`peak-paint.ts`: 18% toward grey, 6% toward the family's line colour, 26%
  for the pale jungle limestone, which otherwise reads as speckled rubble,
  8% for the desert sandstone).
- The black outline becomes a dark tone of the family's rock, so the lines
  between overlapping peaks sit back and a range reads as one mass.
- Massifs and great massifs keep more of their colour (8% toward grey, no darkening), their
  line is 40% of the way from the family's line colour to its slope shadow,
  and the outline along the lower 45% of their silhouette takes the colour of
  the slope beside it, so the foot melts into the ground. That includes the
  top edge of a wide, low skirt in that band (bead bzc.140: the candy
  massifs' icing skirt otherwise drew a dark rim on the pale frosting).
- The older tiers are toned toward their ground (`GROUND_LIFT`), so they sit
  with the massifs: the grass family's deep forest green has its green
  pixels brightened 32% and pulled 45% toward the meadow's hue; the jungle's
  moss is brightened 30% and pulled 55% toward the jungle floor's green and
  its limestone pulled 32% toward it (bead bzc.140); the desert's tan
  sandstone is brightened 10% and pulled 55% toward the dunes' gold (bead
  bzc.140).
- Spacing is per family (`PEAK_SPACING`): the spiky basalt gets the most air.
  Inside a range a foothill only fills a real hole.
- No two copies of a sprite stand within 64 px, and a sprite prefers no copy
  within 150 px.
- Rejected on sight: clipped subjects, crater tops seen from above, terraced
  "cake" shapes, column stripes (noise in a crowd), arches, built-looking
  boxes and anything that reads as a tree or a bush.
- Clipped sides (bead bzc.167): a side whose outermost painted column runs
  straight down 8 rows or more of rock or slope (not outline) is a cut.
  Up to 24 rows the sprite stays, listed in `PEAK_CLIPPED`, and the placer
  keeps that corner on rock inside the range; a taller cut is a clipped
  subject and is retired (steppe massif 1, a 40 px wall that showed as a
  vertical cut wherever it stood on a range's east side). The test in
  `tests/render/peaks.test.ts` measures every sprite against the list.
- Beside a wood a peak's foot centre stays on rock or free ground, but the
  two ends of its foot may stand in the wood (bead bzc.167), so a range's
  flanks run in among the trees instead of every side stopping on the
  wood's cell edge in one straight line.

## Recipe

`generate-image-v2`, no background, layers `style`, `light-south-west`,
`class-peak`, subject. One call returns 25 candidates at 56 x 44, 9 at 80 x 64
and 4 at 120 x 88, of a mixed subject ("each image a different one of
these: ..."). Colours as hex with a shadow tone and a lit tone on the left.

Prompt fragments that worked:

- View (in `class-peak`): "a standing object seen from the front with the
  camera only slightly above it, exactly like a tree or a building on the same
  map: we see its front face rising up and its summit against the empty
  background, never its top from above".
- Grass: "Grass #3f7d45, shadow #2a5a38, lit #69a659 on the left; rock #8d8a7c,
  shadow #5c5a54".
- Jungle: "Limestone #a8a48c, shadow #6e6e5c; vines and moss #3f8a4e, shadow
  #24603f".
- Steppe: "Rock tan #b8965e, shadow #7c5f3a, lit #d9bd82 on the left faces".
- Badlands: "Rock red-orange #c46a3c, shadow #823f28, lit #e39a5c, pale strata
  stripes #e8c07a".
- Wasteland: "Rock charcoal #4e4a50, shadow #2e2b32, lit #77717a on the left
  faces, a few thin ember cracks #a05a30".
- Snow: "Rock blue-grey #6e7684, shadow #474e5c, lit #949cab on left faces;
  snow #eef4fa, shadow #b4c4d8 on right faces"; summits with a negative of
  "terraces, steps, crater, flat top" (the first summits came back as
  banded cakes and a crater).
- Frosting (bzc.115, retired by bzc.193): "Strawberry pink #d65a94, shadow #9c3468, lit #ee8cb8 on the
  left faces; white icing #fff4ec (shadow #e3cfc4) poured over the top in
  rounded drips"; a pile of many small gumdrops (speckle), thin crystal
  needles and a terraced take were rejected. The description limit (2000
  characters with the layers) leaves room for three subjects a call.

Massifs (`class-massif`, bead xaj.32): "one big mountain massif ..., a broad
range of two or three joined summits", "a thin dark outline along the
summits and upper ridges only", "its lower slopes spread wide and low and
flatten out at the bottom edge of the image". The subject names the ground's
own colour for the lower slopes, for example "Its slopes are the meadow grass
of the plain around it: grass #8bb95e, lit #a6cf6e on the left faces, shadow
#5e8f45 and deep gullies #44703c on the right faces" (ground means measured
from the textures: grass #8bb95e, steppe #ccb86f, badlands #b36a45, snow
#d5e2f5, sand #e4b962, wasteland #79726b, jungle #65a25a; bead bzc.140:
frosting #fad5dd, swamp #4f502d, volcanic #42373f). Adding "tapering
out (to points) at both sides" and negatives "flat cut bottom, straight
bottom edge, line under it" fixed the boxy plates of the first steppe and
snow takes; the sandstone ones kept coming back with a cut base until the
subject said "rising out of sand dunes".

Bead bzc.140, the same layers: frosting "two round strawberry gumdrop
summits on a long iced ridge ... its lower slopes are smooth pale pink
frosting like the plain around it, #fad5dd, shadow #e2a9bf" (negatives
"cake, strawberries, cubes, blocks" after a strawberry cake and a row of
rock-candy cubes); swamp "peat rock #5a5040 ... olive moss #6b7f3c on the
upper slopes; its lower slopes are wet mud like the swamp around it,
#4f502d, shadow #3a3b22, lit #646638" (negatives "mushroom, stump" after a
moss dome on a stump); volcanic "rock charcoal #4e4a50 ... a few thin
glowing ember cracks #d0682c; its lower slopes are dark cinder like the
volcanic plain around it, #42373f, shadow #30282e, lit #5a4c56". All three
worked at the first call; the description limit leaves about 600
characters for the subject.

Great massifs (`class-great-massif`, bead bzc.145): "one great mountain ...,
a long massive range of three or four joined summits of different heights
on one broad body", the massif's outline and foot clauses, at 256 x 160;
the subject names one form (only one candidate comes back) and the same
ground colours as the massifs. The fragment had to be shortened to fit the
2000-character limit with a subject. Takes run off the canvas: "all well
below the top edge" in the subject did not reliably stop a cut summit
(wasteland-c and swamp-c still had one), so tops are capped and sides
tapered in the outputs.

## Acceptance

- No ground plate, shadow or second object in the image.
- Lit from the left; no mirrored copies.
- Reviewed per recipe at native size and enlarged on light and dark, then in
  a whole-map poster (`npm run map:poster -- --seed N --size M --out file.png`)
  beside trees, units and buildings.

## Volcanic mountains (bead bzc.177)

The borrowed wasteland basalt was cool lavender-grey with a few hairline
embers: on the volcanic plain it read flat and bland. The volcanic family now
has every tier of its own (set `volcanic-peaks`, generate-image-v2 at native
size, layers `style`, `light-south-west`, the tier's class): 8 foothills, 9
peaks, 6 summits, 9 massifs and 3 great massifs, warm dark basalt `#4c3a38`
(shadow `#2a1d1e`, lit `#80645a`) on dark cinder `#43312c`. The bzc.140
volcanic massif outputs are retired (their masters stay).

- **Focal points, not candles.** Only some sprites carry fire (2 of 9
  massifs with craters and 3 with thin veins, 2
  of 3 greats, 2 of 6 summits, 3 of 9 peaks, no foothill). A first mix with
  glowing craters in a third of the small tiers read as a field of candles:
  foothills and small peaks repeat along every edge.
- **Toning** (`VOLCANIC_ROCK` in `peak-paint.ts`): the rock is pulled 34%
  toward grey and 24% toward its line colour so it sits on the ground's
  value; hot pixels keep all their colour.
- **Edits.** Side skirts cut by the canvas are tapered (massifs 18 px,
  greats 30 px); `great-ridge-b`'s pale tips, which read as snow, are
  repainted in the lit rock.
- **Rejected:** terraced or stepped forms (many takes), crater drums seen
  from above, wide flat lava bands, a caldera drawn at half resolution
  (`great-caldera-a`, flagged by `art/review/pixel-size.mjs`), and a ridge
  with pink-tan lit faces.

13 calls, US$1.23.

## Badlands on the ground (bead bzc.198)

The user liked the cracked badlands ground and the buttes but saw them
"float": the ground reads as seen from straight above, the mountains from
the side, and the small tiers changed view from sprite to sprite (some flat
tops seen from above, some cliffs seen from below, some at eye height).
Grass, desert, snow and volcanic ranges did not have the problem.

**Why they floated.** Measured against the great massifs and massifs (which
sit well): every bead xaj.30 badlands foothill, peak and summit stood on a
flat, black-outlined bottom edge with its banded cliff running straight down
to it, in the rock's saturated red, with no talus; the cracked plain's dark
polygon lines ran right up to that edge, and between the sprites the
underlay was the same cracked texture at 40% contrast. The big forms have a
talus skirt in the ground's own colour and an open foot.

**What changed.**

- All 36 small-tier sprites are retired (their `peaks` outputs; masters
  stay) and redrawn in set `art/sets/badlands-peaks`: 10 foothills, 8 peaks,
  11 summits (generate-image-v2, style image the accepted `great-1`). A new
  class layer `class-butte` pins the view (camera a little above, the flat
  top only a thin sliver, about a tenth of the height, never from above or
  below) and stands every butte on a broad talus skirt of scree in the
  plain's colours (`#b06e38`, shadow `#8a5530`, lit `#c88048`). Four peaks
  whose skirts ran 4-7 px off the canvas sides are tapered by recorded
  `edits`.
- Every badlands tier is painted as a massif (`OPEN_FOOT_FAMILIES` in
  `peak-paint.ts`): no outline along the lower 45%, the lighter tone.
- The underlay between the buttes is scree, not cracks: tone `[150, 88,
  50]` (the talus shade) at 0.85 (`PEAK_UNDER_MIX`), up from 0.6.
- An apron (`PEAK_APRON`, 0.6): over the half cell of badlands ground beside
  a range the plain eases into that underlay tone, so the cracks fade into
  the talus instead of running up to a cliff. It is a product of bilinear
  shares of the family's rock and of its own ground, so it has no cell
  edges (objects, roads and woods included) and fades to nothing at the
  edge of the badlands ground (a range beside the steppe leaves the steppe
  alone).

The ground texture itself is unchanged.

**Takes.** 7 calls, US$0.76: foothill-a (25 takes, 10 accepted: low buttes
and crumbling fins on talus; rejected mushroom-capped hoodoos, lone pillars
on an outlined foot, boulder heaps), summit-a/b/c (12 takes, 11 accepted;
rejected one flat dark cap at eye height), peak-a (9, all rejected: drawn
over the 80 x 64 canvas), peak-b (9, 8 accepted; rejected a two-tier cake),
peak-c (9, all rejected: "about two thirds of the image wide" made them
bigger). Every take passed `art/review/pixel-size.mjs`.

## One view for the badlands (bead bzc.209)

The user still saw the badlands buttes change view: "some buttes are seen
from above and some from below ... all the other mountains are seen slightly
from above". The rule for every badlands butte, mesa and spire is now the
other families' view: **the camera looks down at about thirty degrees, so
every flat top is a visible lit surface with its far and near rim drawn**
(desert `summit-1`, `summit-4` and badlands `great-1` are the yardstick). A
top drawn as a flat line, a rounded dome or a thin arc with no near rim reads
as eye level or from below.

**Audit** of the 38 badlands sprites the map drew (10 foothills, 8 peaks, 11
summits, 6 massifs, 3 greats) against the desert, volcanic and winter
ranges: 12 wrong. Foothill 1 (flat line top) and 4 (dome); peak 1 (stump,
top a line); summits 1 and 5 (flat line top), 3 (rounded top, hoodoo cap at
eye height); massifs 4 (long level rim), 5 (rounded tops) and 6 (dome); greats
2 (big mesa seen level, rounded corners) and 3 (fluted cliffs and spires, no
top visible). The fins, spires and the rest show their tops from above.

**Why.** bzc.198's layer `class-butte` asked for "the flat top only as a thin
sliver, about a tenth of its height", and its set negatives included "big flat
top seen from above": both push PixelLab to eye level, where a tenth-high top
easily becomes a line or a dome.

**Fix.** A new set `art/sets/badlands-high` (generate-image-v2 at native size,
style image `great-1` with a usage naming its camera angle) and layer
`class-butte-above`: "the camera is above, looking down at about thirty
degrees, so every flat top is a clearly visible lit flat surface, an oval
about a quarter as deep as its cliff is tall, far rim and near rim both
drawn. Never level with the tops, never from below, no dome tops", plus
bzc.198's talus clauses unchanged (the skirt, the open foot of
`OPEN_FOOT_FAMILIES`, `PEAK_APRON` and the underlay all stay, so nothing
floats). Negatives: "eye-level view, view from below, rounded dome top,
mushroom cap" and the bzc.198 ones less "big flat top seen from above". The
first takes with a pale `#e8a868` top and no strata read as **sawn tree
stumps** (fluting all round a pale oval); later recipes say "bare rock tops
seen from above, lit #e39a5c; pale strata stripes #e8c07a across every
cliff" and add the negatives "tree stump, wood, tree rings, log".

All 12 wrong sprites are replaced, keeping their file names and roughly
their shapes (single butte, butte with spire, twin buttes, mesa with shoulder,
long mesa, stepped ridge with spires), plus a seventh massif (a mesa with two
short spires). Their outputs moved from `badlands-peaks`, `range-massifs` and
`great-massifs` (masters stay). Skirts cut by the canvas side are tapered by
recorded `edits` (greats 30 px, massifs 18, peak 10, summit 10).

**Takes.** 7 calls, US$0.672: summit-a (4, 3 accepted; a stump rejected),
massif-a (4, all rejected: stumps without strata), great-a (1, accepted),
massif-b (4, all accepted), great-b (1, accepted), peak-a (9, 1 used; rejected
craters, terraces and stumps with roots, three good takes not needed),
foothill-a (25, 2 used; rejected terraces, craters, an arch, rubble, wedges,
five good takes not needed). Every take passed `art/review/pixel-size.mjs`.

## Retired renderers

Removed by bead `border_marches-xaj.29` (2026-11-25), with their URL switches,
tests and assets; the whole-map poster of seed 37 (size M) was byte-identical
before and after.

- **Massif sprites** (`?mountains=sprites`, beads `xaj.14` to `xaj.23`): the
  packer `src/render/map/massif.ts`, the `MASSIF_PIECES` manifest entries, the
  studio sets `massif-granite`, `massif-sandstone` and `massif-basalt` (their
  recipes, records, verdicts, masters and `art/refs` style images), the
  derived files under `public/assets/terrain/massifs/`, the scree and rock
  base of the ground painter, and the review scripts that composed them.
  History: [`../MASSIF_ART.md`](../MASSIF_ART.md); spend stays in
  `art/costs.jsonl`.
- **Code-drawn relief** (`?mountains=relief`, beads `xaj.25` and `xaj.28`):
  the heightfield painter `src/render/map/relief.ts` and its lips.
  History: [`../MASSIF_ART.md`](../MASSIF_ART.md) (iterations 9 and 10).

Both are recoverable from git history before the bead's commit.
