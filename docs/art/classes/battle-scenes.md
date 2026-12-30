# Battle scenes asset contract

Status: adopted (bead `border_marches-bzc.224`; the grassland is the
sample). Specialises [ART_DIRECTION.md](../ART_DIRECTION.md) for the
battlefield's landscape: the backdrop band above the field, the terrain's
obstacles, ground decals and side scenery. Layout and rules:
[docs/design/BATTLE_SCENE.md](../../design/BATTLE_SCENE.md).

## Inventory

One studio set per terrain, `art/sets/battle-<terrain>`; files in
`public/assets/battle/<terrain>/`, listed per terrain in
`BATTLE_SCENERY` (`src/assets/battle-scenery.ts`).

| Kind | Size (px) | Endpoint | Layers |
| --- | --- | --- | --- |
| Horizon piece | generated 512 x 96-128, cropped to about 450-512 x 60-75 | `create-image-pixen`, transparent, view side, selective outline, low detail | light-south-west, class-battle-backdrop (no style layer) |
| Cloud | 160 x 64, cropped | `create-image-pixen`, transparent | style, light-south-west, class-battle-sky |
| Obstacle (one hex) | generated 64 x 64 (props) or 64 x 80 (trees), cropped to the body: at most 64 x 80 | `generate-image-v2`, transparent, an accepted map prop as style image | style, light-south-west, class-battle-obstacle |
| Decal | generated 32 x 32, cropped: at most 32 x 32 | `generate-image-v2`, transparent | style, light-south-west, class-battle-decal |
| Trodden patch | generated 80 x 48, cropped | `generate-image-v2`, transparent | style, light-south-west, class-battle-decal |
| Edge look | a sibling of an obstacle take, or the map's trees and passable decorations of that ground | | |

The grassland (set `battle-grass`, 12 calls): 3 horizon pieces, a cloud,
9 obstacles (oak, elm, birch, fir, apple tree, bush, boulder, stump, rock
heap), 13 decals (six flower patches, three pebble looks, gravel, a crack,
a flat stone, loose soil), 4 dirt patches and 2 edge looks (bush, rock
heap); contact sheet in the bead.

Bead bzc.227 (16 calls a set, US$0 of credit: subscription generations):

- `battle-volcanic`: 3 horizon pieces (a broad lava-streaked volcano, a
  jagged basalt chain, two flat-topped cones), an ash cloud, 9 obstacles
  (charred, smouldering, ash-pale and snapped trees; obsidian shards, basalt
  crag, lava boulder, cinder heap, vent), 11 decals (lava cracks, embers,
  obsidian chips, ash drifts, pebbles), 4 patches (ash, two lava crusts, a
  lava pool), 3 edge looks. Style image: the map's basalt columns.
- `battle-snow`: 3 horizon pieces (dark-rock alpine peaks, low snowy hills
  with firs, a snowy range), a winter cloud, 9 obstacles (spruce, fir,
  frosty birch, larch; ice boulder, snowdrift, granite, ice crystals, snowy
  stump), 11 decals (footprints, ice crust, pebbles, straw, ice crystals), 3
  patches (two frozen ponds, trampled snow), 4 edge looks. Style image: the
  map's ice boulder.
- `battle-frosting`: 3 horizon pieces (iced chocolate hills, chocolate peaks
  under white icing, a low pink-iced row with cotton candy trees), a cotton
  candy cloud, 9 obstacles (swirl lollipop, candy cane, cotton candy tree,
  frosted gingerbread tree; gumdrops, iced chocolate rock, rock candy,
  marshmallows, peppermint), 10 decals (sprinkles, candy dots, biscuit
  crumbs, chocolate chips, sugar lumps), 4 patches (melted chocolate, cream
  icing, biscuit crumbs, pink icing), 4 edge looks. Style image: the map's
  gumdrop boulder.

