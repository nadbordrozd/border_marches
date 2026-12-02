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
