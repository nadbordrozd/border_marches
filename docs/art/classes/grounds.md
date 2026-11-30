# Grounds asset contract

Status: adopted (bead `border_marches-bzc.138`, the rollout of
[the texture experiment](#texture-experiment-bead-bzc127)): every land
ground is baked from PixelLab takes into one 12-cell texture, drawn under a
colour drift, cut from its neighbours by a brush with a rim, and sites stand
in trodden patches; see [the rollout](#rollout-bead-bzc138). The sections
below it on the older single takes are history: those takes are now inputs
of the bake.

> **To make the ground calmer or richer, change `GROUND_INTENSITY` in
> [`src/render/map/ground-intensity.ts`](../../../src/render/map/ground-intensity.ts).**
> `0` is the calmer G2 of the review pack (half the colour drift, half the
> texture contrast), `1` is the full bzc.138 ground (G1), and it is now
> **`0.5`**, half way (bead `border_marches-bzc.164`, the user's pick). It
> scales the drift and the texture contrast at run time from the baked
> textures, so turning it needs no re-bake and no art work; borders and
> trodden patches do not change. To try a value without editing code, open
> the game with `?groundIntensity=0.25` (any value from -1 to 2). See
> [the knob](#ground-intensity-knob-bead-bzc164).

## Inventory

Since bead bzc.138 every land ground's `<ground>.png` and
`<ground>-swatch.png` are baked (see [the rollout](#rollout-bead-bzc138)):
960 x 960, a 12-cell period. `edge-mask.png` (1200 x 1200) is the border brush. The table and
notes below record what each ground was before; the volcanic ground and its
lava overlay `volcanic-cracks.png` (1280 x 1280) were redone in bead
bzc.177 (see [Volcanic ground](#volcanic-ground-bead-bzc177)).

| Ground | Files (public/assets/terrain/grounds/) | Period | Source |
| --- | --- | --- | --- |
| grass, jungle, steppe, badlands, wasteland | `<ground>.png`, `<ground>-swatch.png` | 8 cells (jungle 6) | Pulp Wars (until bzc.138) |
| volcanic | `volcanic.png` (400 x 400), `volcanic-swatch.png` (80 x 80), `volcanic-cracks.png` (480 x 480) | 5 cells; cracks 6 cells | studio set `grounds-volcanic` |
| snow | `snow.png` (400 x 400), `snow-swatch.png` (80 x 80) | 5 cells | studio set `grounds-snow` (bead bzc.87) |

The snow (take `base-e`) is calm blue-white with faint white wind marks.
It is an art family of its own (`GROUND_FAMILY`): snowy spruces, firs,
birches and larches ([trees.md](trees.md)), snow-capped peaks
([mountains.md](mountains.md)), snow doodads (set `winter-doodads`) and
winter decorations ([decorations.md](decorations.md)); it has no imported
forest set, so battles on snow borrow the grass conifer clumps
(`FOREST_FAMILY`). In `GROUND_RANK` it sits just before the volcanic: it
drifts out over every ground but the lava (winter zones never touch
volcanic ones).
| sand | `sand.png` (400 x 400), `sand-swatch.png` (80 x 80) | 5 cells | studio set `grounds-sand` (bead bzc.88) |

The sand (bead bzc.88) is one calm layer: golden dunes with soft diagonal
wind ripples (take `dunes-a`), low in contrast and seamless in a 3 x 3
repeat. It ranks last (`GROUND_RANK`), so the older grounds keep their
ranks and spill shapes; its drifting edge runs out over its neighbours. It
has its own trees and peaks (palm and cactus groves, golden sandstone mesas
and spires: its own art family in `src/assets/ground-family.ts`) and borrows
the steppe's imported forest set (`FOREST_FAMILY`, battle and town screens); no
imported doodads stand on it, since its own decorations (skulls, tumbleweed)
would repeat them.

| frosting | `frosting.png` (960 x 960), `frosting-swatch.png` (80 x 80) | 12 cells | baked chocolate soil (bead bzc.193, [Chocolate Country](#chocolate-country-bead-bzc193)) |

The `frosting` ground (bead bzc.115, the Candy Kingdom's native ground; the
terrain id is unchanged) is chocolate since bead bzc.193: see
[Chocolate Country](#chocolate-country-bead-bzc193). It ranks after the sand
(`GROUND_RANK`), so every older ground keeps its rank and spill shape and its
soil runs out over its neighbours. Its own art family: candy groves
([trees.md](trees.md)), chocolate mountains ([mountains.md](mountains.md)),
candy decorations and scenery ([decorations.md](decorations.md)); no imported
doodads, and the grass family's composed forest set where one is needed
(`FOREST_FAMILY`; battles stand candy trees and small iced peaks instead).
Its motion is code: a few sugar sparkles per cell twinkle like the water's
glints (`MOTION.sparkle`, `cellSparkleSlots` in
`src/render/map/terrain-motion.ts`), a pixel then a small white cross, only
where the ground shows.

| swamp | `swamp.png` (400 x 400), `swamp-swatch.png` (80 x 80) | 5 cells | studio set `grounds-swamp` (bead bzc.126) |

Since bead bzc.199 the swamp ground is a reed-mat bog (see
[Wasteland and swamp](#wasteland-and-swamp-bead-bzc199)), calmed by bead
bzc.205, and its bubbles rise in bog pools (see
[Calmer grounds and bog pools](#calmer-grounds-and-bog-pools-bead-bzc205));
the rest of this paragraph (its family and rank) still holds. The swamp (bead bzc.126) was calm murky olive mud with a soft diagonal
mossy drift, olive reed flecks and dark wet speckles (take `mire-a`; one
recorded take, swappable by a later ground restyle). It ranks last
(`GROUND_RANK`, after the frosting), so every older ground keeps its rank
and spill shape and its mud creeps out over its neighbours. Its own art
family: bald cypresses, mossy oaks, mangroves, mossy bushes and pale
willows in drifts ([trees.md](trees.md)), mossy peat hummocks and crags
([mountains.md](mountains.md)), swamp decorations
([decorations.md](decorations.md)); no imported doodads, and the jungle
family's forest set for battles (`FOREST_FAMILY`). Its motion was code: two
bubble slots per swamp cell where a pale murky pixel swelled into a little
ring and popped (retired by bead bzc.205 for the bog pools' bubbles; the
slots were only ever drawn in chunks that also held water or volcanic
ground, `chunkMoves` in map-view.ts, so most of the swamp never moved).

The volcanic texture of beads bzc.83 to bzc.176 was a calm basalt base (take
`base-b`) under stamped lava cracks cut out of take `pixen-a` at load; the
user found it weak and bead bzc.177 replaced both (below).

- Frosting (bzc.115, retired by the chocolate of bzc.193; set
  `grounds-frosting` is kept as history): pixflux 400 x 400, flat shading, no fragments,
  8 takes. "Smooth pale pink icing ... broad soft swirls and gentle spread
  ridges ... like frosting smoothed over a huge cake with a palette knife"
  gave `icing-a` (wavy cream lines, a soft light drift; wrap seam about
  twice the inner noise, like the sand). The same words drew one big
  spiral; asking for sprinkles drew loud red dots on a radial light spot;
  "palette-knife lines" alone drew straight hatching or a drawn frame; the
  snow's phrasing drew lace bands, a ring motif or a wavy 60 px lattice
  that reads as a grid. The negative lists cake, plate, candy, puddles,
  blobs, circles and pattern words.

- Swamp (bzc.126): pixflux 400 x 400, flat shading, no fragments, 7
  takes. "Wet swamp mud ... large soft, slightly greener mossy drifts ...
  many tiny short dark green flecks and a few small faint wet sheens"
  gave `mire-a`. Asking for puddles and reed tufts drew stamped reed clumps
  and a dark blob (`mud-a`), a standing figure (`mud-b`) or purple lakes
  with rims (`bog-a`); "wavy ripples" drew a frame (`marsh-a`); others a
  hard seam or a leaf lattice. The negative lists lakes, ponds, circles,
  lily pads, flowers and pattern words.

## Geometry

Seen from straight above, edge to edge, no centre, border or perspective;
drawn at map pixel modulo the period (80 px cells, 12 cells since bead
bzc.138). A baked texture tiles by construction (the bake works on a
torus).

## Readability

Painterly but background (ART_DIRECTION, "Ground is background", bead
bzc.138): fine 2-6 px detail in the ground's identity colour, luma spread
about 5-16% (the snow at the low end), no single large
feature; units, towns and sites read first. Judge a dark ground by its
absolute contrast, not by the share of its mean: the old volcanic ground's
7% was a luma deviation of 4 levels against the meadow's 12 and read as a
flat carpet; the volcanic ground is now 21 levels (about 16 on the map at the
intensity knob), and its lava gathers in fields that cover a small part of
it, so most of it is still quiet dark rock.

## Recipe

- Ground layers use the `class-ground` fragment only: the chibi `style`
  fragment turns a texture into a character or an object on a field.
- `create-image-pixflux` 400 x 400, flat shading, no style layer, subject
  without the word "texture" or "tile" gave the calm base.
- `create-image-pixen` 480 x 480 gives organic crack networks, but any
  mention of a seamless texture or tile makes it draw a paving grid.
- Never ask for "volcanic" alone: the models draw a volcano.
- Snow (bzc.87): pixflux 400 x 400, no fragments, "smooth fresh snow ...
  large soft, slightly bluer wind drifts ... faint thin curved wind lines".
  Asking for blue shadows in hollows drew round puddle blobs; asking for
  stones drew a stamped rock motif; one take came back as a faint brick
  grid. The negative lists puddles, blobs, dots, circles, squares and
  stones.
- Sand: pixflux 400 x 400, flat shading, no fragments at all; "rolling
  dunes seen from straight above ... no single big dune" gave the calm
  ripples (`dunes-a`); "a wide flat field of sand with wind ripples" gave
  loud white bead-like stripes or cell outlines that read as paving.

## Acceptance

Base: a 3 x 3 repeat on the sheet (`sheet --tile`) shows no seam or motif.
Cracks: organic, no grid; reviewed composed over the base in the game at
1x and 2x.

## Texture experiment (bead bzc.127)

The user finds our grounds "nice but not as nice as" the Heroes II and III
maps. What makes those rich: dense painterly detail at 2-6 px (blades,
streaks, pebbles), colour drift at two scales, soft organic blotches, no
visible period, ragged interlocking edges between grounds with a darker
rim, and sites standing in their own patch of trodden earth. Ours are one
calm colour with 1 px noise (luma spread: grass 3.2%, red earth 6.1%,
sand 1.8%), a 5-8 cell period and the sine-wave spill.

**The lab.** `node tools/ground-lab/ground-lab.mjs [--out DIR] [--refs DIR]`
paints three fixed 8 x 6 cell scenes (grass, red earth, water and a forest
edge; sand meeting grass; a crowded corner with sites) with the game's own
`paintGround` and with each experiment, the game's trees, doodads and
pieces on top, and writes one sheet per scene (1x panels plus a 2x window)
and an overview. Its painter is `paintGround` with two hooks (`texel`,
`rankAt`) and checks on every run that it reproduces the game byte for
byte. Default output `.orchestration/ground-lab/` (git-ignored); with
`--refs` the sheets carry crops of the reference screenshots and must not
be committed. Nothing in it runs in the game.

| Variant | What | Verdict |
| --- | --- | --- |
| A code layers | the game's textures patch-bombed (warped Voronoi regions of about 2 cells, each reading the texture at its own offset), two-scale drift in three dithered palettes, a 2-4 px mottle, a code-drawn tuft/pebble/ripple overlay at its own 9-cell period | kills the period and adds drift; the code tufts read as sprinkles, not grass. Drift alone is worth keeping |
| B PixelLab takes | several 400 px takes per ground (not tileable), bombed round their middles | far richer, painterly like Heroes III, but the model's own colours (olive grass, brown earth) and too busy for the piece hierarchy |
| B2 takes in game colours | B with each take moved to the game ground's mean colour and about 2.6x its luma spread (`matchTake`) | the best texture: painterly blades, ripples and cracks in each ground's identity colour, no visible repeat |
| C brush-mask edge | the border between grounds cut by the smooth field's contour plus a reach driven by a generated ink-blot mask and a slow noise (lobes and shards both ways, about +-15 px), with a dark 1 px line and a 4-5 px dithered rim on the lower ground | clearly better than the spill: organic, layered edges; still hard pixel steps |
| C noise edge | the same with a procedural mask (no art) | nearly as good; smoother lobes, fewer shards |
| A+C | code only | richer than today at zero art cost, but flatter than B2 |
| Combo | B2 + A's drift (0.6) + C + trodden patches under sites (a dulled earth ellipse cut by the brush) | the recommendation |

**Recommendation: the combo, rolled out in two steps.**

1. *Grounds:* per ground 2-3 pixen takes at 400 x 400 with the
   `high top-down` view (set `ground-lab-pixen`), the ground's interior
   cropped, colour-matched to its current mean colour and baked offline by
   the bomber into one long-period tileable texture (say 12 cells, 960 px)
   per ground, so the renderer keeps sampling a texture modulo its period;
   plus A's drift at run time. Needs a user approval: the luma spread rises
   from 2-6% to about 5-16% (the "Ground is calm" rule), though the units
   and sites still read first on the sheets.
2. *Transitions:* C in `groundRankAt` (the reach from a baked tileable
   brush mask instead of `spillReach`'s sines, per pixel instead of 2 px
   blocks) with the rim band per lower ground; then the trodden patches
   under sites from the plan's terrain objects.

**Rollout cost.** Ten land grounds once swamp (bead bzc.126) lands: grass,
steppe, jungle, badlands, wasteland, snow, volcanic (its cracks overlay
stays), sand, frosting, swamp; water is unchanged. The hit rate here was
6 usable pixen takes in 12 calls (pixflux: 0 in 12), so about 5 calls per
ground, 50 calls, about US$0.50; one edge mask serves every pair. Code:
a bake step from masters to the long-period textures (a studio-art output
step or a checked derivation, so `validate` covers it), the drift layer,
the mask edge and rim in `ground.ts`, the patches in the terrain plan, and
`GROUND_RANK` read for the rim style. Battle and town screens that reuse
the ground textures get the new look for free.

**Performance.** The ground is painted per pixel into cached 640 px chunks.
Baked textures cost what today's do; memory is about 3.7 MB per ground at
960 px (37 MB for ten, against about 1.6 MB per ground now), or 640 px
(1.6 MB each) with a little more visible repeat. The lab's unoptimised
per-pixel bombing ran about 2x the current chunk time, the brush edge
about 1.3x, the noise edge about 1x, the whole combo about 3x; baking the
bombing and sampling the mask from a table should bring the combo near
1.3x the current build time. Chunks are cached, so this is paid on first
view only.

**Lessons.** pixflux with `medium shading` and `highly detailed` draws
stamped motifs, stripes, polka dots or a tiled floor; with an init image
at strength 300 it keeps the underpainting's blobs as hard shapes. pixen
paints convincing ground but frames it (a rim, a plate, a lit corner):
keep `view: high top-down` (without it pixen draws a clearing, a pit or a
courtyard) and crop the interior. Ink blots on paper make a good edge
mask; moss on stone drew a floor plan.

## Rollout (bead bzc.138)

The combo of the lab, in the game. The orchestrator approved the higher
contrast (luma spread about 5-16%, was 2-6%) as an art-direction change the
user may overrule (ART_DIRECTION section 2, "Ground is background").

**Takes.** Set `grounds-pixen` (pixen 400 x 400, `view: high top-down`,
lineless, highly detailed), plus the lab's accepted takes (set
`ground-lab-pixen`) and two older single takes. Which take feeds which
ground is in `art/bake/grounds.json`:
| Ground | Takes (crop) | Colour, spread |
| --- | --- | --- |
| grass | `ground-lab-pixen` grass-q, grass-s, grass-p | `#8bb95e`, 8% |
| steppe | `grounds-pixen` steppe-c, steppe-d (flatten 0.7) | `#ccb86f`, 7% |
| jungle | `ground-lab-pixen/grass-p` and `grounds-pixen/swamp-a` (its moss clumps) | `#65a25a`, 10% |
| badlands | since bead bzc.178: [cracked earth](#cracked-badlands-bead-bzc178) drawn over grain from `grounds-pixen/badlands-b` and `ground-lab-pixen/sand-p` (was the calm red earth of badlands-b alone) | `#b06e38`, grain 3% before the drawn layers |
| wasteland | since bead bzc.199: a [burn scar](#wasteland-and-swamp-bead-bzc199), `grounds-ash/burnt-b` on a ramp (was `grounds-pixen` wasteland-d, ash with charred twigs, and badlands-b, flatten 0.6, `#79726b`, 8%) | `#625d57`, ramp |
| snow | `grounds-pixen/sand-a` (its wind ripples read as drifted snow), flatten 0.6 | `#d5e2f5`, 3.5% |
| volcanic | `grounds-pixen/badlands-b` and `ground-lab-pixen/dirt-s` (cracked rock); cracks overlay kept | `#42373f`, 7% |
| sand | `grounds-pixen/sand-a`, `ground-lab-pixen/sand-p` | `#e4b962`, 5% |
| frosting | since bead bzc.193: [chocolate](#chocolate-country-bead-bzc193), crumbs and sprinkles drawn over grain from `grounds-pixen/badlands-b` and `ground-lab-pixen/dirt-s` (was the icing take `grounds-frosting/icing-a`, repeated) | `#7d4b33`, 7% before the drawn layers |
| swamp | since bead bzc.199: a [reed-mat bog](#wasteland-and-swamp-bead-bzc199), `grounds-mire/reeds-a` on a ramp (was `grounds-pixen/swamp-a`, wet mud ripples and moss clumps, `#4f502d`, 10%) | `#545236`, ramp |

Pixen hit rate: 6 usable of 32 calls (US$0.35). The model frames its
ground (a rim, a wall, a plate), and for snow, icing, ash and basalt it
draws a scene (a snowy courtyard, cakes, flagstones); "looking straight
down at ...: only ..., nothing else" did no better than "seen from straight
above, ... running off every edge". Words that worked: grass, dry grass,
rust earth, golden sand, swamp mud, ash with twigs. So the snow and the
volcanic basalt borrow the ripples and cracks of other takes, moved to
their own colours (the frosting kept a tileable icing take until bzc.193).

**The bake** (`node tools/art/ground-bake.mjs bake|validate|preview`,
recipe `art/bake/grounds.json`): each take is cropped to its open interior
(pixen frames its ground), its slow light and dark patches half pulled to
its own mean (box radius 24 px), then moved to the ground's colour (the
mean of its texture before bzc.138, so every ground keeps its identity
colour) at the ground's luma spread. The takes are patch-bombed onto a
960 px torus: warped Voronoi regions 96 px apart, each reading one take
round its middle at its own offset, with a 6 px stippled seam between
regions. A take that already tiles and has long strokes (the battle deck's
planks) is `mode: repeat`: recoloured only, at its own period. The
swatch is the texture's first cell. `validate` re-derives every file from
the hash-checked masters and compares pixels; `tests/assets/manifest.test.ts`
runs it and `CHECK_ART` (tools/orchestration/config.sh) runs it with the
studio validate.

**The brush** (`edge-mask.png`, 1200 x 1200 grey, baked by the same tool
from the ink-blot take `ground-lab-pixen/ink-p` bombed the same way, half
weight, plus a slow periodic noise, 0.7): byte v is an edge value
(v / 255 x 2 - 1) x 1.4.

**At run time** (`src/render/map/ground.ts`, per pixel, cached in the
640 px chunks):

- *Borders* (`groundEdgeAt`, replacing the Pulp Wars spill): the higher
  ground reaches 2 px past the smooth field's meandering contour plus 7 x
  the brush (read at an offset per rank), so lobes, bites and droplets run
  both ways, about +-10 px, in hard pixel steps. It was 11 (+-15 px) until
  bead bzc.186 (the user found the biome patches "too small and jagged"; the
  same bead settles the map's ground into broad biomes,
  [MAP_COMPOSITION.md](../../design/MAP_COMPOSITION.md) section 13); it may
  not pass 11, which keeps every lobe inside the 3 x 3 rank neighbourhood
  (the lab clipped at 15). The lower ground
  under the cut gets a 1 px dark line and a 3-5 px rim band dithered by a
  Bayer threshold (`RIM`, per lower ground).
- *Drift* (`ground-noise.ts` `driftField`): two scales of value noise
  (about six and one and a half cells), rotated and warped, sampled every
  8 world px and read bilinearly, cut at 0.44 and 0.56 with a 4 x 4 Bayer
  threshold into three palettes per ground (`DRIFT_TINT`: darker and
  cooler, the texture's own, lighter and warmer). The volcanic cracks are
  not drifted.
- *Trodden patches* (`groundPatches`): under every town, mine, dwelling,
  site, bank and teleport of the map as made (terrain-plan.ts
  `terrainObjects`, so a patch never moves in a game; tested with the
  terrain-stability test), an ellipse about 0.84 x the footprint wide and
  0.48 deep round its foot, its edge frayed by the brush, where the
  ground's own texture is mixed toward a packed-earth colour of that ground
  (`PATCH`).

**Cost.** `paintGround` per 640 px chunk over every chunk of three generated M maps
(seeds 11-13, 108 chunks, the second of two passes, Node, a loaded
machine): about 1.17-1.27x the pre-bzc.138 painter (for example 66 ms
against 78 ms), within the 1.3x budget; the textures are sampled as before,
the brush is one table read per higher rank, the drift a bilinear read of
a grid sampled every 8 px (about 6,500 noise evaluations a chunk), the
patches an ellipse test in the few cells round buildings. Memory: a baked
ground is 960 x 960 RGBA, 3.7 MB as read pixels, 34
MB for the ten against about 10.7 MB before, plus the 1.4 MB brush table
(one byte a pixel); the browser holds the decoded images as well.

Battle and town screens that tile the ground textures get the new grounds
as they are (no drift, no brush). The lab (tools/ground-lab) still compares
its experiments against the pre-bzc.138 painter in its own models; its
"lab painter equals the game's paintGround" check no longer holds.

## Review pack (bead bzc.144)

The user asked to see the grounds "in action" and worried the trees look
small beside the heroes. `node tools/ground-review.mjs` (`npm run
review:grounds`) shoots real game screens (adventure map and side panel,
1280 x 800, plus the middle of the view at 2x) of six scenes of The
Cartographer's Folly and one of a random M map, once per variant, and
writes sheets and an index page to `.orchestration/review/bzc.144/`
(git-ignored). It loads hand-edited saves (the map explored, the first hero
moved into the scene) and plays no turns. The variants are a debug switch,
off unless the URL asks (`src/render/map/ground-review.ts`):
`?groundReview=G0` the pre-bzc.138 grounds (the pack serves the old texture
files from git; the Pulp Wars spill; no drift, rim or patches), `G1` current,
`G2` half the drift and texture contrast, `G3` no trodden patches, `G4` half
the brush reach and no dark line, `G5` current textures with the old spill
borders, `G6` G2 and G4 together; `?treeScale=1.25` or `1.5` draws the trees
larger (nearest neighbour, feet kept: a preview only, final trees would be
generated at size).

Since bead bzc.164, G1 is the ground at intensity 1 and G2 at intensity 0
(see [the knob](#ground-intensity-knob-bead-bzc164)); G3, G4 and G5 are G1
with their one change, G6 is G2 with G4's borders, and the variant `GK`
(no switch) is the game's default at `GROUND_INTENSITY`. A
`?groundIntensity=` in the URL overrides a variant's intensity
(`?groundReview=G4&groundIntensity=0.5`).

## Ground intensity knob (bead bzc.164)

The user, after the review pack: "I like the current look of terrain but
it's maybe slightly too much ... something in the middle between the calmer
and the current. I might change my mind later." So the ground's strength is
one named constant:

- **Where:** `GROUND_INTENSITY` in
  [`src/render/map/ground-intensity.ts`](../../../src/render/map/ground-intensity.ts),
  now `0.5`.
- **What it does:** at intensity `i` the drift (`DRIFT_TINT`'s multipliers,
  moved toward 1) and each texture's contrast round its own mean colour
  (`scaleContrast`, once at load in `assets.ts`) are kept at
  `0.5 + 0.5 i`: `0` is G2 (half), `0.5` three quarters, `1` G1 (as
  baked). Values outside 0..1 extrapolate (`-1` no drift and flat
  textures, `2` one and a half times G1) and are for experiments only.
- **What it leaves:** the bake and the texture files, the border brush, the
  dark line and rim, the trodden patches, the volcanic cracks.
- **To try a value:** `?groundIntensity=0.25` in the game's URL (-1 to 2;
  junk or out of range is ignored), for that page load only.
- **To review:** `npm run review:grounds -- --variants=G1,GK,G2
  --scenes=folly-grass,folly-sand-volcanic,folly-snow --out=<dir>` shoots
  G1, the default and G2 side by side.
- **Cost:** none per chunk (the scaled drift table is built once and kept;
  the 640 px chunk cache is unchanged); the contrast pass over the ten
  textures at load is about 65 ms (a lookup table per channel).
- **Not covered:** battle and town screens tile the ground texture files
  as they are, so they show the grounds at full contrast whatever the knob.

## Cracked badlands (bead bzc.178)

The user: "badlands more like the cracked ground from H2. death valley
vibe" (the old badlands derived from Martian regolith). The ground is now
dried earth in small polygonal plates: warm ochre-rust `#b06e38`, dark thin
cracks with real contrast, a lit lip on each plate's bottom-left edge (the
sun) and a shaded far edge, plates leaning to rust or pale tan in broad
zones, a few broken hairlines and small stones.

**Drawn, not generated.** PixelLab cannot draw a continuous crack network:
6 takes (set `grounds-badlands`, all rejected) gave brick courses,
cobblestones, a framed courtyard, stripes and a lattice, and the patch
bomber would cut every crack at its region seams. So the bake draws
`layers` over the bombed grain (`tools/art/ground-layers.mjs`): a warped,
jittered Voronoi network on the same torus (plate pitch 30 px, 17% of the
edges healed so plates differ in size, widths varying per edge), then
hairlines and stones, and the result is moved back to `mean`. Everything
tiles at the 12-cell period and has no feature large enough to show the
repeat. `GROUND_INTENSITY` scales its contrast like any texture.

**Round it.** Roads over badlands pixels use a pale dust palette
(`DUST_ROAD_COLOURS`, road.ts): a dirt-brown track is lost among brown
cracks. Doodads (set `badlands-doodads`): a bleached skull, ribs, dead
thorn scrub, straw tufts and clay chips join `rocks-a`; the red-planet
crater and round boulders are retired (weight 0), no code-drawn cracks, and
the density is lower (0.8). The banded red mesas and buttes, the juniper
groves and the decorations are unchanged: they suit it. In battle the
ground fills the field 1:1, where the cracks fought the hex grid, so 45% of
its mean colour is washed over it there (`BATTLE_CALM`,
render/battle/assets.ts); badlands battles stand the map's own trees and
small mesas, in place of the removed alien mushroom clumps (two of them
enlarged) and the snowy grey rocks. Since bead bzc.198 those are the dead
trees and the talus-skirted buttes of the map ([mountains](mountains.md#badlands-on-the-ground-bead-bzc198),
[trees](trees.md)).

**Candidates.** Pale tan with large tone blotches (too pastel, patches that
would repeat); 24 px plates (busy); 40-48 px plates (reads as flagstones);
muted ochre and pale tan (close to the steppe and road); picked: the warm
ochre-rust at 30 px pitch, judged against the user's Heroes II reference
(technique only, nothing copied or sampled).

## Martian regolith (bead bzc.178, review only)

A second drawn ground: deep rust-red dust `#a04a30` with shallow wind
ripples, small craters, dusky drifts and dark angular pebbles, over grain
from the sand takes (`surfaces.regolith`,
`public/assets/terrain/grounds/regolith.png`). No terrain uses it: open the
game with `?regolith=1` and it is drawn in place of the badlands ground
(only the ground texture changes; peaks, trees and doodads stay the
badlands ones). Making it a biome of its own is the user's call.
PixelLab's regolith takes (3, rejected) were tile grids and cratered
scenes.

## Lava lakes and streams (bead bzc.183)

All drawn in code (`src/render/map/lava.ts`), no new art; where they lie is
in [MAP_COMPOSITION.md section 15](../../design/MAP_COMPOSITION.md#15-bead-bzc183-lava-lakes-and-lava-streams).
The brief: it must look hot and good, never like orange water, so nothing is
a recolour of the water look.

- **Surface:** one 480 px tileable skin (`lavaTexture`, built once) under a
  slow heat field: cold crust in uneven plates (a warped Voronoi with many
  edges healed) split by red seams; warmer plates split by orange and
  yellow seams; open melt with darker and brighter patches, thin ribbons of
  white heat and floes of crust ringed with fire.
- **Pool:** the outline follows a smooth field over the lava cells, broken
  by noise. It reads as a pit: a 12 px far (north) wall of rock lit from
  below, a white-hot line at its foot, a broken black crust all round with a
  lit near lip, and its light falling 22 px onto the ground in dithered
  steps. Water lakes have a flat earth shore and none of this.
- **Stream:** along the same smoothed lines as water streams, a little
  narrower: a yellow-hot thread with red edges and uneven flecks of crust,
  black banks and a glow. Bridges are grey stone.
- **Motion:** the burning pixels join the volcanic fissures' magma pulse
  (more softly: they are bright already), hot streaks creep down the streams,
  and bubbles swell and burst on the lakes. All of it stops with the rest of
  the terrain motion (reduced motion, "Animated terrain" off).

**Tried and dropped:** a plain Voronoi of glowing seams (a regular honeycomb,
"giraffe skin"); rafts in smooth blobby melt (read as a skull); many
parallel contour ribbons (marbled paper or wood grain); a far wall as dark as
the crust (no depth).

## Volcanic ground (bead bzc.177)

The user found the volcanic terrain weak (2026-11-28) and pointed to the
Heroes II tileset as fantastic (inspiration only: its tiles are never
copied, sampled, committed or sent anywhere).

**What was wrong.** The ground was one flat plum-grey (luma deviation 4
levels, a third of the other grounds') with only darker hairlines: no lit
side, no stones, nothing to read. Its cool hue was the mountains' and the
wasteland's too, so all of it merged into one muddy field. The cracks were
small cut-outs of one take, the same few shapes stamped evenly everywhere:
they read as confetti sitting on the ground, not cracks in it, and competed
with pickups. The mountains were cool lavender basalt with a few hairline
embers and no focal point. The woods drew the wasteland's trees: a code bug
(the canopy took the art family, so bead bzc.125's charred woods were never
drawn) and black trunks on a black-plum ground were a scribble.

**Candidates** (all baked and tried in the game):

| Direction | Takes (set `grounds-lava`) | Verdict |
| --- | --- | --- |
| A big cobbles | `rubble-a` | pancake-sized stones: a single large feature per half cell |
| B cracked crust plates | `plates-a` | a lovely connected glow, but a regular honeycomb that reads as paving |
| C ropy flows | `ropes-a` | busy camouflage; the glow turns to speckle |
| D broken scree | `scree-a` | reads as a cobbled street |
| **A2 fine clinker with fissure fields** | `gravel-a`, `gravel-b`; fissure net from `plates-a` | picked: fine angular cinders in warm soil, lava only where it gathers |

Rounds on A2: (1) two gravel takes, a warmer ramp and wobbled fissure lines;
(2) lit and shaded stones (`relief`) and a calmer ramp (deviation 31 to 21
levels); (3) a 1280 px overlay so the lava fields return every 16 cells, not
every 12, smaller and more varied fields; the pulse's halo softened; (4)
beside the reference again, the glow was too yellow and its webs too large
and loud next to pickups: smaller fields, redder fire, a rare orange heart,
more stray embers.

**The look.** Small cool-grey cinders, each lit on its lower left with a
shadow to the upper right, in warm umber soil; a sprinkle of dim embers;
fields where a net of fissures glows (red at the rim, orange and yellow at
the heart, lighting the rock beside it); here and there the same net lying
cold and black. The ground stays dark and the glow local, so the lava lakes
and streams of bead bzc.183 can sit beside it as the brighter thing.

**The bake** (`art/bake/grounds.json`, `volcanic`), three new steps of
`tools/art/ground-bake.mjs`:

- `ramp`: each take's pixels, ranked by luma (after a 3 x 3 median), get six
  flat colours in fixed shares, so the value structure is the recipe's.
- `relief`: the stones (ramp colours from `from` up) get a lit lower-left
  edge and cast a shadow to the upper right (the sun is south-west).
- `glow`: writes the overlay. `network` is a take of cracked rock bombed on
  its own torus (`period`), of which the darkest `share` is the fissure net,
  read through a `wobble`; `heat` is a slow periodic field that says where
  lava fills it (`share`, and the hot `core`); `dead` where it lies black;
  `embers` the share of stray sparks.

**At run time.** The overlay is drawn as baked (`glowOverlay` in
`terrain-motion.ts` only groups its hot veins for the pulse; half-clear
halo pixels are blended). On a lower ground beside the lava
(`scorchAt` in `ground.ts`, `SCORCH`) a 16 px fringe is burnt brown in an
ordered dither and strewn with crumbs of the cinder bed: the ragged brown
edge of the Heroes II tiles, over the brush cut. The trodden patches are a
warm brown.

**Elsewhere.** Battle fields tile the texture without the glow, washed
40% toward its mean (`BATTLE_CALM` in `render/battle/assets.ts`, as the
badlands' is: the intensity knob does not cover battles); the volcanic
field stands the map's dead trees and small basalt crags. The review switches
`?groundReview=G0` and `G5` (old spill borders) draw no scorched fringe.

**Cost.** 9 pixen calls (US$0.09) for the ground; the mountains are in
[mountains.md](mountains.md#volcanic-mountains-bead-bzc177). Memory: the
1280 px overlay is 6.5 MB as read pixels plus 1.6 MB of pulse groups.

**Recipe notes.** Pixen draws what it is asked at the size it likes:
"fine gravel and clinker ... countless tiny jagged pebbles ... only a few
pixels across" gave the 8-15 px cinders; "small rough cinder stones" gave
40 px cobbles; "dried crust broken into many small irregular slabs" a crack
net that works as a fissure mask; "rippled dark mud with folded wrinkles"
ropes. The takes' colours do not matter: the ramp replaces them.

## Chocolate Country (bead bzc.193)

The user: "I don't love the candy terrain and candy mountains". The pink
frosting was nearly white (mean brightness 225 of 255, against 161 for grass
and 135 for jungle), so its icing and mountain feet had no base, and ground,
mountains, trees and roofs were all pink. Three looks were shown in game
(chocolate, a mint meadow with layer-cake mesas, rock-candy crystals); the
user picked chocolate.

- **Ground.** `#7d4b33`, the bake's `frosting` entry: grain from
  `grounds-pixen/badlands-b` and `ground-lab-pixen/dirt-s`, soft darker
  patches, cocoa crumbs, biscuit crumbs and, from the `sprinkles` layer
  (`tools/art/ground-layers.mjs`), short rainbow sugar strands with a shadow.
- **Round it.** Roads are a pale biscuit track with a cocoa edge
  (`BISCUIT_ROAD_COLOURS`, road.ts; a dirt track vanished into the soil);
  stream and lake banks are biscuit (`BANK`, stream.ts); the minimap colour
  is a berry-tinted milk chocolate, apart from the badlands and volcanic.
- **Battles** wash 30% of the mean colour over the field (`BATTLE_CALM`): the
  sprinkles fought the hex grid. Obstacles are candy trees and small iced
  peaks (`render/battle/assets.ts`), not the grass family's conifers.
- **Label.** The interface calls the terrain "Chocolate"; the id stays
  `frosting`, and no map, seed or rule changed.

## Wasteland and swamp (bead bzc.199)

The user (round 13): "I don't like the wasteland ground. This should evoke
the aftermath of a fire or some natural disaster. I'm also not sure about
the swamp ground. Give me other options for both. Actually, iterate and pick
the best one yourself. Later I'll review and might ask to go back."

**Picked.**

- **Wasteland: a burn scar** (`wasteland-d`). Blackened grass stubble on
  charred grey earth, drifts of pale ash, a few singed straw tufts: a field
  the morning after a wildfire. Mean `#625d57`, a step darker than the old
  dusty ash; the black dead snags and burnt pines of the wasteland family
  and its ember-cracked basalt peaks belong on it unchanged. It stays apart
  from the volcanic (near-black warm umber cinders with lava) by its cool
  ash grey and lighter mean, and from the badlands (orange cracked plates)
  by hue.
- **Swamp: a reed-mat bog** (`swamp-e`). Flattened olive and tan reed
  blades matted every way over dark wet gaps. Mean `#545236`, olive-brown:
  apart from the green grass and jungle, the grey wasteland and the
  chocolate. Its cypress and willow woods, peat hummocks, puddle doodads and
  bog bubbles fit it unchanged.

**How.** Each is one PixelLab pixen take (`grounds-ash/burnt-b`, cropped
round its campfire; `grounds-mire/reeds-a`) mapped to a `ramp` of seven
flat colours by luma rank, as the volcanic is (no median pass: the stalks
and blades are one pixel wide), after its slow light and dark patches are
mostly flattened (`flatten` 0.8, radius 16), so the ramp holds only the
fine detail and the ground does not turn to camouflage. The wasteland adds
a few singed straw strokes (`sprinkles` with an `angle`). Luma deviation
as baked: 27.5 levels for the wasteland, 22.4 for the swamp (the badlands
26, the volcanic 21); about three quarters of that on the map at
`GROUND_INTENSITY` 0.5. In battle the field is washed toward its mean
(`BATTLE_CALM`, render/battle/assets.ts: wasteland 50%, swamp 45%), or the
stubble and reeds hid the move range. The minimap colours (`TERRAIN_COLOURS`,
ui/minimap.ts) and the scenery tone (`GROUND_MEAN`, scenery-paint.ts) follow
the new means.

**Candidates** (all baked and shot in the game, `art/bake/ground-candidates.json`,
which keeps every recipe and its verdict):

| Ground | Candidate | Verdict |
| --- | --- | --- |
| wasteland | `wasteland-bzc138` ash with twigs (the old ground) | replaced: flat light grey, reads as dust, not as a fire's aftermath |
| wasteland | `wasteland-a` burn scar | right look, a step too dark: the basalt peaks and burnt woods sank into it |
| wasteland | `wasteland-b` ash fall (the same take, pale) | reads as dust and frost from afar, busier than the burn scar |
| wasteland | `wasteland-c` flood silt (`grounds-ash/silt-a`, flow marks and debris) | calm, good under objects, but reads as a dry riverbed |
| wasteland | **`wasteland-d` burn scar, lifted** | **picked** |
| swamp | `swamp-bzc138` murky olive mud (the old ground) | replaced: one flat olive with little to read |
| swamp | `swamp-a` duckweed mire (`grounds-mire/duckweed-a`, `-b`) | green camouflage, merged with the dark swamp woods |
| swamp | `swamp-b` reed-mat bog | a little louder than `swamp-e` under objects |
| swamp | `swamp-c` reeds and duckweed mixed | the two takes show as patches of two grounds |
| swamp | `swamp-d` peat with drawn pools (`pools` layer) | the pools read as stamped blobs beside the real lakes; the peat brown leans to the chocolate |
| swamp | **`swamp-e` reed-mat bog, calmer** | **picked** |

A first round of fully drawn grounds (code stubble, ash flecks, duckweed
specks over the old takes) read as static and snow and was dropped before
any game shots.

**Takes.** 12 pixen calls (400 x 400, high top-down, lineless), US$0.12:
set `grounds-ash` (burnt stubble, ash with charcoal, flood silt; 2 each) and
`grounds-mire` (peat, duckweed 2 each; reeds, sphagnum). Accepted:
`burnt-b`, `silt-a`, `duckweed-a`, `duckweed-b`, `reeds-a`. Pixen drew
campfires and glowing corners into "after a fire" (crop them out, or list
fire and smoke as negatives: it still drew them), a paving grid for "a
thick layer of ash", and a scene with a wall for "sphagnum moss bog". The
words that worked: "a meadow just burnt by a wildfire ... burnt grass
stubble stalks, soft drifts of pale grey and white ash"; "a bog of
flattened dead reeds ... matted in every direction over dark wet mud";
"stagnant marsh covered with duckweed". No take is upscaled (aligned and
offset 2 x 2 flat-block shares match).

**To go back** to the old grounds (or to any candidate): copy that entry of
`art/bake/ground-candidates.json` (`wasteland-bzc138`, `swamp-bzc138`, or
another) over `grounds.wasteland` / `grounds.swamp` in `art/bake/grounds.json`,
drop its `label` and `verdict`, set `output` and `swatch` back to
`public/assets/terrain/grounds/<ground>.png` and `<ground>-swatch.png`, run
`node tools/art/ground-bake.mjs bake <ground>`, and put back the colours
that follow the mean: `TERRAIN_COLOURS` (old wasteland `[0x6f, 0x6a, 0x5e]`),
`GROUND_MEAN` in scenery-paint.ts (old wasteland `[121, 114, 107]`, swamp
`[79, 80, 45]`) and the `BATTLE_CALM` entry (the old grounds had none).

**To review candidates in the game:**

```sh
node tools/art/ground-bake.mjs bake --recipe=art/bake/ground-candidates.json [<name>...]
node tools/ground-review.mjs --candidates=.orchestration/ground-candidates \
  --variants=GK,C-wasteland-a,C-swamp-e \
  --scenes=folly-wasteland,folly-swamp,battle-wasteland,battle-swamp \
  --out=.orchestration/review/<bead>
```

The bake writes each candidate's files to the git-ignored
`.orchestration/ground-candidates/<name>/` under the game's file names; the
review shoots each folder as a variant `C-<name>` (a `label.txt` in the
folder names it) with those files served in place of the checked-in ones,
and the `battle-<ground>` scenes shoot the sample battle on that ground.

**New bake layers** (`tools/art/ground-layers.mjs`): `sprinkles` takes an
`angle` range (stubble, twigs, reed blades); `flecks` (single grains in
clumps) and `pools` (small sunken pools with a wet margin, a shore line, a
sheen and floating weed) were tried for the drawn candidates and are kept
for later grounds; no picked ground uses them.

## Calmer grounds and bog pools (bead bzc.205)

The user (round 14): "The swamp and wasteland terrain ground look cool now
but tone them down by, like, 15%. Whatever that means. Just make this
texture slightly calmer because there's slightly too much visual noise
there. maybe the swamp could have some animated bubbling pools."

**Calmer by 15%.** Read as 15% less contrast everywhere: every colour of
both ramps (and the wasteland's straw sprinkles) is moved 15% of the way to
the ground's mean (`#625d57`, `#545236`), so the light and dark steps, the
pixel-to-pixel detail and the specks all lose the same share while the
take, the shares, the hue and the mean stay. The wasteland also has fewer
straw strokes (`count` 160 to 120) with a softer shadow (0.1 to 0.08). No
new takes, no PixelLab calls. Measured on the baked 960 px textures (luma
standard deviation; mean absolute step between neighbouring pixels):

| Ground | Luma deviation | Neighbour step |
| --- | --- | --- |
| wasteland | 27.5 to 23.3 (-15%) | 10.1 to 8.6 (-15%) |
| swamp | 22.4 to 19.1 (-15%) | 12.8 to 10.8 (-15%) |

Painted by `paintGround` over a 640 px chunk of an all-wasteland or
all-swamp map, the same: 27.4 to 23.2 and 22.2 to 18.9 (steps 10.8 to 9.2
and 12.1 to 10.3). For scale, the badlands bake at 25.9 and the volcanic at
21.3. The battle wash (`BATTLE_CALM`) is unchanged, so battles are 15%
calmer too. To go back to bead bzc.199's grounds: the old ramp colours were
wasteland `#3c3835 #4c4844 #57524d #625d57 #736e67 #8e8982 #aaa59d` with
sprinkles `#a08254 #8a6c44`, count 160, shadow 0.1; swamp `#2f2e23 #3d3c28
#4a4930 #585737 #686540 #7c774b #928b5a` (same shares); put them back in
`art/bake/grounds.json` and run `node tools/art/ground-bake.mjs bake
wasteland swamp`.

**Bog pools** (`src/render/map/bog-pools.ts`). Small murky pools strewn
sparsely over the open swamp, where bubbles rise, swell and pop. Render
only (no map data or rules; the map's fingerprints are unchanged) and a
pure function of the map, so a game never moves one.

- *Look*: code-drawn, four looks 32-40 x 16-19 px (under half a cell):
  murky green-olive water (greener than the ground, about three quarters
  of its brightness, never blue) in a two-step rim of wet mud, a shadow
  under the far bank, shallower water toward the lighter near bank, a soft
  band of sheen across the near half (a lighter row with softer ends and a
  fainter row under it) and a few flecks of duckweed near the rim. No
  outline and no shadow: they read as small pools of the bog, not as lakes
  (big, blue, with shores), pits, objects or pickups. PixelLab was not
  needed. (A first darker take, 28-36 px with a dull sheen and two scum
  flecks, read as a dark hole at the default zoom.)
- *Placement*: a hashed roll (`share` 0.32) per open swamp cell (no road,
  stream, forest, rock, prop, object or decoration, not beside loose
  loot), never two pools in touching cells, the pool inside its cell with
  an 8 px margin, its middle at least 20 px off the cell's middle (where
  pickups and heroes stand), off the shore and the lava, off the lone
  trees. The scenery patches and clumps in a pool's way and the small
  doodads on one give way to it (`clearScenery`, `clearDoodads`). About one
  pool per ten to fifteen open swamp cells: 8 on Cartographer's Folly (77
  open swamp cells), 4 on M map 8 (71).
- *Painted* with the ground among the scenery patches (the plan's
  `flats`), under every shadow and sprite.
- *Bubbles*: two slots per pool (three in the widest), each where every
  stage of a bubble lies in clear water. A slot's cycle is 3.2 s at its
  own phase; it bubbles in 75% of cycles (by a hash), in a burst of one,
  two or three bubbles one after another (30% / 45% / 25%). One bubble
  lives 0.84 s: a 2 x 2 bead rising, a 5 x 5 swelling, the full bubble
  (7 x 7: a dome of light green-grey film with a paler rim and one bright
  highlight pixel at its lower left, where the light comes from), the pop
  as a short bright broken ring (9 x 7), and a fainter ring of ripple
  (11 x 9). So a pool blubs about once a second, out of step with its
  neighbours: noticeable at the default zoom, never a boiling pot.
  Colours in `BOG_POOL.bubble`. Drawn over the cached chunk by
  `drawTerrainMotion` at the terrain motion's 12 fps, only for the pools in
  view and only where the drawn chunk still shows the pool's water (never
  over a tree, a bush or a shadow). Nothing moves when the terrain is
  still (reduced motion, "Animated terrain" off): the pools lie quiet.
- *The scenery pools bubble too*: the swamp's `duckweed-pool` and
  `lily-pool` patches (`BUBBLING_SCENERY`) get bubble slots on their open
  teal water (`isPoolWater`: blue over red, not the outline, the pads or
  the duckweed; one slot per 40 px of width), found once per image from
  the toned picture the chunks draw, with the same cycle, look and
  visibility test (16 of them on the Folly, 14 on M map 8).
- The bubbles of bead bzc.126 that rose from bare mud are retired (the
  pools hold the swamp's motion now, and the reed mat stays quiet). They
  had only been drawn in chunks that also held water, a stream or volcanic
  ground (`chunkMoves`), so most of the swamp never moved; a chunk with a
  pool now counts as moving. The frosting's sugar sparkles have the same
  gap (not changed here).

Review: `node tools/ground-review.mjs --scenes=folly-swamp --frames=4`
shoots four more frames of the view 200 ms apart (`--frames`, this bead).

## Water (bead bzc.206)

The user (round 14): "work on the sea texture to make it more interesting.
waves maybe? IDK. maybe it's fine but give it a go."

Before: two 80 px tiles per depth (`public/assets/terrain/water`, imported
from Pulp Wars), a flat blue with a few pale tick marks, sampled per cell,
so the same ticks stood in an 80 px grid over every sea; random glints
twinkled over it.

**Picked: candidate B, swell with running glints**
(`src/render/map/sea-texture.ts`, `SEA_STYLE = "b"`). The water is painted
per world pixel in code, no new art:

- **Tone:** a soft depth drift (value noise at 210 and 66 px, read from nodes
  every 8 px) cut into three flat tones of the water colour with a 4 x 4
  ordered-dither edge: slow light and dark patches a few cells across.
- **Crests:** short broken wave crests (5 to 15 px) in irregular rows 14 px
  apart. Each row is bent by a slow warp its neighbours share, so the rows
  swell together; each row is cut into 26 px slots, offset per row, and a
  slot holds one crest or none. A crest is a pale arc one pixel thick, its
  middle a pixel higher than its ends, a darker line under the raised
  middle, a bright fleck on the long ones. The share of filled slots (14% to
  62%) follows a slow chop field and long, bent swell bands: some water is
  calm, some choppy, and nothing repeats over a sea.
- **Shallows and shelf:** the shallow water has the same pattern in its own
  palette (a pale turquoise, crests barely lighter); each pixel mixes the
  shallow and the deep palette by the shelf's depth share, so the shelf, the
  surf and foam, the reefs, the currents and the stream mouths join without
  a seam.
- **Lakes:** calmer: the same water with a third of the crests (a crest
  shows on a lake only if it would at sea), so a lake beside a sea never
  disagrees with it. Frozen lakes stay as they were under their ice.
- **Motion (the B part):** the random glints are replaced by light running
  along the crests: each crest of 7 px or more may glint; in a cycle of
  2.6 s, 60% of them do, a bright two-pixel head with a dim tail running
  from one end to the other over the first 60% of the cycle. It is an
  overlay of the visible chunks at the terrain motion's 12 fps, like the
  old glints (a few dozen pixels a frame), kept off the shore and off
  anything drawn over the water; still (reduced motion, "Animated terrain"
  off) nothing shows.
- **Battle:** the naval battlefield's sea hexes (`render/battle/naval.ts`)
  are painted with the same texture in the deep palette instead of their
  own darker teal swell lines; the reef rings and the stage's surroundings
  take its base tone.

Palettes (`SEA_PALETTES.swell`): deep tones `#396c9c`, `#3f74a3`,
`#467daa`, shade `#31608f`, crest `#7cacd2`, fleck `#bedef2`; shallow base
`#8fd3dc`, crest `#bcebef`. The two bases are the old tiles' colours, so the
map's overall colour and the minimap are unchanged.

**Candidates** (review switch `?sea=old|a|b|c` on the map view):

| Candidate | Look | Verdict |
| --- | --- | --- |
| old | The two tiles: flat blue, tick marks in an 80 px grid | replaced: the grid shows over any large sea, nothing moves with the waves |
| A | Swell: tone drift and crests in irregular rows, the old random glints | right texture; the random glints sit beside the crests, not on them |
| **B** | **A's texture, the glints running along the crests** | **picked**: the sea reads as waves at a glance and at native size, stays calm under ships, guards, sea sites and currents, and the light now belongs to the waves |
| C | Painterly wavelets in the spirit of the HoMM II water: a four-tone fine mottle and dense clusters of 2-5 px wavelets | rejected: reads as camouflage over a big sea; kelp, sunk pickups and current marks lose contrast; twice the paint time of A |

PixelLab was not used: a texture painted at world pixels cannot repeat,
and the crests need to be known to the glints; a tile from a take would
bring the grid back. Cost: none. A chunk of sea costs about a tenth more to
paint than the tiles did (the crests are rasterised once per chunk, the
tone from 8 px nodes).