The naval scene (set `battle-naval`, bead `border_marches-bzc.229`, 12
calls; files `public/assets/battle/naval/`, listed in `NAVAL_SCENE` of
`src/assets/battle-pieces.ts`): a far island and a far rocky coast
(Pixen, cropped and downscaled x2 to 118 x 23 and 217 x 37), a distant
sail (40 x 30), one bulwark bay (generated 128 x 64 with the deck crates
as style image, cropped to 100 x 44 between its two posts' outer edges so
the code tiles it with the posts overlapping), 8 upright deck clutter
pieces (34-51 x 34-45: barrels, a rope heap, a bucket, a net heap, a sea
chest, cannonballs, a sail roll), 13 flat deck decals (at most 28 px) and
2 hatch gratings (41-42 x 40). The sky reuses the grass bands and cloud;
the far sea and the rigging are code.

## Rules

- **Hierarchy** (ART_DIRECTION section 2): stacks > obstacles > side
  scenery > decals and patches > ground; the horizon is the calmest thing
  on screen. Horizon pieces are paler and less saturated than anything on
  the field, outlined only on the skyline; the back row is hazed toward the
  sky in code.
- **One light**: sun at the bottom left in every prompt. The horizon and
  obstacles are never mirrored. Battle-only exceptions: the defender's hero
  figure (battle facing) and the defender's banner cloth (so it flies over
  the field's corner, toward the middle) are mirrored in code.
- **Upright means blocking**: on the field only obstacles stand up, with a
  dark outline and a stack's height; decals and patches are flat (seen from
  above, no height, no cast shadow) and at most 32 px (patches up to about
  70 px, drawn see-through). Upright scenery stands only off the field.
- **Obstacles fill one hex**: about four fifths of 64 px wide, a tree up to
  80 px tall; the bottom row is the foot (nothing under a piece).
- **Horizon pieces** have a straight foot along the whole bottom edge and
  an uneven skyline; nothing above them (no sky, sun or cloud baked in).
  Crop away any ground strip under the foot.
- **Sky** is code: hard colour bands with a dithered seam, from the row's
  `sky` list; never a gradient.
- **Colours as hex** in every subject; match the field's ground (the grass
  ground's mean is `#8bb95e`).

## Lessons

- Pixen in side view drifts into a platformer level: with the style layer
  it drew little characters, a sun, lanterns and a cream sky (hills-a);
  without it, a floating island and a character on a ledge (hills-d) and a
  cartoon sun (hills-f). Leave the style layer out, list "person,
  character, platform, soil layer, sun, cloud" as exclusions, and crop the
  usable range out of a good take; expect about one in two takes usable.
- Pixen limits for a backdrop: 768 px a side, 65,536 px with a transparent
  background; a full-width painted panorama is not possible in one take,
  hence pieces.
- Pixen adds a "game level" ground strip (a grass line over brown soil)
  under a landscape: crop above it; the code's meadow foot hides the cut.
