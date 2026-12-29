# Map objects asset contract

Status: draft (2026-11-24, bead `border_marches-bzc.16`; orchestrator call
under the user's "make all the decisions"). Specialises
[`../ART_DIRECTION.md`](../ART_DIRECTION.md) for the visitable sites,
dwellings, banks, gates and treasures of
[CONTENT_MAP_OBJECTS.md](../../design/CONTENT_MAP_OBJECTS.md).

## Inventory

Studio set `art/sets/map-objects`; derived files in
`public/assets/objects/map/<type>[-<variant>].png`, listed in
`src/assets/map-objects.ts` (`MAP_OBJECT_TYPES`, `MAP_OBJECT_ASSETS`,
`REUSED_OBJECT_ART`). The game looks art up with `artFor(type, variant)` in
`src/assets/object-art.ts`; `placeArt` gives the draw position on a
footprint.

- Type ids are the catalogue names in kebab case (`stopped-belfry`,
  `keymasters-tent`, `two-way-waystone`).
- Variants: bank sizes `small`, `medium`, `large` (all six banks); stat
  shrines `attack`, `defense`, `power`, `lore`; school shrines `tier-1` to
  `tier-3`; school temples by school (`bloom`, `accord`, `clock`, `hush`,
  `storm`); faction outposts `humans`, `undead`, `goblins`; key colours
  `red`, `blue`, `green`, `yellow` for the keymaster's tent and the border
  gate; waystone pair colours `teal`, `amber`, `crimson`, `blue`; resource
  piles by resource. `artFor` without a variant gives the first one.
- Colour variants that only change one part (the border gate's padlock,
  the waystone's portal, the yellow tent) are the accepted take with its
  pixels of one hue range turned to another hue, recorded as `edits` steps
  in `outputs[]` (same saturation and lightness; the yellow tent also gets
  a lift so it reads as yellow, not olive).

### Coverage (bzc.16)

| | Types |
| --- | --- |
| New studio art (53) | windmill, water wheel, orchard, haunted mine, faction outpost (3), stray hut, caretaker lodge, stat shrine (4), learning stone, arena, library, tree of knowledge, academy, tutor's hut, school shrine (3), hermit, rally camp, oasis, school temple (5), mana well, stables, sanctuary, observatory, scholar, the six banks (3 sizes each), keepers' vault, campfire, loose artifact, loose scroll, fallen adventurer, obelisk, keymaster's tent (4), border gate (4), seer hut, quest gate, prison, trading post, tollhouse, drill yard, curse-lifter's shrine, roadside inn, altar of sacrifice, two-way waystone (4), one-way waystone, pylon, event tile (a sparkle shimmer), sealed box, sign |
| Reused (3) | wishing well, treasure chest, resource pile (4) |
| No art by design (2) | buried keystone, buried cache (hidden) |

All 53 core and 9 stretch types are covered: 85 derived sprites, 35
PixelLab calls (US$2.87).
- Reused, not regenerated: the four resource pickups; the imported chest
  (treasure chest) and wishing well.
- Mines (bead `border_marches-bzc.30`): the sawmill, ore pit, gold mine
  and essence spring reused their older 72-80 px art until bzc.30 remade
  them at 2x2-site scale with the same recipe (`sawmill-b`, `ore-pit-b`,
  `gold-mine-b`, `essence-spring-c`; 6 PixelLab calls, US$0.48). The
  sawmill was redrawn chunkier by bead bzc.97 (`sawmill-c#0`, the roadside
  inn as style image: a plump plank mill with a dormer and a saw blade
  biting a log on a trestle, 108 x 88). Bead bzc.200 replaced the ore
  pit, gold mine and essence spring with one look per biome (set
  `mine-biomes`, see [One look per biome](#one-look-per-biome-bead-bzc200));
  their bzc.30 files were removed. The
  older art stays in the manifest (`RESOURCE_MINES`) but is no longer
  drawn; the haunted mine keeps `haunted-mine-a#2`, already at that
  scale (the remake `haunted-mine-b` had glow halos). See Mines below.
- Buried keystone and buried cache are hidden: `artFor` returns null and
  nothing is drawn. A type without art, or an unknown id, gets the imported
  roadside shrine flagged `placeholder: true`.

Winter sites (bead bzc.87, set `winter-objects`, 4 calls, same recipe and
style image): Frost Giant's Barrow (small, medium, large), Aurora Spire,
Hunter's Lodge, Walrus Rookery; `ART_ROWS` name their takes as
`@winter-objects/<take>`.

The per-type coverage, takes and verdicts are in
`art/sets/map-objects/verdicts.json` (every take has a one-line reason).

### Desert sites (bead bzc.88)

Studio set `art/sets/desert-sites`, same recipe as above (the sawmill as
style image, native size): the Pyramid on 200 x 144 (3x2), the Sphinx, the
Sun Temple and the Sunken Tomb on 128 x 128 (2x2), one look each (the
tomb's small and medium sizes share it). `ART_ROWS` names them by
`desert-sites/<take>`. The first Pyramid recipe (`pyramid-a`, with jackal
guardians and the word tomb) was refused by the provider's policy check
and is recorded as `FAILED`.

### Candy sites (bead bzc.124)

Studio set `art/sets/candy-sites`, the desert sites' recipe with the
chunky roadside inn (`map-objects/inn-a#0`) as style image for outline,
pixel size, chunky shapes and viewing angle (the bzc.97 chunky style), in
the Candy Kingdom's palette (gingerbread `#b86b34`, royal icing `#fff4ec`,
strawberry pink `#e2589b`, mint `#7fd6b5`, candy-cane red `#e03a3e`): the
Gingerbread Cottage (`cottage-a#2`, 109 x 102; one look for its medium and
large sizes), the Sugar Fountain (`fountain-a#0`, 101 x 112) and the Sweet
Shop (`shop-a#1`, 115 x 102), all 2x2 on 128 x 128, doors at the front
left. 3 calls (US$0.24), four takes each; white-roofed cottages were
rejected as reading like snow. The fountain was the palest of the three on
the pink frosting; on the chocolate ground (bead bzc.193) all three stand
out.
### Volcanic sites (bead bzc.125)

Studio set `art/sets/volcanic-sites`: the Infernal Forge and the Brimstone
Pit (three sizes from one call) on 128 x 128, the Shrine of Embers on 64 x
64, with the roadside inn (`map-objects/inn-a#0`) as style image for the
chunky rounded shapes, as the chunky towns of bead bzc.97. 3 calls.

### Swamp sites (bead bzc.126)

Studio set `art/sets/swamp-sites`, same recipe as above (the sawmill as
style image, native size): the Witch's Hut (a shack on stilts with a
ladder and glowing windows) and the Drowned Temple (mossy, tilted temple
ruins with a stone face over the door) on 128 x 128 (2x2), the Hag's
Cauldron on 64 x 64 (1x1), one look each (the temple's three sizes share
it). `ART_ROWS` names them by `@swamp-sites/<take>`.

### Sea and coastal sites, and ships (bead bzc.158)

Studio sets `art/sets/sea-objects` and `art/sets/ships`, for the naval
layer of [NAVAL.md](../../design/NAVAL.md) (sections 5 and 10). Same recipe
as the candy and volcanic sites: `generate-image-v2` at native size, the
chunky roadside inn (`map-objects/inn-a#0`) as style image for outline,
pixel size, chunky shapes and viewing angle only. Two new class layers:

- `class-sea-object` (sea sites, entrance a sea cell): the site rises out of
  undrawn water, its bottom a flat waterline hugged by a thin white foam
  band (`#f2fbfc`, two or three pixels); everything around it transparent,
  so the map's own water shows. About half the accepted takes kept the band
  (pearl bed, buoy, mermaid rock, Sirens' Rock, small coral grotto,
  whirlpool); the grottos, wrecks, lighthouse islet and the shrine meet the
  water with their own rock or planks. If the map wants a foam ring under
  every sea site, it is a code overlay like the pickups' ripple (follow-up
  for the render bead), not a re-roll.
- `class-ship`: a chunky toy boat seen from the side and slightly above,
  bow to the right, the hull cut flat at the waterline; no water, wake or
  foam (the bob and the wake are code, NAVAL.md 10.1).

Coastal sites (Fishing Village, Pirate Cove, Shipwright, Ferry Landing)
stand on the shore and use `class-map-object` like the land sites. Pickups
(Flotsam, Sea Chest, Castaway, Message in a Bottle) get the style and light
layers and the subject only, as the artifact pickups, 40 x 40, at the
pickup seat; their bob and ripple ring are code (NAVAL.md 5.6).

| Type | Footprint | Take | Derived |
| --- | --- | --- | --- |
| Pearl Bed | 2x2 sea | `pearl-bed-a#0` | 117 x 69 |
| Siren Grotto | 2x2 sea | `siren-grotto-a#0` | 110 x 91 |
| Sirens' Rock | 2x2 sea | `sirens-rock-a#0` | 106 x 106 |
| Shipwreck small / medium / large | 2x2 sea | `shipwreck-b#1`, `#2`, `#3` (bead bzc.201; was `shipwreck-a`) | 119 x 90, 138 x 99, 142 x 99 |
| Coral Grotto small / medium / large | 2x2 sea | `coral-grotto-a#0`, `#1`, `#3` | 79 x 58, 104 x 80, 121 x 108 |
| Kraken's Deep | 3x2 sea | `krakens-deep-a#0` | 146 x 108 |
| Buoy, Mermaid Rock, Shrine of the Tides | 1x1 sea | `tiny-a#0`, `#4`, `#10` (one call, four subjects) | 44 x 60, 62 x 55, 52 x 60 |
| Whirlpool | 1x1 sea | `whirlpool-b#0` (96 x 80 canvas, bead bzc.201; was `tiny-a#15`) | 95 x 64 |
| Lighthouse (on its islet) | 1x1 sea | `lighthouse-b#2` (96 x 128 canvas, bead bzc.201; was `lighthouse-a#0`) | 69 x 103 |
| Fishing Village | 2x2 coastal | `fishing-village-a#0` | 117 x 93 |
| Pirate Cove | 2x2 coastal | `pirate-cove-a#3` | 112 x 100 |
| Shipwright | 3x2 coastal | `shipwright-a#0` | 164 x 105 |
| Ferry Landing | 1x1 coastal | `ferry-landing-a#9` | 61 x 58 |
| Flotsam, Sea Chest, Castaway, Message in a Bottle | 1x1 sea pickups | `pickups-a#0`, `#9`, `#19`, `#29` (one 40 x 40 call, four subjects, 36 candidates) | 31 x 27, 26 x 30, 31 x 31, 30 x 29 |
| Moored Boat | 1x1 sea | `ships/moored-a#0` | 96 x 82 |

The Sea Chest keeps a tuft of seaweed on its lid so it is not the land
treasure chest; the Castaway is a survivor waving on a log raft (a person,
as NAVAL.md 5.6 asks).

The whirlpool is drawn whole (rocky rim round a white foam spiral): every
take with an empty middle read as a hole or a pond. NAVAL.md 10.2 wanted
only the rim with the water spinning in code; the render bead can spin an
overlay on top, or cut the middle with a recorded `edits` step.

**Ships** (set `ships`, 96 x 88 canvas, never mirrored; the ships a hero
sails have seven more facings, [hero-turns.md](hero-turns.md)): the
sailing ship `sailing-b#2` (96 x 85), the moored ship `moored-a#0` (96 x
82, made with the sailing take as a reference image so the hull matches;
it is also the Moored Boat object's art, `moored-boat.png`), the pirate
ship `pirate-a#0` (95 x 86, the Corsair guard on the map). The first
recipe (`sailing-a`) gave long galleons with pointed bows, rejected for
NAVAL.md's "round boats like bath toys"; `sailing-b` asked for a short deep
tub hull. NAVAL.md 10.2 estimated Pixen; `generate-image-v2` with the inn
as style image keeps the ships in the map objects' style. Ships are 96 px
wide on their one cell (8 px over each side), the foot at the bottom
centre on the waterline.

Owner (bead bzc.192): a sail is never recoloured. The sailing and moored
takes came with a plain white pennant; a recorded `edits` step in
`art/sets/ships/recipes.json` cuts it off and repaints the bare mast, and a
player's ship flies the [owner flag](#owner-flags) from it, anchored at
`SHIP_ART[look].mast` in `src/assets/map-objects.ts` (the flag's pole lies
exactly on the mast's columns down to the yard, so it is the top of the
mast). An unowned boat flies none. A hero aboard has no pennant of its own
over the ship. The pirate keeps its black sail and skull pennant.

### On the water: nothing floats above or stands on it (bead bzc.201)

The user: flotsam "shouldn't have a drop shadow cause than it looks like it
levitates above water"; the siren grotto and the lighthouse lack "the white
foamy line around the other rocks have"; a jellyfish must not appear to
stand on the surface. Rule: every sprite on the sea either sits **in** the
water or stands on a rock or islet with a white foam line round it. Nothing
on the water casts a ground shadow. Done in code
(`src/render/map/sea-look.ts` picks, `sea-paint.ts` paints a cached copy at
the art's own pixel size, never scaled), so no creature needs new art:

- **own**: the art carries its foam band (Buoy, Mermaid Rock, Pearl Bed,
  Sirens' Rock, Whirlpool): drawn as it is, without the shadow.
- **collar**: a frayed foam ellipse under the base, frayed foam over the
  base's lowest pixels and a broken ripple ring, as the reef rocks
  (Siren Grotto, Lighthouse, Shrine of the Tides, Coral Grotto, Kraken's
  Deep).
- **sink**: cut at a gently waving waterline; under it the sprite fades out
  over 9 rows tinted by the water; foam across it at the line, a foam ring
  and a broken ripple ring round it (back halves behind it, front halves
  over it). The four sea pickups and the Shipwreck (a whole hull in the art,
  sunk to its deck); every creature on a sea cell but the next two.
- **perch**: the Siren, Giant Crab and Hermit Crab sit on a flat-topped reef
  rock (`reef-cluster-3` or `-11`) in its foam collar.
- The Corsair is drawn as the pirate ship (NAVAL.md 10.1). Battle sprites
  are unchanged; a bank's or site's own crew stays undrawn.

Bigger art (the user: lighthouse and shipwreck "way too tiny", whirlpool
"too tiny"): `lighthouse-b` 96 x 128, `shipwreck-b` 160 x 120 (four sizes in
one call), `whirlpool-b` 96 x 80, same recipe as before. Verdicts are in
`art/sets/sea-objects/verdicts.json`; review sheet
`.orchestration/review/bzc.201/art/big-takes.png` (local).

### Artifacts on the map and the Mystery Bag (bead bzc.105)

Studio set `art/sets/artifact-pickups`, the pickups' recipe (the sawmill as
style image, 40 x 40, one call of 25+ candidates each) with the layers
`style`, `light-south-west` and the subject only (the class layer forbids
letters and platforms, and these are a cloth and a bag with a question
mark). 2 calls, US$0.24.

- A loose artifact is drawn as **the artifact itself**: its own icon
  (`iconFor("artifact", id)`; the 32 px symbol at first, the 64 px redraw
  under `public/assets/icons/artifacts-64` since bead bzc.236) at 1:1,
  resting on a flat purple oval cloth with a gold rim
  (`artifact-cloth.png`, 38 x 17, from `cloth-a#0`): the cloth's foot on
  the pickup seat (22 px above the cell's bottom), the icon's bottom edge
  4 px above it, so it sits on the middle of the cloth; the shared ground
  shadow under the cloth. The renderer does it
  (`artifactPickupEntry` in `src/render/map/scene.ts`); no per-artifact art
  is made. The older amulet-on-cloth sprite (`loose-artifact.png`) stays
  for the gallery and for a loose artifact with no artifact id.
- The Mystery Bag (`mystery-bag.png`, 27 x 31, from `mystery-a#15`): a
  purple sack tied with gold cord and a big gold question mark, seated like
  the other pickups. Purple is the colour of artifact pickups (the cloth
  and the bag); brown stays the chest's and the sealed box's.
- The recipe concept says "satchel": the brown satchels came out close to
  the chest and the box, so the purple sack was chosen and the type named
  the Mystery Bag.

### Larger pickups (bead bzc.194)

The user: maps look "way, too empty" next to Heroes II, whose chest or
resource pile is about 0.9 of a tile wide; ours were about 0.4 (30 px on an
80 px cell). Studio set `art/sets/big-pickups` (the pickups' recipe on
64 x 64, four subjects a call, 4 calls, US$0.33) redraws them at native size:
about 0.6-0.75 of a cell wide, still well under the 2x2 buildings
(100-125 px).

| Pickup | Before | Now | Take |
| --- | --- | --- | --- |
| Wood, ore, gold, essence pile | about 26-34 px in a 40 x 40 canvas | 56 x 48, 62 x 35, 55 x 49, 54 x 53 | `piles-a#0`, `#5`, `#8`, `#14` |
| Treasure chest | about 30 x 32 in 40 x 40 | 51 x 58 | `treasures-a#0` |
| Campfire, scroll, sealed box | 32 x 30, 30 x 26, 30 x 32 | 54 x 49, 52 x 38, 54 x 48 | `treasures-a#4`, `#8`, `#14` |
| Mystery Bag | 27 x 31 | 46 x 51 | `bags-a#0` |
| Artifact cushion (under the 32 px icon) | 38 x 17 cloth | 60 x 29 cushion | `bags-a#5` |
| Flotsam, Sea Chest, Castaway, Bottle | about 26-31 px | 62 x 48, 50 x 50, 60 x 51, 54 x 40 | `sea-a#1`, `#5`, `#8`, `#12` |

They replace the older 40 px art on the map, the hover card and the gallery
(`RESOURCE_PICKUPS`, `TREASURE_PICKUP`; the imported and `pickups` set
files stay, no longer drawn). The artifact icon cannot be enlarged (1:1
only), so its cloth became a plump tasselled cushion; its bottom rests 14 px
above the cushion's foot. The pickup seat moved from 22 to 16 px above the
cell's bottom (on land another 18 px higher since bead bzc.291).

### Flotsam looks (bead bzc.242)

Flotsam shows what it holds (`data.look`, NAVAL.md 28): recipe `sea-b` in
the same set (the `sea-a` recipe's style and framing, seed 19405, one call,
16 candidates, US$0.08), cropped to the opaque box and drawn sunk like the
wreckage (`SEA_SITE_LOOKS.flotsam`).

| Look | Holds | Size | Take |
| --- | --- | --- | --- |
| wreckage (the type's first look) | wood and gold | 62 x 48 | `sea-a#1` |
| logs | wood | 55 x 44 | `sea-b#12` |
| barrel | gold | 52 x 44 | `sea-b#0` |
| crate | ore | 50 x 49 | `sea-b#5` |
| crystals | essence | 43 x 49 | `sea-b#11` |

Rejected: a barrel stood upright (a keg on land), roped barrels (muddy at
1x), crates with a hanging lid or ore spilt outside (odd once sunk), the
crates whose violet barely shows or reads as smoke, and the busier log
bundles.

## Geometry

| Footprint | Generated on | Derived file | Seat |
| --- | --- | --- | --- |
| 1x1 site | 64 x 64 | opaque box + 1 px (about 30-56 x 40-62) | foot 4 px above the cell's bottom |
| 1x1 pickup (resource piles, chest, campfire, scroll, sealed box, Mystery Bag, artifact cushion, sea pickups) | 64 x 64 (bzc.194; the event shimmer and the older loose artifact stay 40 x 40) | opaque box + 1 px (about 46-62 wide, 35-58 tall) | on land foot on row 46, 34 px above the cell's bottom: its base is on the middle of a road, level with heroes and monsters (`PICKUP_LIFT`, bzc.291); at sea 16 px above the bottom |
| 2x2 site | 128 x 128 | opaque box + 1 px (about 70-128 wide) | foot 4 px above the footprint's bottom |
| 3x2 vault | 200 x 144 | opaque box + 1 px | foot 4 px above the footprint's bottom |

- Generated at native display size; never scaled, never mirrored (the sun
  is at the bottom left).
- Crop: the opaque box plus 1 px on the left, right and top; the last row
  is the foot. The foot point is the bottom centre of the derived image and
  stands on the footprint's bottom centre, `SEAT_PX` above its bottom edge.
- A 2x2 site is at most two cells wide (128 px of a 160 px footprint) and
  rises up to about one and a half cells, so tall sites (windmill, belfry)
  overlap the row behind like towns do.
- Entrances: the catalogue's entrance is the bottom centre cell (bottom
  left for an even width); prompts ask for the door at the front left.

## Readability

- Hierarchy: units > towns > map objects > trees and rocks > ground. Map
  objects keep the bold black outline of the imported buildings and towns,
  but their colours stay calmer than units: no saturated school colour
  covers more than a dome, a banner or an emblem.
- Rejected on sight: smoke and glow smears (no blur), loud magenta or red
  bodies, people or creatures in the image, ground plates, near duplicates
  of an accepted take, clutter that turns to noise at 1x.
- School colours (prompt hex, used only as accents): Bloom green `#4fa04a`,
  Accord crimson `#c8423a` (wax seals), Clock brass `#d9a63a`, Hush slate
  violet `#6c6a9e`, Storm electric blue `#4aa8e8`. Faction accents follow the
  faction documents: humans `#2f6fd0`, undead `#7a4fb5`, goblins `#5fa52a`
  with hazard yellow `#f2c230`.

## Recipe

`generate-image-v2`, no background, layers `style`, `light-south-west`,
`class-map-object`, subject; style image: the imported sawmill
(`public/assets/objects/sawmill.png`) for outline, pixel size, shading and
viewing angle only (`color_palette: false`). One call returns 16 candidates
at 64 x 64, 25 at 40 x 40 and 4 at 128 x 128.

Worked:

- Four subjects in one 64 x 64 call ("each image a different one of
  these: ...") gives about four takes of each, in the listed order.
- Bank sizes in one 128 x 128 call: "each image a different size of it: a
  small modest one, a medium one, a large grand one, and another large grand
  one".
- Faction variants in one call ("each image a different faction's: ...").
- Colours as hex with a shadow tone; "its front facing the viewer straight
  on" and "nearly the full image wide" for 2x2 sites.

Did not work: `camera-three-quarter` plus the class layer runs past the
2000-character limit (the class layer carries the view instead). A second
call for the same subject can come back at another scale (temple-b's
rotundas are smaller than temple-a's): ask for the fill ("nearly the full
image width") in every subject.

Watch for: generate-image-v2 tiles its candidates on one sheet, and a few
rows of the neighbouring tile can show at a take's top or bottom edge. The
derived file keeps only the largest run of opaque rows (the crop in
`outputs[]` leaves the stray rows out).

Known limits: 2x2 sites are drawn in the three-quarter view of the
imported sawmill and the 3x2 towns (a front face and one side), the vault
straight front-on.

## Mines

The game keeps every mine on a 2x1 footprint (`src/data/objectTypes.ts`,
entrance the right cell), but draws it at 2x2-site scale: about 100-125 px
wide and 85-118 px tall, generated on 128 x 128, its foot on the
footprint's bottom centre `SEAT_PX` above the bottom edge, so it rises over
the row behind like the other tall sites. The mine's door or steps are at
the front right, over the entrance cell where the hero stands. The renderer
(`objectEntries` in `src/render/map/scene.ts`) draws every `mine` object
with `mineArt(obj, groundAt)`: its recorded type, else the mine of its
resource, in the look of its biome.

### One look per biome (bead bzc.200)

The user: "Ore pit and gold mine and essence spring should have sprite
matching the local biome. so one sprite per biome. The should have a
similar shape so it's very clear that they are the same type of thing while
also matching the local mountain type." The sawmill and the haunted mine
keep their one look.

- **Which look.** The ground under the mine's entrance (its right cell);
  if that is not a land biome, the land biome most of its footprint stands
  on; else (and wherever no map is at hand) the grass look, the type's
  first. `mineBiome` in `src/render/map/scene.ts`; the hover card and the
  site dialogs picture the same look (`objectPictureKey(obj, map)`). Map
  generation is untouched: the look is read from the ground when drawn.
- **One composition per type**, the same in every biome, all three clearly
  apart in silhouette and colour:
  - gold mine: a tall rounded rock outcrop with gold veins, a timbered adit
    (square post-and-lintel frame, lantern) at the front right, rails and a
    cart heaped with gold;
  - ore pit: a low wide rock ring round an open pit with stepped terraces,
    a wooden A-frame winch on the back left, a heap of dark iron ore with
    red chunks and a pickaxe at the front left;
  - essence spring: a violet pool in a stone ring, tall violet crystals at
    the back left, a rock outcrop behind, steps down at the front right.
- **Biome dressing** matches each biome's mountains (`public/assets/terrain/peaks/<biome>`):
  grass grey rock with a grass cap; jungle pale cream karst limestone with
  jungle moss and vines; steppe tan-brown rock with straw grass; badlands
  red-orange banded sandstone, bare; wasteland scorched charcoal rock with
  grey ash and burnt twigs; volcanic black-brown basalt with cinders and a
  few embers; snow blue-grey rock under a snow cap; sand pale banded desert
  sandstone; frosting (chocolate) milk-chocolate rock with white royal
  icing; swamp dark wet rock under drooping swamp moss.
- **Recipe** (set `art/sets/mine-biomes`): one base per type with
  `generate-image-v2` on 128 x 128 (the chunky roadside inn as style image,
  layers `style`, `light-south-west`, `class-map-object`), which is also
  the grass look; every other biome is an `edit-image-pixen` restyle of that
  base take ("Recolour this gold mine for snow land; only the rock and the
  grass on top change. Rock: ... Grass: ... Keep the timber entrance, rails,
  gold cart and gold veins as they are. Same shapes, outline, pixel style,
  transparent background."). Edits keep every shape, so the ten looks of a
  type share one silhouette. Edit descriptions are capped at 500
  characters by the provider; each edit returns two identical candidates
  (the second is rejected as a duplicate).
- Did not work: lava cracks for volcanic turned the gold mine's gold veins
  into lava, and the black lava rock was darker than the volcanic peaks
  (all three re-rolled as dark brown basalt under grey cinders, no lava);
  cream icing (`#fff3e4`) read custard-yellow next to the gold (re-rolled as
  white royal icing, like the chocolate peaks' caps); "smooth sand" put a
  sand plate and fake glyphs under the desert gold mine (re-rolled as bare
  banded sandstone); the chocolate edits recoloured the ore heap and put an
  icing blob in the spring's pool (ore re-rolled; the blob painted over in
  pool violet by a recorded `edits` step). 39 calls, US$0.52.
- Takes: grass `<type>-base-a#2`; volcanic `*-volcanic-c#0`; frosting
  `gold-frosting-b#0`, `ore-frosting-c#0`, `spring-frosting-c#0`; desert
  `gold-sand-d#0`; every other biome `<type>-<biome>-a#0`. The badlands
  looks follow the badlands peaks as they were on 2026-11-29 (red-orange
  banded mesas).
- **Files**: `public/assets/objects/map/<type>-<biome>.png`, keys
  `map-object-<type>-<biome>`, cropped to the opaque box plus 1 px; owner
  flag anchors per file in `src/assets/owner-flag.ts` (the same pole column
  per type on the rock's right shoulder, the row measured on each look).
- Review: `node tests/ui/mine-biomes-check.mjs` (muted, the Tenfold Shore
  with its mines recast as each type) crops every biome's mines in place.

## Owner flags

Bead bzc.146 (user: the old flags were "a bit too small and too ugly";
"generate a nice pixel sprite for it and programmatically change color";
placing it must not be "jarring"). One sprite flies on every owned town,
mine and flagged dwelling (faction outposts, stray huts, caretaker lodges,
walrus rookeries) and at the masthead of every owned ship; unowned buildings
and boats fly none.

- **Sprite.** Set `owner-flags`, take `flag-a#62`: a chunky rectangular
  flag in a gentle wave on a dark brown pole with a gold knob, thick black
  outline, generated at native size (generate-image-v2, 32 x 32, style
  image the sawmill) with a plain white cloth and grey folds; cropped to
  28 x 31 (`public/assets/objects/map/owner-flag.png`). The 48 px takes
  were thinner and less chunky than the map pieces.
- **Recolour.** In code (`src/render/map/owner-flag.ts`): every light,
  unsaturated pixel is cloth and maps onto a three-step ramp of the
  player's colour (the fold grey onto a darker, slightly cooler shade, the
  white onto the colour, the brightest onto a lighter tint); the outline,
  pole and knob keep their pixels. Every player colour, and a neutral grey,
  reads on every ground thanks to the black outline.
- **Wave.** Four code-made frames: cloth columns shift by at most one pixel
  in a sine travelling from the pole, 200 ms a frame, on the terrain-motion
  clock; with terrain motion off (reduced motion among the reasons) frame
  0 holds. A capture hoists the flag out of its roof over 520 ms with a
  gold sparkle round the cloth (skipped under reduced motion).
- **Placement.** Per-sprite anchors in `src/assets/owner-flag.ts`, chosen
  by looking at each sprite: the pole stands on a high roof, turret, hut
  top, totem, water tower or rock shoulder right of the building's centre,
  2-8 rows of pole showing under the cloth, so the cloth flies right over
  sky or roofs, the gate and a hero at the entrance stay clear, and the
  town's own landmark stays the highest point where it can. One size for
  every building, the way Heroes II flies one flag size on every mine and
  castle.
- **Depth.** The flag is a scene entry with its building's pass, row,
  column and layer, made after it: drawn right over its building, under
  anything in front (a hero at the gate) and over what stands behind.
- **Review.** `tests/ui/owner-flag-check.mjs` (muted, hand-built
  ownership on the map debug page): 1280 x 800 shots of each town, native
  and 2x crops of towns and sites, four wave frames.
- **No player colours in baked cloth** (bead bzc.172, from bzc.163). Flags,
  pennants and hanging banners painted into a site are undyed cloth, so only
  the owner flag shows a player's colour: ash linen on the undead outpost
  (it had read as the Purple player's), tan canvas on the goblins', cream on
  the humans' and the candy one, off-white on the arena and the rally camp.
  Made by recorded `edits` steps in the `map-objects` set, no new takes. The
  pirate cove's flag stays black, and the keymasters' tents and border gates
  keep their colours: there the colour names the key.

## Acceptance

- No ground plate, shadow, people or second object in the image. The
  renderer adds the shared ground shadow (bead bzc.97, `groundShadows` in
  `src/render/map/scene.ts`): a contact ellipse as wide as about 0.8 of the
  sprite whose lowest edge is at most 1 px under the foot, and a fainter
  cast ellipse to the north-east, both drawn before any sprite.
- Lit from the left; no mirrored copies.
- Reviewed per recipe on a grid contact sheet (native and enlarged, light
  and dark), then in context on every terrain:
  `node tools/object-poster.mjs --out <file.png>` places every look of
  every type on a strip of each land terrain beside a unit.