- `generate-image-v2` with a mixed subject ("each image a different one of
  these: ...") returns 9-64 candidates per call: one call gave all four
  grass obstacle kinds, one call six distinct flower patches.
- The map boulder as style image made one candidate a near copy of it
  (props-a#4, rejected): pick takes that differ from the style image.
- Pixen fills the image height with the range: at 512 x 96-128 the snow
  peaks and iced chocolate hills came out 95-105 px tall, far too tall for
  the band (keep pieces at most about 76 px). Generate low ranges at
  512 x 80 (iced-e, hills-c); a 96-128 take only works when the model left
  sky above it (cones-d, peaks-e, peaks-f).
- Volcano words pull in eruptions: "glowing crater" drew smoke plumes, ash
  ceilings and suns (cones-a, b, e, g, h, i). Ask for lava streams on the
  slopes and a flat broken top, and list smoke, plume and eruption among the
  exclusions (cones-d, j).
- A floating sky detail that a crop cannot remove (cloud wisps between the
  peaks, iced-k; clouds over peaks-f) is cleared by a recorded `edits` step:
  every pixel not joined to the range's foot, plus the same colours above
  the peaks. Small creatures at a range's foot (hills-d) can be painted over
  the same way.
- What reads at native size on the field: small round lava pools look like
  glowing balls, brown earth on snow like holes, thin dark cracks on
  chocolate like spiders. Keep such subjects as see-through patches or drop
  them; check every decal in the running game, not only on the sheet.
- Clouds: one snow cloud came with faces on its puffs; exclude face, eyes.
- The light layer ("the sun is low in the south-west") makes Pixen draw a
  sun in a side-view landscape (naval isles-a, isles-b, sail-a); leave it
  out of horizon recipes and say where the light falls in the subject
  instead.
- A naval bulwark bay tiles when it is cropped exactly between its two
  posts' outer edges and the next bay overlaps a whole post; pick a bay
  whose two posts match and with nothing hanging past them (a lifebuoy
  past the post, rail-a#3, cannot be cropped to tile).

## Sand, badlands and wasteland (bead bzc.226)

Sets `battle-sand` (17 calls), `battle-badlands` (12) and
`battle-wasteland` (13): 42 calls, US$0 of credit (subscription
generations). Every take has a verdict with its reason; every accepted take
passed `art/review/pixel-size.mjs`.

| Terrain | Horizon | Cloud | Obstacles | Decals | Patches | Edge looks |
| --- | --- | --- | --- | --- | --- | --- |
| Sand | 3 dune pieces (dunes-g, -i, -k) | thin cloud (cloud-b) | 9: two palms, saguaro, prickly pear, column cacti, bleached rocks, sandstone blocks, spires, boulders | 12: two ripples, two bones, ribs, three pebbles, dry grass, a small skull, two pale stones | 4 trampled sand | saguaro, prickly pear, low pale rocks |
| Badlands | 3 butte pieces, tops seen from above (buttes-c, -d, -f) | the desert's | 9: two dead junipers, snag, termite mound, dead bush, banded block, red rocks, hoodoo, cracked boulder | 10: three cracks, polygon cracks, a crack net, three pebble looks, dust, a twig | 4 dust (patch-b) | snag, thin dead bush, red rocks |
| Wasteland | burnt hills with dead trunks (ridge-f, -g), far basalt crags (ridge-h) | smoke (smoke-a) | 8: charred tree, dead grey oak, burnt snag, charred stump, scorched boulder, ash rocks, charred logs, sooty rock | 12: three ash looks, two cinder scatters with dull embers, two cracks, two twig looks, a bone, pebbles, ash with embers | 4 scorched earth | two charred stumps, ash rocks |

Style images: the obstacles and decals of each set copy the map's
sandstone boulder, termite mound and dead tree (`usage`: outline, pixel
size and angle, not the subject). The horizon pieces copy the grassland's
accepted `horizon-a` (sand, wasteland hills), the map's badlands `great-1`
(buttes) and the map's wasteland `great-1` (crags).

**One view for the badlands' horizon.** The map's buttes are all seen a
little from above (mountains.md, bead bzc.209), so the battle's are too:
the layer `class-battle-backdrop-above` replaces "at eye level" with "the
camera a little above it, looking slightly down ... every flat top a
visible lit surface with its far and near rim drawn", and the takes use
the map's `great-1` as style image. Both Pixen takes drew the buttes at eye
level (tops as flat lines).

**Tapered ends.** A piece whose skyline runs off its side at full height
showed a vertical cut where the next piece overlaps it (the desert's pale
dunes against the sky). Every horizon piece of these sets has its two ends
cut down to a ramp rising from the foot (0.5 px a column for dunes, 0.6 for
the wasteland, 0.8 for the buttes) by recorded `edits` steps, the new edge
drawn in the piece's commonest skyline colour.

**Dropped after the screenshot review.** The badlands' salt-crust decals
read as white sugar cubes on the clay, and the cracked-mud patches as
turtle shells on a ground that is already cracked: both rejected, the
patches replaced by trampled dust (patch-b).

### Lessons

- Pixen with a transparent background failed for these grounds in all 11
  horizon takes and kept only two clouds, as crops, of 4: an opaque
  checker-noise or tiled sky, a sun, stars, floating islands, platformer
  rails and blocks. `generate-image-v2` with an accepted horizon piece (or
  a map massif) as style image gave a clean transparent piece in 9 of 14
  takes; ask for "filling the lower
  half (or two thirds) of the image" or the subject sits as a thin strip
  at the foot.
- A v2 piece can come back drawn at 2-3x and enlarged (both pyramid takes
  of the desert, dunes-h and -j): run `art/review/pixel-size.mjs` on every
  horizon take before accepting it.
- v2 horizon takes are one candidate a call; obstacle, decal and patch
  calls return 9, 16 and 64 candidates as for the grassland.
- The PixelLab account allows 8 background jobs at a time across every
  worker; a `generate` that meets HTTP 429 records nothing and can simply
  be run again.

## Jungle, swamp and steppe (bead bzc.225)

Sets `battle-jungle` (21 calls), `battle-swamp` (18) and `battle-steppe`
(23): 62 calls, US$0 of credit (subscription generations). Every take has a
verdict with its reason; every accepted take passed
`art/review/pixel-size.mjs`. Obstacles copy the grassland's accepted oak
(trees) and the map boulder (props) as style images, so the outline,
pixel size and angle match the grass set; horizon pieces copy the
grassland's `hills-e`.

| Terrain | Horizon | Cloud | Obstacles | Decals | Patches | Edge looks |
| --- | --- | --- | --- | --- | --- | --- |
| Jungle | 4: a distant volcano over the canopy (volcano-v2), a sparse belt of palms and emergent trees (canopy-v3), a low tapered jungle mound (canopy-t1), a low canopy strip cut from volcano-v2's left end | a billowing humid cloud | 9: palm, cycad, tree fern, vine-wrapped jungle tree, giant fern, mossy boulders, red mushrooms, vine stump, elephant ears | 13: pink and white orchids, red flowers, two fallen-leaf looks, fern fronds, mud, a puddle, mossy pebbles, a root, pale stones, a dinosaur footprint and a trail of tracks | 4 trodden mud | gnarled tree, cycad, fern, mossy crag, elephant ears |
| Swamp | 3: mossy bald cypresses (cypress-v3), peat hummocks with willows and a cypress (hummocks-t1), low cypresses and hummocks (water-v2) | a grey overcast cloud | 9: bald cypress, willow, dead snag, mangrove, reeds and cattails, peat hummocks, cypress stump, mossy log, mossy rock | 12: two puddles, two lily-pad looks, duckweed, bog cotton, reed blades, peat clods, mossy pebbles, a root, a mud crack, moss | 4 churned wet mud | tiered cypress, cattails, a hummock, a log against a rock |
| Steppe | 3: soft straw downs (downs-t1), a low hill with a lone oak (oak-v2), downs with weathered rocks (crags-t1) | two long thin clouds | 8: spreading oak, twin birches, windswept tree, wild pear, thornbush, cairn, sandstone boulder, standing stone | 12: seed heads, thistles, yellow and white flowers, feather grass, dry blades, two pebble looks, a crack, a flat stone, soil, gravel | 4 bare dusty earth | round oak, shrub, thornbush, sandstone block, feather grass |

The swamp has its own obstacles at last (it borrowed the jungle's palms and
the snow's grey rocks; the swamp part of bead bzc.204).

**Tapered ends, regenerated.** Where bzc.226 cut ramps into its pieces'
ends by `edits`, these sets asked for the taper in the subject: "the range
rises gently out of the foot near the left edge of the image and sinks
back down to the foot near the right edge" (the `-t` recipes). Four of
eight such takes came back tapered and usable (the others too tall, too
sparse, a speck of a mound, a ragged edge); the pieces whose ends stood 30-60
px tall (canopy-v2, -v4, -v5, hummocks-v2, downs-v2, crags-v3, kurgan-v2)
were replaced after the screenshot review. Every piece now starts within
16 px of its foot on the left.

### Lessons

- In these sets Pixen gave no usable horizon piece in 17 takes (a sun from
  the light layer in five, platformer soil layers, a castle, an acacia
  savanna, a fake checkerboard sky, noise clouds) and two usable clouds of
  five (faces, candy blobs, a sun). `generate-image-v2` styled on the grass
  `hills-e` gave 16 clean pieces of 24, of which 10 are used.
- A landmark piece (the jungle's volcano) repeats as often as any other
  piece; add plain filler pieces (here a low canopy strip cropped from the
  same take) so it shows once or twice across a wide view, not three times.
- Watch for frame lines: two v2 steppe takes had a black line down an edge
  or along the foot; crop them off (measure the end columns, not only the
  alpha box).

## Town battles (bzc.228)

Set `art/sets/battle-towns`; files `public/assets/battle/towns/<family>/`
(the map's town art families: `humans`, `undead`, `goblin`, `candy`,
`dwarves`, `dinosaur`), listed in `BATTLE_TOWNS`
(`src/assets/battle-towns.ts`). Layout and placement:
[BATTLE_SCENE.md 6 (c)](../../design/BATTLE_SCENE.md).

| Kind | Size (px) | Endpoint | Layers |
| --- | --- | --- | --- |
| Wall piece (tower, wall section, gate; post, fence section, fence gate at the camp stage) | generated 80 x 112, cropped to the body: at most 84 x 112 | `generate-image-v2`, transparent, the family's accepted map town (`chunky-towns`, fort or camp stage) as style image with its palette | style, light-south-west, class-battle-town |
| Landmark (the keep; the camp's own) | generated 192 x 112, cropped: at most 192 x 112 | the same | style, light-south-west, class-battle-keep |

- **One call per family and stage gives the whole wall**: the mixed subject
  ("each image a different one of these: a tower; a wall section; a gate")
  returned four candidates at 80 x 112, usually one of each kind and a
  spare; a landmark call returns one candidate.
- **The pieces read as the map town's**: same materials, roof colours and
  signature gate (the Realm's blue cones and portcullis, the Restless'
  iron gate between lantern pillars, the Horde's ox-skull stake gate, ...).
  The camp stage is a fence of the camp town's material, lower than the
  fort's wall, with the camp town's gate.
- **Pieces are stacked**, not tiled: each is drawn whole on its foot,
  lower ones in front, so a piece drawn in three-quarter view (a corner or
  a diagonal run of fence) still reads in the column.
- **The town behind the wall** is the faction's town-screen buildings
  (`chunky-buildings`), already in the same style: no new art.

## The window after a battle (bzc.321.9)

Set `art/sets/battle-results`; files `public/assets/battle/results/`, listed
in `src/assets/battle-results.ts`, laid out by
`src/ui/battle/result-window.ts` and `result.css`.

| Kind | Size (px) | Endpoint | Layers |
| --- | --- | --- | --- |
| Field: `won` (golden hour), `lost` (rain at dusk; defeat and retreat) | generated 784 x 336, cropped to 768 x 336 | `generate-image-v2`, the town panoramas' `painted-style.png` as style image without its palette | class-battle-result, town-painted-style (or its dusk version) |
| Standard with a white cloth | generated 248 x 264, trimmed, 46 rows of cloth added: 216 x 310 | `create-image-pixen`, transparent | class-battle-standard |

- **One pixel size.** The painting, the portrait (160 x 192, 144 x 176 of it
  shown), faces (96), creature pictures (48) and artifact icons (64) are all
  shown 1:1; `tests/ui/battle-result-check.mjs` measures it. A town won or
  held shows its own panorama, also 1:1.
- **The cloth is dyed at run time** in the player's colour with the map
  flag's ramp (`recolourFlag`), so it must stay a light unsaturated grey.
- The left third of a field lies behind the standard, the middle behind
  words: details that tell the story belong to the far edges and the sky.
- Small helmets seen from the front read as skulls at 1:1. Two were painted
  over in the bake; ask for shields, spears and wheels instead.
- Pixen draws the cloth much narrower than asked: only one take in five was
  wide enough, and only on a nearly square canvas.
